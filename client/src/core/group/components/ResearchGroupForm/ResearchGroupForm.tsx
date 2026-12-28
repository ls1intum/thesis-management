import type { IResearchGroup } from '@/core/group/requests/responses/researchGroup'
import { useSaveBar } from '@/core/hooks/save-bar'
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
  const formProps = useSaveBar(form, (values) => onSubmit(toPayload(values)))

  return (
    <form noValidate {...formProps}>
      <Stack>
        <ResearchGroupFields form={form} group={group} />
      </Stack>
    </form>
  )
}

export default ResearchGroupForm
