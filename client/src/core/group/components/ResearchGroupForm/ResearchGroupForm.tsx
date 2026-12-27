import { Button } from '@tumaet/ui-react'
import groupClasses from '@/core/group/group.module.css'
import type { IResearchGroup } from '@/core/group/requests/responses/researchGroup'
import { Stack } from '@/core/ui/Stack'
import { ResearchGroupFields } from './ResearchGroupFields'
import type { IResearchGroupPayload } from './useResearchGroupForm'
import { toPayload, useResearchGroupForm } from './useResearchGroupForm'

interface IResearchGroupFormProps {
  group: Partial<IResearchGroup>
  /** The form starts anew when `group` changes. */
  onSubmit: (payload: IResearchGroupPayload) => unknown
}

/** Changes the data of a research group. */
const ResearchGroupForm = ({ group, onSubmit }: IResearchGroupFormProps) => {
  const form = useResearchGroupForm(group)

  return (
    <form
      noValidate
      onSubmit={(event) => void form.onSubmit((values) => onSubmit(toPayload(values)))(event)}
    >
      <Stack>
        <ResearchGroupFields form={form} group={group} />
        <div className={groupClasses.actions}>
          <Button
            severity='secondary'
            variant='outlined'
            disabled={!form.isDirty}
            onClick={() => form.reset()}
          >
            Discard changes
          </Button>
          <Button type='submit' disabled={!form.isDirty} loading={form.submitting}>
            Save group information
          </Button>
        </div>
      </Stack>
    </form>
  )
}

export default ResearchGroupForm
