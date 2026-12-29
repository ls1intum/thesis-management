import type { Dispatch, SetStateAction } from 'react'
import React from 'react'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import type {
  ApplicationState,
  IApplication,
} from '@/core/application/requests/responses/application'
import type { ITopicOverview } from '@/core/topic/requests/responses/topic'

export interface IApplicationsFilters {
  search?: string
  states?: ApplicationState[]
  topics?: string[]
  types?: string[]
  includeSuggestedTopics?: boolean
}

export interface IApplicationsSort {
  column: 'createdAt' | 'updatedAt' | 'reviewedAt'
  direction: 'asc' | 'desc'
}

export interface IApplicationsContext {
  topics: ITopicOverview[] | undefined
  /** `undefined` until the first request is answered. */
  applications: PaginationResponse<IApplication> | undefined
  /** The applications still are those from before the last change of page, order or filters. */
  isLoading: boolean
  filters: IApplicationsFilters
  /** Topics the user examines or supervises. They limit the list until the user chooses topics (or none). */
  ownTopics: { available: boolean; chosen: boolean }
  /** Without `topics`, the list is limited to the own topics again. */
  setFilters: Dispatch<SetStateAction<IApplicationsFilters>>
  sort: IApplicationsSort
  setSort: Dispatch<SetStateAction<IApplicationsSort>>
  page: number
  setPage: Dispatch<SetStateAction<number>>
  limit: number
  updateApplication: (application: IApplication) => unknown
  removeApplication: (applicationId: string) => unknown
  fetchApplication: (applicationId: string) => Promise<IApplication | null>
  // User ID of the student whose applications are listed; while set, the other filters are not applied.
  studentFilter?: string
  clearStudentFilter?: () => unknown
}

export const ApplicationsContext = React.createContext<IApplicationsContext | undefined>(undefined)
