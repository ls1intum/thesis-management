/** A research group's limit on open applications per student. Both fields are absent if the group has no limit. */
export interface IApplicationLimit {
  maxOpenApplications?: number
  /** The signed-in user's own open applications in the research group; absent without login. */
  openApplications?: number
}

export function isApplicationLimitReached(limit: IApplicationLimit | undefined) {
  return (
    limit?.maxOpenApplications !== undefined &&
    limit.openApplications !== undefined &&
    limit.openApplications >= limit.maxOpenApplications
  )
}
