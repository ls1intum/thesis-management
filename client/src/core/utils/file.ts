import type { UploadFileType } from '@/core/config/types'

export function getAdjustedFileType(filename: string, type: UploadFileType) {
  let adjustedType: UploadFileType = type

  if (filename.endsWith('.pdf')) {
    adjustedType = 'pdf'
  }

  if (
    type === 'webImage' ||
    filename.endsWith('.png') ||
    filename.endsWith('.jpg') ||
    filename.endsWith('.jpeg') ||
    filename.endsWith('.svg')
  ) {
    adjustedType = 'image'
  }

  return adjustedType
}

const ACCEPTED_FILES = {
  pdf: { name: 'PDF', mimeTypes: ['application/pdf'], extensions: ['.pdf'] },
  image: {
    name: 'image',
    mimeTypes: [
      'image/png',
      'image/jpeg',
      'image/gif',
      'image/webp',
      'image/svg+xml',
      'image/avif',
      'image/heic',
      'image/heif',
    ],
    extensions: ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.avif', '.heic', '.heif'],
  },
  webImage: {
    name: 'PNG, JPG, GIF or WebP image',
    mimeTypes: ['image/png', 'image/jpeg', 'image/gif', 'image/webp'],
    extensions: ['.png', '.jpg', '.jpeg', '.gif', '.webp'],
  },
}

/** Value for the `accept` attribute of a file input. */
export function getAcceptAttribute(type: UploadFileType) {
  if (type === 'any') return undefined
  return [...ACCEPTED_FILES[type].mimeTypes, ...ACCEPTED_FILES[type].extensions].join(',')
}

const formatMaxSize = (maxSize: number) => `${Math.floor(maxSize / 1024 / 1024)} MB`

/** What people can choose, such as "PDF, up to 25 MB". */
export function describeAcceptedFiles(type: UploadFileType, maxSize: number) {
  const kind = {
    pdf: 'PDF, up to',
    image: 'Image, up to',
    webImage: 'PNG, JPG, GIF or WebP, up to',
    any: 'Up to',
  }[type]
  return `${kind} ${formatMaxSize(maxSize)}`
}

/** The reason why a chosen file cannot be used, or undefined if it can. */
export function getFileProblem(file: File, type: UploadFileType, maxSize: number) {
  if (type !== 'any') {
    const { name, mimeTypes, extensions } = ACCEPTED_FILES[type]
    const lowerCaseName = file.name.toLowerCase()
    // Browsers leave the type empty when the system does not know the extension
    const matches = file.type
      ? mimeTypes.includes(file.type)
      : extensions.some((extension) => lowerCaseName.endsWith(extension))
    if (!matches) {
      return `"${file.name}" is not ${type === 'image' ? 'an' : 'a'} ${name}.`
    }
  }

  if (file.size > maxSize) {
    return `"${file.name}" is larger than ${formatMaxSize(maxSize)}.`
  }

  return undefined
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
