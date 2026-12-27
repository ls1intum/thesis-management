import type { IFieldProps } from '@/core/ui/field-props'
import { SearchSelectField } from '@/core/ui/SearchSelectField'

const OPTIONS = [
  {
    value: 'PUBLIC',
    label: 'Public',
    description:
      'Everyone who is logged in can see the thesis. Once it is finished, it is also shown on the landing page.',
  },
  {
    value: 'STUDENT',
    label: 'Students',
    description:
      'All students can see the thesis, and supervisors and examiners of the research group.',
  },
  {
    value: 'INTERNAL',
    label: 'Internal',
    description: 'Supervisors and examiners of the research group can see the thesis.',
  },
  {
    value: 'PRIVATE',
    label: 'Private',
    description: 'Only the people who take part in the thesis can see it.',
  },
]

interface IThesisVisibilitySelectProps extends Omit<IFieldProps, 'hint'> {
  value: string | null
  onChange: (value: string) => void
}

/** Choice of who can see a thesis. It explains the chosen option. */
const ThesisVisibilitySelect = ({ value, onChange, ...field }: IThesisVisibilitySelectProps) => (
  <SearchSelectField
    {...field}
    required
    hint={OPTIONS.find((option) => option.value === value)?.description}
    options={OPTIONS}
    value={value}
    onChange={(next) => next && onChange(next)}
  />
)

export default ThesisVisibilitySelect
