<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from "vue"
import { useI18n } from "vue-i18n"
import { CircleCheck, Loader2, LucideAlertTriangle, RefreshCw } from "lucide-vue-next"
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import {
  INHERIT_CAPTCHA_DEFAULT_SIZE,
  inheritCaptchaClickPoint,
  type InheritCaptchaErrorReason,
  type InheritCaptchaFrame,
  type InheritCaptchaStatus,
} from "@/modules/tools/lib/inherit-captcha"

const props = defineProps<{
  open: boolean
  status: InheritCaptchaStatus
  errorReason: InheritCaptchaErrorReason | null
  /** The newest frame of the challenge, null before the first one. */
  frame: InheritCaptchaFrame | null
}>()

const emit = defineEmits<{
  (event: "update:open", value: boolean): void
  (event: "click", x: number, y: number): void
  (event: "retry"): void
}>()

const { t } = useI18n()
const canvas = useTemplateRef<HTMLCanvasElement>("canvas")

// The size the challenge is laid out at: the last frame's, so the box does
// not jump back while a new session connects.
const size = ref<{ width: number; height: number }>({ ...INHERIT_CAPTCHA_DEFAULT_SIZE })
// Frames decode asynchronously; only the newest one may be drawn.
let latest = 0

function draw(frame: InheritCaptchaFrame) {
  const turn = ++latest
  const image = new Image()
  image.onload = () => {
    if (turn !== latest) return
    const target = canvas.value
    if (!target) return
    const width = frame.width || image.naturalWidth
    const height = frame.height || image.naturalHeight
    if (!width || !height) return
    if (size.value.width !== width || size.value.height !== height) size.value = { width, height }
    if (target.width !== width || target.height !== height) {
      target.width = width
      target.height = height
    }
    // Painting over the kept canvas avoids the flicker of swapping an <img>.
    target.getContext("2d")?.drawImage(image, 0, 0, width, height)
  }
  image.src = "data:image/jpeg;base64," + frame.data
}

watch(() => props.frame, (frame) => {
  if (!frame) {
    latest++
    return
  }
  if (frame.width && frame.height && (size.value.width !== frame.width || size.value.height !== frame.height)) {
    size.value = { width: frame.width, height: frame.height }
  }
  draw(frame)
})
// The canvas is mounted with the dialog, after the first frame may have come.
watch(canvas, (target) => {
  if (target && props.frame) draw(props.frame)
})

// As wide as the dialog allows, but never taller than most of the screen.
const stageStyle = computed(() => ({
  aspectRatio: `${size.value.width} / ${size.value.height}`,
  width: `min(100%, calc(62dvh * ${size.value.width} / ${size.value.height}))`,
}))

const showChallenge = computed(() => props.status === "solving" && props.frame !== null)
const errorMessage = computed(() => {
  const key = {
    unavailable: "error",
    timeout: "timeout",
    verification_lost: "verificationLost",
  }[props.errorReason ?? "unavailable"]
  return t(`tools.uploadData.inheritTab.captcha.${key}`)
})

// The click travels to a browser on the server and the answer comes back as a
// new frame; a mark where the pointer was says it was taken meanwhile.
const marks = ref<{ id: number; left: string; top: string }[]>([])
let nextMark = 0

function onCanvasClick(event: MouseEvent) {
  const target = canvas.value
  if (!target || !showChallenge.value) return
  const point = inheritCaptchaClickPoint(event.clientX, event.clientY, target.getBoundingClientRect(), size.value)
  if (!point) return
  emit("click", point.x, point.y)
  const id = nextMark++
  marks.value = [...marks.value, {
    id,
    left: `${(point.x / size.value.width) * 100}%`,
    top: `${(point.y / size.value.height) * 100}%`,
  }]
  setTimeout(() => {
    marks.value = marks.value.filter((mark) => mark.id !== id)
  }, 500)
}

function onOpenChange(value: boolean) {
  if (!value) emit("update:open", false)
}
</script>

<template>
  <Dialog :open="open" @update:open="onOpenChange">
    <!-- A stray click beside the challenge must not throw the session away. -->
    <DialogContent size="sm" @interact-outside.prevent>
      <DialogHeader>
        <DialogTitle>{{ t("tools.uploadData.inheritTab.captcha.title") }}</DialogTitle>
        <DialogDescription>{{ t("tools.uploadData.inheritTab.captcha.description") }}</DialogDescription>
      </DialogHeader>
      <DialogBody data-testid="inherit-captcha-dialog" :data-status="status">
        <div class="relative mx-auto overflow-hidden rounded-md border bg-white" :style="stageStyle">
          <canvas
            ref="canvas"
            role="img"
            :aria-label="t('tools.uploadData.inheritTab.captcha.canvasLabel')"
            data-testid="inherit-captcha-canvas"
            :data-frame-width="size.width"
            :data-frame-height="size.height"
            class="block size-full cursor-pointer touch-manipulation select-none"
            @click="onCanvasClick"
          />
          <span
            v-for="mark in marks"
            :key="mark.id"
            aria-hidden="true"
            class="pointer-events-none absolute size-7 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full border-2 border-sky-500"
            :style="{ left: mark.left, top: mark.top }"
          />
          <div
            v-if="!showChallenge"
            class="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/95 p-6 text-center text-sm text-muted-foreground"
            role="status"
            aria-live="polite"
            data-testid="inherit-captcha-state"
          >
            <template v-if="status === 'solved'">
              <CircleCheck class="size-8 text-emerald-600 dark:text-emerald-400" />
              <p>{{ t("tools.uploadData.inheritTab.captcha.solved") }}</p>
            </template>
            <template v-else-if="status === 'error'">
              <LucideAlertTriangle class="size-8 text-amber-600 dark:text-amber-400" />
              <p>{{ errorMessage }}</p>
              <Button type="button" size="sm" data-testid="inherit-captcha-retry" @click="emit('retry')">
                <RefreshCw class="size-4" />
                {{ t("tools.uploadData.inheritTab.captcha.retry") }}
              </Button>
            </template>
            <template v-else>
              <Loader2 class="size-6 animate-spin" />
              <p>{{ t(`tools.uploadData.inheritTab.captcha.${status === "busy" ? "busy" : "connecting"}`) }}</p>
            </template>
          </div>
        </div>
        <p class="mt-2 text-center text-xs text-muted-foreground">{{ t("tools.uploadData.inheritTab.captcha.hint") }}</p>
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="outline" @click="onOpenChange(false)">{{ t("tools.uploadData.inheritTab.captcha.close") }}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
