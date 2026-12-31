export interface IKeycloakUserElement {
  id: string
  username: string
  firstName: string
  lastName: string
  email: string
  /** The research group that the person is a member of. */
  researchGroupId?: string | null
}
