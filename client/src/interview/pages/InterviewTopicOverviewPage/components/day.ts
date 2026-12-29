/** Start of a day such as `2026-12-27` in the time zone of the user. `new Date(day)` would be the start in UTC. */
export const parseDay = (day: string) => new Date(`${day}T00:00`)
