<script setup lang="ts">
import { ref, watch } from "vue"
import { useI18n } from "vue-i18n"
import { Loader2 } from "lucide-vue-next"
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import type { InheritCaptchaStatus } from "@/modules/tools/lib/inherit-captcha"

const props = defineProps<{
  open: boolean
  status: InheritCaptchaStatus
  /** base64 JPEG of the latest challenge frame. */
  frame: string
}>()

const emit = defineEmits<{
  (event: "update:open", value: boolean): void
  (event: "click", x: number, y: number): void
}>()

const { t } = useI18n()
const canvas = ref<HTMLCanvasElement | null>(null)
// The headless viewport the frames are captured at; updated from each frame.
let frameW = 440
let frameH = 820

watch(
  () => props.frame,
  (data) => {
    if (!data) return
    const img = new Image()
    img.onload = () => {
      const c = canvas.value
      if (!c) return
      frameW = img.naturalWidth || frameW
      frameH = img.naturalHeight || frameH
      if (c.width !== frameW || c.height !== frameH) {
        c.width = frameW
        c.height = frameH
      }
      // Drawing over the kept canvas avoids the flicker of swapping <img src>.
      c.getContext("2d")?.drawImage(img, 0, 0)
    }
    img.src = "data:image/jpeg;base64," + data
  },
)

function onCanvasClick(event: MouseEvent) {
  const c = canvas.value
  if (!c) return
  const rect = c.getBoundingClientRect()
  if (rect.width === 0 || rect.height === 0) return
  const x = Math.round(((event.clientX - rect.left) * frameW) / rect.width)
  const y = Math.round(((event.clientY - rect.top) * frameH) / rect.height)
  emit("click", x, y)
}

function onOpenChange(value: boolean) {
  if (!value) emit("update:open", false)
}
</script>

<template>
  <Dialog :open="open" @update:open="onOpenChange">
    <DialogContent data-testid="inherit-captcha-dialog" class="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>{{ t("tools.uploadData.inheritTab.captcha.title") }}</DialogTitle>
        <DialogDescription>{{ t("tools.uploadData.inheritTab.captcha.description") }}</DialogDescription>
      </DialogHeader>
      <DialogBody>
        <div class="relative w-full overflow-hidden rounded-md border bg-muted/30" style="aspect-ratio: 440 / 820">
          <canvas
            ref="canvas"
            data-testid="inherit-captcha-canvas"
            class="block h-full w-full cursor-crosshair touch-none select-none"
            @click="onCanvasClick"
          />
          <div
            v-if="status === 'connecting' || (status === 'solving' && !frame)"
            class="absolute inset-0 grid place-items-center gap-2 text-sm text-muted-foreground"
          >
            <Loader2 class="h-5 w-5 animate-spin" />
            {{ t("tools.uploadData.inheritTab.captcha.connecting") }}
          </div>
        </div>
        <p v-if="status === 'busy'" class="mt-2 text-sm text-destructive" data-testid="inherit-captcha-busy">
          {{ t("tools.uploadData.inheritTab.captcha.busy") }}
        </p>
        <p v-else-if="status === 'error'" class="mt-2 text-sm text-destructive" data-testid="inherit-captcha-error">
          {{ t("tools.uploadData.inheritTab.captcha.error") }}
        </p>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" @click="onOpenChange(false)">{{ t("tools.uploadData.inheritTab.captcha.close") }}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
