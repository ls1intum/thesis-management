import type { ILightResearchGroup } from '@/core/group/requests/responses/researchGroup'
import { useAuthenticationContext } from '@/core/hooks/authentication'

type GroupFeatures = Partial<
  Pick<ILightResearchGroup, 'presentationsEnabled' | 'interviewsEnabled'>
>

export const hasPresentations = (group: GroupFeatures | undefined) =>
  group?.presentationsEnabled !== false

export const hasInterviews = (group: GroupFeatures | undefined) =>
  group?.interviewsEnabled !== false

/** Whether at least one group of the user has something, or none of them is known (yet). */
const useSomeGroup = (condition: (group: ILightResearchGroup) => boolean) => {
  const { researchGroups } = useAuthenticationContext()

  return researchGroups.length === 0 || researchGroups.some(condition)
}

export const useHasPresentations = () => useSomeGroup(hasPresentations)

export const useHasInterviews = () => useSomeGroup(hasInterviews)
