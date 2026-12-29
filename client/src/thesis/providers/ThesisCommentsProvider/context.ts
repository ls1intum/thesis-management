import type { IThesis, IThesisComment } from '@/thesis/requests/responses/thesis'
import type { Dispatch, SetStateAction } from 'react'
import React from 'react'
import type { PaginationResponse } from '@/core/requests/responses/pagination'

export interface IThesisCommentsContext {
  thesis: IThesis
  comments: PaginationResponse<IThesisComment> | undefined
  /** The comments could not be loaded. Nobody knows whether there are any. */
  hasFailed: boolean
  onRetry: () => void
  limit: number
  page: number
  setPage: Dispatch<SetStateAction<number>>
  posting: boolean
  deleteComment: (comment: IThesisComment) => unknown
  /** Resolves to `false` when the comment could not be posted. */
  postComment: (message: string, file: File | undefined) => Promise<boolean>
}

export const ThesisCommentsContext = React.createContext<IThesisCommentsContext | undefined>(
  undefined,
)
