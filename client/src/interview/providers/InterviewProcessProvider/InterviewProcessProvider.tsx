import type { PropsWithChildren } from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { IInterviewProcessContext } from '@/interview/providers/InterviewProcessProvider/context'
import { InterviewProcessContext } from '@/interview/providers/InterviewProcessProvider/context'
import { doRequest } from '@/core/requests/request'
import { formatDate } from '@/core/utils/format'
import { showSimpleError } from '@/core/utils/notification'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import type {
  IIntervieweeLightWithNextSlot,
  IInterviewSlot,
} from '@/interview/requests/responses/interview'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import { useParams } from 'react-router'

interface IInterviewProcessProviderProps {
  excludeBookedSlots?: boolean
  autoFetchInterviewees?: boolean
}

/** Slots per day in the time zone of the user, such as `2026-12-27`, in the order of their start. */
const groupSlotsByDate = (slots: IInterviewSlot[]) => {
  const days: Record<string, IInterviewSlot[]> = {}
  slots
    .map((slot) => ({
      ...slot,
      startDate: new Date(slot.startDate),
      endDate: new Date(slot.endDate),
    }))
    .sort((a, b) => a.startDate.getTime() - b.startDate.getTime())
    .forEach((slot) => {
      const day = formatDate(slot.startDate)
      days[day] = [...(days[day] ?? []), slot]
    })
  return days
}

const InterviewProcessProvider = (props: PropsWithChildren<IInterviewProcessProviderProps>) => {
  const { children, excludeBookedSlots, autoFetchInterviewees = true } = props
  const { processId } = useParams<{ processId: string }>()

  const [interviewSlots, setInterviewSlots] = useState<Record<string, IInterviewSlot[]>>({})
  const [interviewSlotsLoading, setInterviewSlotsLoading] = useState(true)
  const [interviewSlotsFailed, setInterviewSlotsFailed] = useState(false)

  const [bookingLoading, setBookingLoading] = useState(false)

  const [interviewees, setInterviewees] = useState<IIntervieweeLightWithNextSlot[]>([])
  const [intervieweesLoading, setIntervieweesLoading] = useState(false)
  const [intervieweesFailed, setIntervieweesFailed] = useState(false)

  const listRequest = useRef(0)

  const [searchIntervieweeKey, setSearchIntervieweeKey] = useState('')
  const [state, setState] = useState<string>('ALL')

  const fetchInterviewSlots = useCallback(() => {
    setInterviewSlotsLoading(true)

    return doRequest<IInterviewSlot[]>(
      `/v2/interview-process/${processId}/interview-slots`,
      {
        method: 'GET',
        requiresAuth: true,
        params: {
          excludeBooked: excludeBookedSlots ? 'true' : 'false',
        },
      },
      (res) => {
        if (res.ok) {
          setInterviewSlots(groupSlotsByDate(res.data ?? []))
        } else {
          showSimpleError(getApiResponseErrorMessage(res))
        }
        setInterviewSlotsFailed(!res.ok)
        setInterviewSlotsLoading(false)
      },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps -- excludeBookedSlots is read at call time; rebinding when it toggles is intentionally avoided so in-flight fetches keep their captured value
  }, [processId])

  const fetchPossibleInterviewees = useCallback(
    (
      searchQuery: string = '',
      topicState: string = '',
      updateState: boolean = true,
    ): Promise<IIntervieweeLightWithNextSlot[] | undefined> => {
      setIntervieweesLoading(true)
      if (updateState) listRequest.current += 1
      const request = listRequest.current

      return new Promise((resolve) => {
        doRequest<PaginationResponse<IIntervieweeLightWithNextSlot>>(
          `/v2/interview-process/${processId}/interviewees`,
          {
            method: 'GET',
            requiresAuth: true,
            params: {
              searchQuery,
              limit: 100,
              state: topicState !== 'ALL' ? topicState : '',
            },
          },
          (res) => {
            const content = res.ok ? (res.data.content ?? []) : undefined
            // A slow answer must not replace the one to a later search
            if (updateState && request === listRequest.current) {
              setInterviewees(content ?? [])
              setIntervieweesFailed(!content)
            }
            if (!res.ok) showSimpleError(getApiResponseErrorMessage(res))
            setIntervieweesLoading(false)
            resolve(content)
          },
        )
      })
    },
    [processId],
  )

  /** Loads the list again as it is filtered at the moment. */
  const refreshInterviewees = useCallback(() => {
    if (autoFetchInterviewees) {
      void fetchPossibleInterviewees(searchIntervieweeKey, state)
    }
  }, [autoFetchInterviewees, fetchPossibleInterviewees, searchIntervieweeKey, state])

  const addIntervieweesToProcess = useCallback(
    (intervieweeApplicationIds: string[]): Promise<boolean> => {
      if (!processId) return Promise.resolve(false)

      setIntervieweesLoading(true)

      return new Promise<boolean>((resolve) => {
        doRequest<unknown>(
          `/v2/interview-process/${processId}/interviewees`,
          {
            method: 'POST',
            requiresAuth: true,
            data: {
              intervieweeApplicationIds,
            },
          },
          (res) => {
            setIntervieweesLoading(false)
            if (res.ok) {
              refreshInterviewees()
            } else {
              showSimpleError(getApiResponseErrorMessage(res))
            }
            resolve(res.ok)
          },
        )
      })
    },
    [processId, refreshInterviewees],
  )

  const bookSlot = useCallback(
    (slotId: string, intervieweeUserId: string, onSuccess?: () => void) => {
      setBookingLoading(true)

      return doRequest<IInterviewSlot>(
        `/v2/interview-process/${processId}/slot/${slotId}/book`,
        {
          method: 'PUT',
          requiresAuth: true,
          data: {
            intervieweeUserId: intervieweeUserId,
          },
        },
        (res) => {
          setBookingLoading(false)

          if (res.ok) {
            fetchInterviewSlots()
            refreshInterviewees()
            onSuccess?.()
          } else {
            showSimpleError(getApiResponseErrorMessage(res))
          }
        },
      )
    },
    [processId, fetchInterviewSlots, refreshInterviewees],
  )

  const cancelSlot = useCallback(
    (slotId: string, onCancelSucessfull?: () => void) => {
      setBookingLoading(true)

      return doRequest<IInterviewSlot>(
        `/v2/interview-process/${processId}/slot/${slotId}/cancel`,
        {
          method: 'PUT',
          requiresAuth: true,
        },
        (res) => {
          setBookingLoading(false)

          if (res.ok) {
            fetchInterviewSlots()
            refreshInterviewees()
            onCancelSucessfull?.()
          } else {
            showSimpleError(getApiResponseErrorMessage(res))
          }
        },
      )
    },
    [processId, fetchInterviewSlots, refreshInterviewees],
  )

  useEffect(() => {
    // reset when process changes
    setInterviewSlots({})
    setInterviewees([])

    fetchInterviewSlots()
    if (autoFetchInterviewees) {
      void fetchPossibleInterviewees()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- autoFetchInterviewees is read at call time; only refetch when processId or the fetch callbacks change
  }, [processId, fetchInterviewSlots, fetchPossibleInterviewees])

  const contextState = useMemo<IInterviewProcessContext>(() => {
    return {
      processId,

      interviewSlots,
      interviewSlotsLoading,
      interviewSlotsFailed,
      fetchInterviewSlots,

      bookingLoading,
      bookSlot,

      interviewees,
      intervieweesLoading,
      intervieweesFailed,
      fetchPossibleInterviewees,

      addIntervieweesToProcess,

      cancelSlot,

      searchIntervieweeKey,
      setSearchIntervieweeKey,
      state,
      setState,
    }
  }, [
    processId,
    interviewSlots,
    interviewSlotsLoading,
    interviewSlotsFailed,
    fetchInterviewSlots,
    bookingLoading,
    bookSlot,
    interviewees,
    intervieweesLoading,
    intervieweesFailed,
    fetchPossibleInterviewees,
    cancelSlot,
    addIntervieweesToProcess,
    searchIntervieweeKey,
    setSearchIntervieweeKey,
    state,
    setState,
  ])

  return <InterviewProcessContext value={contextState}>{children}</InterviewProcessContext>
}

export default InterviewProcessProvider
