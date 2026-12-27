import { expect, test, vi } from 'vitest'
import { render, screen, userEvent } from '@/../test/render'
import { ListPaginator } from './ListPaginator'
import { Loading } from './Loading'

test('Loading tells screen readers what is loading', () => {
  render(<Loading>Loading topics</Loading>)
  expect(screen.getByRole('status')).toHaveTextContent('Loading topics')
})

test('ListPaginator is only there for more than one page', async () => {
  const onPageChange = vi.fn()
  const props = { label: 'Pages of the topics', page: 0, pageSize: 10, onPageChange }
  const { rerender } = render(<ListPaginator {...props} total={10} />)
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument()

  rerender(<ListPaginator {...props} total={11} />)
  expect(screen.getByLabelText('Pages of the topics')).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: /next/i }))
  expect(onPageChange).toHaveBeenCalledWith(1)
})
