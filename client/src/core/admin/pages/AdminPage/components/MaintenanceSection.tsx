import { useState } from 'react'
import classes from '@/core/admin/pages/AdminPage/AdminPage.module.css'
import ConfirmationButton from '@/core/components/ConfirmationButton/ConfirmationButton'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'

interface IMaintenanceSectionProps<Result> {
  title: string
  description: string
  /** Text of the button. */
  action: string
  /** Says what will be deleted. */
  question: string
  url: string
  describeResult: (result: Result) => string
}

/** Job that usually runs by itself and removes data for good. */
export const MaintenanceSection = <Result,>(props: IMaintenanceSectionProps<Result>) => {
  const { title, description, action, question, url, describeResult } = props

  const [running, setRunning] = useState(false)

  const run = async () => {
    setRunning(true)

    try {
      const response = await doRequest<Result>(url, { method: 'POST', requiresAuth: true })

      if (response.ok) {
        showSimpleSuccess(describeResult(response.data))
      } else {
        showSimpleError(getApiResponseErrorMessage(response))
      }
    } finally {
      setRunning(false)
    }
  }

  return (
    <Section title={title}>
      <Stack>
        <p className={classes.text}>{description}</p>
        <div>
          <ConfirmationButton
            severity='danger'
            variant='outlined'
            loading={running}
            confirmationTitle={`${action}?`}
            confirmationText={question}
            onClick={() => void run()}
          >
            {action}
          </ConfirmationButton>
        </div>
      </Stack>
    </Section>
  )
}
