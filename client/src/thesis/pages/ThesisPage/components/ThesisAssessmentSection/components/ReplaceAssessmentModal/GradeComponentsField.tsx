import { useId } from 'react'
import { Button, FormField, Message } from '@tumaet/ui-react'
import { PlusIcon, TrashIcon } from '@phosphor-icons/react'
import { CheckboxField } from '@/core/ui/CheckboxField'
import { IconButton } from '@/core/ui/IconButton'
import { NumberField } from '@/core/ui/NumberField'
import { NumberInput } from '@/core/ui/NumberInput'
import { TextField } from '@/core/ui/TextField'
import type { IGradeComponent } from '@/thesis/pages/ThesisPage/components/ThesisAssessmentSection/components/ReplaceAssessmentModal/gradeComponents'
import {
  calculateGrade,
  emptyComponent,
  getComponentErrors,
  getWeightSum,
  hasValidWeights,
} from '@/thesis/pages/ThesisPage/components/ThesisAssessmentSection/components/ReplaceAssessmentModal/gradeComponents'
import classes from './GradeComponentsField.module.css'

interface IGradeComponentsFieldProps {
  value: IGradeComponent[]
  onChange: (components: IGradeComponent[]) => void
  showsErrors: boolean
}

/** Parts of the grade with their weights. The grade is calculated from them. */
const GradeComponentsField = ({ value, onChange, showsErrors }: IGradeComponentsFieldProps) => {
  const titleId = useId()
  const calculatedGrade = calculateGrade(value)

  return (
    <section aria-labelledby={titleId} className={classes.components}>
      <h3 id={titleId}>Grade components</h3>
      {value.length === 0 && (
        <p>Optional. With components, the grade is calculated from their weights.</p>
      )}
      {value.map((component, index) => (
        <ComponentFields
          key={component.key}
          number={index + 1}
          component={component}
          showsErrors={showsErrors}
          onChange={(changes) =>
            onChange(value.map((other) => (other === component ? { ...other, ...changes } : other)))
          }
          onRemove={() => onChange(value.filter((other) => other !== component))}
        />
      ))}
      {value.some((component) => component.isBonus) && (
        <p>A bonus improves the calculated grade: 0.3 makes a 2.0 a 1.7.</p>
      )}
      {!hasValidWeights(value) && (
        <Message severity={showsErrors ? 'error' : 'warn'}>
          The weights add up to {Number(getWeightSum(value).toFixed(2))} %. They have to add up to
          100 %.
        </Message>
      )}
      <div className={classes.footer}>
        <Button
          severity='secondary'
          variant='outlined'
          size='small'
          icon={<PlusIcon />}
          onClick={() => onChange([...value, emptyComponent()])}
        >
          Add grade component
        </Button>
        {calculatedGrade !== null && (
          <span className={classes.result}>Calculated grade: {calculatedGrade.toFixed(1)}</span>
        )}
      </div>
    </section>
  )
}

interface IComponentFieldsProps {
  /** Starts at 1. */
  number: number
  component: IGradeComponent
  showsErrors: boolean
  onChange: (changes: Partial<IGradeComponent>) => void
  onRemove: () => void
}

const ComponentFields = (props: IComponentFieldsProps) => {
  const { number, component, showsErrors, onChange, onRemove } = props
  const { name, weight, isBonus, grade } = component

  const titleId = useId()
  const errors = showsErrors ? getComponentErrors(component) : undefined

  return (
    <div role='group' aria-labelledby={titleId} className={classes.component}>
      <div className={classes.header}>
        <span id={titleId} className={classes.title}>
          Component {number}
        </span>
        <CheckboxField
          label='Bonus'
          checked={isBonus}
          onChange={(checked) =>
            onChange({ isBonus: checked, weight: checked ? 0 : weight, grade: null })
          }
        />
        <IconButton
          label='Remove component'
          icon={<TrashIcon />}
          severity='danger'
          onClick={onRemove}
        />
      </div>
      <div className={classes.fields}>
        <div className={classes.name}>
          <TextField
            label='Name'
            required
            value={name}
            onChange={(text) => onChange({ name: text })}
            error={errors?.name}
          />
        </div>
        {!isBonus && (
          <NumberField
            label='Weight in %'
            min={0}
            max={100}
            value={weight}
            onChange={(value) => onChange({ weight: value })}
          />
        )}
        <FormField label='Grade' invalid={Boolean(errors?.grade)} error={errors?.grade}>
          {(control) => (
            <NumberInput
              {...control}
              min={isBonus ? 0 : 1}
              max={5}
              step={0.1}
              format={{ maximumFractionDigits: 1 }}
              placeholder={isBonus ? 'e.g. 0.3' : 'e.g. 1.3'}
              value={grade}
              onValueChange={(value) => onChange({ grade: value })}
            />
          )}
        </FormField>
      </div>
    </div>
  )
}

export default GradeComponentsField
