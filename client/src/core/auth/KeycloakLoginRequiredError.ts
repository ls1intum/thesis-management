/**
 * The browser has no Keycloak login (any more). The session of the application usually lasts longer, so only
 * features of Keycloak itself, such as passkeys, need a new login.
 */
export class KeycloakLoginRequiredError extends Error {
  constructor() {
    super('Log in again to continue.')
    this.name = 'KeycloakLoginRequiredError'
  }
}
