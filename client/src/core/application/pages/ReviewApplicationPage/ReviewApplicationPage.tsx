import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeftIcon } from '@phosphor-icons/react'
import { Button } from '@tumaet/ui-react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import ApplicationsFilters from '@/core/application/components/ApplicationsFilters/ApplicationsFilters'
import ApplicationReview from '@/core/application/pages/ReviewApplicationPage/components/ApplicationReview/ApplicationReview'
import ApplicationsList from '@/core/application/pages/ReviewApplicationPage/components/ApplicationsList/ApplicationsList'
import ApplicationsProvider from '@/core/application/providers/ApplicationsProvider/ApplicationsProvider'
import { useApplicationsContext } from '@/core/application/providers/ApplicationsProvider/hooks'
import type { IApplication } from '@/core/application/requests/responses/application'
import { ApplicationState } from '@/core/application/requests/responses/application'
import { useIsSmallerBreakpoint, usePageTitle } from '@/core/hooks/theme'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { Loading } from '@/core/ui/Loading'
import { PageHeader } from '@/core/ui/PageHeader'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import { pluralize } from '@/core/utils/format'
import { showSimpleError } from '@/core/utils/notification'
import classes from './ReviewApplicationPage.module.css'
import { useApplicationNavigation } from './useApplicationNavigation'

const ReviewApplicationPage = () => {
  usePageTitle('Review applications')

  // ?student=<userId> limits the list to one student's applications (set by the application count badge).
  // Navigation on this page keeps the query string so the filter stays while switching applications.
  const [searchParams, setSearchParams] = useSearchParams()
  const studentFilter = searchParams.get('student') ?? undefined

  const clearStudentFilter = useCallback(() => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.delete('student')

      return next
    })
  }, [setSearchParams])

  return (
    <ApplicationsProvider
      fetchAll={true}
      limit={10}
      defaultStates={[ApplicationState.NOT_ASSESSED]}
      showOnlyAssignedTopics={true}
      studentFilter={studentFilter}
      onClearStudentFilter={clearStudentFilter}
    >
      <ReviewApplications />
    </ApplicationsProvider>
  )
}

/** The list and the application from the address next to each other, or one of them on small screens. */
const ReviewApplications = () => {
  const { applicationId } = useParams<{ applicationId: string }>()
  const navigate = useNavigate()
  const { search, state } = useLocation()
  const openedFromList = Boolean((state as { openedFromList?: boolean } | null)?.openedFromList)

  const isSmallScreen = useIsSmallerBreakpoint('md')
  const { applications, setPage } = useApplicationsContext()

  const [application, setApplication] = useState<IApplication>()
  /** Id of an application that could not be loaded or is deleted. */
  const [missingId, setMissingId] = useState<string>()
  const lastOpenedId = useRef<string>(undefined)
  const columns = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!applicationId) {
      setApplication(undefined)
      return undefined
    }

    lastOpenedId.current = applicationId

    return doRequest<IApplication>(
      `/v2/applications/${applicationId}`,
      {
        method: 'GET',
        requiresAuth: true,
      },
      (res) => {
        if (res.ok) {
          setApplication(res.data)
        } else {
          showSimpleError(getApiResponseErrorMessage(res))
          setMissingId(applicationId)
          // Another application must not stay open under this address
          setApplication((current) =>
            current?.applicationId === applicationId ? current : undefined,
          )
        }
      },
    )
  }, [applicationId])

  const open = (next: IApplication) => {
    // The list knows less about it than the page already does
    if (next.applicationId === application?.applicationId) {
      return
    }

    // On small screens the application covers the list, so the back button of the browser leads to the list
    const coversList = isSmallScreen && !application

    void navigate(`/applications/${next.applicationId}${search}`, {
      replace: !coversList,
      state: { openedFromList: coversList || openedFromList },
    })
    setApplication(next)
  }

  const showList = () =>
    void (openedFromList && isSmallScreen
      ? navigate(-1)
      : navigate(`/applications${search}`, { replace: true }))

  const onDelete = () => {
    // The list is back at once, so that it can get the focus
    setMissingId(applicationId)
    setApplication(undefined)
    void navigate(`/applications${search}`, { replace: true })
  }

  // The answer to a request may arrive when another application is open already
  const update = (next: IApplication) =>
    setApplication((current) => (current?.applicationId === next.applicationId ? next : current))

  const navigation = useApplicationNavigation(application, open, list)

  const isLoading = !application && applicationId !== undefined && applicationId !== missingId
  const isOpen = Boolean(application) || isLoading
  const listVisible = !isSmallScreen || !isOpen
  const total = applications?.totalElements

  return (
    <Stack className={`tumaet-ui-root ${classes.page}`}>
      <PageHeader
        title='Review applications'
        meta={
          listVisible &&
          // The empty line keeps the page from moving while another page of the list is loading
          (total === undefined ? '\u00a0' : `${total} ${pluralize('application', total)}`)
        }
      />
      {listVisible ? (
        <ApplicationsFilters />
      ) : (
        <div>
          <Button
            size='small'
            variant='outlined'
            severity='secondary'
            icon={<ArrowLeftIcon />}
            onClick={showList}
          >
            All applications
          </Button>
        </div>
      )}
      <Section flush fill>
        <div ref={columns} tabIndex={-1} className={classes.columns}>
          {listVisible && (
            <div ref={list} className={classes.list}>
              <div className={classes.listContent}>
                <ApplicationsList
                  selected={application}
                  onSelect={open}
                  // On small screens, the list stays until somebody chooses an application
                  onPageChange={isSmallScreen ? setPage : navigation.openPage}
                  focusedId={isSmallScreen ? lastOpenedId.current : undefined}
                />
              </div>
            </div>
          )}
          {application ? (
            <ApplicationReview
              application={application}
              navigation={navigation}
              onChange={update}
              onDelete={onDelete}
              afterDeletion={columns}
              focusName={isSmallScreen}
            />
          ) : isLoading ? (
            <Loading>Loading application</Loading>
          ) : (
            !isSmallScreen &&
            total !== 0 && <p className={classes.hint}>Choose an application from the list.</p>
          )}
        </div>
      </Section>
    </Stack>
  )
}

export default ReviewApplicationPage
