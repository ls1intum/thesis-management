import { lazy, Suspense, useEffect, useState } from 'react'
import { GraduationCapIcon, UserIcon, UsersThreeIcon } from '@phosphor-icons/react'
import { EmptyState, Message, buttonAttributes } from '@tumaet/ui-react'
import PageLoader from '@/core/components/PageLoader/PageLoader'
import { AuthenticatedFilePreview } from '@/core/components/AuthenticatedFilePreview/AuthenticatedFilePreview'
import { GLOBAL_CONFIG } from '@/core/config/global'
import ResearchGroupLink from '@/core/group/components/ResearchGroupLink/ResearchGroupLink'
import { useIsSmallerBreakpoint } from '@/core/hooks/theme'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import type { CardLayout } from '@/core/ui/CardList'
import { CardDetail, CardList, ListCard } from '@/core/ui/CardList'
import { ListPaginator } from '@/core/ui/ListPaginator'
import { ListTable, rowTitle } from '@/core/ui/ListTable'
import { Loading } from '@/core/ui/Loading'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { Person } from '@/core/ui/Person'
import { PersonList } from '@/core/ui/PersonList'
import { Section } from '@/core/ui/Section'
import { formatThesisType, formatUser } from '@/core/utils/format'
import { showSimpleError } from '@/core/utils/notification'
import type { IPublishedThesis } from '@/thesis/requests/responses/thesis'

// Brings the libraries for formatted text along, which nothing else on the start page needs
const ThesisData = lazy(() =>
  import('@/thesis/components/ThesisData/ThesisData').catch(() => ({ default: DetailsNotLoaded })),
)

// For example when the page was opened before a deployment, which replaces the files
const DetailsNotLoaded = () => (
  <Message severity='error'>The details could not be loaded. Reload the page to try again.</Message>
)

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

/** Finished theses that everybody may read, as cards or as a table. */
const PublishedTheses = (props: IPublishedThesesProps) => {
  const { search, supervisorName = '', limit, layout, isGroupFixed } = props

  const types = props.types.join(',')
  const researchGroupIds = props.researchGroupIds.join(',')

  const isPhone = useIsSmallerBreakpoint('sm')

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

  const paginator = (
    <ListPaginator
      label='Pages of the published theses'
      total={theses.totalElements}
      page={page}
      pageSize={limit}
      onPageChange={(next) => setSelection({ filterKey, page: next })}
    />
  )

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
      ) : layout === 'list' && !isPhone ? (
        <Section flush>
          <ListTable
            label='Published theses'
            centered
            busy={isLoading}
            rows={content}
            rowKey={({ thesisId }) => thesisId}
            onRowClick={setOpenedThesis}
            columns={[
              {
                key: 'title',
                title: 'Thesis',
                render: (thesis) => (
                  <button
                    type='button'
                    className={rowTitle}
                    onClick={() => setOpenedThesis(thesis)}
                  >
                    {thesis.title}
                  </button>
                ),
              },
              {
                key: 'type',
                title: 'Thesis type',
                render: ({ type }) => formatThesisType(type),
              },
              { key: 'students', title: 'Student', render: describeAuthors },
              {
                key: 'supervisors',
                title: 'Supervisor',
                render: ({ supervisors }) => <PersonList users={supervisors ?? []} />,
              },
              {
                key: 'researchGroup',
                title: 'Research group',
                render: ({ researchGroup }) => <ResearchGroupLink group={researchGroup} />,
              },
              {
                key: 'actions',
                title: 'Actions',
                titleHidden: true,
                render: (thesis) => <DownloadLink thesis={thesis} />,
              },
            ]}
          />
          {paginator}
        </Section>
      ) : (
        <>
          <CardList label='Published theses' layout='grid' busy={isLoading}>
            {content.map((thesis) => (
              <ListCard
                key={thesis.thesisId}
                title={
                  <button type='button' onClick={() => setOpenedThesis(thesis)}>
                    {thesis.title}
                  </button>
                }
                details={
                  <>
                    <CardDetail icon={<GraduationCapIcon />}>
                      {formatThesisType(thesis.type)}
                    </CardDetail>
                    {describeAuthors(thesis) && (
                      <CardDetail icon={<UserIcon />}>by {describeAuthors(thesis)}</CardDetail>
                    )}
                    {thesis.researchGroup && (
                      <CardDetail icon={<UsersThreeIcon />}>
                        <ResearchGroupLink group={thesis.researchGroup} />
                      </CardDetail>
                    )}
                  </>
                }
                actions={<DownloadLink thesis={thesis} />}
              >
                {(thesis.supervisors ?? []).map((user) => (
                  <Person key={user.userId} user={user} />
                ))}
              </ListCard>
            ))}
          </CardList>
          {paginator}
        </>
      )}
      <Modal
        title={openedThesis?.title ?? ''}
        opened={Boolean(openedThesis)}
        onClose={() => setOpenedThesis(undefined)}
        size='large'
      >
        <ModalBody>
          {openedThesis && (
            <Suspense fallback={<PageLoader />}>
              <ThesisData thesis={openedThesis} additionalInformation={['abstract']} />
              <AuthenticatedFilePreview
                url={`/v2/published-theses/${openedThesis.thesisId}/thesis`}
                filename={`${openedThesis.title.toLowerCase().replaceAll(' ', '-')}.pdf`}
                type='pdf'
                requiresAuth={false}
              />
            </Suspense>
          )}
        </ModalBody>
      </Modal>
    </>
  )
}

const describeAuthors = ({ students }: IPublishedThesis) =>
  (students ?? []).map((student) => formatUser(student)).join(' and ')

const DownloadLink = ({ thesis }: { thesis: IPublishedThesis }) => (
  <a
    href={`${GLOBAL_CONFIG.server_host}/api/v2/published-theses/${thesis.thesisId}/thesis`}
    target='_blank'
    rel='noreferrer'
    aria-label={`Download ${thesis.title}`}
    {...buttonAttributes({ size: 'small', variant: 'outlined' })}
  >
    Download
  </a>
)

export default PublishedTheses
