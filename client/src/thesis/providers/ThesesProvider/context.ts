import type { Dispatch, SetStateAction } from 'react'
import React from 'react'
import type { IThesisOverview, ThesisState } from '@/thesis/requests/responses/thesis'
import type { PaginationResponse } from '@/core/requests/responses/pagination'

export interface IThesesFilters {
  search?: string
  states?: ThesisState[]
  types?: string[]
}

export interface IThesesSort {
  column: 'startDate' | 'endDate' | 'createdAt'
  direction: 'asc' | 'desc'
}

export interface IThesesContext {
  theses: PaginationResponse<IThesisOverview> | undefined
  /** `theses` still shows the previous result. */
  isLoading: boolean
  filters: IThesesFilters
  setFilters: Dispatch<SetStateAction<IThesesFilters>>
  sort: IThesesSort
  setSort: Dispatch<SetStateAction<IThesesSort>>
  page: number
  setPage: Dispatch<SetStateAction<number>>
  limit: number
}

export const ThesesContext = React.createContext<IThesesContext | undefined>(undefined)
