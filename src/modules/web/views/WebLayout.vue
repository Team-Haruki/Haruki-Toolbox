<script setup lang="ts">
import type {SidebarProps} from '@/components/ui/sidebar'
import { useI18n } from "vue-i18n"
import { defineAsyncComponent, onBeforeUnmount, onMounted, ref, watch, provide } from "vue"
import { OPEN_GLOBAL_SEARCH_KEY } from "@/lib/global-search"
import { useGlobalMusicPlayer } from "@/modules/music-library/composables/useGlobalMusicPlayer"
import { useMusicQueue } from "@/modules/music-library/composables/useMusicQueue"
import { usePlaylists } from "@/modules/music-library/composables/usePlaylists"
import { useRoute, useRouter } from "vue-router"
import SidebarUser from "@/modules/user/components/SidebarUser.vue";
import { useWebLayout } from "@/modules/web/composables/useWebLayout"
import ScrollJumpButtons from "@/modules/web/components/ScrollJumpButtons.vue"
import { WEB_NAV_SECTIONS } from "@/config/navigation"
import SidebarRouteSync from "@/modules/web/components/SidebarRouteSync.vue"
import TopBarBrand from "@/modules/web/components/TopBarBrand.vue"
import ErrorBoundary from "@/shared/components/ErrorBoundary.vue"
import { isChunkLoadError } from "@/lib/app-update-policy"
import { translate } from "@/shared/i18n"
import { toast } from "vue-sonner"
import { reportChunkLoadError } from "@/pwa"

// The button below stays in the layout; the dialog loads once somebody reaches for it.
const loadHomeSettingsDialog = () => import("@/modules/home/components/HomeSettingsDialog.vue")
const HomeSettingsDialog = defineAsyncComponent(loadHomeSettingsDialog)

// The command palette (and its pinyin/search machinery) stays off the layout's
// critical path: the chunk loads on first open intent (button or hotkey).
const GlobalSearchDialog = defineAsyncComponent(() =>
  import("@/modules/search/components/GlobalSearchDialog.vue"),
)

import {
  LucideHome,
  LucideChevronRight,
  LucideInfo,
  LucideSearch,
  LucideSettings,
  LucideShieldCheck,
  LucideTicket,
} from 'lucide-vue-next'
import { Button } from "@/components/ui/button"
import {
  Avatar,
  AvatarImage,
  AvatarFallback
} from "@/components/ui/avatar"

import {
  Sidebar,
  SidebarMenu,
  SidebarRail,
  SidebarInset,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarFooter,
  SidebarHeader,
  SidebarTrigger,
  SidebarMenuSub,
  SidebarContent,
  SidebarProvider,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarMenuSubItem,
  SidebarMenuSubButton,
} from '@/components/ui/sidebar'
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from '@/components/ui/collapsible'

const props = defineProps<SidebarProps>()
const { t } = useI18n()

const {
  harukiLogo,
  userStore,
  pageTitle,
  copyrightYear,
  pendingUserTicketCount,
  isNavGroupOpen,
  setNavGroupOpen,
  isNavLinkActive,
  isNavGroupActive,
} = useWebLayout()
const homeSettingsDialogOpen = ref(false)
const homeSettingsDialogRequested = ref(false)
watch(homeSettingsDialogOpen, (open) => {
  if (open) homeSettingsDialogRequested.value = true
})
const homeSettingsDialogTab = ref("preferences")
const searchRequested = ref(false)
const globalSearchDialog = ref<{ open: () => void } | null>(null)
// It is loaded by the first request to open it.
watch(globalSearchDialog, (dialog) => dialog?.open())

function openGlobalSearch() {
  if (globalSearchDialog.value) {
    globalSearchDialog.value.open()
  } else {
    searchRequested.value = true
  }
}

/** A dialog that did not come (its chunk, or an error in it): the next click asks for it again. */
function handleDialogFailure(error: unknown, forget: () => void) {
  forget()
  if (isChunkLoadError(error)) {
    reportChunkLoadError()
  } else {
    toast.error(translate("core.pwa.chunkErrorTitle"))
  }
}

function forgetHomeSettingsDialog() {
  homeSettingsDialogRequested.value = false
  homeSettingsDialogOpen.value = false
}

// The music player bar is loaded the first time something is played.
const GlobalMusicPlayer = defineAsyncComponent(() => import("@/modules/music-library/components/GlobalMusicPlayer.vue"))
const musicPlayer = useGlobalMusicPlayer()
// Brings back the queue this tab had before a reload (the bar then shows it, paused).
useMusicQueue()
// "Add to playlist" can be asked for from any page; its dialog loads on the first request.
const MusicPlaylistAddDialog = defineAsyncComponent(() => import("@/modules/music-library/components/MusicPlaylistAddDialog.vue"))
const playlistAddRequest = usePlaylists().addRequest
const playlistDialogRequested = ref(false)
watch(playlistAddRequest, (request) => {
  if (request) playlistDialogRequested.value = true
})

// Pages can offer their own search entry point (the home page does).
provide(OPEN_GLOBAL_SEARCH_KEY, openGlobalSearch)

// Keep Cmd/Ctrl+K working before the dialog chunk has ever been loaded; once
// mounted, the dialog registers its own hotkey handler.
function onSearchHotkey(event: KeyboardEvent) {
  if (searchRequested.value) {
    return
  }
  if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === "k") {
    event.preventDefault()
    openGlobalSearch()
  }
}

onMounted(() => window.addEventListener("keydown", onSearchHotkey))
onBeforeUnmount(() => window.removeEventListener("keydown", onSearchHotkey))

// A failed early load is left to the click, which reports it.
function preloadHomeSettingsDialog() {
  void loadHomeSettingsDialog().catch(() => undefined)
}

function openAppSettings() {
  homeSettingsDialogTab.value = "app"
  homeSettingsDialogOpen.value = true
}

// /settings opens the dialog over the home page (see modules/home/routes.ts).
const route = useRoute()
const router = useRouter()
watch(
  () => route.meta.openSettings === true,
  (open) => {
    if (!open) return
    homeSettingsDialogTab.value = "preferences"
    homeSettingsDialogOpen.value = true
    void router.replace({ path: "/", query: route.query, hash: route.hash })
  },
  { immediate: true },
)
</script>

<template>
  <SidebarProvider>
    <SidebarRouteSync />
    <!-- Visuals come from the data-glass-surface system in style.css. -->
    <Sidebar v-bind="props" data-glass-surface="sidebar" class="border-r">
      <SidebarHeader
        class="border-b border-slate-950/[0.06] px-3 py-2 h-13 justify-center items-center bg-transparent shadow-[inset_0_-1px_0_rgba(15,23,42,0.035)] dark:border-white/10 dark:shadow-[inset_0_-1px_0_rgba(255,255,255,0.06)]"
      >
        <router-link to="/" class="flex min-h-10 items-center gap-3 hover:opacity-80 transition-opacity">
          <Avatar class="w-9 h-9 ring-2 ring-muted">
            <AvatarImage :src="harukiLogo" alt="@haruki"/>
            <AvatarFallback>HT</AvatarFallback>
          </Avatar>
          <span class="flex flex-col leading-tight">
            <span class="text-lg font-semibold tracking-tight">{{ t("app.name") }}</span>
            <span class="text-[10px] font-medium text-muted-foreground">by Seiunx Network</span>
          </span>
        </router-link>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup class="flex-none">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton as-child :is-active="isNavLinkActive('/')">
                <router-link to="/" class="flex items-center gap-2" :aria-current="isNavLinkActive('/') ? 'page' : undefined">
                  <LucideHome></LucideHome>
                  <span>{{ t("webLayout.nav.home") }}</span>
                </router-link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton as-child :is-active="isNavLinkActive('/about')">
                <router-link to="/about" class="flex items-center gap-2" :aria-current="isNavLinkActive('/about') ? 'page' : undefined">
                  <LucideInfo></LucideInfo>
                  <span>{{ t("navigation.items.about") }}</span>
                </router-link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>

          <template v-for="section in WEB_NAV_SECTIONS" :key="section.titleKey ?? section.items[0]?.titleKey">
            <SidebarGroupLabel v-if="section.titleKey">{{ t(section.titleKey) }}</SidebarGroupLabel>
            <SidebarMenu>
              <template v-for="item in section.items" :key="item.titleKey">
                <Collapsible
                    v-if="item.items"
                    as-child
                    :open="isNavGroupOpen(item)"
                    @update:open="setNavGroupOpen(item, $event)"
                    class="group/collapsible"
                >
                  <SidebarMenuItem>
                    <CollapsibleTrigger as-child>
                      <SidebarMenuButton :tooltip="t(item.titleKey)" :is-active="isNavGroupActive(item)">
                        <component :is="item.icon" v-if="item.icon"/>
                        <span>{{ t(item.titleKey) }}</span>
                        <LucideChevronRight
                            class="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90"/>
                      </SidebarMenuButton>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <SidebarMenuSub>
                        <SidebarMenuSubItem v-for="subItem in item.items" :key="subItem.titleKey">
                          <SidebarMenuSubButton as-child :is-active="isNavLinkActive(subItem.url)">
                            <router-link
                                v-if="subItem.url"
                                :to="subItem.url"
                                class="flex items-center gap-2"
                                :aria-current="isNavLinkActive(subItem.url) ? 'page' : undefined"
                            >
                              <component :is="subItem.icon" v-if="subItem.icon"/>
                              <span>{{ t(subItem.titleKey) }}</span>
                            </router-link>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      </SidebarMenuSub>
                    </CollapsibleContent>
                  </SidebarMenuItem>
                </Collapsible>
                <SidebarMenuItem v-else-if="item.url">
                  <SidebarMenuButton as-child :tooltip="t(item.titleKey)" :is-active="isNavLinkActive(item.url)">
                    <router-link :to="item.url" class="flex items-center gap-2" :aria-current="isNavLinkActive(item.url) ? 'page' : undefined">
                      <component :is="item.icon" v-if="item.icon"/>
                      <span>{{ t(item.titleKey) }}</span>
                    </router-link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </template>
            </SidebarMenu>
          </template>

          <template v-if="userStore.isLoggedIn">
            <SidebarGroupLabel>{{ t("navigation.groups.accountManagement") }}</SidebarGroupLabel>
            <SidebarMenu>
              <SidebarMenuItem v-if="userStore.isAdmin">
                <SidebarMenuButton as-child :is-active="isNavLinkActive('/admin')">
                  <router-link to="/admin" class="flex items-center gap-2" :aria-current="isNavLinkActive('/admin') ? 'page' : undefined">
                    <LucideShieldCheck></LucideShieldCheck>
                    <span>{{ t("webLayout.nav.admin") }}</span>
                  </router-link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton as-child :is-active="isNavLinkActive('/tickets')">
                  <router-link to="/tickets" class="flex items-center gap-2" :aria-current="isNavLinkActive('/tickets') ? 'page' : undefined">
                    <LucideTicket></LucideTicket>
                    <span>{{ t("webLayout.nav.myTickets") }}</span>
                    <span
                      v-if="pendingUserTicketCount !== null && pendingUserTicketCount > 0"
                      class="ml-auto rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-medium leading-none text-primary-foreground"
                      :title="t('webLayout.nav.pendingTicketReplies', { total: pendingUserTicketCount })"
                    >
                      {{ pendingUserTicketCount > 99 ? "99+" : pendingUserTicketCount }}
                    </span>
                  </router-link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </template>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarUser/>
      </SidebarFooter>
      <SidebarRail/>
    </Sidebar>

    <SidebarInset>
      <header
          data-glass-surface="topbar"
          class="@container sticky top-0 z-40 flex h-13 items-center px-4 gap-2 text-base-content overflow-hidden flex-nowrap border-b"
      >
        <SidebarTrigger class="flex-shrink-0 -ml-2 sm:ml-0"/>
        <TopBarBrand />
        <!-- Compact on phones so the current section stays visible next to the brand. -->
        <div
            class="text-sm sm:text-lg font-medium sm:font-semibold truncate whitespace-nowrap overflow-hidden min-w-0 pl-0.5 sm:pl-1"
        >
          {{ pageTitle }}
        </div>
        <div class="ml-auto flex shrink-0 items-center">
          <button
            type="button"
            class="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground pointer-coarse:size-10"
            :aria-label="t('globalSearch.title')"
            :title="t('globalSearch.title')"
            @click="openGlobalSearch"
          >
            <LucideSearch class="size-4.5" />
          </button>
          <ErrorBoundary v-if="searchRequested" name="global search" fallback="none" @failed="handleDialogFailure($event, () => searchRequested = false)">
            <GlobalSearchDialog ref="globalSearchDialog" />
          </ErrorBoundary>
          <ErrorBoundary v-if="playlistDialogRequested" name="add to playlist" fallback="none" @failed="handleDialogFailure($event, () => playlistDialogRequested = false)">
            <MusicPlaylistAddDialog />
          </ErrorBoundary>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            class="gap-2"
            aria-haspopup="dialog"
            :aria-expanded="homeSettingsDialogOpen"
            :aria-label="t('homeSettings.trigger')"
            @pointerenter="preloadHomeSettingsDialog"
            @focus="preloadHomeSettingsDialog"
            @click="homeSettingsDialogOpen = true"
          >
            <LucideSettings class="size-4" />
            <span class="hidden sm:inline">{{ t("homeSettings.trigger") }}</span>
          </Button>
          <ErrorBoundary v-if="homeSettingsDialogRequested" name="settings" fallback="none" @failed="handleDialogFailure($event, forgetHomeSettingsDialog)">
            <HomeSettingsDialog v-model:open="homeSettingsDialogOpen" v-model:tab="homeSettingsDialogTab" />
          </ErrorBoundary>
        </div>
      </header>

      <!-- SidebarInset is the page's single <main> landmark. -->
      <div class="flex min-w-0 flex-1 flex-col">
        <div class="flex min-w-0 w-full flex-1 flex-col items-center px-4 py-3 sm:p-4 xl:p-6">
          <router-view v-slot="{ Component, route }">
            <Transition name="page-fade" mode="out-in">
              <!-- Keyed by path: query-only changes (filters, tabs, pagination)
                   update in place instead of remounting the whole page. -->
              <ErrorBoundary :key="route.path" :name="route.path">
                <component :is="Component" />
              </ErrorBoundary>
            </Transition>
          </router-view>
        </div>

      </div>

      <!-- Bottom dock: sticks to the bottom of the viewport and rests above
           the footer at the end of the page. It is empty (zero height)
           unless something is playing; the scroll buttons hang off its top
           right corner either way, so they sit above the player and never
           over the footer. On a narrow page they move up past a page's own
           bottom bar (`data-page-bottom-bar`: the deck form's run button,
           the frame picker's save bar). -->
      <div class="pointer-events-none sticky bottom-0 z-30">
        <ScrollJumpButtons
          :class="[
            'absolute right-3 bottom-full sm:right-4',
            musicPlayer.state.track ? 'mb-3' : 'mb-[calc(0.75rem+env(safe-area-inset-bottom))]',
            'max-xl:[body:has([data-page-bottom-bar])_&]:mb-20',
          ]"
        />
        <ErrorBoundary v-if="musicPlayer.state.track" name="music player" fallback="bar">
          <GlobalMusicPlayer class="pointer-events-auto" />
        </ErrorBoundary>
      </div>

      <SidebarFooter
        data-glass-surface="footer"
        class="px-6 py-2 text-sm text-muted-foreground md:px-12 border-t"
      >
        <div
          class="flex w-full flex-col gap-2 md:flex-row md:items-center md:justify-between"
        >
          <div class="flex flex-col items-center gap-0.5 text-center md:items-start md:text-left">
            <span class="text-sm text-foreground/75">
              &copy; {{ copyrightYear }} {{ t("webLayout.footer.copyright") }}
            </span>
            <nav
              :aria-label="t('webLayout.footer.legalLinks')"
              class="flex items-center gap-1 text-xs md:-ml-2"
            >
              <router-link to="/privacy" class="inline-flex min-h-6 items-center px-2 transition-colors pointer-coarse:min-h-10 underline-offset-4 hover:text-foreground hover:underline">
                {{ t("webLayout.footer.privacyPolicy") }}
              </router-link>
              <span class="h-3 w-px bg-border" aria-hidden="true"></span>
              <router-link to="/tos" class="inline-flex min-h-6 items-center px-2 transition-colors pointer-coarse:min-h-10 underline-offset-4 hover:text-foreground hover:underline">
                {{ t("webLayout.footer.termsOfService") }}
              </router-link>
              <span class="h-3 w-px bg-border" aria-hidden="true"></span>
              <button
                type="button"
                class="inline-flex min-h-6 items-center px-2 transition-colors pointer-coarse:min-h-10 underline-offset-4 hover:text-foreground hover:underline"
                @click="openAppSettings"
              >
                {{ t("webLayout.footer.appVersion") }}
              </button>
            </nav>
          </div>

          <div
            class="flex w-[calc(100%+3rem)] -mx-6 flex-col gap-1 border-t border-slate-950/[0.08] px-4 pt-2 text-center text-xs md:mx-0 md:w-auto md:max-w-[34rem] md:items-end md:border-t-0 md:px-0 md:pt-0 md:text-right dark:border-white/10"
          >
            <p>{{ t("webLayout.footer.unofficialNotice") }}</p>
            <p>{{ t("webLayout.footer.assetCopyright") }}</p>
          </div>
        </div>
      </SidebarFooter>
    </SidebarInset>
  </SidebarProvider>
</template>
