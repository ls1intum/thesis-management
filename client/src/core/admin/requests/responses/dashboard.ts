export interface ITask {
  /** What to do, with the name of the student it is about. */
  title: string
  /** What it belongs to, such as the title of the thesis. */
  subtitle?: string
  /** Label of the link. */
  actionLabel: string
  /** A page of the app, or the address of another website. */
  link: string
  priority: number
}
