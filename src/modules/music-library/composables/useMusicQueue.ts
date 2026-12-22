import { computed, effectScope, ref, shallowRef, watch, type ComputedRef, type Ref } from "vue"
import { toast } from "vue-sonner"
import { i18n, translate } from "@/shared/i18n"
import {
  EMPTY_PLAY_QUEUE,
  appendToQueue,
  createPlayQueue,
  insertNextInQueue,
  moveInQueue,
  nextRepeatMode,
  parseStoredPlayQueue,
  playNowInQueue,
  queueItemKey,
  removeFromQueue,
  resolveNextIndex,
  resolvePreviousIndex,
  serializePlayQueue,
  shuffleUpcoming,
  type PlayQueue,
  type QueueItem,
  type RepeatMode,
} from "@/modules/music-library/player/play-queue"
import { MUSIC_QUEUE_STORAGE_KEY } from "@/modules/music-library/lib/music-dock"
import { parseStoredNowPlaying, type PlayerTrack } from "@/modules/music-library/player/player-track"
import { peekQueueTrack, pickQueueVocal, resolveQueueTrack } from "./queue-track-resolver"
import { setPlayerQueueHooks, useGlobalMusicPlayer } from "./useGlobalMusicPlayer"

export type MusicQueueStartOptions = {
  /** The song as the page already built it: playback then starts inside the click. */
  track?: PlayerTrack | null
  /** Start with this version, this once (the queued item keeps its own choice). */
  vocalId?: number | null
}

export type MusicQueue = {
  items: ComputedRef<readonly QueueItem[]>
  index: ComputedRef<number>
  current: ComputedRef<QueueItem | null>
  repeat: Readonly<Ref<RepeatMode>>
  /** The current song's data is being fetched (a song from a server not loaded yet). */
  resolving: Readonly<Ref<boolean>>
  hasNext: ComputedRef<boolean>
  /** Plays a song now and keeps the queue: a queued song is jumped to, a new one goes in after the current one. */
  playNow: (item: QueueItem, options?: MusicQueueStartOptions) => void
  /** Replaces the queue and starts at `items[startIndex]`. */
  playAll: (items: readonly QueueItem[], startIndex?: number, options?: MusicQueueStartOptions) => void
  /** Lines songs up right after the current one. */
  enqueueNext: (items: readonly QueueItem[]) => void
  /** Adds songs to the end. */
  enqueue: (items: readonly QueueItem[]) => void
  /** Plays the item at `index`; on the current one it pauses or resumes. */
  jumpTo: (index: number) => void
  next: () => void
  /** Back to the start of the song, or to the song before when it has barely begun. */
  previous: () => void
  remove: (index: number) => void
  move: (from: number, to: number) => void
  shuffle: () => void
  cycleRepeat: () => void
  /** Stops playback, empties the queue and hides the bar. */
  close: () => void
  isCurrent: (item: Pick<QueueItem, "region" | "musicId">) => boolean
  /**
   * The song is the queue's current one and no other start is on its way. Only then may a page
   * drive the player directly (pause, resume, change singers); otherwise it asks `playNow`.
   */
  isSettledOn: (item: Pick<QueueItem, "region" | "musicId">) => boolean
}

const NOW_STORAGE_KEY = "haruki-toolbox:music-player:now"
/** Past this point "previous" restarts the song instead of leaving it. */
const PREVIOUS_RESTART_SECONDS = 3
/** Songs skipped in a row for want of audio before the queue gives up. */
const MAX_CONSECUTIVE_FAILURES = 3
/** How long the retry for a song whose data did not load stays on screen. */
const RETRY_TOAST_MS = 10_000
/** Built tracks kept ready: the current song and its neighbours. */
const TRACK_CACHE_LIMIT = 6
/** How often the position is written while a song plays, in seconds of music. */
const POSITION_SAVE_STEP = 5

const queue = shallowRef<PlayQueue>(EMPTY_PLAY_QUEUE)
const repeat = ref<RepeatMode>("off")
const resolving = ref(false)
const tracks = new Map<string, PlayerTrack>()
// Each start takes a new token; a slow lookup that finds it stale stands down.
let startToken = 0
let failures = 0
let initialized = false

const player = useGlobalMusicPlayer()

function storage(): Storage | null {
  try {
    return globalThis.sessionStorage ?? null
  } catch {
    return null
  }
}

function writeStorage(key: string, value: string | null) {
  try {
    if (value == null) storage()?.removeItem(key)
    else storage()?.setItem(key, value)
  } catch {
    // Storage blocked or full: the queue simply does not survive a reload.
  }
}

function readStorage(key: string): string | null {
  try {
    return storage()?.getItem(key) ?? null
  } catch {
    return null
  }
}

function saveQueue() {
  writeStorage(MUSIC_QUEUE_STORAGE_KEY, queue.value.items.length > 0 ? serializePlayQueue(queue.value, repeat.value) : null)
}

function saveNowPlaying() {
  const { track, vocalId, mediaDuration } = player.state
  if (!track || vocalId == null) {
    writeStorage(NOW_STORAGE_KEY, null)
    return
  }
  writeStorage(NOW_STORAGE_KEY, JSON.stringify({ track, vocalId, time: player.currentMediaTime(), duration: mediaDuration }))
}

function setQueue(next: PlayQueue) {
  if (next !== queue.value) {
    queue.value = next
    saveQueue()
  }
}

function remember(track: PlayerTrack) {
  const key = queueItemKey(track)
  tracks.delete(key)
  tracks.set(key, track)
  while (tracks.size > TRACK_CACHE_LIMIT) {
    const oldest = tracks.keys().next().value
    if (oldest == null) break
    tracks.delete(oldest)
  }
}

function readyTrack(item: QueueItem): PlayerTrack | null {
  const cached = tracks.get(queueItemKey(item)) ?? peekQueueTrack(item)
  if (cached) remember(cached)
  return cached
}

/** Builds the song that follows ahead of time, so the change at the end of this one needs no waiting. */
function prepareNext() {
  const { items, index } = queue.value
  const target = resolveNextIndex(items.length, index, repeat.value, "ended")
  const item = target != null && target !== index ? items[target] : null
  if (!item || readyTrack(item)) return
  void resolveQueueTrack(item).then((track) => {
    if (track) remember(track)
  }).catch(() => {
    // Looked up again when its turn comes.
  })
}

type StartOptions = {
  autoplay?: boolean
  vocalId?: number | null
  /** Which way to keep going when this song turns out to have no audio. */
  direction?: 1 | -1
}

function begin(item: QueueItem, track: PlayerTrack, options: StartOptions) {
  resolving.value = false
  const vocal = pickQueueVocal(track, options.vocalId ?? item.vocalId)
  if (options.autoplay === false) {
    player.cue(track, vocal.id)
  } else {
    player.play(track, vocal.id)
  }
  prepareNext()
}

/** True when the song began in this same task (its track was ready). */
function startAt(index: number, options: StartOptions = {}): boolean {
  const item = queue.value.items[index]
  if (!item) return false
  setQueue({ items: queue.value.items, index })
  const token = ++startToken
  const ready = readyTrack(item)
  if (ready) {
    begin(item, ready, options)
    return true
  }

  resolving.value = true
  player.pause()
  void resolveQueueTrack(item).then((track) => {
    if (token !== startToken) return
    resolving.value = false
    if (!track) {
      skipUnplayable(options)
      return
    }
    remember(track)
    begin(item, track, options)
  }, () => {
    if (token !== startToken) return
    resolving.value = false
    offerRetry(token, options)
  })
  return false
}

/** The song's data did not download. The next songs would fail the same way, so the queue stays here. */
function offerRetry(token: number, options: StartOptions) {
  toast.error(translate("musicPlayer.queue.loadFailed"), {
    duration: RETRY_TOAST_MS,
    action: {
      label: translate("core.loadError.retry"),
      onClick: () => {
        // Another song may have been started, or the queue closed, since.
        if (token === startToken) startAt(queue.value.index, options)
      },
    },
  })
}

function giveUp() {
  failures = 0
  toast.error(translate("musicPlayer.queue.unplayable"))
}

/** The current song has no audio here (not on this server, or the file would not load): move past it. */
function skipUnplayable(options: StartOptions = {}) {
  failures += 1
  const { items, index } = queue.value
  if (failures >= MAX_CONSECUTIVE_FAILURES || items.length <= 1) {
    giveUp()
    return
  }
  const direction = options.direction ?? 1
  const target = direction > 0
    ? resolveNextIndex(items.length, index, repeat.value, "manual")
    : resolvePreviousIndex(items.length, index, repeat.value)
  if (target == null) {
    giveUp()
    return
  }
  startAt(target, { autoplay: options.autoplay, direction })
}

function handleEnded(): boolean {
  const { items, index } = queue.value
  const target = resolveNextIndex(items.length, index, repeat.value, "ended")
  if (target == null) return false
  if (target === index) {
    const { track, vocalId } = player.state
    if (!track || vocalId == null) return false
    player.play(track, vocalId)
    return true
  }
  return startAt(target, { direction: 1 })
}

function isLoaded(item: Pick<QueueItem, "region" | "musicId">): boolean {
  const track = player.state.track
  return track != null && track.musicId === item.musicId && track.region === item.region
}

function playNow(item: QueueItem, options: MusicQueueStartOptions = {}) {
  if (options.track) remember(options.track)
  failures = 0
  setQueue(playNowInQueue(queue.value, item))
  if (isLoaded(item) && options.vocalId == null) {
    // Already in the bar: carry on with the version being heard.
    const { track, vocalId } = player.state
    if (track && vocalId != null) {
      // A start still looking up another song stands down: this is the later choice.
      startToken += 1
      resolving.value = false
      player.play(options.track ?? track, vocalId)
      return
    }
  }
  startAt(queue.value.index, { vocalId: options.vocalId })
}

function playAll(items: readonly QueueItem[], startIndex = 0, options: MusicQueueStartOptions = {}) {
  const next = createPlayQueue(items, startIndex)
  if (next.items.length === 0) return
  if (options.track) remember(options.track)
  failures = 0
  setQueue(next)
  startAt(next.index, { vocalId: options.vocalId })
}

function addToQueue(next: PlayQueue) {
  const wasEmpty = queue.value.items.length === 0
  setQueue(next)
  if (wasEmpty && next.items.length > 0) {
    // Nothing was loaded: show the first song, ready to play.
    startAt(next.index, { autoplay: false })
  } else {
    prepareNext()
  }
}

function enqueueNext(items: readonly QueueItem[]) {
  addToQueue(insertNextInQueue(queue.value, items))
}

function enqueue(items: readonly QueueItem[]) {
  addToQueue(appendToQueue(queue.value, items))
}

function jumpTo(index: number) {
  const item = queue.value.items[index]
  // The bar can still hold another song (this one is being looked up, or had no audio): start it then.
  if (index === queue.value.index && item && isLoaded(item) && !resolving.value) {
    player.toggle()
    return
  }
  failures = 0
  startAt(index)
}

function next() {
  const { items, index } = queue.value
  const target = resolveNextIndex(items.length, index, repeat.value, "manual")
  if (target == null) return
  failures = 0
  startAt(target, { direction: 1 })
}

function previous() {
  const { items, index } = queue.value
  const target = resolvePreviousIndex(items.length, index, repeat.value)
  if (target == null || player.displayTime.value > PREVIOUS_RESTART_SECONDS) {
    player.seek(0)
    return
  }
  failures = 0
  startAt(target, { direction: -1 })
}

function remove(index: number) {
  const wasCurrent = index === queue.value.index
  const wasPlaying = player.playing.value
  const next = removeFromQueue(queue.value, index)
  if (next === queue.value) return
  if (next.items.length === 0) {
    close()
    return
  }
  setQueue(next)
  if (wasCurrent) {
    startAt(next.index, { autoplay: wasPlaying, direction: 1 })
  } else {
    prepareNext()
  }
}

function move(from: number, to: number) {
  setQueue(moveInQueue(queue.value, from, to))
  prepareNext()
}

function shuffle() {
  setQueue(shuffleUpcoming(queue.value))
  prepareNext()
}

function cycleRepeat() {
  repeat.value = nextRepeatMode(repeat.value)
  saveQueue()
  prepareNext()
}

function close() {
  startToken += 1
  resolving.value = false
  failures = 0
  setQueue(EMPTY_PLAY_QUEUE)
  player.close()
  writeStorage(NOW_STORAGE_KEY, null)
}

function isCurrent(item: Pick<QueueItem, "region" | "musicId">): boolean {
  const current = queue.value.items[queue.value.index]
  return current != null && queueItemKey(current) === queueItemKey(item)
}

function isSettledOn(item: Pick<QueueItem, "region" | "musicId">): boolean {
  return isCurrent(item) && !resolving.value
}

const hasNext = computed(() => (
  resolveNextIndex(queue.value.items.length, queue.value.index, repeat.value, "manual") != null
))

/** Brings back the queue this tab had before a reload, paused where it was. */
function restore() {
  const stored = parseStoredPlayQueue(readStorage(MUSIC_QUEUE_STORAGE_KEY))
  if (!stored) return
  queue.value = stored.queue
  repeat.value = stored.repeat
  const item = stored.queue.items[stored.queue.index]
  const now = parseStoredNowPlaying(readStorage(NOW_STORAGE_KEY))
  if (item && now && queueItemKey(now.track) === queueItemKey(item)) {
    // The saved track shows the bar at once; master data is not touched until something is played.
    remember(now.track)
    player.cue(now.track, now.vocalId, now.time, now.duration)
    return
  }
  startAt(stored.queue.index, { autoplay: false })
}

function bindMediaSession() {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return
  const set = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
    try {
      navigator.mediaSession.setActionHandler(action, handler)
    } catch {
      // The browser does not offer this action.
    }
  }
  // A handler puts the button on the lock screen: offer "next" only when there is one.
  watch(hasNext, (available) => set("nexttrack", available ? () => next() : null), { immediate: true })
  watch(() => queue.value.items.length > 0, (available) => set("previoustrack", available ? () => previous() : null), { immediate: true })
}

function initialize() {
  initialized = true
  setPlayerQueueHooks({
    ended: handleEnded,
    failed: () => {
      // Only a song the queue put there: its neighbours are the way out.
      const current = queue.value.items[queue.value.index]
      if (current && isLoaded(current)) skipUnplayable({ direction: 1 })
    },
  })

  watch(() => player.state.status, (status) => {
    if (status === "playing") failures = 0
  })
  // The song, its version and whether it is paused are saved as they change;
  // the position every few seconds of music and when the page goes away.
  watch(
    () => [player.state.track, player.state.vocalId, player.state.status === "paused", Math.floor(player.state.mediaTime / POSITION_SAVE_STEP)],
    saveNowPlaying,
  )
  globalThis.addEventListener?.("pagehide", saveNowPlaying)
  // Labels in a built track are in the language it was built in.
  watch(() => i18n.global.locale.value, () => tracks.clear())

  bindMediaSession()
  restore()
}

/**
 * The play queue behind the site-wide player: what plays next, repeat, and
 * the songs lined up. A module singleton like the player; every start of a
 * song goes through here so the queue and the bar never disagree.
 */
export function useMusicQueue(): MusicQueue {
  // Detached: the queue outlives the component that asked for it first.
  if (!initialized) effectScope(true).run(initialize)
  return {
    items: computed(() => queue.value.items),
    index: computed(() => queue.value.index),
    current: computed(() => queue.value.items[queue.value.index] ?? null),
    repeat,
    resolving,
    hasNext,
    playNow,
    playAll,
    enqueueNext,
    enqueue,
    jumpTo,
    next,
    previous,
    remove,
    move,
    shuffle,
    cycleRepeat,
    close,
    isCurrent,
    isSettledOn,
  }
}

