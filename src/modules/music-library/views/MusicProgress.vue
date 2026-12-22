<script setup lang="ts">
import { computed, ref, watch } from "vue"
import { useI18n } from "vue-i18n"
import LoadErrorState from "@/shared/components/LoadErrorState.vue"
import MissingGameDataNotice from "@/shared/components/MissingGameDataNotice.vue"
import { useUserDataPageState } from "@/shared/sekai/user-snapshot/use-user-data-page-state"
import { useSuiteRefresh } from "@/shared/sekai/user-snapshot/use-suite-refresh"
import { useUploadTimeText } from "@/shared/sekai/user-snapshot/upload-time"
import type { AcceptableValue } from "reka-ui"
import { LucideChevronsDownUp, LucideChevronsUpDown, LucideRefreshCw } from "lucide-vue-next"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import GameAccountSelect from "@/shared/components/GameAccountSelect.vue"
import PageHeader from "@/shared/components/PageHeader.vue"
import CatalogTimeZoneHint from "@/shared/components/catalog/CatalogTimeZoneHint.vue"
import { useGameAccountSelection, useUserSuite } from "@/shared/sekai/user-snapshot/use-user-suite"
import { formatCompactNumber } from "@/lib/number-format"
import { musicLevelLabel } from "@/modules/music-library/lib/music-level"
import { useSettingsStore } from "@/shared/stores/settings"
import type { SekaiRegion } from "@/types"
import MusicProgressLevelRow, { type MusicProgressSongView } from "../components/MusicProgressLevelRow.vue"
import MusicProgressOverview, { type MusicProgressOverviewRow } from "../components/MusicProgressOverview.vue"
import MusicProgressScoreRankCard, { type MusicProgressScoreRankRow } from "../components/MusicProgressScoreRankCard.vue"
import { useMusicProgressMasterData } from "../composables/useMusicProgressMasterData"
import { resolveMusicJacketUrl } from "../lib/music-assets"
import {
  MUSIC_DIFFICULTIES,
  MUSIC_DIFFICULTY_COLORS,
  isMusicDifficulty,
  resolveMusicDifficultyChipClass,
  type MusicDifficulty,
} from "../lib/music-difficulties"
import {
  MUSIC_PROGRESS_SONG_FILTERS,
  MUSIC_PROGRESS_STATUS_COLORS,
  buildMusicProgress,
  filterMusicProgressSongs,
  isMusicProgressSongFilter,
  type MusicProgress,
  type MusicProgressLevelRow as MusicProgressLevelRowData,
  type MusicProgressSongFilter,
} from "../lib/music-progress"
import {
  buildClaimedMusicAchievementMap,
  emptyMusicRewardTotals,
  hasMusicRewardTotals,
  normalizeMusicAchievementMasters,
  sumRemainingMusicRewards,
  type MusicRewardTotals,
} from "../lib/music-rewards"
import {
  MUSIC_SCORE_RANK_FILTERS,
  buildMusicScoreRankProgress,
  filterMusicScoreRankSongs,
  type MusicScoreRankFilter,
  type MusicScoreRankSongInput,
} from "../lib/music-score-rank"

const { t, locale } = useI18n()
const settingsStore = useSettingsStore()

const { selectedAccount } = useGameAccountSelection({ capability: "suite" })
const suite = useUserSuite(["userMusics", "userMusicResults", "userMusicAchievements"], selectedAccount)

const region = computed<SekaiRegion | null>(() => selectedAccount.value?.server ?? null)
const master = useMusicProgressMasterData(region, { withAchievements: true })
const { suiteDataMissing, errorMessage, errorDetail } = useUserDataPageState({
  status: suite.status,
  error: suite.error,
  masterLoading: master.loading,
  masterError: master.error,
  account: selectedAccount,
  fallback: () => t("musicProgress.suiteError"),
})

const activeDifficulty = ref<MusicDifficulty>("master")
const songFilter = ref<MusicProgressSongFilter>("all")
const expandedLevels = ref<Set<string>>(new Set())

const STATUS_COLORS = MUSIC_PROGRESS_STATUS_COLORS

const progress = computed<MusicProgress | null>(() => {
  if (suite.status.value !== "ready" || master.rawMusics.value == null) {
    return null
  }

  return buildMusicProgress({
    rawMusics: master.rawMusics.value,
    rawMusicDifficulties: master.rawMusicDifficulties.value,
    rawUserMusicResults: suite.data.value?.userMusicResults,
  })
})

const activeProgress = computed(() => progress.value?.[activeDifficulty.value] ?? null)
const activeColor = computed(() => MUSIC_DIFFICULTY_COLORS[activeDifficulty.value])

const hasResults = computed(() => {
  const results = suite.data.value?.userMusicResults
  return Array.isArray(results) && results.length > 0
})

// --- Achievement rewards still to claim (crystals / coins / shards) --------------------

const achievementMasters = computed(() => {
  if (master.rawMusicAchievements.value == null) {
    return []
  }

  return normalizeMusicAchievementMasters(
    master.rawMusicAchievements.value,
    master.rawResourceBoxes.value,
    master.rawResourceBoxDetails.value,
  )
})

/** null when the snapshot does not include `userMusicAchievements`. */
const claimedAchievements = computed(() => {
  const raw = suite.data.value?.userMusicAchievements
  return raw == null ? null : buildClaimedMusicAchievementMap(raw)
})

const rewardsAvailable = computed(() => claimedAchievements.value != null && achievementMasters.value.length > 0)

function comboMastersOf(difficulty: MusicDifficulty) {
  return achievementMasters.value.filter((achievement) => achievement.type === "combo" && achievement.difficulty === difficulty)
}

// --- Score ranks (C/B/A/S) per song -------------------------------------------------------

/** Every released song once, whichever difficulties it has. */
const scoreRankSongs = computed<MusicScoreRankSongInput[]>(() => {
  const current = progress.value
  if (current == null) {
    return []
  }

  const songs = new Map<number, MusicScoreRankSongInput>()
  for (const difficulty of MUSIC_DIFFICULTIES) {
    for (const row of current[difficulty].levels) {
      for (const song of row.songs) {
        if (!songs.has(song.musicId)) {
          songs.set(song.musicId, { musicId: song.musicId, title: song.title, assetbundleName: song.assetbundleName })
        }
      }
    }
  }
  return [...songs.values()]
})

/**
 * Score rank is progressive: each song has one current rank (its highest
 * recorded score_rank achievement), and only the ranks above it still pay.
 * The page total for score ranks is derived from this same model.
 * null without claim data or when the region's master has no score-rank
 * achievements.
 */
const scoreRankProgress = computed(() => {
  const claimed = claimedAchievements.value
  if (claimed == null || scoreRankSongs.value.length === 0) {
    return null
  }

  return buildMusicScoreRankProgress(scoreRankSongs.value, achievementMasters.value, claimed)
})

const scoreRankRows = computed<MusicProgressScoreRankRow[]>(() => {
  const current = scoreRankProgress.value
  if (current == null) {
    return []
  }

  return current.songs.map((song) => ({
    musicId: song.musicId,
    title: song.title,
    jacketUrl: jacketUrl(song.assetbundleName),
    steps: song.steps.map((step) => ({
      rank: step.rank,
      reached: step.reached,
      title: t(step.reached ? "musicProgress.scoreRank.stepReached" : "musicProgress.scoreRank.step", {
        rank: step.rank,
        rewards: formatRewardTotals(step.rewards),
      }),
    })),
    currentRank: song.currentRank,
    currentLabel: song.currentRank == null
      ? t("musicProgress.scoreRank.currentNone")
      : t("musicProgress.scoreRank.current", { rank: song.currentRank }),
    remaining: song.remaining,
    remainingText: song.complete
      ? t("musicProgress.scoreRank.complete")
      : t("musicProgress.rewardsRemaining", { list: formatRewardTotals(song.remaining) }),
    complete: song.complete,
  }))
})

const scoreRankCounts = computed(() => {
  const songs = scoreRankProgress.value?.songs ?? []
  const counts = {} as Record<MusicScoreRankFilter, number>
  for (const option of MUSIC_SCORE_RANK_FILTERS) {
    counts[option] = filterMusicScoreRankSongs(songs, option).length
  }
  return counts
})

const scoreRankSummaryText = computed(() => {
  const summary = scoreRankProgress.value?.summary
  if (summary == null) {
    return ""
  }

  const none = t("musicProgress.scoreRank.none")
  return t("musicProgress.scoreRank.summary", {
    obtained: hasMusicRewardTotals(summary.obtained) ? formatRewardTotals(summary.obtained) : none,
    remaining: hasMusicRewardTotals(summary.remaining) ? formatRewardTotals(summary.remaining) : none,
    complete: summary.complete,
    total: summary.songs,
  })
})

const scoreRankResetKey = computed(() => `${selectedAccount.value?.key ?? ""}:${suite.uploadTime.value ?? ""}`)

const rewardStats = computed(() => {
  const current = progress.value
  const claimed = claimedAchievements.value
  if (current == null || claimed == null || achievementMasters.value.length === 0) {
    return null
  }

  const perDifficulty = new Map<MusicDifficulty, MusicRewardTotals>()
  for (const difficulty of MUSIC_DIFFICULTIES) {
    const musicIds = current[difficulty].levels.flatMap((row) => row.songs.map((song) => song.musicId))
    if (musicIds.length > 0) {
      perDifficulty.set(difficulty, sumRemainingMusicRewards(musicIds, comboMastersOf(difficulty), claimed))
    }
  }

  // Score ranks are progressive, so their remainder comes from the per-song
  // model (ranks above each song's current rank) instead of the raw records.
  const scoreRank = scoreRankProgress.value?.summary.remaining ?? emptyMusicRewardTotals()
  const total = { ...scoreRank }
  for (const totals of perDifficulty.values()) {
    total.jewel += totals.jewel
    total.coin += totals.coin
    total.shard += totals.shard
  }

  return { total, perDifficulty, scoreRank }
})

function formatRewardTotals(totals: MusicRewardTotals): string {
  const parts: string[] = []
  if (totals.jewel > 0) {
    parts.push(`${t("musicProgress.rewards.jewel")} ${formatCompactNumber(totals.jewel, locale.value)}`)
  }
  if (totals.coin > 0) {
    parts.push(`${t("musicProgress.rewards.coin")} ${formatCompactNumber(totals.coin, locale.value)}`)
  }
  if (totals.shard > 0) {
    parts.push(`${t("musicProgress.rewards.shard")} ${formatCompactNumber(totals.shard, locale.value)}`)
  }
  return parts.join(" · ")
}

function rewardsText(totals: MusicRewardTotals | null | undefined): string | null {
  if (totals == null) {
    return null
  }

  return hasMusicRewardTotals(totals) ? formatRewardTotals(totals) : t("musicProgress.rewards.allClaimed")
}

const rewardTotalsText = computed(() => {
  const stats = rewardStats.value
  return stats == null ? null : t("musicProgress.rewardsRemaining", { list: rewardsText(stats.total) })
})

// --- Overview rows ---------------------------------------------------------------------

const overviewRows = computed<MusicProgressOverviewRow[]>(() => {
  const current = progress.value
  if (current == null) {
    return []
  }

  return MUSIC_DIFFICULTIES
    .map((difficulty) => current[difficulty])
    .filter((entry) => entry.summary.total > 0)
    .map((entry) => {
      const summary = entry.summary
      const totals = rewardStats.value?.perDifficulty.get(entry.difficulty) ?? null
      return {
        difficulty: entry.difficulty,
        label: difficultyLabel(entry.difficulty),
        color: MUSIC_DIFFICULTY_COLORS[entry.difficulty],
        total: summary.total,
        allPerfect: summary.allPerfect,
        fullCombo: summary.fullCombo,
        cleared: summary.cleared,
        segments: [
          { key: "allPerfect", count: summary.allPerfect, color: STATUS_COLORS.allPerfect },
          { key: "fullCombo", count: summary.fullCombo - summary.allPerfect, color: STATUS_COLORS.fullCombo },
          { key: "clear", count: summary.cleared - summary.fullCombo, color: STATUS_COLORS.clear },
          { key: "unplayed", count: summary.total - summary.cleared, color: STATUS_COLORS.unplayed },
        ].filter((segment) => segment.count > 0),
        rewardsText: rewardsText(totals),
        hasRemaining: totals != null && hasMusicRewardTotals(totals),
      }
    })
})

// --- Level rows of the active difficulty --------------------------------------------------

const activeComboMasters = computed(() => comboMastersOf(activeDifficulty.value))

function levelRemaining(row: MusicProgressLevelRowData): MusicRewardTotals | null {
  const claimed = claimedAchievements.value
  if (claimed == null || activeComboMasters.value.length === 0) {
    return null
  }

  return sumRemainingMusicRewards(row.songs.map((song) => song.musicId), activeComboMasters.value, claimed)
}

const filterActive = computed(() => songFilter.value !== "all")

const levelRows = computed(() => {
  const current = activeProgress.value
  if (current == null) {
    return []
  }

  return current.levels.map((row) => {
    const level = musicLevelLabel(row)
    const matching = filterMusicProgressSongs(row.songs, songFilter.value)
    const totals = levelRemaining(row)
    return {
      key: level ?? "unknown",
      row,
      label: level != null ? t("musicProgress.level", { level }) : t("musicProgress.levelUnknown"),
      matchCount: matching.length,
      songs: matching.map((song): MusicProgressSongView => ({
        musicId: song.musicId,
        title: song.title,
        jacketUrl: jacketUrl(song.assetbundleName),
        status: song.status,
      })),
      rewardsText: rewardsText(totals),
      hasRemaining: totals != null && hasMusicRewardTotals(totals),
    }
  })
})

const activeSummaryText = computed(() => {
  const summary = activeProgress.value?.summary
  return summary == null ? null : t("musicProgress.detailSummary", summary)
})

const allExpanded = computed(() =>
  levelRows.value.length > 0 && levelRows.value.every((entry) => expandedLevels.value.has(entry.key)),
)

function toggleLevel(key: string) {
  const next = new Set(expandedLevels.value)
  if (next.has(key)) {
    next.delete(key)
  } else {
    next.add(key)
  }
  expandedLevels.value = next
}

function toggleAllLevels() {
  expandedLevels.value = allExpanded.value ? new Set() : new Set(levelRows.value.map((entry) => entry.key))
}

watch(
  () => [activeDifficulty.value, selectedAccount.value?.key ?? null] as const,
  () => {
    expandedLevels.value = new Set()
  },
)

function setSongFilter(value: AcceptableValue | AcceptableValue[] | undefined) {
  if (typeof value === "string" && isMusicProgressSongFilter(value)) {
    songFilter.value = value
  }
}

function selectDifficulty(difficulty: MusicDifficulty) {
  if (isMusicDifficulty(difficulty)) {
    activeDifficulty.value = difficulty
  }
}

const legendItems = [
  { key: "allPerfect", color: STATUS_COLORS.allPerfect },
  { key: "fullCombo", color: STATUS_COLORS.fullCombo },
  { key: "clear", color: STATUS_COLORS.clear },
  { key: "unplayed", color: STATUS_COLORS.unplayed },
] as const

function jacketUrl(assetbundleName: string): string | null {
  if (!region.value) {
    return null
  }

  return resolveMusicJacketUrl(region.value, assetbundleName, settingsStore.currentAssetEndpoint)
}

function difficultyLabel(difficulty: MusicDifficulty): string {
  return t(`musicLibrary.difficulty.${difficulty}`)
}

// --- Page state ---------------------------------------------------------------------------

const showSkeleton = computed(
  () => progress.value == null
    && suite.status.value !== "error"
    && master.error.value == null
    && suite.status.value !== "idle",
)
const showDownloadProgress = computed(
  () => progress.value == null
    && suite.status.value !== "error"
    && master.error.value == null
    && master.regionState.value?.refreshing === true,
)

const uploadTimeLabel = useUploadTimeText(suite.uploadTime)

const { refreshing, refresh } = useSuiteRefresh([
  () => suite.reload("check-remote"),
  () => master.reload(),
])
</script>

<template>
  <div class="mx-auto flex w-full min-w-0 max-w-6xl flex-1 flex-col gap-4 py-4">
    <!-- Top-aligned like every other page: a short state (error, empty) must
    not float the title to the middle of the viewport. -->
    <PageHeader :title="t('musicProgress.title')" :description="t('musicProgress.description')">
      <template #actions>
        <div class="flex flex-col items-start gap-1.5 sm:items-end">
          <GameAccountSelect capability="suite" />
          <!-- The data time is local time: the zone tag says so, like the catalog pages. -->
          <div v-if="suite.status.value !== 'idle'" class="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
            <span v-if="uploadTimeLabel">{{ t("uploadedGameData.uploadedAt", { time: uploadTimeLabel }) }}</span>
            <CatalogTimeZoneHint v-if="uploadTimeLabel && selectedAccount" :region="selectedAccount.server" />
            <Button variant="ghost" size="sm" class="h-7 gap-1 px-2 text-xs text-muted-foreground" :disabled="showSkeleton || refreshing" @click="refresh">
              <LucideRefreshCw :class="['size-3.5', refreshing ? 'animate-spin' : '']" />
              {{ t("musicProgress.refresh") }}
            </Button>
          </div>
        </div>
      </template>
    </PageHeader>

    <!-- No account selected -->
    <Card v-if="suite.status.value === 'idle'">
      <CardContent class="py-12 text-center text-sm text-muted-foreground">
        {{ t("musicProgress.noAccount") }}
      </CardContent>
    </Card>

    <!-- Errors -->
    <Card v-else-if="suiteDataMissing">
      <CardContent class="py-10">
        <MissingGameDataNotice :granted="selectedAccount?.ownership === 'granted'" />
      </CardContent>
    </Card>

    <Card v-else-if="suite.status.value === 'error' || master.error.value">
      <CardContent>
        <LoadErrorState
          :description="errorMessage"
          :detail="errorDetail"
          :retry-label="t('musicProgress.retry')"
          :retrying="refreshing"
          @retry="refresh"
        />
      </CardContent>
    </Card>

    <p v-if="suite.status.value === 'ready' && !hasResults" class="rounded-md border border-dashed p-3 text-xs text-muted-foreground">
      {{ t("musicProgress.noResults") }}
    </p>

    <div v-if="showDownloadProgress" class="grid gap-2 rounded-md border bg-muted/20 p-3">
      <p class="text-xs text-muted-foreground">
        {{ t("musicProgress.downloading", { progress: Math.round(master.regionState.value?.progress ?? 0) }) }}
      </p>
      <Progress :model-value="master.regionState.value?.progress ?? 0" />
    </div>

    <template v-if="progress">
      <!-- Side by side on wide screens: every difficulty at a glance on the
           left (the rows are also the difficulty switch, and stay in view
           while the right side scrolls), the chosen difficulty by level on
           the right. -->
      <div class="grid gap-4 lg:grid-cols-[21rem_minmax(0,1fr)] lg:items-start">
        <div class="flex min-w-0 flex-col gap-4 lg:sticky lg:top-16">
          <MusicProgressOverview
            :rows="overviewRows"
            :active="activeDifficulty"
            :totals-text="rewardTotalsText"
            :score-rank-text="rewardStats ? rewardsText(rewardStats.scoreRank) : null"
            :score-rank-has-remaining="rewardStats != null && hasMusicRewardTotals(rewardStats.scoreRank)"
            :totals-hint="rewardsAvailable ? t('musicProgress.rewards.hint') : null"
            :hint="!rewardsAvailable && claimedAchievements == null ? t('musicProgress.rewards.unavailable') : null"
            @select="selectDifficulty"
          />
        </div>

        <div class="flex min-w-0 flex-col gap-4">
          <!-- Level breakdown of the selected difficulty -->
          <Card v-if="activeProgress" class="gap-3" data-testid="music-progress-detail">
            <CardHeader class="pb-2">
              <CardTitle class="flex flex-wrap items-center gap-x-3 gap-y-1 text-base">
                <span :class="[resolveMusicDifficultyChipClass(activeDifficulty), 'w-16 px-1 py-1']">
                  {{ difficultyLabel(activeDifficulty) }}
                </span>
                <span>{{ t("musicProgress.levelsTitle") }}</span>
                <span v-if="activeSummaryText" class="text-xs font-normal tabular-nums text-muted-foreground">{{ activeSummaryText }}</span>
                <Button
                  v-if="levelRows.length > 1"
                  variant="ghost"
                  size="sm"
                  class="ml-auto h-7 gap-1 px-2 text-xs font-normal text-muted-foreground"
                  @click="toggleAllLevels"
                >
                  <LucideChevronsDownUp v-if="allExpanded" class="size-3.5" />
                  <LucideChevronsUpDown v-else class="size-3.5" />
                  {{ allExpanded ? t("musicProgress.sections.collapseAll") : t("musicProgress.sections.expandAll") }}
                </Button>
              </CardTitle>
              <div class="mt-2 flex flex-wrap items-center gap-x-6 gap-y-2">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="mr-1 text-xs font-medium text-muted-foreground">{{ t("musicProgress.songFilter.label") }}</span>
                  <ToggleGroup type="single" variant="segment" size="sm" :model-value="songFilter" :aria-label="t('musicProgress.songFilter.label')" @update:model-value="setSongFilter">
                    <ToggleGroupItem v-for="option in MUSIC_PROGRESS_SONG_FILTERS" :key="option" :value="option">
                      {{ t(`musicProgress.songFilter.${option}`) }}
                    </ToggleGroupItem>
                  </ToggleGroup>
                </div>
                <span class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span v-for="item in legendItems" :key="item.key" class="inline-flex items-center gap-1.5">
                    <span class="size-2.5 rounded-full" :style="{ backgroundColor: item.color }" />
                    {{ t(`musicProgress.legend.${item.key}`) }}
                  </span>
                </span>
              </div>
            </CardHeader>
            <CardContent>
              <div v-if="levelRows.length === 0" class="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
                {{ t("musicProgress.noSongs") }}
              </div>
              <!-- One bordered list, a line per level: the bars and the four counts line up down the page. -->
              <div v-else class="divide-y divide-border/60 overflow-hidden rounded-xl border" data-testid="music-progress-levels">
                <MusicProgressLevelRow
                  v-for="entry in levelRows"
                  :key="entry.key"
                  :row="entry.row"
                  :label="entry.label"
                  :color="activeColor"
                  :expanded="expandedLevels.has(entry.key)"
                  :songs="entry.songs"
                  :match-count="entry.matchCount"
                  :filter-active="filterActive"
                  :rewards-text="entry.rewardsText"
                  :has-remaining="entry.hasRemaining"
                  @toggle="toggleLevel(entry.key)"
                />
              </div>
            </CardContent>
          </Card>

          <!-- Which score ranks each song reached and what is left to get -->
          <MusicProgressScoreRankCard
            v-if="scoreRankProgress"
            :rows="scoreRankRows"
            :counts="scoreRankCounts"
            :summary-text="scoreRankSummaryText"
            :reset-key="scoreRankResetKey"
          />
        </div>
      </div>
    </template>

    <div v-else-if="showSkeleton" class="space-y-3">
      <p v-if="!showDownloadProgress" class="rounded-md border bg-muted/20 p-3 text-xs text-muted-foreground">
        {{ t("musicProgress.loading") }}
      </p>
      <div class="grid gap-4 lg:grid-cols-[21rem_minmax(0,1fr)] lg:items-start">
        <Skeleton class="h-80 w-full rounded-xl" />
        <Skeleton class="h-96 w-full rounded-xl" />
      </div>
    </div>
  </div>
</template>
