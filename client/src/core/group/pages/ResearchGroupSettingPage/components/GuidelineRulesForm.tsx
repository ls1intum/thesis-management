import { PlusIcon, TrashIcon } from '@phosphor-icons/react'
import {
  Button,
  Message,
  Tab,
  TabIndicator,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
  Tag,
} from '@tumaet/ui-react'
import { useParams } from 'react-router'
import groupClasses from '@/core/group/group.module.css'
import { useStoredForm } from '@/core/group/hooks/useStoredForm'
import type { IResearchGroupGuidelines } from '@/core/group/requests/responses/researchGroupGuidelines'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { IconButton } from '@/core/ui/IconButton'
import { Stack } from '@/core/ui/Stack'
import { TextareaField } from '@/core/ui/TextareaField'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'
import classes from './GuidelineRulesForm.module.css'

interface IRule {
  /** Stays the same while the rule is edited, so that its field keeps the focus. */
  id: string
  text: string
}

interface IRuleValues {
  overview: string
  /** Rules of each category. */
  rules: Record<string, IRule[]>
}

const valuesOf = (guidelines: Partial<IResearchGroupGuidelines>): IRuleValues => ({
  overview: guidelines.overview ?? '',
  rules: Object.fromEntries(
    (guidelines.categories ?? []).map(({ category, rules }) => [
      category,
      (rules ?? []).map((text, index) => ({ id: `${category}-${index}`, text })),
    ]),
  ),
})

/** Leaves out blank rules and empty categories, as the server expects it. */
const withoutBlankRules = (rules: IRuleValues['rules']) =>
  Object.entries(rules)
    .map(([category, list]) => ({
      category,
      rules: list.map((rule) => rule.text.trim()).filter(Boolean),
    }))
    .filter((category) => category.rules.length > 0)

interface IGuidelineRulesFormProps {
  guidelines: Partial<IResearchGroupGuidelines>
  onSaved: (guidelines: IResearchGroupGuidelines) => void
}

/** Changes the rules that were made from the guidelines, without processing them again. */
export const GuidelineRulesForm = ({ guidelines, onSaved }: IGuidelineRulesFormProps) => {
  const { researchGroupId } = useParams<{ researchGroupId: string }>()

  const form = useStoredForm(valuesOf(guidelines), ({ rules }) => ({
    rules: withoutBlankRules(rules).length === 0 ? 'Keep at least one rule.' : undefined,
  }))

  const { value: rules, onChange: setRules, error } = form.field('rules')
  const categories = guidelines.categories ?? []

  const submit = async (values: IRuleValues) => {
    const response = await doRequest<IResearchGroupGuidelines>(
      `/v2/ai-review/guidelines/${researchGroupId}/rules`,
      {
        method: 'PUT',
        requiresAuth: true,
        data: {
          overview: values.overview.trim(),
          categories: withoutBlankRules(values.rules),
        },
      },
    )

    if (response.ok) {
      onSaved(response.data)
      // Also removes blank rules, which leave the stored ones as they were
      form.showStored(valuesOf(response.data))
      showSimpleSuccess('Rules saved.')
    } else {
      showSimpleError(getApiResponseErrorMessage(response))
    }
  }

  return (
    <form
      noValidate
      className={classes.form}
      onSubmit={(event) => void form.onSubmit(submit)(event)}
    >
      <Stack>
        <div>
          <h3>Rules by category</h3>
          <p className={groupClasses.hint}>
            Change, add or remove rules. When you save and process the guidelines again, new rules
            replace them.
          </p>
        </div>
        <TextareaField
          label='Overview'
          rows={2}
          hint='Applies to all categories.'
          {...form.field('overview')}
        />
        <Tabs defaultValue={categories[0]?.category}>
          <TabList aria-label='Review categories'>
            {categories.map(({ category, displayName }) => {
              const count = (rules[category] ?? []).filter((rule) => rule.text.trim()).length
              return (
                <Tab key={category} value={category}>
                  {displayName}
                  {count > 0 && <Tag size='sm'>{count}</Tag>}
                </Tab>
              )
            })}
            <TabIndicator />
          </TabList>
          <TabPanels className={classes.panels}>
            {categories.map(({ category }) => (
              <TabPanel key={category} value={category}>
                <CategoryRules
                  rules={rules[category] ?? []}
                  onChange={(next) => setRules({ ...rules, [category]: next })}
                />
              </TabPanel>
            ))}
          </TabPanels>
        </Tabs>
        {error && <Message severity='error'>{error}</Message>}
        <div className={groupClasses.actions}>
          <Button
            variant='text'
            severity='secondary'
            disabled={!form.isDirty || form.submitting}
            onClick={() => form.reset()}
          >
            Discard changes
          </Button>
          <Button
            type='submit'
            variant='outlined'
            severity='secondary'
            disabled={!form.isDirty}
            loading={form.submitting}
          >
            Save rules
          </Button>
        </div>
      </Stack>
    </form>
  )
}

interface ICategoryRulesProps {
  rules: IRule[]
  onChange: (rules: IRule[]) => void
}

const CategoryRules = ({ rules, onChange }: ICategoryRulesProps) => (
  <Stack>
    {rules.length === 0 && (
      <p className={groupClasses.hint}>
        No rules for this category. The review uses its built-in checks here.
      </p>
    )}
    {rules.map((rule, index) => (
      <div key={rule.id} className={classes.rule}>
        <TextareaField
          label={`Rule ${index + 1}`}
          rows={1}
          value={rule.text}
          onChange={(text) =>
            onChange(rules.map((other) => (other.id === rule.id ? { ...other, text } : other)))
          }
        />
        <IconButton
          label={`Remove rule ${index + 1}`}
          icon={<TrashIcon />}
          severity='danger'
          onClick={() => onChange(rules.filter((other) => other.id !== rule.id))}
        />
      </div>
    ))}
    <Button
      size='small'
      variant='outlined'
      severity='secondary'
      icon={<PlusIcon />}
      className={classes.add}
      onClick={() => onChange([...rules, { id: crypto.randomUUID(), text: '' }])}
    >
      Add rule
    </Button>
  </Stack>
)
