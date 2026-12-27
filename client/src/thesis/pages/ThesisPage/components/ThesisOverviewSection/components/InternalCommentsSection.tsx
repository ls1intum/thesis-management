import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import ThesisCommentsForm from '@/thesis/components/ThesisCommentsForm/ThesisCommentsForm'
import ThesisCommentsList from '@/thesis/components/ThesisCommentsList/ThesisCommentsList'
import ThesisCommentsProvider from '@/thesis/providers/ThesisCommentsProvider/ThesisCommentsProvider'
import { useLoadedThesisContext } from '@/thesis/providers/ThesisProvider/hooks'
import classes from '../ThesisOverviewSection.module.css'

/** Notes of supervisors and examiners. */
const InternalCommentsSection = () => {
  const { thesis } = useLoadedThesisContext()

  return (
    <Section title='Internal comments'>
      <Stack>
        <p className={classes.note}>Not visible to students.</p>
        <ThesisCommentsProvider limit={10} thesis={thesis} commentType='SUPERVISOR'>
          <ThesisCommentsList />
          <ThesisCommentsForm />
        </ThesisCommentsProvider>
      </Stack>
    </Section>
  )
}

export default InternalCommentsSection
