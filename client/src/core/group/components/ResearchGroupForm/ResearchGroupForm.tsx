import type { IResearchGroup } from '@/core/group/requests/responses/researchGroup'
import { useSaveBar } from '@/core/hooks/save-bar'
import { Stack } from '@/core/ui/Stack'
import { ResearchGroupFields } from './ResearchGroupFields'
import type { IResearchGroupPayload } from './useResearchGroupForm'
import { toPayload, useResearchGroupForm, valuesOf } from './useResearchGroupForm'

interface IResearchGroupFormProps {
  group: Partial<IResearchGroup>
  /** Resolves with the group that the server stored, or without one if that failed. */
  onSubmit: (
    payload: IResearchGroupPayload,
    headName: string,
  ) => Promise<IResearchGroup | undefined>
}

/** Changes the data of a research group. */
const ResearchGroupForm = ({ group, onSubmit }: IResearchGroupFormProps) => {
  const form = useResearchGroupForm(group)
  const formProps = useSaveBar(form, async (values) => {
    const saved = await onSubmit(toPayload(values), values.head?.name ?? '')
    if (saved) {
      // The stored group stays the same when somebody chose its current head again
      form.reset(valuesOf(saved))
    }
  })

  return (
    <form noValidate {...formProps}>
      <Stack>
        <ResearchGroupFields form={form} group={group} />
      </Stack>
    </form>
  )
}

export default ResearchGroupForm
