import { ArrowDownIcon, ArrowUpIcon, PlusIcon, TrashIcon } from '@phosphor-icons/react'
import { Button, Checkbox, Input, Message } from '@tumaet/ui-react'
import groupClasses from '@/core/group/group.module.css'
import type { ISettingsCardProps } from '@/core/group/hooks/useSaveSettings'
import { useSaveSettings } from '@/core/group/hooks/useSaveSettings'
import { useStoredForm } from '@/core/group/hooks/useStoredForm'
import type { IGradingSchemeComponent } from '@/core/group/requests/responses/researchGroupSettings'
import {
  findSchemeProblem,
  findSumProblem,
  isNameMissing,
  isWeightWrong,
  MAX_COMPONENTS,
  sumWeights,
} from '@/core/group/utils/gradingScheme'
import { IconButton } from '@/core/ui/IconButton'
import { ListTable } from '@/core/ui/ListTable'
import { NumberInput } from '@/core/ui/NumberInput'
import { Row } from '@/core/ui/Row'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import { showSimpleSuccess } from '@/core/utils/notification'
import classes from './GradingSchemeSettingsCard.module.css'

const MAX_NAME_LENGTH = 255

interface IDraftComponent extends Omit<IGradingSchemeComponent, 'weight'> {
  /** `null` while the field is empty. */
  weight: number | null
}

const GradingSchemeSettingsCard = ({ settings, onSaved }: ISettingsCardProps) => {
  const save = useSaveSettings()

  const form = useStoredForm<{ components: IDraftComponent[] }>(
    { components: settings.gradingSchemeSettings?.components ?? [] },
    ({ components }) => ({ components: findSchemeProblem(components) }),
  )

  const { value: components, onChange: setComponents, error } = form.field('components')
  // Shown while the user is still typing, because the sum depends on all fields
  const sumProblem = findSumProblem(components)

  const submit = async () => {
    const saved = await save({
      gradingSchemeSettings: {
        components: components.map((component, position) => ({
          ...component,
          weight: component.weight ?? 0,
          position,
        })),
      },
    })

    if (saved) {
      onSaved({ gradingSchemeSettings: saved.gradingSchemeSettings ?? { components: [] } })
      showSimpleSuccess('Grading scheme saved.')
    }
  }

  const change = (changed: IDraftComponent, changes: Partial<IDraftComponent>) =>
    setComponents(
      components.map((component) =>
        component === changed ? { ...component, ...changes } : component,
      ),
    )

  const add = () =>
    setComponents([
      ...components,
      {
        componentId: crypto.randomUUID(),
        name: '',
        weight: null,
        isBonus: false,
        position: components.length,
      },
    ])

  const move = (index: number, direction: -1 | 1) => {
    const moved = [...components]
    moved.splice(index + direction, 0, ...moved.splice(index, 1))
    setComponents(moved)
  }

  // Unnamed components are told apart by their place in the list
  const nameOf = (component: IDraftComponent) =>
    component.name.trim() || `component ${components.indexOf(component) + 1}`

  return (
    <Section title='Grading scheme' flush>
      <form noValidate onSubmit={(event) => void form.onSubmit(submit)(event)}>
        <div className={classes.text}>
          <p className={groupClasses.hint}>
            Supervisors can grade each of these components in the assessment of a thesis, and the
            grade is calculated from the weights. Bonus components have no weight and can improve
            the grade.
          </p>
        </div>
        {components.length > 0 && (
          <ListTable
            label='Grading components'
            rows={components}
            rowKey={({ componentId, position }) => componentId ?? String(position)}
            columns={[
              {
                key: 'name',
                title: 'Name',
                render: (component) => (
                  <Input
                    className={classes.name}
                    aria-label={`Name of component ${components.indexOf(component) + 1}`}
                    placeholder='Name of the component'
                    maxLength={MAX_NAME_LENGTH}
                    invalid={Boolean(error) && isNameMissing(component)}
                    value={component.name}
                    onChange={(event) => change(component, { name: event.target.value })}
                  />
                ),
              },
              {
                key: 'weight',
                title: 'Weight',
                render: (component) =>
                  component.isBonus ? (
                    'None'
                  ) : (
                    <div className={classes.weight}>
                      <NumberInput
                        aria-label={`Weight of ${nameOf(component)} in percent`}
                        suffix='%'
                        fluid
                        max={100}
                        invalid={Boolean(error) && isWeightWrong(component)}
                        value={component.weight}
                        onValueChange={(weight) => change(component, { weight })}
                      />
                    </div>
                  ),
              },
              {
                key: 'bonus',
                title: 'Bonus',
                render: (component) => (
                  <Checkbox
                    aria-label={`${nameOf(component)} is a bonus`}
                    checked={component.isBonus}
                    onChange={(event) =>
                      change(component, {
                        isBonus: event.currentTarget.checked,
                        weight: event.currentTarget.checked ? 0 : null,
                      })
                    }
                  />
                ),
              },
              {
                key: 'actions',
                title: 'Actions',
                render: (component) => {
                  const index = components.indexOf(component)
                  return (
                    <Row gap='xs'>
                      <IconButton
                        label={`Move ${nameOf(component)} up`}
                        icon={<ArrowUpIcon />}
                        disabled={index === 0}
                        onClick={() => move(index, -1)}
                      />
                      <IconButton
                        label={`Move ${nameOf(component)} down`}
                        icon={<ArrowDownIcon />}
                        disabled={index === components.length - 1}
                        onClick={() => move(index, 1)}
                      />
                      <IconButton
                        label={`Remove ${nameOf(component)}`}
                        icon={<TrashIcon />}
                        severity='danger'
                        onClick={() => setComponents(components.filter((_, i) => i !== index))}
                      />
                    </Row>
                  )
                },
              },
            ]}
          />
        )}
        <div className={classes.footer}>
          <Stack>
            {components.length > 0 && (
              <p className={classes.total}>Total without bonus: {sumWeights(components)}%</p>
            )}
            {error ? (
              <Message severity='error'>{error}</Message>
            ) : (
              sumProblem && <Message severity='warn'>{sumProblem}</Message>
            )}
            <Row wrap spread>
              <Button
                variant='outlined'
                severity='secondary'
                icon={<PlusIcon />}
                disabled={components.length >= MAX_COMPONENTS}
                onClick={add}
              >
                Add component
              </Button>
              <Button
                type='submit'
                variant='outlined'
                severity='secondary'
                disabled={!form.isDirty}
                loading={form.submitting}
              >
                Save grading scheme
              </Button>
            </Row>
          </Stack>
        </div>
      </form>
    </Section>
  )
}

export default GradingSchemeSettingsCard
