import { useEffect, useState } from 'react'
import { Message } from '@tumaet/ui-react'
import { useUser } from '@/core/hooks/authentication'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { Loading } from '@/core/ui/Loading'
import { LoadingFailed } from '@/core/ui/LoadingFailed'
import { Modal } from '@/core/ui/Modal'
import { SearchSelectField } from '@/core/ui/SearchSelectField'
import { formatUser } from '@/core/utils/format'
import { showSimpleError } from '@/core/utils/notification'
import { MissingAbstract } from '@/presentation/components/ReplacePresentationModal/MissingAbstract'
import type { IPresentationValues } from '@/presentation/components/ReplacePresentationModal/PresentationForm'
import { PresentationForm } from '@/presentation/components/ReplacePresentationModal/PresentationForm'
import type { IThesis, IThesisOverview } from '@/thesis/requests/responses/thesis'
import { canCreatePresentation, hasStudentAccess } from '@/thesis/utils/thesis'

interface ICreatePresentationModalProps {
  /** The theses to choose from. */
  theses: IThesisOverview[]
  opened: boolean
  onClose: () => void
  onCreated: (thesis: IThesis, values: IPresentationValues) => void
}

/** Creates the draft of a presentation for one of several theses. */
export const CreatePresentationModal = ({ opened, ...props }: ICreatePresentationModalProps) => (
  <Modal
    title='Create presentation draft'
    size='medium'
    opened={opened}
    onClose={props.onClose}
    closeOnOutsideClick={false}
  >
    <ThesisChoice {...props} />
  </Modal>
)

const ThesisChoice = (props: Omit<ICreatePresentationModalProps, 'opened'>) => {
  const { theses, onClose, onCreated } = props

  const user = useUser()
  const [thesisId, setThesisId] = useState(theses.length === 1 ? theses[0].thesisId : null)
  const [attempts, setAttempts] = useState(0)
  const [result, setResult] = useState<{
    thesisId: string
    /** Missing if it could not be loaded. */
    thesis?: IThesis
  }>()

  // The list of theses says nothing about the abstract
  useEffect(() => {
    if (!thesisId) {
      return undefined
    }
    return doRequest<IThesis>(
      `/v2/theses/${thesisId}`,
      { method: 'GET', requiresAuth: true },
      (res) => {
        setResult({ thesisId, thesis: res.ok ? res.data : undefined })
        if (!res.ok) {
          showSimpleError(getApiResponseErrorMessage(res))
        }
      },
    )
  }, [thesisId, attempts])

  // Until the answer is there, the result still belongs to the previous choice
  const current = result?.thesisId === thesisId ? result : undefined
  const thesis = current?.thesis
  const isAllowed =
    thesis && canCreatePresentation(thesis, { student: hasStudentAccess(thesis, user) })
  const isReady = isAllowed && Boolean(thesis.abstractText)

  return (
    <PresentationForm
      thesisId={isReady ? thesis.thesisId : undefined}
      onClose={onClose}
      onSaved={(values) => thesis && onCreated(thesis, values)}
    >
      <SearchSelectField
        label='Thesis'
        required
        placeholder='Choose a thesis'
        options={theses.map(({ thesisId: value, title, students }) => ({
          value,
          label: title,
          description: (students ?? []).map((student) => formatUser(student)).join(', '),
        }))}
        value={thesisId}
        onChange={setThesisId}
      />
      {thesisId && !current && <Loading>Loading thesis</Loading>}
      {current && !thesis && (
        <LoadingFailed
          title='The thesis could not be loaded'
          headingLevel={3}
          onRetry={() => {
            setResult(undefined)
            setAttempts((count) => count + 1)
          }}
        />
      )}
      {thesis && !isAllowed && (
        <Message severity='warn'>
          You cannot create a presentation for this thesis. It may be closed, or its research group
          does not use presentations.
        </Message>
      )}
      {isAllowed && !isReady && <MissingAbstract />}
    </PresentationForm>
  )
}
