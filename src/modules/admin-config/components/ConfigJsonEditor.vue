<script setup lang="ts">
/**
 * The editor of one short JSON document: a text field in a code font with a
 * format button. Long lines scroll instead of wrapping, so the line numbers in
 * an error message are the ones on screen, and the cursor goes to the mistake.
 * It is plain on purpose: a code editor from a CDN would run third-party
 * script in a super admin's session.
 */
import { computed, nextTick, useTemplateRef, watch } from "vue"
import { useI18n } from "vue-i18n"
import { LucideBraces } from "lucide-vue-next"
import { Button } from "@/components/ui/button"
import FieldError from "@/shared/components/FieldError.vue"
import { focusInvalidField } from "@/lib/form-focus"
import type { JsonDocumentError } from "@/modules/admin-config/lib/json-text"

const props = withDefaults(defineProps<{
  modelValue: string
  /** The textarea's id, also the anchor of its inline error. */
  id: string
  /** The field's accessible name. */
  label: string
  /** A new object for every rejected attempt, so that each one moves the cursor. */
  validationError?: JsonDocumentError | null
  disabled?: boolean
}>(), {
  validationError: null,
  disabled: false,
})

const emit = defineEmits<{
  (event: "update:modelValue", value: string): void
  (event: "format"): void
}>()

const { t } = useI18n()
const textarea = useTemplateRef<HTMLTextAreaElement>("textarea")
const errorId = computed(() => `${props.id}-error`)

watch(() => props.validationError, async (error) => {
  if (!error) return
  await nextTick()
  if (textarea.value) selectAndReveal(textarea.value, error.offset)
  focusInvalidField(props.id)
})

/** Selects the character at `offset` and scrolls it to the middle; browsers only do the first. */
function selectAndReveal(field: HTMLTextAreaElement, offset: number) {
  field.setSelectionRange(offset, offset + 1)
  // Unwrapped text in a code font: the position is proportional to line and column.
  const lines = field.value.split("\n")
  const before = field.value.slice(0, offset).split("\n")
  const longest = Math.max(1, ...lines.map((line) => line.length))
  field.scrollTop = field.scrollHeight * before.length / lines.length - field.clientHeight / 2
  field.scrollLeft = field.scrollWidth * before.at(-1)!.length / longest - field.clientWidth / 2
}

function handleInput(event: Event) {
  emit("update:modelValue", (event.target as HTMLTextAreaElement).value)
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <!-- The caller's note about the document on the left, the format button on the right. -->
    <div class="flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
      <p v-if="$slots.hint" class="min-w-0 flex-1 basis-48 text-xs text-muted-foreground">
        <slot name="hint" />
      </p>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        class="h-7 gap-1.5 px-2 text-xs text-muted-foreground pointer-coarse:h-9"
        :disabled="disabled"
        @click="emit('format')"
      >
        <LucideBraces class="size-3.5" aria-hidden="true" />
        {{ t("adminConfig.runtime.format") }}
      </Button>
    </div>

    <textarea
      :id="id"
      ref="textarea"
      :value="modelValue"
      :disabled="disabled"
      :aria-label="label"
      wrap="off"
      spellcheck="false"
      autocapitalize="off"
      autocomplete="off"
      autocorrect="off"
      :aria-invalid="validationError ? true : undefined"
      :aria-describedby="validationError ? errorId : undefined"
      class="h-96 max-h-[70vh] min-h-40 w-full resize-y overflow-auto rounded-md border border-input bg-transparent px-3 py-2 font-mono text-base outline-none transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:aria-invalid:ring-destructive/40"
      @input="handleInput"
    />
    <FieldError :id="errorId" :message="validationError?.message" />
  </div>
</template>
