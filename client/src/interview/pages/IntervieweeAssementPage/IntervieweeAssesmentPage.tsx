import { useEffect, useState } from 'react'
import { ArrowLeftIcon } from '@phosphor-icons/react'
import { Message, buttonAttributes } from '@tumaet/ui-react'
import { Link, useParams } from 'react-router'
import PageLoader from '@/core/components/PageLoader/PageLoader'
import { usePageTitle } from '@/core/hooks/theme'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { PageHeader } from '@/core/ui/PageHeader'
import { Stack } from '@/core/ui/Stack'
import { formatUser } from '@/core/utils/format'
import type { IInterviewee } from '@/interview/requests/responses/interview'
import { Applicant } from './components/Applicant'
import { Assessment } from './components/Assessment'
import classes from './IntervieweeAssesmentPage.module.css'

const IntervieweeAssesmentPage = () => {
  const { processId, intervieweeId } = useParams<{ processId: string; intervieweeId: string }>()
  const url = `/v2/interview-process/${processId}/interviewee/${intervieweeId}`

  const [interviewee, setInterviewee] = useState<IInterviewee>()
  const [problem, setProblem] = useState<string>()

  useEffect(() => {
    setInterviewee(undefined)
    setProblem(undefined)
    return doRequest<IInterviewee>(url, { method: 'GET', requiresAuth: true }, (response) => {
      if (response.ok) {
        setInterviewee(response.data)
      } else {
        setProblem(getApiResponseErrorMessage(response))
      }
    })
  }, [url])

  const title = interviewee ? `Interview with ${formatUser(interviewee.user)}` : 'Interview'
  usePageTitle(title)

  if (!interviewee && !problem) {
    return <PageLoader />
  }

  return (
    <div className={classes.page}>
      <Stack className='tumaet-ui-root'>
        <PageHeader
          title={title}
          meta={interviewee?.application?.thesisTitle}
          actions={
            <Link
              to={`/interviews/${processId}`}
              {...buttonAttributes({ size: 'small', variant: 'outlined', severity: 'secondary' })}
            >
              <ArrowLeftIcon aria-hidden />
              All interviewees
            </Link>
          }
        />
        {problem && (
          <Message severity='error'>The interviewee could not be loaded. {problem}</Message>
        )}
        {interviewee && (
          <div className={classes.columns}>
            <Assessment key={url} url={url} interviewee={interviewee} />
            <Applicant interviewee={interviewee} />
          </div>
        )}
      </Stack>
    </div>
  )
}

export default IntervieweeAssesmentPage
