/** True when the page runs inside a frame (anti-clickjacking). */
export function isFramedWindow(view: Pick<Window, "top" | "self">): boolean {
  try {
    return view.top !== view.self
  } catch {
    // A cross-origin parent that refuses even the comparison is still a frame.
    return true
  }
}
