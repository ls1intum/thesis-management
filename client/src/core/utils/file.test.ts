import { describe, expect, test } from 'vitest'
import { detectViewableMimeType } from '@/core/utils/file'

const blob = (...parts: BlobPart[]) => new Blob(parts)

describe('detectViewableMimeType', () => {
  test.each([
    ['a PDF', blob('%PDF-1.7\n...'), 'application/pdf'],
    ['a PDF with leading bytes', blob('\n\n  %PDF-1.4'), 'application/pdf'],
    [
      'a PNG',
      blob(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1])),
      'image/png',
    ],
    ['a JPEG', blob(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0])), 'image/jpeg'],
    ['a GIF', blob('GIF89a....'), 'image/gif'],
    ['a WebP', blob('RIFF\u0000\u0000\u0000\u0000WEBPVP8 '), 'image/webp'],
  ])('recognises %s', async (_, file, expected) => {
    expect(await detectViewableMimeType(file)).toBe(expected)
  })

  test.each([
    ['HTML', blob('<!DOCTYPE html><script>alert(1)</script>')],
    ['SVG', blob('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>')],
    ['an empty file', blob()],
    ['a PDF header after 1024 bytes', blob(' '.repeat(1024), '%PDF-1.4')],
  ])('rejects %s', async (_, file) => {
    expect(await detectViewableMimeType(file)).toBeUndefined()
  })
})
