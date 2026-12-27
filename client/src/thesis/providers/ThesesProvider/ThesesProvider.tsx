import type { PropsWithChildren } from 'react'
import { useEffect, useMemo, useState } from 'react'
import type {
  IThesesContext,
  IThesesFilters,
  IThesesSort,
} from '@/thesis/providers/ThesesProvider/context'
import { ThesesContext } from '@/thesis/providers/ThesesProvider/context'
import type { IThesisOverview, ThesisState } from '@/thesis/requests/responses/thesis'
import { doRequest } from '@/core/requests/request'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import { useDebounced } from '@/core/hooks/debounce'
import { showSimpleError } from '@/core/utils/notification'
import { getApiResponseErrorMessage } from '@/core/requests/handler'

interface IThesesProviderProps {
  fetchAll?: boolean
  limit: number
  defaultStates?: ThesisState[]
  defaultSort?: IThesesSort
  hideIfEmpty?: boolean
}

const ThesesProvider = (props: PropsWithChildren<IThesesProviderProps>) => {
  const { children, fetchAll = false, limit, hideIfEmpty = false } = props
  const { defaultStates, defaultSort = { column: 'startDate', direction: 'asc' } } = props

  const [theses, setTheses] = useState<PaginationResponse<IThesisOverview>>()
  const [isLoading, setIsLoading] = useState(true)
  const [page, setPage] = useState(0)

  const [filters, setFilters] = useState<IThesesFilters>({
    states: defaultStates,
  })
  const [sort, setSort] = useState(defaultSort)

  const debouncedSearch = useDebounced(filters.search ?? '', 500)

  const filterStatesKey = filters.states?.join(',')
  const filterTypesKey = filters.types?.join(',')

  useEffect(() => {
    setIsLoading(true)

    return doRequest<PaginationResponse<IThesisOverview>>(
      `/v2/theses`,
      {
        method: 'GET',
        requiresAuth: true,
        params: {
          fetchAll: fetchAll ? 'true' : 'false',
          search: debouncedSearch,
          state: filters.states?.join(',') ?? '',
          type: filters.types?.join(',') ?? '',
          page,
          limit,
          sortBy: sort.column,
          sortOrder: sort.direction,
        },
      },
      (res) => {
        setIsLoading(false)

        if (!res.ok) {
          showSimpleError(getApiResponseErrorMessage(res))

          return setTheses({
            content: [],
            totalPages: 0,
            totalElements: 0,
            last: true,
            pageNumber: 0,
            pageSize: limit,
          })
        }

        setTheses(res.data)
      },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps -- filters.states/types are tracked via joined keys below to avoid identity-based reruns
  }, [fetchAll, page, limit, sort, filterStatesKey, filterTypesKey, debouncedSearch])

  const contextState = useMemo<IThesesContext>(() => {
    return {
      theses,
      isLoading,
      filters,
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
    }
  }, [theses, isLoading, filters, sort, page, limit])

  if (hideIfEmpty && page === 0 && (!theses || (theses.content ?? []).length === 0)) {
    return <></>
  }

  return <ThesesContext value={contextState}>{children}</ThesesContext>
}

export default ThesesProvider
