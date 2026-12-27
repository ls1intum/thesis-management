import { afterEach, describe, expect, test, vi } from 'vitest'
import { renderWithProviders, screen } from '@/../test/render'
import { PublicText } from './PublicText'

const open = (body: string, status = 200) => {
  const fetchFile = vi.fn(() => Promise.resolve(new Response(body, { status })))
  vi.stubGlobal('fetch', fetchFile)
  renderWithProviders(<PublicText file='/privacy.html' />)
  return fetchFile
}

afterEach(() => vi.unstubAllGlobals())

describe('A text of the operator', () => {
  test('is loaded and shown with its structure', async () => {
    const fetchFile = open('<h2>Controller</h2><p>Technical University of Munich</p>')

    expect(screen.getByRole('status')).toHaveTextContent('Loading the text')
    expect(await screen.findByRole('heading', { level: 2, name: 'Controller' })).toBeVisible()
    expect(screen.getByText('Technical University of Munich')).toBeVisible()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(fetchFile).toHaveBeenCalledWith('/privacy.html', expect.anything())
  })

  test('cannot bring scripts along', async () => {
    open('<p onclick="alert(1)">Publisher</p><script>alert(2)</script><img src="x" onerror="a()">')

    const text = await screen.findByText('Publisher')
    expect(text).not.toHaveAttribute('onclick')
    expect(document.querySelector('script')).toBeNull()
    expect(document.querySelector('img')).not.toHaveAttribute('onerror')
  })

  test.each([
    ['is missing', '<h1>404 Not Found</h1>', 404],
    ['is replaced by the page of the app', '<html><body><div id="root"></div></body></html>', 200],
  ])('says so if it %s', async (_case, body, status) => {
    open(body, status)

    expect(await screen.findByText(/could not be loaded/)).toBeVisible()
    expect(screen.queryByText('404 Not Found')).not.toBeInTheDocument()
  })
})
