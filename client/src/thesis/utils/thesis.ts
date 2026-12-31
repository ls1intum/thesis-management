import type { IPublishedThesis, IThesis, IThesisOverview } from '@/thesis/requests/responses/thesis'
import { ThesisState } from '@/thesis/requests/responses/thesis'
import type { ILightUser, IUser } from '@/core/user/requests/responses/user'
import { GLOBAL_CONFIG } from '@/core/config/global'
import { hasPresentations } from '@/core/hooks/group-features'

export function isThesisClosed(thesis: Pick<IThesis, 'state'>) {
  return thesis.state === ThesisState.FINISHED || thesis.state === ThesisState.DROPPED_OUT
}

/**
 * The portal students submit the final thesis to: the one of the school the thesis belongs to,
 * otherwise the instance default.
 */
export function getThesisSubmissionPortalUrl(thesis: Pick<IThesis, 'submissionPortalUrl'>) {
  return thesis.submissionPortalUrl ?? GLOBAL_CONFIG.thesis_portal_url
}

export function checkMinimumThesisState(thesis: Pick<IThesis, 'states'>, state: ThesisState) {
  return (thesis.states ?? []).some((s) => s.state === state)
}

/** Whether somebody with this access may create the draft of a presentation for the thesis. */
export function canCreatePresentation(
  thesis: Pick<IThesis, 'state' | 'states'> & {
    researchGroup?: Parameters<typeof hasPresentations>[0]
  },
  access: { student: boolean },
) {
  return (
    access.student &&
    hasPresentations(thesis.researchGroup) &&
    checkMinimumThesisState(thesis, ThesisState.WRITING) &&
    !isThesisClosed(thesis)
  )
}

export function hasStudentAccess(
  thesis: Pick<IThesisOverview, 'students' | 'supervisors' | 'examiners'> | undefined,
  user: ILightUser | undefined,
) {
  if (!thesis) {
    return false
  }

  const users = [
    ...(thesis.students ?? []),
    ...(thesis.supervisors ?? []),
    ...(thesis.examiners ?? []),
  ]

  return Boolean(
    users.some((row) => row.userId === user?.userId) ||
    user?.groups?.some((name) => name === 'admin'),
  )
}

export function hasSupervisorAccess(
  thesis: IPublishedThesis | undefined,
  user: ILightUser | undefined,
) {
  if (!thesis) {
    return false
  }

  const users = [...(thesis.supervisors ?? []), ...(thesis.examiners ?? [])]

  return Boolean(
    users.some((row) => row.userId === user?.userId) ||
    user?.groups?.some((name) => name === 'admin'),
  )
}

export function hasExaminerAccess(
  thesis: IPublishedThesis | undefined,
  user: ILightUser | undefined,
) {
  return Boolean(
    (thesis?.examiners ?? []).some((row) => row.userId === user?.userId) ||
    user?.groups?.some((name) => name === 'admin'),
  )
}

/**
 * Whether the server gives the comments on the thesis document to somebody who can open the thesis: only to the
 * people of the thesis and to administrators, but not to staff who are in another research group now.
 */
export function canReadThesisComments(thesis: IThesis, user: IUser | undefined) {
  const isStaffOnly =
    !user?.groups?.some((name) => name === 'admin' || name === 'student') &&
    user?.groups?.some((name) => name === 'advisor' || name === 'supervisor')

  return (
    hasStudentAccess(thesis, user) &&
    (!isStaffOnly || user?.researchGroupId === thesis.researchGroup?.id)
  )
}
