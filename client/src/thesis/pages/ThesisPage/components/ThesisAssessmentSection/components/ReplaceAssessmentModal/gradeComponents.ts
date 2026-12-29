import { calculateGradeFromComponents } from '@/thesis/utils/grade'

/** A part of the grade as it is edited. `null` is an empty field. */
export interface IGradeComponent {
  key: string
  name: string
  /** In percent. A bonus has none. */
  weight: number | null
  isBonus: boolean
  grade: number | null
}

export const emptyComponent = (): IGradeComponent => ({
  key: crypto.randomUUID(),
  name: '',
  weight: null,
  isBonus: false,
  grade: null,
})

/** Components with weight 0 and bonuses can be left without a grade (it counts as 0 then). */
const isOptionalGrade = (component: IGradeComponent) => component.isBonus || !component.weight

export const getWeightSum = (components: IGradeComponent[]) =>
  components
    .filter((component) => !component.isBonus)
    .reduce((sum, component) => sum + (component.weight ?? 0), 0)

export const hasValidWeights = (components: IGradeComponent[]) =>
  components.length === 0 || Math.abs(getWeightSum(components) - 100) < 0.01

export const getComponentErrors = (component: IGradeComponent) => ({
  name: component.name.trim() ? undefined : 'Enter a name.',
  grade: component.grade === null && !isOptionalGrade(component) ? 'Enter a grade.' : undefined,
})

export const areComponentsValid = (components: IGradeComponent[]) =>
  hasValidWeights(components) &&
  components.every((component) => {
    const { name, grade } = getComponentErrors(component)
    return !name && !grade
  })

/** `null` while there are no components or a grade is missing. */
export const calculateGrade = (components: IGradeComponent[]) =>
  components.length === 0 || components.some((component) => getComponentErrors(component).grade)
    ? null
    : calculateGradeFromComponents(
        components.map(({ weight, isBonus, grade }) => ({
          weight: weight ?? 0,
          isBonus,
          grade: grade ?? 0,
        })),
      )
