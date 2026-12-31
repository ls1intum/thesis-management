import { useState } from 'react'
import { Button, EmptyState } from '@tumaet/ui-react'
import { Section } from '@/core/ui/Section'
import { PresentationItem } from '@/presentation/components/PresentationList/PresentationItem'
import { PresentationList } from '@/presentation/components/PresentationList/PresentationList'
import ReplacePresentationModal from '@/presentation/components/ReplacePresentationModal/ReplacePresentationModal'
import { useLoadedThesisContext } from '@/thesis/providers/ThesisProvider/hooks'
import { ThesisState } from '@/thesis/requests/responses/thesis'
import { canCreatePresentation, checkMinimumThesisState } from '@/thesis/utils/thesis'

const ThesisPresentationSection = () => {
  const { thesis, access } = useLoadedThesisContext()

  const [isCreating, setIsCreating] = useState(false)

  const presentations = thesis.presentations ?? []
  const isEmpty = presentations.length === 0
  const canCreate = canCreatePresentation(thesis, access)

  if (!checkMinimumThesisState(thesis, ThesisState.WRITING) || (isEmpty && !canCreate)) {
    return null
  }

  const createButton = canCreate && (
    <Button
      size='small'
      variant={isEmpty ? 'solid' : 'outlined'}
      onClick={() => setIsCreating(true)}
    >
      Create presentation draft
    </Button>
  )

  return (
    <Section title='Presentations' flush={!isEmpty} actions={!isEmpty && createButton}>
      {isEmpty ? (
        <EmptyState
          variant='plain'
          headingLevel={3}
          title='No presentation planned yet'
          description='Create a draft with date and place. A supervisor of the thesis then schedules it and invites the audience.'
          actions={createButton}
        />
      ) : (
        <PresentationList label='Presentations'>
          {presentations.map((presentation) => (
            <PresentationItem
              key={presentation.presentationId}
              presentation={presentation}
              thesis={thesis}
            />
          ))}
        </PresentationList>
      )}
      <ReplacePresentationModal
        thesis={thesis}
        opened={isCreating}
        onClose={() => setIsCreating(false)}
      />
    </Section>
  )
}

export default ThesisPresentationSection
