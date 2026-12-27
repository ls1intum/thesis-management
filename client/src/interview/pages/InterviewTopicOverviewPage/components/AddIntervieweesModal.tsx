import { useEffect, useState } from 'react'
import { Button } from '@tumaet/ui-react'
import { doRequest } from '@/core/requests/request'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { Loading } from '@/core/ui/Loading'
import { LoadingFailed } from '@/core/ui/LoadingFailed'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { showSimpleError } from '@/core/utils/notification'
import SelectApplicantsList from '@/interview/pages/InterviewOverviewPage/components/SelectApplicantsList'
import { useInterviewProcessContext } from '@/interview/providers/InterviewProcessProvider/hooks'
import type { IApplicationInterviewProcess } from '@/interview/requests/responses/interview'

interface IAddIntervieweesModalProps {
  opened: boolean
  closeModal: () => void
}

/** Adds applicants of the topic to its interview process. */
const AddIntervieweesModal = ({ opened, closeModal }: IAddIntervieweesModalProps) => (
  <Modal title='Add interviewees' size='medium' opened={opened} onClose={closeModal}>
    <AddIntervieweesForm onClose={closeModal} />
  </Modal>
)

const AddIntervieweesForm = ({ onClose }: { onClose: () => void }) => {
  const { processId, addIntervieweesToProcess } = useInterviewProcessContext()

  const [applicants, setApplicants] = useState<IApplicationInterviewProcess[] | 'failed'>()
  const [attempts, setAttempts] = useState(0)
  const [selected, setSelected] = useState<string[]>([])
  const [adding, setAdding] = useState(false)

  useEffect(
    () =>
      doRequest<PaginationResponse<IApplicationInterviewProcess>>(
        `/v2/interview-process/${processId}/interview-applications`,
        { method: 'GET', requiresAuth: true, params: { limit: -1 } },
        (res) => {
          if (!res.ok) {
            showSimpleError(getApiResponseErrorMessage(res))
          }
          setApplicants(res.ok ? (res.data.content ?? []) : 'failed')
        },
      ),
    [processId, attempts],
  )

  const add = async () => {
    setAdding(true)
    const isAdded = await addIntervieweesToProcess(selected)
    setAdding(false)
    if (isAdded) {
      onClose()
    }
  }

  return (
    <ModalBody
      actions={
        <>
          <Button variant='outlined' severity='secondary' onClick={onClose}>
            Cancel
          </Button>
          <Button loading={adding} disabled={selected.length === 0} onClick={() => void add()}>
            Add interviewees
          </Button>
        </>
      }
    >
      {!applicants ? (
        <Loading>Loading applicants</Loading>
      ) : applicants === 'failed' ? (
        <LoadingFailed
          title='The applicants could not be loaded'
          headingLevel={3}
          onRetry={() => {
            setApplicants(undefined)
            setAttempts((count) => count + 1)
          }}
        />
      ) : applicants.length === 0 ? (
        <p>
          There are no more applicants to add. Only applicants of this topic whose application is
          not assessed yet can become interviewees.
        </p>
      ) : (
        <>
          <p>Choose applicants of the topic. They are not invited yet when you add them.</p>
          <SelectApplicantsList
            possibleInterviewApplicants={applicants}
            selectedApplicants={selected}
            setSelectedApplicants={setSelected}
          />
        </>
      )}
    </ModalBody>
  )
}

export default AddIntervieweesModal
