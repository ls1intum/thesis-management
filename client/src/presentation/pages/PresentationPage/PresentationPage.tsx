import { useEffect, useState } from 'react'
import { buttonAttributes } from '@tumaet/ui-react'
import { Link, useParams } from 'react-router'
import LabeledItem from '@/core/components/LabeledItem/LabeledItem'
import NotFound from '@/core/components/NotFound/NotFound'
import PageLoader from '@/core/components/PageLoader/PageLoader'
import { useUser } from '@/core/hooks/authentication'
import { usePageTitle } from '@/core/hooks/theme'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { PageHeader } from '@/core/ui/PageHeader'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import uiClasses from '@/core/ui/ui.module.css'
import {
  ensureAbsoluteLinkHref,
  formatDateTime,
  formatLanguage,
  formatPresentationType,
} from '@/core/utils/format'
import { showSimpleError } from '@/core/utils/notification'
import ThesisData from '@/thesis/components/ThesisData/ThesisData'
import type { IPublishedPresentation } from '@/thesis/requests/responses/thesis'
import classes from './PresentationPage.module.css'

const PresentationPage = () => {
  const { presentationId } = useParams<{ presentationId: string }>()

  const [presentation, setPresentation] = useState<IPublishedPresentation | false>()

  usePageTitle(presentation ? presentation.thesis.title : 'Presentation')

  const user = useUser()

  useEffect(() => {
    setPresentation(undefined)

    if (presentationId) {
      return doRequest<IPublishedPresentation>(
        `/v2/published-presentations/${presentationId}`,
        {
          method: 'GET',
          requiresAuth: false,
        },
        (res) => {
          if (res.ok) {
            setPresentation(res.data)
          } else {
            setPresentation(false)

            showSimpleError(getApiResponseErrorMessage(res))
          }
        },
      )
    }
  }, [presentationId])

  if (presentation === false) {
    return <NotFound />
  }

  if (!presentation) {
    return <PageLoader />
  }

  const { thesis, location, streamUrl } = presentation

  const canOpenThesis =
    user !== undefined &&
    (user.groups?.includes('admin') === true ||
      user.researchGroupId === thesis.researchGroup.id ||
      (thesis.students ?? []).some((student) => student.userId === user.userId))

  return (
    <Stack className='tumaet-ui-root'>
      <PageHeader
        title={thesis.title}
        actions={
          canOpenThesis && (
            <Link
              to={`/theses/${thesis.thesisId}`}
              {...buttonAttributes({ size: 'small', variant: 'outlined', severity: 'secondary' })}
            >
              Open thesis
            </Link>
          )
        }
      />
      <Section title='Presentation'>
        <div className={uiClasses.fields}>
          <LabeledItem label='Date' value={formatDateTime(presentation.scheduledAt)} />
          <LabeledItem label='Location' value={location?.trim() ? location : 'Not available'} />
          <LabeledItem
            label='Stream link'
            value={
              streamUrl ? (
                <a
                  href={ensureAbsoluteLinkHref(streamUrl)}
                  target='_blank'
                  rel='noopener noreferrer'
                  className={classes.link}
                >
                  {streamUrl}
                </a>
              ) : (
                'Not available'
              )
            }
          />
          <LabeledItem label='Language' value={formatLanguage(presentation.language)} />
          <LabeledItem label='Type' value={formatPresentationType(presentation.type)} />
        </div>
      </Section>
      <Section title='Thesis'>
        <ThesisData thesis={thesis} additionalInformation={['abstract']} />
      </Section>
    </Stack>
  )
}

export default PresentationPage
