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
}

export interface IResearchGroup extends ILightResearchGroup {
  description: string
  campus: string
  school?: IMinimalSchool
  department?: IDepartment
  memberCount?: number
}
