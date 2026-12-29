import { useContext } from 'react'
import { expect, test, vi } from 'vitest'
import { render, screen, userEvent } from '@/../test/render'
import type { IThesis, IThesisComment } from '@/thesis/requests/responses/thesis'
import ThesisCommentsList from '@/thesis/components/ThesisCommentsList/ThesisCommentsList'
import { ThesisCommentsContext } from './context'
import ThesisCommentsProvider from './ThesisCommentsProvider'

const doRequest = vi.hoisted(() => vi.fn())
vi.mock('@/core/requests/request', () => ({ doRequest }))
vi.mock('@/core/utils/notification', () => ({ showSimpleError: vi.fn() }))

const Comments = () => {
  const context = useContext(ThesisCommentsContext)
  return (
    <>
      <button onClick={() => context?.setPage(1)}>Older</button>
      {context?.comments?.content?.map((comment: IThesisComment) => (
        <button key={comment.commentId} onClick={() => void context.deleteComment(comment)}>
          Delete {comment.commentId}
        </button>
      ))}
    </>
  )
}

test('Deleting the only comment of the last page leads back to the page before', async () => {
  const pages = [['new'], ['old']]
  doRequest.mockImplementation(
    (_url: string, { method, params }: { method: string; params: { page: number } }, done) => {
      if (method === 'DELETE') {
        return Promise.resolve({ ok: true })
      }
      const content = pages[params.page].map((commentId) => ({ commentId }))
      done({
        ok: true,
        data: { content, totalElements: 2, totalPages: 2, pageNumber: params.page },
      })
      return () => undefined
    },
  )
  render(
    <ThesisCommentsProvider thesis={{ thesisId: 't1' } as IThesis} commentType='THESIS' limit={1}>
      <Comments />
    </ThesisCommentsProvider>,
  )
  await userEvent.click(screen.getByRole('button', { name: 'Older' }))
  await userEvent.click(screen.getByRole('button', { name: 'Delete old' }))
  expect(await screen.findByRole('button', { name: 'Delete new' })).toBeVisible()
})

test('Comments that could not be loaded are not taken for an empty list', async () => {
  doRequest.mockImplementationOnce((_url: string, _options: unknown, done) => {
    done({ ok: false, status: 403 })
    return () => undefined
  })
  doRequest.mockImplementationOnce((_url: string, _options: unknown, done) => {
    done({ ok: true, data: { totalElements: 0, totalPages: 0, pageNumber: 0 } })
    return () => undefined
  })
  render(
    <ThesisCommentsProvider thesis={{ thesisId: 't1' } as IThesis} commentType='THESIS' limit={1}>
      <ThesisCommentsList />
    </ThesisCommentsProvider>,
  )
  expect(screen.getByText('The comments could not be loaded')).toBeVisible()
  expect(screen.queryByText('No comments yet')).not.toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(screen.getByText('No comments yet')).toBeVisible()
})
