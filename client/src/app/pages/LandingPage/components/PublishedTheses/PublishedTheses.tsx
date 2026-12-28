import { useEffect, useState } from 'react'
import { EmptyState, buttonAttributes } from '@tumaet/ui-react'
import { AuthenticatedFilePreview } from '@/core/components/AuthenticatedFilePreview/AuthenticatedFilePreview'
import { GLOBAL_CONFIG } from '@/core/config/global'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import type { CardLayout } from '@/core/ui/CardList'
import { CardList, ListCard } from '@/core/ui/CardList'
import { ListPaginator } from '@/core/ui/ListPaginator'
import { Loading } from '@/core/ui/Loading'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { Person } from '@/core/ui/Person'
import { formatThesisType, formatUser } from '@/core/utils/format'
import { showSimpleError } from '@/core/utils/notification'
import ThesisData from '@/thesis/components/ThesisData/ThesisData'
import type { IPublishedThesis } from '@/thesis/requests/responses/thesis'

interface IPublishedThesesProps {
  search: string
  researchGroupIds: string[]
  types: string[]
  supervisorName: string | undefined
  limit: number
  layout: CardLayout
  /** The address names the group, so nobody can remove it as a filter. */
  isGroupFixed: boolean
}

/** Finished theses that everybody may read. */
const PublishedTheses = (props: IPublishedThesesProps) => {
  const { search, supervisorName = '', limit, layout, isGroupFixed } = props

  const types = props.types.join(',')
  const researchGroupIds = props.researchGroupIds.join(',')

  // Another search starts at its first page
  const filterKey = JSON.stringify([search, types, researchGroupIds, supervisorName])
  const [selection, setSelection] = useState({ filterKey, page: 0 })
  const page = selection.filterKey === filterKey ? selection.page : 0

  const [theses, setTheses] = useState<PaginationResponse<IPublishedThesis>>()
  const [isLoading, setIsLoading] = useState(false)
  const [openedThesis, setOpenedThesis] = useState<IPublishedThesis>()

  useEffect(() => {
    setIsLoading(true)
    return doRequest<PaginationResponse<IPublishedThesis>>(
      '/v2/published-theses',
      {
        method: 'GET',
        requiresAuth: false,
        params: { page, limit, search, researchGroupIds, types, supervisorName },
      },
      (response) => {
        setIsLoading(false)
        if (response.ok) {
          setTheses(response.data)
          return
        }
        showSimpleError(getApiResponseErrorMessage(response))
        setTheses({
          content: [],
          totalPages: 0,
          totalElements: 0,
          last: true,
          pageNumber: 0,
          pageSize: limit,
        })
      },
    )
  }, [page, limit, search, researchGroupIds, types, supervisorName])

  if (!theses) {
    return <Loading>Loading theses</Loading>
  }

  const content = theses.content ?? []

  return (
    <>
      {content.length === 0 ? (
        <EmptyState
          title='No theses found'
          description={
            search || types || (researchGroupIds && !isGroupFixed)
              ? 'Change the search or remove a filter.'
              : 'There are no published theses yet.'
          }
        />
      ) : (
        <CardList label='Published theses' layout={layout} busy={isLoading}>
          {content.map((thesis) => (
            <ListCard
              key={thesis.thesisId}
              title={
                <button type='button' onClick={() => setOpenedThesis(thesis)}>
                  {thesis.title}
                </button>
              }
              details={describeThesis(thesis)}
              actions={
                <a
                  href={`${GLOBAL_CONFIG.server_host}/api/v2/published-theses/${thesis.thesisId}/thesis`}
                  target='_blank'
                  rel='noreferrer'
                  aria-label={`Download ${thesis.title}`}
                  {...buttonAttributes({ size: 'small', variant: 'outlined' })}
                >
                  Download
                </a>
              }
            >
              {(thesis.supervisors ?? []).map((user) => (
                <Person key={user.userId} user={user} />
              ))}
            </ListCard>
          ))}
        </CardList>
      )}
      <ListPaginator
        label='Pages of the published theses'
        total={theses.totalElements}
        page={page}
        pageSize={limit}
        onPageChange={(next) => setSelection({ filterKey, page: next })}
      />
      <Modal
        title={openedThesis?.title ?? ''}
        opened={Boolean(openedThesis)}
        onClose={() => setOpenedThesis(undefined)}
        size='large'
      >
        <ModalBody>
          {openedThesis && (
            <>
              <ThesisData thesis={openedThesis} additionalInformation={['abstract']} />
              <AuthenticatedFilePreview
                url={`/v2/published-theses/${openedThesis.thesisId}/thesis`}
                filename={`${openedThesis.title.toLowerCase().replaceAll(' ', '-')}.pdf`}
                type='pdf'
                requiresAuth={false}
              />
            </>
          )}
        </ModalBody>
      </Modal>
    </>
  )
}

const describeThesis = ({ type, students, researchGroup }: IPublishedThesis) => {
  const authors = (students ?? []).map((student) => formatUser(student)).join(' and ')
  return [
    formatThesisType(type),
    authors && `by ${authors}`,
    researchGroup && `at ${researchGroup.name}`,
  ]
    .filter(Boolean)
    .join(' ')
}

export default PublishedTheses
