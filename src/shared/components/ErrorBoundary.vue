<script lang="ts">
import { Comment, defineComponent, h, onErrorCaptured, ref, type PropType } from "vue"
import { createLogger } from "@/lib/logger"
import { breaksRendering } from "@/lib/render-errors"
import PageErrorState from "@/shared/components/PageErrorState.vue"

const logger = createLogger("error-boundary")

/**
 * Keeps what it wraps from taking the rest of the page down with it: when a
 * component inside throws while it is set up or rendered (Vue then leaves an
 * empty spot), or its chunk cannot be loaded, the error goes to the console and
 * a short message with a retry takes its place. An error in an event handler
 * or a watcher leaves the page as it is and is reported by Vue itself.
 *
 * It renders what it wraps as its own root, so it can stand between a
 * `<Transition>` and a page. Give it a `key` that changes with the content.
 */
export default defineComponent({
  props: {
    /** What is wrapped, for the console. */
    name: { type: String, required: true },
    /** `bar`: one line. `none`: nothing; the parent deals with it on `failed`. */
    fallback: { type: String as PropType<"page" | "bar" | "none">, default: "page" },
  },
  emits: ["failed"],
  setup(props, { emit, slots }) {
    const failed = ref(false)

    onErrorCaptured((error, _instance, info) => {
      if (!breaksRendering(info)) {
        return
      }
      logger.error(`${props.name} could not be shown`, error)
      failed.value = true
      emit("failed", error)
      return false
    })

    return () => {
      if (!failed.value) {
        return slots.default?.().find((node) => node.type !== Comment)
      }
      return props.fallback === "none"
        ? undefined
        : h(PageErrorState, { compact: props.fallback === "bar", onRetry: () => { failed.value = false } })
    }
  },
})
</script>
