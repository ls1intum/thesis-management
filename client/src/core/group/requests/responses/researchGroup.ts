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
  /** Changes with the logo. Groups without a logo have none. */
  logoVersion?: string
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
  /** What the member does in the listed topics and theses. */
  roles?: ('EXAMINER' | 'SUPERVISOR')[]
}
