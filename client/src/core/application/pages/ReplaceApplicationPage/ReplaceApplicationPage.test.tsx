import { Link, MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, test, vi } from 'vitest'

const requestMock = vi.hoisted(() => ({ doRequest: vi.fn() }))
const notifyMock = vi.hoisted(() => ({ showSimpleError: vi.fn(), showSimpleSuccess: vi.fn() }))

vi.mock('@/core/requests/request', () => requestMock)
vi.mock('@/core/utils/notification', () => notifyMock)
// Has its own tests
vi.mock('@/core/user/components/UserInformationForm/UserInformationForm', () => ({
  default: ({ onComplete, submitLabel }: { onComplete: () => void; submitLabel: string }) => (
    <>
      <input aria-label='Projects' />
      <button type='button' onClick={onComplete}>
        {submitLabel}
      </button>
    </>
  ),
}))

import { act, render, screen, userEvent, waitFor, within } from '@/../test/render'
import ReplaceApplicationPage from './ReplaceApplicationPage'

const group = { id: 'g1', name: 'Applied Software Engineering', abbreviation: 'ASE' }
const otherGroup = { id: 'g2', name: 'Data Science', abbreviation: 'DSA' }

const topic = {
  topicId: 't1',
  title: 'Automated Code Review',
  state: 'OPEN',
  thesisTypes: ['BACHELOR', 'MASTER'],
  researchGroup: group,
}
const otherTopic = {
  topicId: 't2',
  title: 'Anomaly Detection',
  state: 'OPEN',
  thesisTypes: ['GUIDED_RESEARCH', 'BACHELOR'],
  researchGroup: otherGroup,
}

const application = {
  applicationId: 'a1',
  state: 'NOT_ASSESSED',
  thesisTitle: 'My own idea',
  thesisType: 'MASTER',
  motivation: '<p>I like it.</p>',
  desiredStartDate: '2027-04-01T00:00:00',
  researchGroup: group,
}

interface IRequestOptions {
  method: string
  data?: unknown
}
type Respond = (response: { ok: boolean; status: number; data?: unknown }) => void

let answers: Record<string, unknown>
const sendApplication = vi.fn((_url: string, _options: IRequestOptions) =>
  Promise.resolve({ ok: true, status: 200, data: {} }),
)

const open = (path: string) => {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Link to='/submit-application'>Menu entry</Link>
      <Routes>
        <Route path='/submit-application/:topicId?' element={<ReplaceApplicationPage />} />
        <Route path='/edit-application/:applicationId' element={<ReplaceApplicationPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

const steps = () =>
  within(screen.getByRole('navigation', { name: 'Steps' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent)
const currentStep = () =>
  within(screen.getByRole('navigation', { name: 'Steps' }))
    .getAllByRole('listitem')
    .find((item) => item.getAttribute('aria-current') === 'step')?.textContent

const click = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))
const continueWithInformation = () => click('Save and continue')

const choose = async (label: RegExp, option: string) => {
  await userEvent.click(screen.getByRole('combobox', { name: label }))
  await userEvent.click(await screen.findByRole('option', { name: option }))
}

const writeMotivation = async (text: string) => {
  const editor = screen.getByRole('textbox', { name: /^Motivation/ })
  // The editor is a contenteditable element, which jsdom supports only in parts
  await act(async () => {
    const { editor: tiptap } = editor as unknown as {
      editor: { commands: { setContent: (html: string, options: object) => void } }
    }
    tiptap.commands.setContent(text, { emitUpdate: true })
    await Promise.resolve()
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  window.scrollTo = vi.fn()
  const page = (content: unknown[]) => ({ content, totalElements: content.length, totalPages: 1 })
  answers = {
    '/v2/topics': page([topic, otherTopic]),
    '/v2/topics/t1': topic,
    '/v2/topics/t2': otherTopic,
    '/v2/applications/a1': application,
    '/v2/research-groups': page([group, otherGroup]),
    '/v2/research-groups/light': [group, otherGroup],
  }
  requestMock.doRequest.mockImplementation(
    (url: string, options: IRequestOptions, respond?: Respond) => {
      if (!respond) {
        return sendApplication(url, options)
      }
      const data = url.endsWith('/application-limit') ? {} : answers[url]
      respond({ ok: data !== undefined, status: data ? 200 : 404, data })
      return () => undefined
    },
  )
})

describe('Steps', () => {
  test('start with the choice of a topic', () => {
    open('/submit-application')
    expect(screen.getByRole('heading', { level: 1, name: 'Submit application' })).toBeVisible()
    expect(steps()).toEqual(['1Topic', '2Your information', '3Your application'])
    expect(currentStep()).toBe('1Topic')
    expect(screen.getByRole('listitem', { name: 'Automated Code Review' })).toBeVisible()
  })

  test('lead to the application with the next heading in focus', async () => {
    open('/submit-application')
    await userEvent.click(screen.getByRole('link', { name: 'Apply for Automated Code Review' }))
    await waitFor(() => expect(currentStep()).toBe('2Your information'))
    expect(screen.getByRole('heading', { name: 'Your information' })).toHaveFocus()

    await continueWithInformation()
    expect(currentStep()).toBe('3Your application')
    expect(screen.getByRole('heading', { name: 'Your application' })).toHaveFocus()
    expect(screen.getByRole('link', { name: 'Automated Code Review' })).toHaveAttribute(
      'href',
      '/topics/t1',
    )
  })

  test('back keep what was entered', async () => {
    open('/submit-application/t1')
    await userEvent.type(screen.getByRole('textbox', { name: 'Projects' }), 'Engine')
    await continueWithInformation()
    await choose(/^Thesis type/, 'Bachelor Thesis')

    await click('Done: Your information')
    expect(currentStep()).toBe('2Your information')
    expect(screen.getByRole('textbox', { name: 'Projects' })).toHaveValue('Engine')

    await continueWithInformation()
    expect(screen.getByRole('combobox', { name: /^Thesis type/ })).toHaveTextContent(
      'Bachelor Thesis',
    )
  })

  test('back to another topic keep only what fits to it', async () => {
    open('/submit-application/t1')
    await continueWithInformation()
    await choose(/^Thesis type/, 'Master Thesis')
    await writeMotivation('<p>I like it.</p>')

    await click('Done: Topic')
    await userEvent.click(await screen.findByRole('link', { name: 'Apply for Anomaly Detection' }))
    await waitFor(() => expect(currentStep()).toBe('2Your information'))
    await continueWithInformation()

    expect(screen.getByRole('link', { name: 'Anomaly Detection' })).toBeVisible()
    expect(screen.getByRole('textbox', { name: /^Motivation/ })).toHaveTextContent('I like it.')
    await click('Submit application')
    expect(screen.getByText('Choose a thesis type.')).toBeVisible()
    expect(sendApplication).not.toHaveBeenCalled()
  })
})

describe('An application', () => {
  test('names what is missing', async () => {
    open('/submit-application/t1')
    await continueWithInformation()
    await click('Submit application')
    expect(screen.getByText('Choose a thesis type.')).toBeVisible()
    expect(screen.getByText('Describe your motivation.')).toBeVisible()
    expect(sendApplication).not.toHaveBeenCalled()
  })

  test('is sent with the consent from the information step', async () => {
    open('/submit-application/t1')
    await continueWithInformation()
    await choose(/^Thesis type/, 'Master Thesis')
    await writeMotivation('<p>I like it.</p>')
    await click('Submit application')

    expect(await screen.findByRole('heading', { name: 'Application submitted' })).toHaveFocus()
    expect(sendApplication).toHaveBeenCalledExactlyOnceWith(
      '/v2/applications',
      expect.objectContaining({
        method: 'POST',
        data: {
          topicId: 't1',
          researchGroupId: 'g1',
          thesisTitle: null,
          thesisType: 'MASTER',
          desiredStartDate: expect.any(Date) as Date,
          motivation: '<p>I like it.</p>',
          consentToPrivacyPolicy: true,
        },
      }),
    )
    expect(screen.queryByRole('button', { name: /Your information/ })).not.toBeInTheDocument()
  })

  test('can be followed by another one', async () => {
    open('/submit-application/t1')
    await continueWithInformation()
    await choose(/^Thesis type/, 'Master Thesis')
    await writeMotivation('<p>I like it.</p>')
    await click('Submit application')
    await screen.findByRole('heading', { name: 'Application submitted' })

    await userEvent.click(screen.getByRole('link', { name: 'Menu entry' }))
    await userEvent.click(await screen.findByRole('link', { name: 'Apply for Anomaly Detection' }))
    await waitFor(() => expect(currentStep()).toBe('2Your information'))
  })

  test('stays when it could not be sent', async () => {
    sendApplication.mockResolvedValueOnce({ ok: false, status: 500, data: {} })
    open('/submit-application/t1')
    await continueWithInformation()
    await choose(/^Thesis type/, 'Master Thesis')
    await writeMotivation('<p>I like it.</p>')
    await click('Submit application')
    await waitFor(() => expect(notifyMock.showSimpleError).toHaveBeenCalled())
    expect(screen.getByRole('textbox', { name: /^Motivation/ })).toHaveTextContent('I like it.')
  })

  test('for a topic with one thesis type needs no choice', async () => {
    answers['/v2/topics/t1'] = { ...topic, thesisTypes: ['MASTER'] }
    open('/submit-application/t1')
    await continueWithInformation()
    expect(screen.getByRole('combobox', { name: /^Thesis type/ })).toHaveTextContent(
      'Master Thesis',
    )
  })

  test('for an own topic needs a title and a research group', async () => {
    open('/submit-application')
    await click('Suggest your own topic')
    await continueWithInformation()
    await click('Submit application')
    expect(screen.getByText('Enter a title for your topic.')).toBeVisible()
    expect(screen.getByText('Choose a research group.')).toBeVisible()

    await userEvent.type(screen.getByRole('textbox', { name: /^Thesis title/ }), 'My own idea')
    await choose(/^Research group/, 'Data Science')
    await choose(/^Thesis type/, 'Guided Research')
    await writeMotivation('<p>I like it.</p>')
    await click('Submit application')
    await waitFor(() => expect(sendApplication).toHaveBeenCalled())
    expect(sendApplication.mock.calls[0][1].data).toMatchObject({
      topicId: undefined,
      researchGroupId: 'g2',
      thesisTitle: 'My own idea',
      thesisType: 'GUIDED_RESEARCH',
    })

    // The menu leads to another application
    await screen.findByRole('heading', { name: 'Application submitted' })
    await userEvent.click(screen.getByRole('link', { name: 'Menu entry' }))
    expect(currentStep()).toBe('1Topic')
  })

  test('for an own topic goes to the only research group there is', async () => {
    answers['/v2/research-groups'] = { content: [group], totalElements: 1 }
    open('/submit-application')
    await click('Suggest your own topic')
    await continueWithInformation()
    expect(screen.getByRole('combobox', { name: /^Research group/ })).toHaveValue(group.name)
  })
})

describe('Nobody can apply', () => {
  test.each([
    ['is paused', { ...topic, state: 'PAUSED' }, 'This topic is not accepting applications'],
    ['does not exist', undefined, 'This topic does not exist'],
  ])('for a topic that %s', (state, data, title) => {
    answers['/v2/topics/t1'] = data
    open('/submit-application/t1')
    expect(screen.getByRole('heading', { name: title })).toBeVisible()
    expect(screen.queryAllByText('Applications are paused at the moment.')).toHaveLength(
      state === 'is paused' ? 1 : 0,
    )
    expect(screen.queryByRole('button', { name: 'Save and continue' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Choose another topic' })).toHaveAttribute(
      'href',
      '/submit-application',
    )
  })
})

describe('A submitted application', () => {
  test('is edited in two steps and stays in its research group', async () => {
    open('/edit-application/a1')
    expect(screen.getByRole('heading', { level: 1, name: 'Edit application' })).toBeVisible()
    expect(steps()).toEqual(['1Your information', '2Your application'])
    await continueWithInformation()

    expect(screen.getByRole('textbox', { name: /^Thesis title/ })).toHaveValue('My own idea')
    expect(screen.getByRole('group', { name: 'Research group' })).toHaveTextContent(group.name)
    await click('Save changes')

    expect(await screen.findByRole('heading', { name: 'Application updated' })).toHaveFocus()
    const [url, options] = sendApplication.mock.calls[0]
    expect(url).toBe('/v2/applications/a1')
    expect(options.method).toBe('PUT')
    expect(options.data).toMatchObject({ researchGroupId: 'g1', thesisType: 'MASTER' })
    expect(options.data).not.toHaveProperty('consentToPrivacyPolicy')
  })

  test('that cannot be loaded does not turn into a new one', () => {
    answers['/v2/applications/a1'] = undefined
    open('/edit-application/a1')
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Save and continue' })).not.toBeInTheDocument()
  })
})
