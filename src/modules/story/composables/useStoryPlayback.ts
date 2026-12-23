import { computed, onScopeDispose, ref, shallowRef, watch, type Ref } from "vue"
import type { SekaiRegion } from "@/types"
import { describeError } from "@/lib/error-utils"
import { getStoryTranslation } from "@/modules/story/api/story"
import { scenarioPathsIn, type StoryCatalog, type StoryEpisode } from "@/modules/story/lib/story-catalog"
import { storyStartIndex } from "@/modules/story/lib/story-resume"
import { ScenarioCache, fetchScenarioJson, fetchStoryAssetIndex } from "@/modules/story/lib/story-fetch"
import {
  STORY_LANG_REGIONS,
  STORY_TEXT_LANGS,
  applyRegionText,
  applyTranslation,
  isPlaceholderText,
  storyFontScript,
  type StoryTextLang,
} from "@/modules/story/lib/story-text"
import { shouldRetryAssetOnFallback } from "@/shared/sekai/asset-fallback"
import type { ScenarioSceneData } from "pjsk-scenario-player"
import type { StoryAssetIndex } from "@/modules/story/engine/urls"
import type { StoryRuntime } from "@/modules/story/engine/story-runtime"

export type StoryPlaybackState =
  | { phase: "idle" }
  | { phase: "loading"; sid: string }
  | {
      phase: "playing"
      sid: string
      lang: StoryTextLang
      episode: StoryEpisode
      /** a language wanted before `lang` whose text could not be downloaded */
      failedLang: StoryTextLang | null
    }
  | {
      phase: "error"
      sid: string
      /** `catalog`: the story list itself could not be loaded; `failed`: this episode's files */
      reason: "notFound" | "unreleased" | "missing" | "catalog" | "failed"
      /** what went wrong, in the user's language (failed) */
      message?: string
      /** the raw error text for support (failed) */
      detail?: string
    }

export type StoryPlaybackOptions = {
  /** Selected scenario id (null = nothing picked). */
  sid: Ref<string | null>
  /** JP catalog (paths); null while loading. */
  catalog: Ref<StoryCatalog | null>
  /** The catalog failed to load (its message); a pick cannot be resolved then. */
  catalogError: Ref<string | null>
  /** Languages to try in order. */
  langChain: Ref<StoryTextLang[]>
  /** "<asset host>" without the region suffix. */
  assetRoot: Ref<string>
  /** The host to retry on when `assetRoot` fails (network, timeout, 5xx); null for none. */
  fallbackRoot: Ref<string | null>
  /** Snippet to continue the next episode from (consumed by the next load). */
  resumeAt: Ref<number | null>
  /** Fallback wording when an episode's load fails for no translatable reason. */
  failedMessage: () => string
}

/**
 * Feeds the runtime: on every pick (or language change) it loads the JP
 * scenario, puts the first available text language on it and starts the
 * episode. The first episode of a visit waits for a click unless the browser
 * already allows sound; later picks come from a click and play right away.
 */
export function useStoryPlayback(options: StoryPlaybackOptions) {
  const runtime = shallowRef<StoryRuntime | null>(null)
  const state = ref<StoryPlaybackState>({ phase: "idle" })
  /** The AI translation of the current episode is still being made. */
  const aiPending = ref(false)
  /** The AI translation could not be fetched for the current episode (JP shown instead). */
  const aiFailed = ref(false)
  /** Text languages the current episode has, in selector order. */
  const available = ref<StoryTextLang[]>([])
  const scenarios = new ScenarioCache<ScenarioSceneData>()
  let index: Promise<StoryAssetIndex> | null = null
  let seq = 0
  let interacted = false
  // The line the episode is at: another language loads it again from there.
  let reached: { sid: string; index: number } | null = null

  // When the chosen host fails the asset index, the session plays from the
  // fallback host until the asset route changes.
  const onFallback = ref(false)
  watch([options.assetRoot, options.fallbackRoot], () => {
    onFallback.value = false
  })
  const usableFallback = computed(() => {
    const fallback = options.fallbackRoot.value
    return fallback && fallback !== options.assetRoot.value ? fallback : null
  })
  /** The host this session plays from. */
  const activeRoot = computed(() => (onFallback.value && usableFallback.value) || options.assetRoot.value)
  /** The host to retry on from `activeRoot`; null once the session is on the fallback. */
  const activeFallback = computed(() => (activeRoot.value === usableFallback.value ? null : usableFallback.value))

  const loadIndex = () => {
    const root = activeRoot.value
    const fallback = activeFallback.value
    index ??= fetchStoryAssetIndex(`${root}/jp-assets`, Date.now(), fallback && `${fallback}/jp-assets`)
      .then((result) => {
        if (fallback && result.jpRoot === `${fallback}/jp-assets` && options.assetRoot.value === root) {
          onFallback.value = true
        }
        return result.index
      })
      .catch((error: unknown) => {
        index = null
        throw error
      })
    return index
  }

  // Keyed by host too: a scenario missing on the chosen host is fetched again
  // once the index moved the session to the fallback host.
  const scenarioOf = (region: SekaiRegion, episode: StoryEpisode) => {
    const root = activeRoot.value
    return scenarios.get(`${root}|${region}:${episode.sid}`, async () => {
      const scn = await fetchScenarioJson<ScenarioSceneData>(root, region, scenarioPathsIn(region, episode), undefined, activeFallback.value)
      // The player looks for voices under this id, and their folder has the episode's: some files carry another one.
      return scn && { ...scn, ScenarioId: episode.sid }
    })
  }

  /**
   * Every text language this episode has: JP, each region whose file holds
   * real (aligned, non-placeholder) text, and the AI translation only when
   * there is no official Simplified Chinese. Fetched in parallel and cached.
   * `failed` holds the languages whose file could not be downloaded.
   */
  async function textsFor(jp: ScenarioSceneData, episode: StoryEpisode) {
    const texts = new Map<StoryTextLang, ScenarioSceneData>([["ja", jp]])
    const failed = new Set<StoryTextLang>()
    const wanted = options.langChain.value.slice(0, options.langChain.value.indexOf("ja"))
    await Promise.all(STORY_TEXT_LANGS.map(async (lang) => {
      const region = STORY_LANG_REGIONS[lang]
      if (!region || region === "jp") return
      try {
        // A wanted language gets a second try where no fallback host gave it one.
        const again = wanted.includes(lang) && !activeFallback.value
        const other = await scenarioOf(region, episode)
          .catch((error: unknown) => {
            if (!again || !shouldRetryAssetOnFallback(error)) throw error
            return scenarioOf(region, episode)
          })
        const scn = other && !isPlaceholderText(other) ? applyRegionText(jp, other) : null
        if (scn) texts.set(lang, scn)
      } catch (error) {
        console.warn("story text unavailable", lang, error)
        failed.add(lang)
      }
    }))
    aiPending.value = false
    aiFailed.value = false
    if (!texts.has("zh-Hans")) {
      try {
        const result = await getStoryTranslation(episode.sid)
        aiPending.value = result.status === "pending"
        const scn = result.status === "done" ? applyTranslation(jp, result.translation) : null
        if (scn) texts.set("zh-Hans-ai", scn)
      } catch (error) {
        console.warn("story AI translation unavailable", error)
        aiFailed.value = true
      }
    }
    return { texts, failed }
  }

  async function play(sid: string | null) {
    const rt = runtime.value
    const catalog = options.catalog.value
    const mine = ++seq
    if (!rt) return
    if (!sid) {
      reached = null
      available.value = []
      state.value = { phase: "idle" }
      rt.showPick()
      return
    }
    if (!catalog) {
      if (options.catalogError.value) {
        state.value = { phase: "error", sid, reason: "catalog" }
        return
      }
      state.value = { phase: "loading", sid }
      rt.showLoading()
      return // played once the catalog arrives
    }
    const hit = catalog.bySid.get(sid)
    if (!hit) {
      state.value = { phase: "error", sid, reason: catalog.unreleased?.has(sid) ? "unreleased" : "notFound" }
      return
    }
    const startAt = storyStartIndex(sid, options.resumeAt.value, reached)
    options.resumeAt.value = null
    reached = { sid, index: startAt }
    state.value = { phase: "loading", sid }
    rt.beginLoad(sid)
    try {
      const scenarioRoot = activeRoot.value
      const [idx, first] = await Promise.all([loadIndex(), scenarioOf("jp", hit.episode)])
      let jp = first
      // the index may have moved the session to the fallback host meanwhile
      if (!jp && activeRoot.value !== scenarioRoot) jp = await scenarioOf("jp", hit.episode)
      if (mine !== seq) return
      if (!jp) {
        state.value = { phase: "error", sid, reason: "missing" }
        return
      }
      const { texts, failed } = await textsFor(jp, hit.episode)
      if (mine !== seq) return
      available.value = STORY_TEXT_LANGS.filter((l) => texts.has(l))
      const chain = options.langChain.value
      const lang = chain.find((l) => texts.has(l)) ?? "ja"
      const failedLang = chain.slice(0, chain.indexOf(lang)).find((l) => failed.has(l)) ?? null
      const scn = texts.get(lang) ?? jp
      rt.setScript(storyFontScript(lang))
      state.value = { phase: "playing", sid, lang, episode: hit.episode, failedLang }
      const { canAutoplay } = await import("@/modules/story/engine/story-runtime")
      const autoplay = interacted || (await canAutoplay())
      if (mine !== seq) return
      const context = { index: idx, kind: hit.episode.kind, eventBundle: hit.episode.bundle, character2ds: catalog.character2ds, units: catalog.units }
      await rt.load(sid, scn, context, autoplay, startAt)
    } catch (error) {
      if (mine !== seq) return
      const described = describeError(error, options.failedMessage())
      state.value = {
        phase: "error",
        sid,
        reason: "failed",
        message: described.message,
        detail: described.detail,
      }
    }
  }

  /** The runtime started snippet `index` of `sid`. */
  function markProgress(sid: string, index: number) {
    if (sid === options.sid.value) reached = { sid, index }
  }

  /** The user picked in the page: that click allows sound from now on. */
  function markInteracted() {
    interacted = true
  }

  watch(
    [runtime, options.sid, () => options.catalog.value != null, () => options.catalogError.value, options.langChain],
    () => void play(options.sid.value),
  )
  // The page is left while an episode loads: nothing goes on into the runtime.
  onScopeDispose(() => {
    seq++
  })

  return {
    runtime,
    state,
    aiPending,
    aiFailed,
    available,
    activeRoot,
    activeFallback,
    markProgress,
    markInteracted,
    replay: () => play(options.sid.value),
  }
}
