import { useRef, useState } from 'react'
import { expect, it } from 'vitest'
import { render, screen, userEvent } from '@/../test/render'
import type { IApplicationsContext } from '@/core/application/providers/ApplicationsProvider/context'
import { ApplicationsContext } from '@/core/application/providers/ApplicationsProvider/context'
import type { IApplication } from '@/core/application/requests/responses/application'
import { useApplicationNavigation } from './useApplicationNavigation'

const LIMIT = 2
const pages = [['a', 'b'], ['c', 'd'], ['e']].map((ids, page, all) => ({
  content: ids.map((applicationId) => ({ applicationId }) as IApplication),
  totalElements: 5,
  last: page === all.length - 1,
}))

const Neighbours = () => {
  const [selected, setSelected] = useState<IApplication>()
  const list = useRef<HTMLButtonElement>(null)
  const { position, total, hasPrevious, hasNext } = useApplicationNavigation(
    selected,
    setSelected,
    list,
  )

  return (
    <>
      <p>
        {hasPrevious && '<'} {selected?.applicationId ?? '-'} {position ?? '-'} of {total}{' '}
        {hasNext && '>'}
      </p>
      <button ref={list} aria-label='List' />
    </>
  )
}

const Page = () => {
  const [page, setPage] = useState(0)

  return (
    <ApplicationsContext
      value={
        {
          applications: pages[page],
          page,
          setPage,
          limit: LIMIT,
        } as unknown as IApplicationsContext
      }
    >
      <Neighbours />
    </ApplicationsContext>
  )
}

it('goes to the neighbours with the arrow keys, also over the borders of a page', async () => {
  const { container } = render(<Page />)
  const expectText = (text: string) => expect(container).toHaveTextContent(text)

  expectText('- - of 5 >')
  for (const text of ['a 1 of 5 >', '< b 2 of 5 >', '< c 3 of 5 >', '< d 4 of 5 >', '< e 5 of 5']) {
    await userEvent.keyboard('{ArrowRight}')
    expectText(text)
  }

  // There is nothing after the last one
  await userEvent.keyboard('{ArrowRight}')
  expectText('< e 5 of 5')

  for (const text of ['< d 4 of 5 >', '< c 3 of 5 >', '< b 2 of 5 >', 'a 1 of 5 >']) {
    await userEvent.keyboard('{ArrowLeft}')
    expectText(text)
  }
})

it('also goes up and down in the list, but lets them scroll through an open application', async () => {
  const { container } = render(<Page />)
  const expectText = (text: string) => expect(container).toHaveTextContent(text)

  // Nothing is open, so there is nothing to scroll
  await userEvent.keyboard('{ArrowDown}')
  expectText('a 1 of 5 >')

  await userEvent.keyboard('{ArrowDown}')
  expectText('a 1 of 5 >')

  screen.getByRole('button', { name: 'List' }).focus()
  await userEvent.keyboard('{ArrowDown}{ArrowDown}')
  expectText('< c 3 of 5 >')
  await userEvent.keyboard('{ArrowUp}')
  expectText('< b 2 of 5 >')
})
