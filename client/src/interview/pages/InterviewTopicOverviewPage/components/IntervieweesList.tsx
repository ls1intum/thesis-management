import { useEffect, useState } from 'react'
import { PaperPlaneTiltIcon, PlusIcon } from '@phosphor-icons/react'
import { Button, EmptyState, SearchField } from '@tumaet/ui-react'
import ApplicationsProvider from '@/core/application/providers/ApplicationsProvider/ApplicationsProvider'
import { useDebounced } from '@/core/hooks/debounce'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { Loading } from '@/core/ui/Loading'
import { LoadingFailed } from '@/core/ui/LoadingFailed'
import { Section } from '@/core/ui/Section'
import { Segments } from '@/core/ui/Segments'
import { pluralize } from '@/core/utils/format'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'
import { useInterviewProcessContext } from '@/interview/providers/InterviewProcessProvider/hooks'
import type { IIntervieweeLightWithNextSlot } from '@/interview/requests/responses/interview'
import { InterviewState } from '@/interview/requests/responses/interview'
import AddIntervieweesModal from './AddIntervieweesModal'
import IntervieweeCard from './IntervieweeCard'
import classes from './IntervieweesList.module.css'
import { isAssessed } from './intervieweeState'
import InviteConfirmationModal from './InviteConfirmationModal'
import segments from './Segments.module.css'

const STATES = [
  { value: 'ALL', label: 'All' },
  ...Object.entries(InterviewState).map(([value, label]) => ({ value, label })),
]

interface IIntervieweesListProps {
  /** The interview process is completed. */
  disabled?: boolean
  /** Called after somebody was accepted or rejected. */
  onDecided?: () => void
}

const IntervieweesList = ({ disabled = false, onDecided }: IIntervieweesListProps) => {
  const {
    processId,
    interviewees,
    intervieweesLoading,
    intervieweesFailed,
    fetchPossibleInterviewees,
    searchIntervieweeKey,
    setSearchIntervieweeKey,
    state,
    setState,
  } = useInterviewProcessContext()

  const search = useDebounced(searchIntervieweeKey, 500)

  // The chosen people are kept while somebody searches for more. Without a list, nobody is being chosen.
  const [selected, setSelected] = useState<IIntervieweeLightWithNextSlot[]>()
  const [confirming, setConfirming] = useState(false)
  const [sending, setSending] = useState(false)
  const [adding, setAdding] = useState(false)

  useEffect(() => {
    void fetchPossibleInterviewees(search, state)
  }, [fetchPossibleInterviewees, search, state])

  const invite = (people: IIntervieweeLightWithNextSlot[], onSuccess?: () => void) => {
    setSending(true)
    doRequest<IIntervieweeLightWithNextSlot[]>(
      `/v2/interview-process/${processId}/invite`,
      {
        method: 'POST',
        requiresAuth: true,
        data: { intervieweeIds: people.map(({ intervieweeId }) => intervieweeId) },
      },
      (res) => {
        setSending(false)
        if (res.ok) {
          showSimpleSuccess(people.length === 1 ? 'Invitation sent' : 'Invitations sent')
          void fetchPossibleInterviewees(search, state)
          onSuccess?.()
        } else {
          showSimpleError(getApiResponseErrorMessage(res))
        }
      },
    )
  }

  const isSelected = ({ intervieweeId }: IIntervieweeLightWithNextSlot) =>
    selected?.some((other) => other.intervieweeId === intervieweeId) ?? false

  const selectable = interviewees.filter((interviewee) => !isAssessed(interviewee))
  const areAllSelected = selectable.length > 0 && selectable.every(isSelected)

  const select = (people: IIntervieweeLightWithNextSlot[], isChosen: boolean) =>
    setSelected((prev = []) => {
      const others = prev.filter(
        (other) => !people.some(({ intervieweeId }) => intervieweeId === other.intervieweeId),
      )
      return isChosen ? [...others, ...people] : others
    })

  const isLimited = state !== 'ALL' || search !== ''

  return (
    <ApplicationsProvider fetchAll={false} limit={1}>
      <Section
        title='Interviewees'
        flush
        actions={
          <>
            <Button
              size='small'
              variant='outlined'
              severity='secondary'
              icon={selected ? undefined : <PaperPlaneTiltIcon />}
              disabled={disabled || (!selected && interviewees.length === 0)}
              onClick={() => setSelected(selected ? undefined : [])}
            >
              {selected ? 'Cancel selection' : 'Select for invitations'}
            </Button>
            <Button
              size='small'
              variant='outlined'
              severity='secondary'
              icon={<PlusIcon />}
              disabled={disabled}
              onClick={() => setAdding(true)}
            >
              Add interviewees
            </Button>
          </>
        }
      >
        <div className={classes.controls}>
          <Segments
            label='State'
            className={segments.wrap}
            options={STATES}
            value={state}
            onChange={setState}
          />
          <SearchField
            className={classes.search}
            placeholder='Search interviewees'
            value={searchIntervieweeKey}
            onValueChange={setSearchIntervieweeKey}
          />
        </div>
        {selected && (
          <div className={classes.selection}>
            <span className={classes.count} aria-live='polite'>
              {`${selected.length} selected`}
            </span>
            <Button
              size='small'
              variant='text'
              severity='secondary'
              disabled={selectable.length === 0}
              onClick={() => select(selectable, !areAllSelected)}
            >
              {areAllSelected ? 'Deselect all' : 'Select all'}
            </Button>
            <Button
              size='small'
              icon={<PaperPlaneTiltIcon />}
              disabled={selected.length === 0}
              onClick={() => setConfirming(true)}
            >
              {selected.length === 0
                ? 'Send invitations'
                : `Send ${selected.length} ${pluralize('invitation', selected.length)}`}
            </Button>
          </div>
        )}
        {intervieweesFailed ? (
          <LoadingFailed
            title='The interviewees could not be loaded'
            headingLevel={3}
            onRetry={() => void fetchPossibleInterviewees(search, state)}
            retrying={intervieweesLoading}
          />
        ) : interviewees.length > 0 ? (
          <ul aria-label='Interviewees' aria-busy={intervieweesLoading} className={classes.list}>
            {interviewees.map((interviewee) => (
              <IntervieweeCard
                key={interviewee.intervieweeId}
                interviewee={interviewee}
                to={`interviewee/${interviewee.intervieweeId}`}
                selection={
                  selected && {
                    selected: isSelected(interviewee),
                    onChange: (isChosen) => select([interviewee], isChosen),
                  }
                }
                onInvite={() => invite([interviewee])}
                isSending={sending}
                onAcceptedOrRejected={() => {
                  void fetchPossibleInterviewees(search, state)
                  onDecided?.()
                }}
              />
            ))}
          </ul>
        ) : intervieweesLoading ? (
          <Loading>Loading interviewees</Loading>
        ) : (
          <EmptyState
            variant='plain'
            headingLevel={3}
            title='No interviewees found'
            description={
              isLimited
                ? 'Choose another state or change the search.'
                : 'Add interviewees here or while you review an application.'
            }
          />
        )}
      </Section>
      <InviteConfirmationModal
        opened={confirming}
        onClose={() => setConfirming(false)}
        users={(selected ?? []).map(({ user }) => user)}
        sending={sending}
        onSend={() =>
          invite(selected ?? [], () => {
            setConfirming(false)
            setSelected(undefined)
          })
        }
      />
      <AddIntervieweesModal opened={adding} closeModal={() => setAdding(false)} />
    </ApplicationsProvider>
  )
}

export default IntervieweesList
