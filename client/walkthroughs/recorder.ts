import type { Locator, Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const OUTPUT = path.join(__dirname, '..', '..', 'documentation', 'static', 'videos')
const WIDTH = 1920
const HEIGHT = 1080
/** The captions have an own area below the page, so they never cover it. */
const CAPTION_HEIGHT = 144

interface Caption {
  text: string
  start: number
  end: number
}

/** Time somebody needs to read a caption, in milliseconds. */
const readingTime = (text: string) => Math.max(2500, 900 + text.length * 55)

/** Records a page while it is used at the speed of a person, with a caption for each step. */
export class Recorder {
  private readonly captions: Caption[] = []
  private startedAt = 0

  constructor(
    private readonly page: Page,
    private readonly name: string,
  ) {}

  private get now() {
    return Date.now() - this.startedAt
  }

  private get rawFile() {
    return path.join(__dirname, '..', '.walkthrough-artifacts', `${this.name}.webm`)
  }

  async start() {
    const size = await this.page.evaluate(() => `${innerWidth} × ${innerHeight}`)
    if (size !== '1280 × 720') {
      throw new Error(
        `The page is ${size} instead of 1280 × 720, change --window-size in the config.`,
      )
    }
    fs.mkdirSync(path.dirname(this.rawFile), { recursive: true })
    await this.page.screencast.showActions({
      cursor: 'pointer',
      duration: 700,
      style: {
        title: 'display: none',
        point: 'width: 34px; height: 34px; border-radius: 50%; background: rgba(48, 112, 179, .35)',
      },
    })
    await this.page.screencast.start({
      path: this.rawFile,
      size: { width: WIDTH, height: HEIGHT },
      quality: 95,
      fps: 30,
    })
    this.startedAt = Date.now()
  }

  /** Shows the next caption as soon as there was enough time to read the last one. */
  async say(text: string) {
    await this.finishCaption()
    this.captions.push({ text, start: this.now, end: 0 })
    await this.page.waitForTimeout(1300)
  }

  private async finishCaption() {
    const last = this.captions.at(-1)
    if (last) {
      const missing = last.start + readingTime(last.text) - this.now
      await this.page.waitForTimeout(Math.max(0, missing))
      last.end = this.now - 50
    }
  }

  /** Scrolls slowly until the element is in the middle of the window. */
  async show(target: Locator) {
    await target.evaluate((element) => {
      const { top, height } = element.getBoundingClientRect()
      const from = window.scrollY
      const distance = Math.max(
        -from,
        Math.min(
          top - (window.innerHeight - Math.min(height, window.innerHeight)) / 2,
          document.documentElement.scrollHeight - window.innerHeight - from,
        ),
      )
      const duration = Math.min(1400, Math.abs(distance) * 1.6)
      return new Promise<void>((resolve) => {
        const begin = performance.now()
        const step = (time: number) => {
          const t = duration ? Math.min(1, Math.max(0, (time - begin) / duration)) : 1
          const eased = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2
          window.scrollTo({ top: from + distance * eased, behavior: 'instant' })
          if (t < 1) {
            requestAnimationFrame(step)
          } else {
            resolve()
          }
        }
        requestAnimationFrame(step)
      })
    })
    await this.page.waitForTimeout(500)
  }

  async click(target: Locator) {
    await this.show(target)
    await target.click()
    await this.page.waitForTimeout(700)
  }

  async type(target: Locator, text: string) {
    await this.click(target)
    await this.page.keyboard.type(text, { delay: 38 })
    await this.page.waitForTimeout(500)
  }

  /** Chooses a file. The dialog of the operating system is not part of the page. */
  async chooseFile(button: Locator, file: { name: string; mimeType: string; buffer: Buffer }) {
    const chooser = this.page.waitForEvent('filechooser')
    await this.click(button)
    await (await chooser).setFiles(file)
    await this.page.waitForTimeout(900)
  }

  /** Draws the captions with the browser, one picture for each. */
  private async drawCaptions() {
    const canvas = await this.page.context().newPage()
    const files: string[] = []
    for (const [index, { text }] of this.captions.entries()) {
      await canvas.setContent('<div></div>')
      const area = canvas.locator('div')
      await area.evaluate(
        (element, [content, height]) => {
          document.body.style.margin = '0'
          element.textContent = content
          element.style.cssText = `
            display: grid; place-items: center; box-sizing: border-box;
            width: 1280px; height: ${height}px; padding: 0 48px;
            background: #1e293b; color: white; text-align: center; text-wrap: balance;
            font: 500 28px/1.3 -apple-system, "Segoe UI", Roboto, sans-serif;`
        },
        [text, String(CAPTION_HEIGHT / 1.5)] as const,
      )
      const file = this.rawFile.replace('.webm', `-${index}.png`)
      await area.screenshot({ path: file })
      files.push(file)
    }
    await canvas.close()
    return files
  }

  /** Ends the recording and writes the video with its captions, and its first picture. */
  async finish() {
    await this.finishCaption()
    await this.page.waitForTimeout(800)
    await this.page.screencast.stop()

    const pictures = await this.drawCaptions()
    const overlays = this.captions.map(({ start, end }, index) => {
      const time = `between(t,${start / 1000},${end / 1000})`
      return `[v${index}][${index + 1}]overlay=0:${HEIGHT}:enable='${time}'[v${index + 1}]`
    })
    const filter = [
      `[0]fps=30,scale=${WIDTH}:${HEIGHT},pad=${WIDTH}:${HEIGHT + CAPTION_HEIGHT}:0:0:color=0x1e293b[v0]`,
      ...overlays,
    ].join(';')

    fs.mkdirSync(OUTPUT, { recursive: true })
    const file = (extension: string) => path.join(OUTPUT, `${this.name}.${extension}`)
    const ffmpeg = (...args: string[]) =>
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args])

    ffmpeg(
      ...[this.rawFile, ...pictures].flatMap((input) => ['-i', input]),
      ...['-filter_complex', filter, '-map', `[v${pictures.length}]`, '-an'],
      ...['-c:v', 'libx264', '-preset', 'veryslow', '-tune', 'animation', '-crf', '24'],
      ...['-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('mp4')],
    )
    ffmpeg('-ss', '1', '-i', file('mp4'), '-frames:v', '1', '-q:v', '3', file('jpg'))
  }
}
