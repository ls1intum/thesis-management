import type { IMinimalUser } from '@/core/user/requests/responses/user'
import type {
  IDepartment,
  IMinimalSchool,
} from '@/core/organization/requests/responses/organization'

export interface IMinimalResearchGroup {
  id: string
  name: string
  websiteUrl?: string
}

export interface ILightResearchGroup extends IMinimalResearchGroup {
  head: IMinimalUser
  abbreviation: string
  /** Groups use presentations and interviews until they turn them off. */
  presentationsEnabled?: boolean
  interviewsEnabled?: boolean
}

export interface IResearchGroup extends ILightResearchGroup {
  description: string
  campus: string
  school?: IMinimalSchool
  department?: IDepartment
  memberCount?: number
}

export interface IOpenWorkItem {
  id: string
  title: string
}

/** The open topics and theses of a group that one of its members is responsible for. */
export interface IMemberOpenWork {
  topics?: IOpenWorkItem[]
  theses?: IOpenWorkItem[]
  /** Number of further theses that the person who asks cannot open. */
  hiddenTheses?: number
  /** What the member does in the listed topics and theses. */
  roles?: ('EXAMINER' | 'SUPERVISOR')[]
}
