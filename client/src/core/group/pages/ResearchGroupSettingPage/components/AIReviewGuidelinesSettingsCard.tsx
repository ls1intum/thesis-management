import { useEffect, useState } from 'react'
import { CheckCircleIcon, InfoIcon, RobotIcon, WarningIcon } from '@phosphor-icons/react'
import { Button, Message } from '@tumaet/ui-react'
import { useParams } from 'react-router'
import groupClasses from '@/core/group/group.module.css'
import { useStoredForm } from '@/core/group/hooks/useStoredForm'
import type { IResearchGroupGuidelines } from '@/core/group/requests/responses/researchGroupGuidelines'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { Stack } from '@/core/ui/Stack'
import { TextareaField } from '@/core/ui/TextareaField'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'
import { GuidelineRulesForm } from './GuidelineRulesForm'
import { ResearchGroupSettingsCard } from './ResearchGroupSettingsCard'

/** Explains how specific the guidelines have to be, lists the categories and has an example to copy. */
const GUIDELINES_DOCS_URL = 'https://docs.thesis.aet.cit.tum.de/supervisors/ai-review-guidelines'

const TOO_VAGUE =
  'The guidelines were too vague to build review rules from. Describe what a reviewer can check.'

/**
 * Guidelines of a group for the AI review. The server turns the text into rules for a fixed set of
 * categories. Until that has worked, nobody in the group can use the AI features. The card is not
 * there when the instance has no AI features: the server answers with 404 then.
 */
const AIReviewGuidelinesSettingsCard = () => {
  const { researchGroupId } = useParams<{ researchGroupId: string }>()

  // The server returns an empty object when the group has no guidelines yet
  const [guidelines, setGuidelines] = useState<Partial<IResearchGroupGuidelines>>()
  const [loadingFailed, setLoadingFailed] = useState(false)

  useEffect(() => {
    setGuidelines(undefined)
    setLoadingFailed(false)

    return doRequest<Partial<IResearchGroupGuidelines>>(
      `/v2/ai-review/guidelines/${researchGroupId}`,
      { method: 'GET', requiresAuth: true },
      (res) => {
        if (res.ok) {
          setGuidelines(res.data)
        } else if (res.status !== 404) {
          setLoadingFailed(true)
          showSimpleError(getApiResponseErrorMessage(res))
        }
      },
    )
  }, [researchGroupId])

  if (loadingFailed) {
    return (
      <ResearchGroupSettingsCard title='AI review guidelines'>
        <Message severity='error'>
          The guidelines could not be loaded. Reload the page to try again.
        </Message>
      </ResearchGroupSettingsCard>
    )
  }

  if (!guidelines) {
    return null
  }

  return (
    <ResearchGroupSettingsCard
      title='AI review guidelines'
      subtle='The AI review checks theses and proposals against the guidelines of your group. Nobody in the group can use it before there are guidelines that are specific enough.'
    >
      <Status guidelines={guidelines} />
      <TextForm guidelines={guidelines} onSaved={setGuidelines} />
      {guidelines.status === 'ready' && (guidelines.categories ?? []).length > 0 && (
        <GuidelineRulesForm guidelines={guidelines} onSaved={setGuidelines} />
      )}
    </ResearchGroupSettingsCard>
  )
}

const Status = ({ guidelines }: { guidelines: Partial<IResearchGroupGuidelines> }) => {
  if (guidelines.status === 'ready') {
    return (
      <Message severity='success' icon={<CheckCircleIcon />}>
        The AI features are on for your group.
      </Message>
    )
  }

  if (guidelines.status === 'failed') {
    return (
      <Message severity='error' icon={<WarningIcon />}>
        The AI features are off for your group. {guidelines.failureReason ?? TOO_VAGUE}
      </Message>
    )
  }

  return (
    <Message severity='info' icon={<InfoIcon />}>
      The AI features are off for your group. Enter guidelines to turn them on.
    </Message>
  )
}

interface IGuidelinesFormProps {
  guidelines: Partial<IResearchGroupGuidelines>
  onSaved: (guidelines: IResearchGroupGuidelines) => void
}

const TextForm = ({ guidelines, onSaved }: IGuidelinesFormProps) => {
  const { researchGroupId } = useParams<{ researchGroupId: string }>()

  const form = useStoredForm({ text: guidelines.rawGuidelines ?? '' }, ({ text }) => ({
    text: text.trim() ? undefined : 'Enter the guidelines of your group.',
  }))

  const submit = async ({ text }: { text: string }) => {
    const response = await doRequest<IResearchGroupGuidelines>(
      `/v2/ai-review/guidelines/${researchGroupId}`,
      { method: 'PUT', requiresAuth: true, data: { rawGuidelines: text.trim() } },
    )

    if (!response.ok) {
      showSimpleError(getApiResponseErrorMessage(response))
      return
    }

    onSaved({ ...response.data, rawGuidelines: response.data.rawGuidelines ?? text.trim() })
    if (response.data.status === 'ready') {
      showSimpleSuccess('Guidelines processed. The AI features are on for your group.')
    } else {
      showSimpleError(response.data.failureReason ?? TOO_VAGUE)
    }
  }

  return (
    <form noValidate onSubmit={(event) => void form.onSubmit(submit)(event)}>
      <Stack>
        <TextareaField
          label='Guidelines'
          rows={8}
          placeholder='The bibliography contains at least 6 peer-reviewed publications. Every figure is referenced in the text.'
          hint={
            <>
              Paste them as text, Markdown is fine. They are turned into rules for each review
              category.{' '}
              <a href={GUIDELINES_DOCS_URL} target='_blank' rel='noopener noreferrer'>
                Read how specific they have to be
              </a>
            </>
          }
          {...form.field('text')}
        />
        <div className={groupClasses.actions}>
          <Button
            type='submit'
            variant='outlined'
            severity='secondary'
            icon={<RobotIcon />}
            disabled={!form.isDirty}
            loading={form.submitting}
          >
            Save and process guidelines
          </Button>
        </div>
      </Stack>
    </form>
  )
}

export default AIReviewGuidelinesSettingsCard
