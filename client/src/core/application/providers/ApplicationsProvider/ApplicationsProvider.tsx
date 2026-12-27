import type { PropsWithChildren, ReactNode } from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { doRequest } from '@/core/requests/request'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import type {
  IApplicationsContext,
  IApplicationsFilters,
  IApplicationsSort,
} from '@/core/application/providers/ApplicationsProvider/context'
import { ApplicationsContext } from '@/core/application/providers/ApplicationsProvider/context'
import type {
  ApplicationState,
  IApplication,
} from '@/core/application/requests/responses/application'
import { showSimpleError } from '@/core/utils/notification'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { useDebounced } from '@/core/hooks/debounce'
import { useAllTopics } from '@/core/hooks/fetcher'
import { useLoggedInUser, useManagementAccess } from '@/core/hooks/authentication'
import { TopicState } from '@/core/topic/requests/responses/topic'

interface IApplicationsProviderProps {
  fetchAll?: boolean
  limit: number
  defaultStates?: ApplicationState[]
  defaultTopics?: string[]
  defaultIncludeSuggestedTopics?: boolean
  showOnlyAssignedTopics?: boolean
  hideIfEmpty?: boolean
  /** Shown instead of the content if there are no applications. */
  emptyComponent?: ReactNode
  // Lists only the applications of this student (user ID) in the research group, ignoring the other filters.
  studentFilter?: string
  onClearStudentFilter?: () => unknown
}

const ApplicationsProvider = (props: PropsWithChildren<IApplicationsProviderProps>) => {
  const {
    children,
    limit,
    defaultStates,
    defaultTopics,
    defaultIncludeSuggestedTopics = true,
    showOnlyAssignedTopics,
    fetchAll = false,
    hideIfEmpty = false,
    emptyComponent,
    studentFilter,
    onClearStudentFilter,
  } = props

  const user = useLoggedInUser()
  const managementAccess = useManagementAccess()
  // Applications of paused topics are still reviewed, so staff need those topics too.
  // Students may only list open topics.
  const topics = useAllTopics(managementAccess ? [TopicState.OPEN, TopicState.PAUSED] : undefined)

  const [applications, setApplications] = useState<PaginationResponse<IApplication>>()
  const [isLoading, setIsLoading] = useState(true)
  const [page, setPage] = useState(0)
  /** Counts removed applications: the next ones move up, so the page is loaded again. */
  const [removals, setRemovals] = useState(0)

  const previousContent = useRef<string[]>([])

  const [filters, setFilters] = useState<IApplicationsFilters>({
    states: defaultStates,
    topics: defaultTopics,
    includeSuggestedTopics: defaultIncludeSuggestedTopics,
  })
  const [sort, setSort] = useState<IApplicationsSort>({
    column: 'createdAt',
    direction: 'desc',
  })

  const ownTopicIds = useMemo(
    () =>
      (topics ?? [])
        .filter((topic) =>
          [...(topic.examiners ?? []), ...(topic.supervisors ?? [])].some(
            ({ userId }) => userId === user.userId,
          ),
        )
        .map((topic) => topic.topicId),
    [topics, user.userId],
  )
  const usesOwnTopics = Boolean(showOnlyAssignedTopics) && filters.topics === undefined

  const adjustedFilters = useMemo(
    () => (usesOwnTopics ? { ...filters, topics: ownTopicIds } : filters),
    [filters, usesOwnTopics, ownTopicIds],
  )

  const debouncedSearch = useDebounced(adjustedFilters.search ?? '', 500)

  const filterStatesKey = adjustedFilters.states?.join(',')
  const filterTopicsKey = adjustedFilters.topics?.join(',')
  const filterTypesKey = adjustedFilters.types?.join(',')
  const topicsLoaded = !!topics

  useEffect(() => {
    setPage(0)
  }, [sort, adjustedFilters, studentFilter])

  useEffect(() => {
    setIsLoading(true)

    if (!topics) {
      return
    }

    if (page === 0) {
      previousContent.current = []
    }

    return doRequest<PaginationResponse<IApplication>>(
      `/v2/applications`,
      {
        method: 'GET',
        requiresAuth: true,
        params: {
          fetchAll: fetchAll ? 'true' : 'false',
          previous: previousContent.current.join(','),
          // The student filter shows all applications of one student, so the other filters are left out.
          ...(studentFilter
            ? { student: studentFilter, includeSuggestedTopics: 'true' }
            : {
                search: debouncedSearch,
                state: adjustedFilters.states?.join(',') ?? '',
                types: adjustedFilters.types?.join(',') ?? '',
                topic: adjustedFilters.topics?.join(',') ?? '',
                includeSuggestedTopics:
                  adjustedFilters.includeSuggestedTopics === false ? 'false' : 'true',
              }),
          limit,
          page,
          sortBy: sort.column,
          sortOrder: sort.direction,
        },
      },
      (res) => {
        // The last page is gone when its only application was removed
        if (res.ok && page > 0 && (res.data.content ?? []).length === 0) {
          const lastPage = Math.ceil(res.data.totalElements / limit) - 1
          setPage(Math.max(Math.min(lastPage, page - 1), 0))
          return
        }

        setIsLoading(false)

        if (!res.ok) {
          showSimpleError(getApiResponseErrorMessage(res))

          return setApplications({
            content: [],
            totalPages: 0,
            totalElements: 0,
            last: true,
            pageNumber: 0,
            pageSize: limit,
          })
        }

        previousContent.current.push(...(res.data.content ?? []).map((item) => item.applicationId))
        setApplications(res.data)
      },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps -- adjustedFilters.states/topics/types are tracked via the joined key consts above to avoid identity-based reruns
  }, [
    fetchAll,
    page,
    limit,
    sort,
    filterStatesKey,
    filterTopicsKey,
    filterTypesKey,
    adjustedFilters.includeSuggestedTopics,
    debouncedSearch,
    topicsLoaded,
    studentFilter,
    removals,
  ])

  const fetchApplication = async (applicationId: string): Promise<IApplication | null> => {
    return new Promise((resolve) => {
      doRequest<IApplication>(
        `/v2/applications/${applicationId}`,
        {
          method: 'GET',
          requiresAuth: true,
        },
        (res) => {
          if (res.ok) {
            resolve(res.data)
          } else {
            showSimpleError(getApiResponseErrorMessage(res))
            resolve(null)
          }
        },
      )
    })
  }

  const contextState = useMemo<IApplicationsContext>(() => {
    return {
      topics,
      applications,
      isLoading,
      filters: adjustedFilters,
      ownTopics: {
        available: Boolean(showOnlyAssignedTopics) && ownTopicIds.length > 0,
        chosen: usesOwnTopics && ownTopicIds.length > 0,
      },
      setFilters: (value) => {
        setPage(0)
        setFilters(value)
      },
      sort,
      setSort: (value) => {
        setPage(0)
        setSort(value)
      },
      page,
      setPage,
      limit,
      updateApplication: (newApplication) =>
        setApplications(
          (prev) =>
            prev && {
              ...prev,
              content: (prev.content ?? []).map((application) =>
                application.applicationId === newApplication.applicationId
                  ? newApplication
                  : application,
              ),
            },
        ),
      removeApplication: (applicationId) => {
        setApplications((prev) => {
          const content = prev?.content ?? []
          const remaining = content.filter((x) => x.applicationId !== applicationId)

          return prev && remaining.length < content.length
            ? { ...prev, content: remaining, totalElements: prev.totalElements - 1 }
            : prev
        })
        setRemovals((count) => count + 1)
      },
      fetchApplication,
      studentFilter,
      clearStudentFilter: onClearStudentFilter,
    }
  }, [
    topics,
    applications,
    isLoading,
    adjustedFilters,
    ownTopicIds,
    usesOwnTopics,
    showOnlyAssignedTopics,
    sort,
    page,
    limit,
    studentFilter,
    onClearStudentFilter,
  ])

  if (hideIfEmpty && page === 0) {
    // With an `emptyComponent` there is something to see in any case, so the content says that it is loading
    if (!applications && !emptyComponent) {
      return null
    }
    if (applications && (applications.content ?? []).length === 0) {
      return <>{emptyComponent}</>
    }
  }

  return <ApplicationsContext value={contextState}>{children}</ApplicationsContext>
}

export default ApplicationsProvider
