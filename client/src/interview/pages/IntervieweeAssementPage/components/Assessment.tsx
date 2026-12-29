import { useState } from 'react'
import { Button } from '@tumaet/ui-react'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { RadioField } from '@/core/ui/RadioField'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import { RichTextField } from '@/core/ui/rich-text/RichTextField'
import { createScoreLabel } from '@/core/utils/format'
import { showSimpleError } from '@/core/utils/notification'
import type { IInterviewee } from '@/interview/requests/responses/interview'
import type { SaveState } from '../autosave'
import { useAutosave } from '../autosave'
import classes from '../IntervieweeAssesmentPage.module.css'

/** The server takes a negative score as "not scored". */
const NO_SCORE = -1

const SCORES = [0, 1, 2, 3, 4, 5].map((score) => ({
  value: String(score),
  label: createScoreLabel(score),
}))

const TYPING_PAUSE = 1000

interface IAssessmentProps {
  /** Address of the interviewee on the server. */
  url: string
  interviewee: IInterviewee
}

/** Score and note, which are saved by themselves. */
export const Assessment = ({ url, interviewee }: IAssessmentProps) => {
  const [score, setScore] = useState(interviewee.score ?? NO_SCORE)
  const [note, setNote] = useState(interviewee.interviewNote ?? '')

  const { state, change, saveNow } = useAutosave<{ score: number; note: string }>(
    async (changes) => {
      const response = await doRequest<IInterviewee>(url, {
        method: 'POST',
        requiresAuth: true,
        // The score is always part of the request. A note that is left out stays as it is.
        data: { intervieweeNote: changes.note, score: changes.score ?? score },
      })

      if (!response.ok) {
        showSimpleError(
          `The assessment could not be saved. ${getApiResponseErrorMessage(response)}`,
        )
      }
      return response.ok
    },
  )

  const changeScore = (next: number) => {
    setScore(next)
    change({ score: next }, 0)
  }

  return (
    <Section title='Assessment' actions={<SaveStatus state={state} onRetry={saveNow} />}>
      <Stack gap='lg'>
        <div className={classes.score}>
          <RadioField
            label='Score'
            options={SCORES}
            value={score >= 0 ? String(score) : null}
            onChange={(next) => changeScore(Number(next))}
          />
          {score >= 0 && (
            <Button
              size='small'
              variant='text'
              severity='secondary'
              onClick={() => changeScore(NO_SCORE)}
            >
              Remove score
            </Button>
          )}
        </div>
        <RichTextField
          label='Interview note'
          hint='Your research group can read it, the student cannot.'
          minHeight='16rem'
          value={note}
          onChange={(next) => {
            setNote(next)
            change({ note: next }, TYPING_PAUSE)
          }}
          onBlur={() => void saveNow()}
        />
      </Stack>
    </Section>
  )
}

const STATE_LABELS: Record<SaveState, string> = {
  unchanged: 'Saves automatically',
  saving: 'Saving…',
  saved: 'Saved',
  failed: 'Not saved',
}

const SaveStatus = ({ state, onRetry }: { state: SaveState; onRetry: () => Promise<void> }) => (
  <>
    <span className={classes.saveState} data-state={state}>
      {STATE_LABELS[state]}
    </span>
    {state === 'failed' && (
      <Button size='small' variant='outlined' onClick={() => void onRetry()}>
        Save again
      </Button>
    )}
  </>
)
