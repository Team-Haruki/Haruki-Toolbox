import { ASSET_HOST_PROBE_TIMEOUT_MS } from "@/shared/sekai/asset-image-fallback"
import { purgeCachedSekaiImage } from "@/shared/sekai/image-recovery"
import { pictureOriginalUrl } from "@/shared/sekai/picture-copies"
import {
  IMAGE_RETRY_BACKOFF_LIMIT,
  IMAGE_RETRY_COUNT_ATTRIBUTE,
  IMAGE_RETRY_DELAY_MS,
  IMAGE_RETRY_LIMIT,
  IMAGE_RETRY_MAX_DELAY_MS,
  IMAGE_RETRY_ORIGINAL_ATTRIBUTE,
  IMAGE_RETRY_PARAM,
} from "./rank-border-constants"
import type { RecoverableImageTarget } from "./rank-border-types"

/**
 * Self-healing image handlers shared by the leader-card `<img>` layers and the
 * honor `<svg><image>` layers. A WebP copy that fails gives way to its PNG at
 * once. On any other error the element is hidden, the cached
 * (possibly poisoned) Service-Worker entry is purged, and the original URL is
 * retried with exponential backoff and a cache-busting param, unless the host
 * says there is no such file; on load the element is restored. State lives on the element's dataset because Vue reuses
 * DOM nodes across row re-renders.
 */
export function hideBrokenImage(event: Event) {
  if (event.target instanceof HTMLImageElement || event.target instanceof SVGImageElement) {
    retryRecoverableImage(event.target)
  }
}

export function resetRecoveredImage(event: Event) {
  if (event.target instanceof HTMLImageElement || event.target instanceof SVGImageElement) {
    showRecoverableImage(event.target)
    event.target.removeAttribute(IMAGE_RETRY_COUNT_ATTRIBUTE)
    event.target.removeAttribute(IMAGE_RETRY_ORIGINAL_ATTRIBUTE)
  }
}

function retryRecoverableImage(target: RecoverableImageTarget) {
  const currentSource = recoverableImageSource(target)
  if (!currentSource) {
    hideRecoverableImage(target)
    return
  }

  const picture = pictureOriginalUrl(currentSource)
  if (picture) {
    void purgeCachedSekaiImage(currentSource)
    // A retry still waiting for the picture shown before must not come back over this one.
    target.removeAttribute(IMAGE_RETRY_COUNT_ATTRIBUTE)
    target.removeAttribute(IMAGE_RETRY_ORIGINAL_ATTRIBUTE)
    setRecoverableImageSource(target, picture)
    return
  }

  const strippedSource = stripImageRetryParam(currentSource)
  const storedSource = target.getAttribute(IMAGE_RETRY_ORIGINAL_ATTRIBUTE)
  const storedSourceMatches = storedSource != null && stripImageRetryParam(storedSource) === strippedSource
  const originalSource = storedSourceMatches
    ? storedSource
    : strippedSource
  target.setAttribute(IMAGE_RETRY_ORIGINAL_ATTRIBUTE, originalSource)
  hideRecoverableImage(target)
  const retryCount = storedSourceMatches
    ? Number(target.getAttribute(IMAGE_RETRY_COUNT_ATTRIBUTE) ?? "0")
    : 0
  if (retryCount >= IMAGE_RETRY_LIMIT) {
    return
  }

  void purgeCachedSekaiImage(originalSource)
  const nextRetryCount = retryCount + 1
  target.setAttribute(IMAGE_RETRY_COUNT_ATTRIBUTE, String(nextRetryCount))
  if (retryCount > 0) {
    scheduleRetry(target, currentSource, originalSource, nextRetryCount)
    return
  }

  void isMissingPicture(originalSource).then((missing) => {
    if (!missing) {
      scheduleRetry(target, currentSource, originalSource, nextRetryCount)
    }
  })
}

function scheduleRetry(
  target: RecoverableImageTarget,
  currentSource: string,
  originalSource: string,
  nextRetryCount: number,
) {
  window.setTimeout(() => {
    // The row may show someone else by now, whose picture is still loading.
    if (
      !target.isConnected
      || target.getAttribute(IMAGE_RETRY_ORIGINAL_ATTRIBUTE) !== originalSource
      || recoverableImageSource(target) !== currentSource
    ) {
      return
    }

    setRecoverableImageSource(target, appendImageRetryParam(originalSource, nextRetryCount))
  }, recoverableImageRetryDelay(nextRetryCount))
}

/** The page stays open for hours and the file may be added meanwhile. */
const MISSING_PICTURE_MEMORY_MS = 60_000
/** Checks still running, and the files just found missing: badges in many rows share them. */
const missingPictureChecks = new Map<string, Promise<boolean>>()

/**
 * An `<image>` does not say why it failed. A 404 stays one however often it is
 * asked; a refused burst (403) or a broken connection is worth a retry.
 */
function isMissingPicture(source: string): Promise<boolean> {
  const running = missingPictureChecks.get(source)
  if (running) {
    return running
  }

  const check = fetch(source, {
    method: "HEAD",
    cache: "no-store",
    signal: AbortSignal.timeout(ASSET_HOST_PROBE_TIMEOUT_MS),
  }).then((response) => response.status === 404, () => false)
  missingPictureChecks.set(source, check)
  void check.then((missing) => {
    const forget = () => missingPictureChecks.delete(source)
    if (missing) {
      window.setTimeout(forget, MISSING_PICTURE_MEMORY_MS)
    } else {
      forget()
    }
  })
  return check
}

function recoverableImageRetryDelay(retryCount: number) {
  const backoffStep = Math.min(retryCount - 1, IMAGE_RETRY_BACKOFF_LIMIT)
  return Math.min(IMAGE_RETRY_DELAY_MS * 2 ** backoffStep, IMAGE_RETRY_MAX_DELAY_MS)
}

function recoverableImageSource(target: RecoverableImageTarget) {
  if (target instanceof HTMLImageElement) {
    return target.getAttribute("src") || target.currentSrc || target.src
  }

  return target.getAttribute("href")
    || target.getAttributeNS("http://www.w3.org/1999/xlink", "href")
}

function setRecoverableImageSource(target: RecoverableImageTarget, source: string) {
  if (target instanceof HTMLImageElement) {
    target.src = source
    return
  }

  target.setAttribute("href", source)
  target.setAttributeNS("http://www.w3.org/1999/xlink", "href", source)
}

function hideRecoverableImage(target: RecoverableImageTarget) {
  target.style.visibility = "hidden"
  if (target instanceof SVGImageElement) {
    target.setAttribute("visibility", "hidden")
  }
}

function showRecoverableImage(target: RecoverableImageTarget) {
  target.style.visibility = ""
  if (target instanceof SVGImageElement) {
    target.removeAttribute("visibility")
  }
}

export function appendImageRetryParam(source: string, retryCount: number) {
  const [baseSource, hash = ""] = source.split("#", 2)
  const separator = baseSource.includes("?") ? "&" : "?"
  const nextSource = `${stripImageRetryParam(baseSource)}${separator}${IMAGE_RETRY_PARAM}=${retryCount}-${Date.now()}`
  return hash ? `${nextSource}#${hash}` : nextSource
}

export function stripImageRetryParam(source: string) {
  try {
    const url = new URL(source, window.location.href)
    url.searchParams.delete(IMAGE_RETRY_PARAM)
    if (source.startsWith("http://") || source.startsWith("https://") || source.startsWith("//")) {
      return url.toString()
    }

    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return source.replace(new RegExp(`([?&])${IMAGE_RETRY_PARAM}=[^&#]*&?`), "$1").replace(/[?&]$/, "")
  }
}
