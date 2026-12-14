import { describe, expect, test } from 'vitest'
import { parseFooterLinks } from '@/core/config/footerLinks'

describe('parseFooterLinks', () => {
  test('keeps labelled http(s) links, trimmed', () => {
    expect(
      parseFooterLinks([
        { label: ' Thesis Guide ', url: ' https://wiki.example.org/thesis ' },
        { label: 'Contact', url: 'http://example.org/contact' },
      ]),
    ).toEqual([
      { label: 'Thesis Guide', url: 'https://wiki.example.org/thesis' },
      { label: 'Contact', url: 'http://example.org/contact' },
    ])
  })

  test('skips entries without a label or with an unsafe or invalid URL', () => {
    expect(
      parseFooterLinks([
        { label: 'Script', url: 'javascript:alert(1)' },
        { label: '', url: 'https://example.org' },
        { label: 'Relative', url: '/help' },
        { url: 'https://example.org' },
        'https://example.org',
        null,
        { label: 'Kept', url: 'https://example.org/kept' },
      ]),
    ).toEqual([{ label: 'Kept', url: 'https://example.org/kept' }])
  })

  test('returns no links when the setting is missing or not an array', () => {
    expect(parseFooterLinks(undefined)).toEqual([])
    expect(parseFooterLinks({ label: 'Help', url: 'https://example.org' })).toEqual([])
  })
})
