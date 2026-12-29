import { useId, useState } from 'react'
import { Button, Message } from '@tumaet/ui-react'
import { useNavigate } from 'react-router'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'
import type { IThesis } from '@/thesis/requests/responses/thesis'

/** Removes the personal data of a thesis. The question contains what speaks against it. */
const AnonymizeThesisButton = ({ thesis }: { thesis: IThesis }) => {
  const navigate = useNavigate()
  const textId = useId()

  const [warnings, setWarnings] = useState<string[]>([])
  const [opened, setOpened] = useState(false)
  const [loading, setLoading] = useState(false)

  const ask = async () => {
    setLoading(true)
    try {
      const response = await doRequest<{ warnings?: string[] }>(
        `/v2/theses/${thesis.thesisId}/anonymize/warnings`,
        { method: 'GET', requiresAuth: true },
      )

      if (response.ok) {
        setWarnings(response.data.warnings ?? [])
        setOpened(true)
      } else {
        showSimpleError(getApiResponseErrorMessage(response))
      }
    } finally {
      setLoading(false)
    }
  }

  const anonymize = async () => {
    setLoading(true)
    try {
      const response = await doRequest(`/v2/theses/${thesis.thesisId}/anonymize`, {
        method: 'DELETE',
        requiresAuth: true,
      })

      if (response.ok) {
        showSimpleSuccess('Thesis anonymized successfully')
        setOpened(false)
        void navigate('/theses')
      } else {
        showSimpleError(getApiResponseErrorMessage(response))
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <Button
        variant='outlined'
        severity='danger'
        loading={loading && !opened}
        onClick={() => void ask()}
      >
        Anonymize thesis
      </Button>
      <Modal
        title='Anonymize thesis?'
        opened={opened}
        onClose={() => setOpened(false)}
        role='alertdialog'
        describedBy={textId}
        busy={loading}
      >
        <ModalBody
          actions={
            <>
              <Button
                severity='secondary'
                variant='outlined'
                disabled={loading}
                onClick={() => setOpened(false)}
              >
                Cancel
              </Button>
              <Button severity='danger' loading={loading} onClick={() => void anonymize()}>
                Anonymize thesis
              </Button>
            </>
          }
        >
          {warnings.map((warning) => (
            <Message key={warning} severity='warn'>
              {warning}
            </Message>
          ))}
          <p id={textId}>
            This permanently removes personal data: files, proposals, comments, assessments,
            feedback and role assignments. Structural thesis metadata is retained for reports. This
            action cannot be undone.
          </p>
        </ModalBody>
      </Modal>
    </>
  )
}

export default AnonymizeThesisButton
