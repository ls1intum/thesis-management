/** Midnight in the time zone of the user. */
export const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate())

export const addDays = (date: Date, days: number) => {
  const result = new Date(date)
  result.setDate(result.getDate() + days)
  return result
}

export const addMinutes = (date: Date, minutes: number) =>
  new Date(date.getTime() + minutes * 60_000)

export const isSameDay = (a: Date, b: Date) => startOfDay(a).getTime() === startOfDay(b).getTime()

/** Such as "Monday" or "Mon". */
export const formatWeekday = (date: Date, weekday: 'long' | 'short' = 'long') =>
  date.toLocaleDateString('en-GB', { weekday })

/** Such as "December 2026". */
export const formatMonth = (date: Date) =>
  date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
