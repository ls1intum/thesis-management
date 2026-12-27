export const MAX_COMPONENTS = 50

interface IWeightedComponent {
  name: string
  /** `null` while the field is empty. */
  weight: number | null
  isBonus: boolean
}

const round = (value: number) => Math.round(value * 100) / 100

/** Sum of the weights that count, which are those of all components except the bonus ones. */
export const sumWeights = (components: IWeightedComponent[]) =>
  round(components.reduce((sum, { isBonus, weight }) => sum + (isBonus ? 0 : (weight ?? 0)), 0))

export const isNameMissing = ({ name }: IWeightedComponent) => !name.trim()

/** The server accepts weights above 0 with up to two decimal places. */
export const isWeightWrong = ({ isBonus, weight }: IWeightedComponent) =>
  !isBonus && (weight === null || weight <= 0 || round(weight) !== weight)

/** A scheme without components is fine: theses then only get a grade. */
export const findSumProblem = (components: IWeightedComponent[]) => {
  const sum = sumWeights(components)
  return components.length > 0 && sum !== 100
    ? `The weights without bonus add up to ${sum}%. Change them so that they add up to 100%.`
    : undefined
}

/** Says why the server would refuse the scheme. */
export const findSchemeProblem = (components: IWeightedComponent[]) => {
  if (components.some(isNameMissing)) {
    return 'Enter a name for every component.'
  }
  if (components.some(isWeightWrong)) {
    return 'Enter a weight above 0% with at most two decimal places, or mark the component as bonus.'
  }
  return findSumProblem(components)
}
