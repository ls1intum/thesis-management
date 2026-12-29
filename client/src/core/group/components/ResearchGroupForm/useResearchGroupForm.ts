import { useStoredForm } from '@/core/group/hooks/useStoredForm'
import type { IResearchGroup } from '@/core/group/requests/responses/researchGroup'
import { findAddressProblem } from '@/core/group/utils/validation'
import { formatUser } from '@/core/utils/format'

export const MAX_DESCRIPTION_LENGTH = 500
const MAX_ABBREVIATION_LENGTH = 10

/** What the server needs to create or change a research group. */
export interface IResearchGroupPayload {
  /** An empty name keeps the head as it is. */
  headUsername: string
  name: string
  abbreviation: string
  campus: string
  description: string
  websiteUrl: string
  schoolId: string | null
  departmentId: string | null
}

export const valuesOf = (group: Partial<IResearchGroup> = {}) => ({
  name: group.name ?? '',
  abbreviation: group.abbreviation ?? '',
  campus: group.campus ?? null,
  description: group.description ?? '',
  websiteUrl: group.websiteUrl ?? '',
  // The username of the current head is not part of the group. The server keeps the head without one.
  head: group.head ? { username: '', name: formatUser(group.head) || 'Unknown person' } : null,
  schoolId: group.school?.id ?? null,
  departmentId: group.department?.id ?? null,
})

type ResearchGroupValues = ReturnType<typeof valuesOf>

const findAbbreviationProblem = (abbreviation: string) => {
  if (!abbreviation) {
    return 'Enter an abbreviation.'
  }
  return abbreviation.length > MAX_ABBREVIATION_LENGTH
    ? `Use at most ${MAX_ABBREVIATION_LENGTH} characters.`
    : undefined
}

const validate = (values: ResearchGroupValues) => ({
  name: values.name.trim().length < 2 ? 'Enter a name with at least 2 characters.' : undefined,
  head: values.head ? undefined : 'Choose the head of the group.',
  abbreviation: findAbbreviationProblem(values.abbreviation),
  websiteUrl: findAddressProblem(values.websiteUrl),
  description:
    values.description.length > MAX_DESCRIPTION_LENGTH
      ? `Use at most ${MAX_DESCRIPTION_LENGTH} characters.`
      : undefined,
})

export const toPayload = ({ head, campus, ...values }: ResearchGroupValues) => ({
  ...values,
  headUsername: head?.username ?? '',
  campus: campus ?? '',
})

/** Data of a research group, or of a new one. */
export const useResearchGroupForm = (group?: Partial<IResearchGroup>) =>
  useStoredForm(valuesOf(group), validate)
