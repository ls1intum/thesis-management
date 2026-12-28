import type { ReactNode } from 'react'
import { describe, expect, test, vi } from 'vitest'
import { render, screen } from '@/../test/render'
import ThesisProposalSection from '@/thesis/pages/ThesisPage/components/ThesisProposalSection/ThesisProposalSection'

// Who may do what with the proposal. Supervisors and examiners have the access of students as well.

const context = vi.hoisted(() => ({
  thesis: {} as Record<string, unknown>,
  access: { student: false, supervisor: false, examiner: false },
}))

vi.mock('@/core/hooks/authentication', () => ({ useLoggedInUser: () => ({ userId: 'user-1' }) }))
vi.mock('@/core/components/AuthenticatedFilePreview/AuthenticatedFilePreview', () => ({
  AuthenticatedFilePreview: ({
    children,
  }: {
    children: (document: null, actions: null) => ReactNode
  }) => children(null, null),
}))
vi.mock('@/thesis/providers/ThesisProvider/hooks', () => ({
  useLoadedThesisContext: () => ({ ...context, updateThesis: vi.fn() }),
  useThesisUpdateAction: () => [false, vi.fn()],
}))

const proposal = {
  proposalId: 'proposal-1',
  filename: 'proposal.pdf',
  createdAt: '2026-04-01T10:00:00Z',
  createdBy: { userId: 'u1', firstName: 'Ada', lastName: 'Lovelace', avatar: null },
}

const actionsFor = (
  role: 'nobody' | 'student' | 'supervisor',
  state: string,
  proposals: Array<typeof proposal>,
) => {
  context.thesis = {
    thesisId: 'thesis-1',
    type: 'MASTER',
    state,
    states: [{ state: 'PROPOSAL' }],
    proposals,
  }
  context.access = {
    student: role !== 'nobody',
    supervisor: role === 'supervisor',
    examiner: false,
  }

  const { unmount } = render(<ThesisProposalSection />)
  const names = ['Upload proposal', 'Upload new version', 'Request changes', 'Accept proposal']
  const found = names.filter((name) => screen.queryByRole('button', { name }))
  unmount()
  return found
}

describe('ThesisProposalSection', () => {
  test('offers the upload to students and supervisors only', () => {
    expect(actionsFor('nobody', 'PROPOSAL', [])).toEqual([])
    expect(actionsFor('student', 'PROPOSAL', [])).toEqual(['Upload proposal'])
    expect(actionsFor('student', 'PROPOSAL', [proposal])).toEqual(['Upload new version'])
    expect(actionsFor('student', 'WRITING', [proposal])).toEqual([])
  })

  test('lets supervisors decide once there is a proposal', () => {
    expect(actionsFor('supervisor', 'PROPOSAL', [])).toEqual(['Upload proposal'])
    expect(actionsFor('supervisor', 'PROPOSAL', [proposal])).toEqual([
      'Upload new version',
      'Request changes',
      'Accept proposal',
    ])
    expect(actionsFor('supervisor', 'WRITING', [proposal])).toEqual(['Upload new version'])
    expect(actionsFor('supervisor', 'FINISHED', [proposal])).toEqual([])
  })
})
