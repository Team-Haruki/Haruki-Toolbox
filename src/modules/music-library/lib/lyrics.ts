/**
 * Song lyrics as the player shows them. The data is the `playback/` set of
 * the sekai-lyrics project, mirrored on the asset hosts: one JSON per song,
 * named by content hash, listed in a small manifest.
 *
 * Timestamps count from the start of the game's audio file, leading silence
 * included, so they are compared with the media clock as it is: never
 * subtract `fillerSec`. Every vocal version of a song shares that timeline.
 */

export type LyricLine = {
  /** Seconds on the media clock. */
  start: number
  end: number
  text: string
  /** Simplified Chinese; null when the line has none. */
  translation: string | null
}

export type LyricSource = {
  url: string
  license: string
  licenseUrl: string | null
}

export type SongLyrics = {
  musicId: number
  /** Length of the recording the lines were timed against; null when the file does not say. */
  duration: number | null
  /** Sorted by start. */
  lines: LyricLine[]
  hasTranslation: boolean
  translator: string | null
  sources: LyricSource[]
}

/** How long a line stays lit when nothing says where it ends. */
const FALLBACK_LINE_SECONDS = 6

function isRecord(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === "object" && !Array.isArray(value)
}

function finite(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : ""
}

// --- Manifest ----------------------------------------------------------------

/** musicId → content hash of its lyric file. Null for anything that is not a manifest. */
export function parseLyricsManifest(raw: unknown): Map<number, string> | null {
  if (!isRecord(raw) || !isRecord(raw.songs)) {
    return null
  }
  const songs = new Map<number, string>()
  for (const [key, hash] of Object.entries(raw.songs)) {
    const musicId = Number(key)
    // The hash becomes part of a URL: only what a hash can be.
    if (Number.isInteger(musicId) && musicId > 0 && typeof hash === "string" && /^[0-9a-f]{8,64}$/.test(hash)) {
      songs.set(musicId, hash)
    }
  }
  return songs
}

export function lyricsFileName(musicId: number, hash: string): string {
  return `${musicId}.${hash}.json`
}

// --- Song files ----------------------------------------------------------------

type Cue = {
  /** The time in the LRC tag: what the side tables are joined on. */
  cue: number
  text: string
}

const LRC_TAG = /\[(\d+):(\d+(?:\.\d+)?)\]/g

/** `[mm:ss.xxx]text` lines; metadata tags (`[ti:…]`) carry no time and are skipped. */
function parseLrc(source: unknown): Cue[] {
  if (typeof source !== "string") {
    return []
  }
  const cues: Cue[] = []
  for (const line of source.split(/\r?\n/)) {
    const times: number[] = []
    for (const match of line.matchAll(LRC_TAG)) {
      times.push(Number(match[1]) * 60 + Number(match[2]))
    }
    if (times.length === 0) {
      continue
    }
    const body = line.replace(LRC_TAG, "").trim()
    for (const cue of times) {
      if (Number.isFinite(cue)) {
        cues.push({ cue, text: body })
      }
    }
  }
  return cues
}

/** Tag times are written to the millisecond; the side tables repeat them as floats. */
function cueKey(cue: number, body?: string): string {
  const time = Math.round(cue * 1000)
  return body == null ? String(time) : `${time}\u0000${body}`
}

type Span = { start: number; end: number }

function readSpans(rows: unknown, into: Map<string, Span>) {
  if (!Array.isArray(rows)) {
    return
  }
  for (const row of rows) {
    if (!isRecord(row)) {
      continue
    }
    const cue = finite(row.cueStart)
    const start = finite(row.start)
    const end = finite(row.end)
    if (cue != null && start != null && end != null && end > start) {
      into.set(cueKey(cue, text(row.text)), { start, end })
    }
  }
}

function linesFromLrc(raw: Record<string, unknown>): LyricLine[] {
  const translations = new Map<string, string>()
  for (const cue of parseLrc(raw.translationLrc)) {
    if (cue.text) {
      translations.set(cueKey(cue.cue), cue.text)
    }
  }
  // Reviewed line spans first, then the word tables, which are the finer source.
  const spans = new Map<string, Span>()
  readSpans(raw.lineTimings, spans)
  readSpans(raw.wordLines, spans)

  const cues = parseLrc(raw.lrc).sort((a, b) => a.cue - b.cue)
  const lines: LyricLine[] = []
  cues.forEach((cue, index) => {
    // A tag with no words marks a break: it only ends the line before it.
    if (!cue.text) {
      return
    }
    const span = spans.get(cueKey(cue.cue, cue.text))
    const following = cues[index + 1]?.cue
    const start = span?.start ?? cue.cue
    lines.push({
      start,
      end: span?.end ?? (following != null && following > start ? following : start + FALLBACK_LINE_SECONDS),
      text: cue.text,
      translation: translations.get(cueKey(cue.cue)) ?? null,
    })
  })
  return lines
}

function linesFromJson(raw: Record<string, unknown>): LyricLine[] {
  if (!Array.isArray(raw.lines)) {
    return []
  }
  const lines: LyricLine[] = []
  for (const entry of raw.lines) {
    if (!isRecord(entry)) {
      continue
    }
    const start = finite(entry.start)
    const body = text(entry.text)
    if (start == null || start < 0 || !body) {
      continue
    }
    const end = finite(entry.end)
    lines.push({
      start,
      end: end != null && end > start ? end : start + FALLBACK_LINE_SECONDS,
      text: body,
      translation: text(entry.translation) || null,
    })
  }
  return lines
}

function readSources(raw: unknown): LyricSource[] {
  if (!Array.isArray(raw)) {
    return []
  }
  const sources: LyricSource[] = []
  for (const entry of raw) {
    if (!Array.isArray(entry)) {
      continue
    }
    const [url, license, licenseUrl] = entry as unknown[]
    // Rendered as links: nothing but http(s) gets through.
    if (typeof url === "string" && /^https?:\/\//.test(url)) {
      sources.push({
        url,
        license: text(license),
        licenseUrl: typeof licenseUrl === "string" && /^https?:\/\//.test(licenseUrl) ? licenseUrl : null,
      })
    }
  }
  return sources
}

/**
 * A lyric file in either of its two shapes (`lrc` with side tables, or
 * `bilingual_json` with a `lines` array). Null when it holds no usable line:
 * the caller treats that the same as a song without lyrics.
 */
export function parseSongLyrics(raw: unknown): SongLyrics | null {
  if (!isRecord(raw)) {
    return null
  }
  const lines = (raw.format === "lrc" ? linesFromLrc(raw) : linesFromJson(raw))
    .sort((a, b) => a.start - b.start)
  if (lines.length === 0) {
    return null
  }
  const duration = finite(raw.duration)
  return {
    musicId: finite(raw.musicId) ?? 0,
    duration: duration != null && duration > 0 ? duration : null,
    lines,
    hasTranslation: lines.some((line) => line.translation != null),
    translator: isRecord(raw.credits) ? text(raw.credits.translation) || null : null,
    sources: readSources(raw.sources),
  }
}

// --- Sync ----------------------------------------------------------------

export type LyricPosition = {
  /** The last line that has started (-1 before the first): where the view scrolls to. */
  current: number
  /** Lines being sung right now; several when parts overlap, none during a break. */
  active: number[]
}

/** How far back to look for lines still sounding under the current one. */
const OVERLAP_LOOKBACK = 4

export function findLyricPosition(lines: readonly LyricLine[], time: number): LyricPosition {
  if (!Number.isFinite(time) || lines.length === 0) {
    return { current: -1, active: [] }
  }
  let low = 0
  let high = lines.length - 1
  let current = -1
  while (low <= high) {
    const middle = (low + high) >> 1
    if (lines[middle].start <= time) {
      current = middle
      low = middle + 1
    } else {
      high = middle - 1
    }
  }
  const active: number[] = []
  for (let index = Math.max(0, current - OVERLAP_LOOKBACK); index <= current; index += 1) {
    if (time < lines[index].end) {
      active.push(index)
    }
  }
  return { current, active }
}

/** Past this much difference in length the audio is another cut (a live version): the timings do not apply. */
export const LYRICS_DURATION_TOLERANCE_SECONDS = 5

/** Whether lyrics timed on a recording of `lyricsDuration` can follow audio of `mediaDuration`. */
export function lyricsFollowAudio(lyricsDuration: number | null, mediaDuration: number | null): boolean {
  if (lyricsDuration == null || mediaDuration == null) {
    return true
  }
  return Math.abs(lyricsDuration - mediaDuration) <= LYRICS_DURATION_TOLERANCE_SECONDS
}

/** "sekaipedia.org" for the credit line; the raw URL when it does not parse. */
export function lyricSourceLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "")
  } catch {
    return url
  }
}
