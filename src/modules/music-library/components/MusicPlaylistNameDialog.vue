<script setup lang="ts">
/** Names a playlist: a new one, or one being renamed. The dialog runs `submit` and closes when it resolves. */
import { computed, ref, watch } from "vue"
import { useI18n } from "vue-i18n"
import { LoaderCircle } from "lucide-vue-next"
import { Button } from "@/components/ui/button"
import { Dialog, DialogBody, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import FieldError from "@/shared/components/FieldError.vue"
import { describeError, shouldReportError } from "@/lib/error-utils"
import { PLAYLIST_NAME_MAX_LENGTH, validatePlaylistName } from "@/modules/music-library/lib/playlists"

const props = withDefaults(defineProps<{
  title: string
  submitLabel: string
  initialName?: string
  submit: (name: string) => Promise<unknown>
}>(), {
  initialName: "",
})

const open = defineModel<boolean>("open", { required: true })

const INPUT_ID = "music-playlist-name"
const ERROR_ID = "music-playlist-name-error"

const { t } = useI18n()
const name = ref("")
const pending = ref(false)
const failure = ref<string | null>(null)
const touched = ref(false)

const problem = computed(() => {
  const found = validatePlaylistName(name.value)
  return found ? t(`musicPlaylists.name.${found}`, { max: PLAYLIST_NAME_MAX_LENGTH }) : null
})
const message = computed(() => failure.value ?? (touched.value ? problem.value : null))

watch(open, (value) => {
  if (value) {
    name.value = props.initialName
    pending.value = false
    failure.value = null
    touched.value = false
  }
})

async function handleSubmit() {
  touched.value = true
  if (problem.value || pending.value) return
  pending.value = true
  failure.value = null
  try {
    await props.submit(name.value.trim())
    open.value = false
  } catch (error) {
    if (shouldReportError(error)) failure.value = describeError(error).message
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <Dialog :open="open" @update:open="(value) => { if (!pending) open = value }">
    <DialogContent size="sm">
      <DialogHeader>
        <DialogTitle>{{ title }}</DialogTitle>
        <DialogDescription class="sr-only">{{ t("musicPlaylists.name.placeholder") }}</DialogDescription>
      </DialogHeader>
      <DialogBody class="gap-1.5" data-testid="music-playlist-name-dialog">
        <Input
          :id="INPUT_ID"
          v-model="name"
          :placeholder="t('musicPlaylists.name.placeholder')"
          :aria-label="t('musicPlaylists.name.placeholder')"
          :aria-invalid="message ? 'true' : undefined"
          :aria-describedby="message ? ERROR_ID : undefined"
          :maxlength="PLAYLIST_NAME_MAX_LENGTH * 2"
          autocomplete="off"
          @input="failure = null"
          @keydown.enter.prevent="handleSubmit"
        />
        <FieldError :id="ERROR_ID" :message="message" />
      </DialogBody>
      <DialogFooter>
        <DialogClose as-child>
          <Button variant="outline" :disabled="pending">{{ t("common.cancel") }}</Button>
        </DialogClose>
        <Button :disabled="pending" :aria-busy="pending || undefined" data-testid="music-playlist-name-submit" @click="handleSubmit">
          <LoaderCircle v-if="pending" class="size-4 animate-spin" />
          {{ submitLabel }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
