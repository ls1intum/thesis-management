import { describe, expect, test, vi } from 'vitest'

vi.mock('@/core/config/global', () => ({
  GLOBAL_CONFIG: {
    thesis_files: {
      PRESENTATION: {
        label: 'Presentation',
        description: 'Presentation (PDF)',
        accept: 'pdf',
        required: true,
      },
      LOG: { label: 'Log', description: 'Log (PDF)', accept: 'pdf', required: false },
    },
  },
}))

import {
  getSubmissionProblem,
  getThesisFiles,
} from '@/thesis/pages/ThesisPage/components/ThesisWritingSection/thesisFiles'

const uploaded = (fileId: string, type: string) => ({
  fileId,
  type,
  filename: 'file.pdf',
  uploadName: 'file.pdf',
  uploadedAt: '2026-04-01T10:00:00Z',
  uploadedBy: { userId: 'u1', firstName: 'Ada', lastName: 'Lovelace', avatar: null },
})

describe('files of a thesis', () => {
  test('count the versions of every type, the newest first', () => {
    const [thesis, presentation] = getThesisFiles({
      files: [uploaded('t2', 'THESIS'), uploaded('p1', 'PRESENTATION'), uploaded('t1', 'THESIS')],
    })

    expect(thesis.versions.map(({ fileId, version }) => [fileId, version])).toEqual([
      ['t2', 2],
      ['t1', 1],
    ])
    expect(presentation.versions.map(({ version }) => version)).toEqual([1])
  })

  test('name what is missing for the final submission', () => {
    expect(getSubmissionProblem(getThesisFiles({}))).toBe(
      'You can mark the submission as final once “Thesis (PDF)” and “Presentation (PDF)” are uploaded.',
    )
    expect(getSubmissionProblem(getThesisFiles({ files: [uploaded('t1', 'THESIS')] }))).toBe(
      'You can mark the submission as final once “Presentation (PDF)” is uploaded.',
    )
    expect(
      getSubmissionProblem(
        getThesisFiles({ files: [uploaded('t1', 'THESIS'), uploaded('p1', 'PRESENTATION')] }),
      ),
    ).toBeUndefined()
  })
})
