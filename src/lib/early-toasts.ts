import { toast } from "vue-sonner"

/**
 * A toast raised before the `Toaster` is there reaches nobody: the session is
 * found out while the page is still loading, and a ban's reason came too early
 * to be read. Call this once the `Toaster` is mounted.
 */
export function showEarlyToasts() {
  for (const early of toast.getToasts()) {
    if ("title" in early && early.title) {
      const { title, ...options } = early
      toast(title, options)
    }
  }
}
