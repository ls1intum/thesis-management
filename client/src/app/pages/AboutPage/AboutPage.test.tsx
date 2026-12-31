import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import AboutPage from '@/app/pages/AboutPage/AboutPage'
import { doRequest } from '@/core/requests/request'

vi.mock('@/core/requests/request', () => ({ doRequest: vi.fn() }))

const answerWith = (data: unknown) =>
  vi.mocked(doRequest).mockImplementation(((
    _url: string,
    _options: unknown,
    callback: (response: unknown) => void,
  ) => {
    callback({ ok: true, status: 200, data })
    return () => undefined
  }) as never)

describe('The git information of the about page', () => {
  it('shows the branch and the commit', () => {
    answerWith({ git: { branch: 'develop', commit: { id: 'cfea8c0' } } })
    render(<AboutPage />)
    expect(screen.getByText('develop')).toBeInTheDocument()
    expect(screen.getByText('cfea8c0')).toBeInTheDocument()
  })

  it.each([{}, { git: {} }])('is unknown if the server delivers %j', (info) => {
    answerWith(info)
    render(<AboutPage />)
    expect(screen.getAllByText('unknown')).toHaveLength(2)
  })
})
