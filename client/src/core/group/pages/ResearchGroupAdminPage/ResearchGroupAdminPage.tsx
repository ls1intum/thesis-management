import { useCallback, useEffect, useState } from 'react'
import { MagnifyingGlassIcon, UsersThreeIcon } from '@phosphor-icons/react'
import { Button, EmptyState, SearchField } from '@tumaet/ui-react'
import type { IResearchGroupPayload } from '@/core/group/components/ResearchGroupForm/useResearchGroupForm'
import CreateResearchGroupModal from '@/core/group/pages/ResearchGroupAdminPage/components/CreateResearchGroupModal'
import ResearchGroupCard from '@/core/group/pages/ResearchGroupAdminPage/components/ResearchGroupCard'
import type { IResearchGroup } from '@/core/group/requests/responses/researchGroup'
import { useDebounced } from '@/core/hooks/debounce'
import { usePageTitle } from '@/core/hooks/theme'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import { CardList } from '@/core/ui/CardList'
import { ListPaginator } from '@/core/ui/ListPaginator'
import { Loading } from '@/core/ui/Loading'
import { LoadingFailed } from '@/core/ui/LoadingFailed'
import { PageHeader } from '@/core/ui/PageHeader'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'

const PAGE_SIZE = 30
const TYPING_PAUSE = 300

const ResearchGroupAdminPage = () => {
  usePageTitle('Research groups')

  const [text, setText] = useState('')
  const search = useDebounced(text.trim(), TYPING_PAUSE)
  const [page, setPage] = useState(0)

  const [groups, setGroups] = useState<PaginationResponse<IResearchGroup>>()
  const [failed, setFailed] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isCreating, setIsCreating] = useState(false)

  const load = useCallback(() => {
    setIsLoading(true)

    return doRequest<PaginationResponse<IResearchGroup>>(
      '/v2/research-groups',
      { method: 'GET', requiresAuth: true, params: { page, limit: PAGE_SIZE, search } },
      (res) => {
        setIsLoading(false)
        setFailed(!res.ok)
        setGroups(res.data)
        if (!res.ok) {
          showSimpleError(getApiResponseErrorMessage(res))
        }
      },
    )
  }, [page, search])

  useEffect(() => load(), [load])

  const create = async (payload: IResearchGroupPayload) => {
    const response = await doRequest('/v2/research-groups', {
      method: 'POST',
      requiresAuth: true,
      data: payload,
    })

    if (response.ok) {
      setIsCreating(false)
      showSimpleSuccess('Research group created.')
      load()
    } else {
      showSimpleError(getApiResponseErrorMessage(response))
    }
  }

  const list = () => {
    if (failed) {
      return (
        <Section>
          <LoadingFailed
            title='The research groups could not be loaded'
            onRetry={load}
            retrying={isLoading}
          />
        </Section>
      )
    }

    if (!groups) {
      return (
        <Section>
          <Loading>Loading research groups</Loading>
        </Section>
      )
    }

    const content = groups.content ?? []

    if (content.length === 0) {
      return (
        <Section>
          {search ? (
            <EmptyState
              variant='plain'
              icon={<MagnifyingGlassIcon />}
              title='No research groups found'
              description='Try another search text.'
            />
          ) : (
            <EmptyState
              variant='plain'
              icon={<UsersThreeIcon />}
              title='No research groups yet'
              description='Create the first one to get started.'
            />
          )}
        </Section>
      )
    }

    return (
      <CardList label='Research groups' layout='grid' busy={isLoading}>
        {content.map((group) => (
          <ResearchGroupCard key={group.id} group={group} />
        ))}
      </CardList>
    )
  }

  return (
    <Stack className='tumaet-ui-root'>
      <PageHeader
        title='Research groups'
        actions={
          <Button size='small' onClick={() => setIsCreating(true)}>
            Create research group
          </Button>
        }
      />
      <SearchField
        placeholder='Search research groups'
        value={text}
        onValueChange={(next) => {
          setText(next)
          setPage(0)
        }}
      />
      {list()}
      <ListPaginator
        label='Pages of the research groups'
        total={groups?.totalElements ?? 0}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />
      <CreateResearchGroupModal
        opened={isCreating}
        onClose={() => setIsCreating(false)}
        onSubmit={create}
      />
    </Stack>
  )
}

export default ResearchGroupAdminPage
