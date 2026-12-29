import type { ReactNode } from 'react'
import { Activity, useState } from 'react'
import { FileTextIcon } from '@phosphor-icons/react'
import { EmptyState, Message } from '@tumaet/ui-react'
import { useParams, useSearchParams } from 'react-router'
import { useUser } from '@/core/hooks/authentication'
import { usePageTitle } from '@/core/hooks/theme'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import { formatDate } from '@/core/utils/format'
import InternalCommentsSection from '@/thesis/pages/ThesisPage/components/InternalCommentsSection/InternalCommentsSection'
import PhaseBar from '@/thesis/pages/ThesisPage/components/PhaseBar/PhaseBar'
import ThesisAssessmentSection from '@/thesis/pages/ThesisPage/components/ThesisAssessmentSection/ThesisAssessmentSection'
import ThesisFinalGradeSection from '@/thesis/pages/ThesisPage/components/ThesisFinalGradeSection/ThesisFinalGradeSection'
import ThesisHeader from '@/thesis/pages/ThesisPage/components/ThesisHeader/ThesisHeader'
import ThesisOverviewSection from '@/thesis/pages/ThesisPage/components/ThesisOverviewSection/ThesisOverviewSection'
import ThesisPresentationSection from '@/thesis/pages/ThesisPage/components/ThesisPresentationSection/ThesisPresentationSection'
import ThesisProposalSection from '@/thesis/pages/ThesisPage/components/ThesisProposalSection/ThesisProposalSection'
import ThesisWritingSection from '@/thesis/pages/ThesisPage/components/ThesisWritingSection/ThesisWritingSection'
import ThesisProvider from '@/thesis/providers/ThesisProvider/ThesisProvider'
import { useLoadedThesisContext } from '@/thesis/providers/ThesisProvider/hooks'
import { ThesisState } from '@/thesis/requests/responses/thesis'
import { canReadThesisComments } from '@/thesis/utils/thesis'
import type { PhaseKey } from './phases'
import { currentPhase, phasesOf, upcomingPhasesOf } from './phases'
import classes from './ThesisPage.module.css'

const PANELS: Record<PhaseKey, ReactNode> = {
  proposal: <ThesisProposalSection />,
  thesis: <ThesisWritingSection />,
  presentation: <ThesisPresentationSection />,
  assessment: <ThesisAssessmentSection />,
  grade: <ThesisFinalGradeSection />,
}

const ThesisPageContent = () => {
  const { thesis, access } = useLoadedThesisContext()
  const user = useUser()
  const [searchParams] = useSearchParams()

  usePageTitle(thesis.title)

  const phases = phasesOf(thesis, access)
  // Without a phase in the address, the page follows the thesis to its next phase
  const phase = phases.find(({ key }) => key === searchParams.get('phase')) ?? currentPhase(phases)

  // Phases that were open stay on the page, so that nothing is lost that is typed but not saved yet
  const [opened, setOpened] = useState<PhaseKey[]>([])
  if (phase && !opened.includes(phase.key)) {
    setOpened([...opened, phase.key])
  }

  return (
    <Stack className='tumaet-ui-root'>
      <ThesisHeader />
      {thesis.state === ThesisState.DROPPED_OUT && (
        <Message severity='warn'>This thesis is closed.</Message>
      )}
      {thesis.anonymizedAt && (
        <Message severity='warn'>
          This thesis was anonymized on {formatDate(thesis.anonymizedAt)} per data retention policy.
          Personal data (files, comments, assessments, feedback, and role assignments) has been
          permanently removed.
        </Message>
      )}
      {phase && (
        <PhaseBar
          phases={phases}
          upcoming={upcomingPhasesOf(thesis, access)}
          selected={phase.key}
        />
      )}
      <div className={classes.columns}>
        <Stack>
          {phase ? (
            phases
              .filter(({ key }) => opened.includes(key))
              .map(({ key }) => (
                <Activity key={key} mode={key === phase.key ? 'visible' : 'hidden'}>
                  <Stack>{PANELS[key]}</Stack>
                </Activity>
              ))
          ) : (
            <Section>
              <EmptyState
                variant='plain'
                icon={<FileTextIcon />}
                title='No documents'
                description='Nothing was uploaded for this thesis.'
              />
            </Section>
          )}
          {access.supervisor && canReadThesisComments(thesis, user) && <InternalCommentsSection />}
        </Stack>
        <aside aria-label='About this thesis'>
          <ThesisOverviewSection />
        </aside>
      </div>
    </Stack>
  )
}

const ThesisPage = () => {
  const { thesisId } = useParams<{ thesisId: string }>()

  usePageTitle('Thesis')

  return (
    <ThesisProvider thesisId={thesisId} requireLoadedThesis>
      <ThesisPageContent />
    </ThesisProvider>
  )
}

export default ThesisPage
