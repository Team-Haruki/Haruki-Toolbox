import { expect, type Page } from "@playwright/test"

const SAMPLE_RATE = 8000
const SECONDS = 30

/** Half a minute of silence, as a WAV file. */
function silence(): Buffer {
  const samples = SAMPLE_RATE * SECONDS
  const file = Buffer.alloc(44 + samples, 128)
  file.write("RIFF", 0)
  file.writeUInt32LE(36 + samples, 4)
  file.write("WAVEfmt ", 8)
  file.writeUInt32LE(16, 16)
  file.writeUInt16LE(1, 20)
  file.writeUInt16LE(1, 22)
  file.writeUInt32LE(SAMPLE_RATE, 24)
  file.writeUInt32LE(SAMPLE_RATE, 28)
  file.writeUInt16LE(1, 32)
  file.writeUInt16LE(8, 34)
  file.write("data", 36)
  file.writeUInt32LE(samples, 40)
  return file
}

/** Leaves a song in the player as a reload does: paused. Call it before the page is opened. */
export async function leavePausedSong(page: Page) {
  const url = `data:audio/wav;base64,${silence().toString("base64")}`
  await page.addInitScript((audio) => {
    sessionStorage.setItem("haruki-toolbox:music-player:queue", JSON.stringify({ v: 1, items: [["jp", 1, 1]], index: 0, repeat: "one" }))
    sessionStorage.setItem("haruki-toolbox:music-player:now", JSON.stringify({
      track: { region: "jp", musicId: 1, title: "Silence", fillerSec: 0, vocals: [{ id: 1, url: audio }] },
      vocalId: 1,
      time: 0,
    }))
  }, url)
}

export function player(page: Page) {
  return page.getByTestId("global-music-player")
}

export async function playSong(page: Page) {
  await player(page).getByRole("button", { name: /^(播放|Play)$/ }).click()
  await expect(player(page)).toHaveAttribute("data-status", "playing")
}
