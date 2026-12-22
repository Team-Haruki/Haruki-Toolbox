/**
 * What Vue tells `onErrorCaptured` about where an error came from: a name in
 * development, a link ending in its number in production
 * (https://vuejs.org/error-reference/).
 */
const BREAKING_SOURCES = /^(?:setup function|render function|async component loader|component update)$|#runtime-(?:0|1|13|15)$/

/** Whether the component is not (or no longer) drawn after this error, instead of only having missed something. */
export function breaksRendering(info: string): boolean {
  return BREAKING_SOURCES.test(info)
}
