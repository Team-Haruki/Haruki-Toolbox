import { computed, ref, shallowRef, watch, type ComputedRef, type Ref, type ShallowRef } from "vue"
import { useRoute, useRouter } from "vue-router"
import { toast } from "vue-sonner"
import { redirectToLogin } from "@/core/router/navigation"
import { describeError, shouldReportError } from "@/lib/error-utils"
import { translate } from "@/shared/i18n"
import { useUserStore } from "@/shared/stores/user"
import * as api from "@/modules/music-library/api/playlists"
import {
  DEFAULT_PLAYLIST_LIMITS,
  FAVORITES_PLAYLIST_ID,
  type PlaylistAddResult,
  type PlaylistDetail,
  type PlaylistItemInput,
  type PlaylistLimits,
  type PlaylistSummary,
} from "@/modules/music-library/lib/playlists"

/**
 * The signed-in user's playlists, shared by every page: the list of
 * summaries, the songs in favorites (what the heart shows) and the request
 * to open the "add to playlist" dialog. Playlists live on the account, so a
 * guest has none; callers gate their buttons with `requirePlaylistLogin`.
 */

export type PlaylistsStatus = "idle" | "loading" | "ready" | "error"

/** What the "add to playlist" dialog was asked to add. */
export type PlaylistAddRequest = {
  items: PlaylistItemInput[]
  /** Shown when it is one song. */
  title: string | null
}

const summaries = ref<PlaylistSummary[]>([])
const limits = ref<PlaylistLimits>({ ...DEFAULT_PLAYLIST_LIMITS })
const status = ref<PlaylistsStatus>("idle")
const loadError = shallowRef<unknown>(null)
// Null until the favorites have been read.
const favoriteIds = shallowRef<ReadonlySet<number> | null>(null)
const addRequest = shallowRef<PlaylistAddRequest | null>(null)

let owner: string | null = null
let listRequest: Promise<void> | null = null
let favoritesRequest: Promise<void> | null = null
let watching = false

function reset(userId: string | null) {
  owner = userId
  summaries.value = []
  limits.value = { ...DEFAULT_PLAYLIST_LIMITS }
  status.value = "idle"
  loadError.value = null
  favoriteIds.value = null
  addRequest.value = null
  listRequest = null
  favoritesRequest = null
}

function requireOwner(): string {
  if (!owner) {
    throw new Error(translate("musicPlaylists.loginRequired"))
  }
  return owner
}

/** Favorites first, then in the order they were made: the order the backend lists them in. */
function upsert(summary: PlaylistSummary) {
  const next = summaries.value.slice()
  const at = next.findIndex((entry) => entry.id === summary.id)
  // `containsMusic` belongs to one question about one song, not to the shared list.
  const stored = { ...summary, containsMusic: null }
  if (at >= 0) next[at] = stored
  else if (summary.kind === "favorites") next.unshift(stored)
  else next.push(stored)
  summaries.value = next
}

function isFavorites(playlistId: string): boolean {
  return playlistId === FAVORITES_PLAYLIST_ID || summaries.value.some((entry) => entry.id === playlistId && entry.kind === "favorites")
}

function patchFavorites(change: (ids: Set<number>) => void) {
  if (!favoriteIds.value) return
  const next = new Set(favoriteIds.value)
  change(next)
  favoriteIds.value = next
}

async function load(force = false): Promise<void> {
  const userId = owner
  if (!userId) return
  if (!force && status.value === "ready") return
  if (listRequest) return listRequest
  if (status.value !== "ready") status.value = "loading"
  listRequest = api.listPlaylists(userId)
    .then((list) => {
      if (owner !== userId) return
      summaries.value = list.items
      limits.value = list.limits
      status.value = "ready"
      loadError.value = null
    })
    .catch((error: unknown) => {
      if (owner !== userId) return
      loadError.value = error
      if (status.value !== "ready") status.value = "error"
    })
    .finally(() => {
      listRequest = null
    })
  return listRequest
}

/** Reads which songs are in favorites, once; the hearts stay hollow if it fails. */
function loadFavorites(): Promise<void> {
  const userId = owner
  if (!userId || favoriteIds.value) return Promise.resolve()
  favoritesRequest ??= api.getPlaylist(userId, FAVORITES_PLAYLIST_ID)
    .then((detail) => {
      if (owner !== userId) return
      favoriteIds.value = new Set(detail.items.map((item) => item.musicId))
    })
    .catch(() => {
      // Asked again by the next heart that mounts.
    })
    .finally(() => {
      favoritesRequest = null
    })
  return favoritesRequest
}

async function create(name: string, items: readonly PlaylistItemInput[] = []): Promise<PlaylistDetail> {
  const detail = await api.createPlaylist(requireOwner(), name.trim(), items)
  if (status.value === "ready") upsert(detail)
  return detail
}

async function rename(playlistId: string, name: string): Promise<PlaylistSummary> {
  const summary = await api.renamePlaylist(requireOwner(), playlistId, name.trim())
  upsert(summary)
  return summary
}

async function remove(playlistId: string): Promise<void> {
  await api.deletePlaylist(requireOwner(), playlistId)
  summaries.value = summaries.value.filter((entry) => entry.id !== playlistId)
}

async function addItems(playlistId: string, items: readonly PlaylistItemInput[]): Promise<PlaylistAddResult> {
  const result = await api.addPlaylistItems(requireOwner(), playlistId, items)
  if (result.playlist) {
    if (status.value === "ready") upsert(result.playlist)
    if (result.playlist.kind === "favorites") {
      patchFavorites((ids) => result.added.forEach((id) => ids.add(id)))
    }
  }
  return result
}

async function removeItem(playlistId: string, musicId: number): Promise<PlaylistSummary> {
  const summary = await api.removePlaylistItem(requireOwner(), playlistId, musicId)
  if (status.value === "ready") upsert(summary)
  if (summary.kind === "favorites") {
    patchFavorites((ids) => ids.delete(musicId))
  }
  return summary
}

/** Flips the heart at once and puts it back if the request fails. */
async function toggleFavorite(item: PlaylistItemInput): Promise<void> {
  await loadFavorites()
  const was = favoriteIds.value?.has(item.musicId) ?? false
  patchFavorites((ids) => (was ? ids.delete(item.musicId) : ids.add(item.musicId)))
  try {
    if (was) await removeItem(FAVORITES_PLAYLIST_ID, item.musicId)
    else await addItems(FAVORITES_PLAYLIST_ID, [item])
  } catch (error) {
    patchFavorites((ids) => (was ? ids.add(item.musicId) : ids.delete(item.musicId)))
    throw error
  }
}

/** A detail fetched or changed by a page, folded back into the shared list. */
function noteDetail(detail: PlaylistSummary & { items?: PlaylistDetail["items"] }) {
  if (status.value === "ready") upsert(detail)
  if (detail.kind === "favorites" && detail.items) {
    favoriteIds.value = new Set(detail.items.map((item) => item.musicId))
  }
}

export type Playlists = {
  summaries: Ref<PlaylistSummary[]>
  limits: Ref<PlaylistLimits>
  status: Ref<PlaylistsStatus>
  loadError: ShallowRef<unknown>
  /** The user has as many playlists as they may. */
  full: ComputedRef<boolean>
  signedIn: ComputedRef<boolean>
  addRequest: ShallowRef<PlaylistAddRequest | null>
  load: (force?: boolean) => Promise<void>
  loadFavorites: () => Promise<void>
  isFavorite: (musicId: number) => boolean
  toggleFavorite: (item: PlaylistItemInput) => Promise<void>
  create: (name: string, items?: readonly PlaylistItemInput[]) => Promise<PlaylistDetail>
  rename: (playlistId: string, name: string) => Promise<PlaylistSummary>
  remove: (playlistId: string) => Promise<void>
  addItems: (playlistId: string, items: readonly PlaylistItemInput[]) => Promise<PlaylistAddResult>
  removeItem: (playlistId: string, musicId: number) => Promise<PlaylistSummary>
  isFavorites: (playlistId: string) => boolean
  noteDetail: typeof noteDetail
  /** Opens the "add to playlist" dialog (mounted once, in the layout). */
  requestAdd: (items: readonly PlaylistItemInput[], title?: string | null) => void
  userId: () => string | null
}

const full = computed(() => summaries.value.length >= limits.value.maxPlaylists)

export function usePlaylists(): Playlists {
  const userStore = useUserStore()
  if (!watching) {
    watching = true
    // Another account, or signing out, starts from nothing.
    watch(
      () => (userStore.isLoggedIn ? userStore.userId : null),
      (userId) => {
        if (userId !== owner) reset(userId ?? null)
      },
      { immediate: true },
    )
  }
  return {
    summaries,
    limits,
    status,
    loadError,
    full,
    signedIn: computed(() => userStore.isLoggedIn && !!userStore.userId),
    addRequest,
    load,
    loadFavorites,
    isFavorite: (musicId) => favoriteIds.value?.has(musicId) ?? false,
    toggleFavorite,
    create,
    rename,
    remove,
    addItems,
    removeItem,
    isFavorites,
    noteDetail,
    requestAdd: (items, title = null) => {
      if (items.length > 0) addRequest.value = { items: [...items], title }
    },
    userId: () => owner,
  }
}

/**
 * For a button that needs an account: true when signed in; otherwise it
 * says so, with a way to the login page that comes back here.
 */
export function usePlaylistLoginGate(): () => boolean {
  const userStore = useUserStore()
  const router = useRouter()
  const route = useRoute()
  return () => {
    if (userStore.isLoggedIn && userStore.userId) return true
    toast.info(translate("musicPlaylists.loginRequired"), {
      action: {
        label: translate("musicPlaylists.login"),
        onClick: () => void redirectToLogin(router, { redirect: route.fullPath }),
      },
    })
    return false
  }
}

/** The toast for a playlist action that failed. */
export function reportPlaylistError(error: unknown) {
  if (!shouldReportError(error)) return
  const { message, detail } = describeError(error)
  toast.error(message, detail ? { description: detail } : undefined)
}
