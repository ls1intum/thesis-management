import type { Dispatch, SetStateAction } from 'react'
import React from 'react'
import type {
  IIntervieweeLightWithNextSlot,
  IInterviewSlot,
} from '@/interview/requests/responses/interview'

export interface IInterviewProcessContext {
  processId: string | undefined

  /** Per day in the time zone of the user, such as `2026-12-27`. */
  interviewSlots: Record<string, IInterviewSlot[]>
  interviewSlotsLoading: boolean
  /** The slots could not be loaded, so nobody knows which ones there are. */
  interviewSlotsFailed: boolean
  fetchInterviewSlots: () => void

  // booking
  bookingLoading: boolean
  bookSlot: (slotId: string, intervieweeUserId: string, onSuccess?: () => void) => void

  // interviewees
  interviewees: IIntervieweeLightWithNextSlot[]
  intervieweesLoading: boolean
  /** The list could not be loaded, so nobody knows whether there are interviewees. */
  intervieweesFailed: boolean
  /** Resolves with `undefined` if it failed. */
  fetchPossibleInterviewees: (
    searchQuery?: string,
    state?: string,
    updateState?: boolean,
  ) => Promise<IIntervieweeLightWithNextSlot[] | undefined>

  // add interviewees to existing process
  /** Resolves with whether it worked. */
  addIntervieweesToProcess: (intervieweeApplicationIds: string[]) => Promise<boolean>

  // cancel interview
  cancelSlot: (slotId: string, onCancelSucessfull?: () => void) => void

  // search and filter
  searchIntervieweeKey: string
  setSearchIntervieweeKey: Dispatch<SetStateAction<string>>
  state: string
  setState: Dispatch<SetStateAction<string>>
}

export const InterviewProcessContext = React.createContext<IInterviewProcessContext | undefined>(
  undefined,
)
