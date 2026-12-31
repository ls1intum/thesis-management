import { Message } from '@tumaet/ui-react'

/** Takes the place of the form while the thesis has no abstract. */
export const MissingAbstract = () => (
  <Message severity='warn'>
    The thesis has no abstract yet. Add one to the thesis first, because it is part of the
    invitation to the presentation.
  </Message>
)
