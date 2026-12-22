<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue"
import { useI18n } from "vue-i18n"
import { LucideLoaderCircle, LucideRefreshCcw } from "lucide-vue-next"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { describeErrorCause } from "@/lib/error-utils"
import { resolvePjsk3dRuntimeBaseUrl, resolvePjsk3dRuntimeFallbackBaseUrl } from "@/shared/sekai/data-sources"
import { shouldRetryAssetOnFallback } from "@/shared/sekai/asset-fallback"
import type { SekaiRegion } from "@/types"
import type { SekaiAssetEndpointPreference } from "@/shared/sekai/types"
import type { Haruki3DKernel } from "../vendor/haruki-3d-engine/haruki-3d-engine.js"
import { KernelOwner } from "../lib/kernel-owner"

export type CostumeViewerRecipe = {
  characterId: number
  unit: string
  bodyCostume3dId: number
  headCostume3dId: number
  hairCostume3dId: number
}

const props = withDefaults(defineProps<{
  region: SekaiRegion
  preference: SekaiAssetEndpointPreference
  recipe: CostumeViewerRecipe | null
  /** Sizing lives with the caller; the default keeps the card-detail embed as it was. */
  class?: string
  /**
   * Zoom with the mouse wheel. Off for viewers embedded in a scrolling page,
   * where a wheel-capturing canvas would hijack the scroll; pinch, drag and
   * the exposed `zoomBy` keep working.
   */
  wheelZoom?: boolean
}>(), {
  class: "aspect-[7/5]",
  wheelZoom: true,
})

const { t } = useI18n()

const stageRef = ref<HTMLDivElement | null>(null)
const hostRef = ref<HTMLDivElement | null>(null)
const status = ref<"idle" | "loading" | "ready" | "error">("idle")
const errorMessage = ref<string | null>(null)

const primaryBaseUrl = computed(() => resolvePjsk3dRuntimeBaseUrl(props.region, props.preference))
const fallbackBaseUrl = computed(() => resolvePjsk3dRuntimeFallbackBaseUrl(props.region, props.preference))
// After the chosen host fails a load (network, timeout, 5xx), this viewer
// loads from the fallback host until the region or the asset route changes.
const onFallback = ref(false)
watch(primaryBaseUrl, () => {
  onFallback.value = false
}, { flush: "sync" })
const assetBaseUrl = computed(() => (onFallback.value && fallbackBaseUrl.value) || primaryBaseUrl.value)

let resizeObserver: ResizeObserver | null = null
let loadGeneration = 0

const owner = new KernelOwner({
  loadEngine: async () => {
    // The engine bundle (~450 kB + wasm) is loaded on demand.
    const engine = await import("../vendor/haruki-3d-engine/haruki-3d-engine.js")
    return (canvas, assetBaseUrl) => {
      const kernel = engine.createHaruki3DKernel({ canvas, assetBaseUrl })
      applySize(kernel)
      return kernel
    }
  },
  addCanvas: () => {
    const canvas = document.createElement("canvas")
    canvas.className = "block size-full"
    // The browser took the graphics memory back (a phone in the background): start over.
    canvas.addEventListener("webglcontextrestored", () => {
      if (!canvas.isConnected) {
        return
      }
      owner.release()
      void loadRecipe()
    })
    stageRef.value?.append(canvas)
    return canvas
  },
})

function applySize(kernel = owner.kernel) {
  const host = hostRef.value
  if (host != null && kernel != null) {
    const { width, height } = host.getBoundingClientRect()
    if (width > 0 && height > 0) {
      // The engine multiplies by min(devicePixelRatio, 2). Supersample on
      // low-DPR displays so the backing store always ends up ~2x the CSS
      // size — at 1x the world-space toon outlines alias into heavy edges
      // (the capture service renders at scale 2 for the same reason).
      const superSample = Math.max(1, Math.min(2, 2 / (window.devicePixelRatio || 1)))
      kernel.resize(width * superSample, height * superSample)
    }
  }
}

async function loadRecipe() {
  const recipe = props.recipe
  const generation = ++loadGeneration
  if (recipe == null) {
    owner.kernel?.pause()
    status.value = "idle"
    return
  }

  status.value = "loading"
  errorMessage.value = null
  try {
    const activeKernel = await owner.acquire(assetBaseUrl.value)
    if (activeKernel == null || generation !== loadGeneration) {
      return
    }

    await activeKernel.load({
      roleId: `${recipe.characterId}:${recipe.unit}`,
      bodyCostume3dId: recipe.bodyCostume3dId,
      headCostume3dId: recipe.headCostume3dId,
      hairCostume3dId: recipe.hairCostume3dId,
      headOptionalCostume3dId: null,
    })
    if (generation !== loadGeneration) {
      return
    }

    // Loading resets CameraRoot; restore the user's view without moving the model.
    applyView(activeKernel)
    activeKernel.play()
    status.value = "ready"
  } catch (loadError) {
    if (generation !== loadGeneration) {
      return
    }
    if (!onFallback.value && fallbackBaseUrl.value && shouldRetryAssetOnFallback(loadError)) {
      console.warn("3D load failed, retrying on the fallback host", loadError)
      onFallback.value = true // assetBaseUrl changes and the watcher below reloads
      return
    }
    errorMessage.value = describeErrorCause(loadError)
    status.value = "error"
  }
}

// --- View: drag to orbit / pan, wheel or pinch to zoom -----------------------
// Mirrors the game's CostumeShop: every gesture moves CameraRoot, never the
// character, so authored spring chains do not pick up false inertia.

const ZOOM_MIN = 0.5
const ZOOM_MAX = 3
const HEIGHT_MIN = -0.5
const HEIGHT_MAX = 0.8

let yawDegrees = 0
let zoom = 1
let heightOffset = 0

function applyView(target: Haruki3DKernel | null = owner.kernel) {
  if (target == null) {
    return
  }
  target.setViewYawDegrees(yawDegrees)
  target.setViewZoom(zoom)
  target.setViewHeightOffset(heightOffset)
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

/** Multiply the zoom by `factor` (>1 moves closer). */
function zoomBy(factor: number) {
  zoom = clamp(zoom * factor, ZOOM_MIN, ZOOM_MAX)
  owner.kernel?.setViewZoom(zoom)
}

function panBy(metres: number) {
  heightOffset = clamp(heightOffset + metres, HEIGHT_MIN, HEIGHT_MAX)
  owner.kernel?.setViewHeightOffset(heightOffset)
}

const activePointers = new Map<number, { x: number; y: number }>()
let pinchDistance: number | null = null

function pointerDistance() {
  const [a, b] = [...activePointers.values()]
  return a != null && b != null ? Math.hypot(b.x - a.x, b.y - a.y) : null
}

function handlePointerDown(event: PointerEvent) {
  if (status.value !== "ready" || owner.kernel == null) {
    return
  }
  activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
  pinchDistance = pointerDistance()
  ;(event.currentTarget as HTMLElement | null)?.setPointerCapture?.(event.pointerId)
}

function handlePointerMove(event: PointerEvent) {
  const previous = activePointers.get(event.pointerId)
  const kernel = owner.kernel
  if (previous == null || kernel == null) {
    return
  }
  activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY })

  if (activePointers.size >= 2) {
    // Pinch: the change in finger distance scales the zoom.
    const distance = pointerDistance()
    if (distance != null && pinchDistance != null && pinchDistance > 0) {
      zoomBy(distance / pinchDistance)
    }
    pinchDistance = distance
    return
  }

  const deltaX = event.clientX - previous.x
  const deltaY = event.clientY - previous.y
  if (deltaX !== 0) {
    yawDegrees = (yawDegrees - deltaX * 0.33) % 360
    kernel.setViewYawDegrees(yawDegrees)
  }
  if (deltaY !== 0) {
    // The scene follows the finger: dragging down lifts the camera.
    const host = hostRef.value
    const metresPerPixel = host != null && host.clientHeight > 0 ? 1.6 / host.clientHeight / zoom : 0.003
    panBy(deltaY * metresPerPixel)
  }
}

function handlePointerUp(event: PointerEvent) {
  activePointers.delete(event.pointerId)
  pinchDistance = pointerDistance()
}

function handleWheel(event: WheelEvent) {
  if (!props.wheelZoom || status.value !== "ready" || owner.kernel == null) {
    return
  }
  event.preventDefault()
  // Trackpads report small pixel deltas, mice ~100 per notch; normalise to a
  // smooth exponential so both feel alike.
  const delta = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * 16 : event.deltaY
  zoomBy(Math.exp(-delta * 0.002))
}

/** Turn the view by `degrees` (the character stays put; the camera orbits). */
function rotateBy(degrees: number) {
  yawDegrees = (yawDegrees + degrees) % 360
  owner.kernel?.setViewYawDegrees(yawDegrees)
}

function resetView() {
  yawDegrees = 0
  zoom = 1
  heightOffset = 0
  applyView()
}

defineExpose({ rotateBy, zoomBy, resetView })

function handleVisibilityChange() {
  const kernel = owner.kernel
  if (kernel == null || status.value !== "ready") {
    return
  }
  if (document.hidden) {
    kernel.pause()
  } else {
    kernel.play()
  }
}

watch([() => props.recipe, assetBaseUrl], () => {
  void loadRecipe()
})

onMounted(() => {
  if (hostRef.value != null) {
    resizeObserver = new ResizeObserver(() => applySize())
    resizeObserver.observe(hostRef.value)
  }
  document.addEventListener("visibilitychange", handleVisibilityChange)
  void loadRecipe()
})

onBeforeUnmount(() => {
  loadGeneration += 1
  document.removeEventListener("visibilitychange", handleVisibilityChange)
  resizeObserver?.disconnect()
  owner.dispose()
})
</script>

<template>
  <div ref="hostRef" :class="cn('relative w-full overflow-hidden rounded-md border bg-[#1c1e2c]', props.class)">
    <div
      ref="stageRef"
      class="size-full touch-none cursor-grab active:cursor-grabbing"
      @pointerdown="handlePointerDown"
      @pointermove="handlePointerMove"
      @pointerup="handlePointerUp"
      @pointercancel="handlePointerUp"
      @wheel="handleWheel"
    />
    <div
      v-if="status === 'loading'"
      class="absolute inset-0 flex items-center justify-center bg-black/30"
    >
      <LucideLoaderCircle class="size-8 animate-spin text-white/80" />
    </div>
    <div
      v-else-if="status === 'error'"
      class="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/50 p-4 text-center"
    >
      <p class="text-sm text-white/90">{{ t("costumes.viewer.loadError") }}</p>
      <p v-if="errorMessage" class="max-w-full truncate font-mono text-xs text-white/60" :title="errorMessage">
        {{ errorMessage }}
      </p>
      <Button variant="secondary" size="sm" @click="loadRecipe">
        <LucideRefreshCcw class="mr-1 size-4" /> {{ t("costumes.viewer.retry") }}
      </Button>
    </div>
    <div
      v-else-if="status === 'idle'"
      class="absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-white/60"
    >
      {{ t("costumes.viewer.idle") }}
    </div>
  </div>
</template>
