import type { UploadFileType } from '@/core/config/types'

export function getAdjustedFileType(filename: string, type: UploadFileType) {
  let adjustedType: UploadFileType = type

  if (filename.endsWith('.pdf')) {
    adjustedType = 'pdf'
  }

  if (
    filename.endsWith('.png') ||
    filename.endsWith('.jpg') ||
    filename.endsWith('.jpeg') ||
    filename.endsWith('.svg')
  ) {
    adjustedType = 'image'
  }

  return adjustedType
}

export type ViewableMimeType =
  'application/pdf' | 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp'

const startsWith = (bytes: Uint8Array, signature: number[], offset = 0) =>
  signature.every((byte, index) => bytes[offset + index] === byte)

const ascii = (text: string) => Array.from(text, (character) => character.charCodeAt(0))

/**
 * The type of a downloaded document, read from its first bytes rather than taken from its name or
 * the response: only PDFs and raster images are recognised. Documents are opened on our own
 * origin (full-screen view, new tab), so anything else, such as HTML or SVG that could run
 * scripts there, returns undefined and is never shown in the browser.
 */
export async function detectViewableMimeType(blob: Blob): Promise<ViewableMimeType | undefined> {
  const bytes = new Uint8Array(await blob.slice(0, 1024).arrayBuffer())

  if (startsWith(bytes, [0x89, ...ascii('PNG'), 0x0d, 0x0a, 0x1a, 0x0a])) {
    return 'image/png'
  }
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) {
    return 'image/jpeg'
  }
  if (startsWith(bytes, ascii('GIF87a')) || startsWith(bytes, ascii('GIF89a'))) {
    return 'image/gif'
  }
  if (startsWith(bytes, ascii('RIFF')) && startsWith(bytes, ascii('WEBP'), 8)) {
    return 'image/webp'
  }
  // PDF readers accept the header anywhere in the first 1024 bytes.
  const pdfHeader = ascii('%PDF-')
  for (let offset = 0; offset + pdfHeader.length <= bytes.length; offset++) {
    if (startsWith(bytes, pdfHeader, offset)) {
      return 'application/pdf'
    }
  }

  return undefined
}
