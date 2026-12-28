import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import ThesisCommentsForm from '@/thesis/components/ThesisCommentsForm/ThesisCommentsForm'
import ThesisCommentsList from '@/thesis/components/ThesisCommentsList/ThesisCommentsList'
import ThesisCommentsProvider from '@/thesis/providers/ThesisCommentsProvider/ThesisCommentsProvider'
import { useLoadedThesisContext } from '@/thesis/providers/ThesisProvider/hooks'

/** Notes of supervisors and examiners. They belong to the whole thesis, not to one of its phases. */
const InternalCommentsSection = () => {
  const { thesis } = useLoadedThesisContext()

  return (
    <Section title='Internal comments' description='Not visible to students.'>
      <Stack>
        <ThesisCommentsProvider limit={10} thesis={thesis} commentType='SUPERVISOR'>
          <ThesisCommentsList />
          <ThesisCommentsForm />
        </ThesisCommentsProvider>
      </Stack>
    </Section>
  )
}

export default InternalCommentsSection
