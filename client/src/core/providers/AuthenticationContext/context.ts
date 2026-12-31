import { createContext } from 'react'
import type { KeycloakTokenParsed } from 'keycloak-js'
import type { IUser } from '@/core/user/requests/responses/user'
import type { IUpdateUserInformationPayload } from '@/core/user/requests/payloads/user'
import type { PartialNull } from '@/core/utils/validation'
import type { ILightResearchGroup } from '@/core/group/requests/responses/researchGroup'

export interface IKeycloakCredential {
  id: string
  type?: string
  userLabel?: string
  createdDate?: number
}

export interface IAuthenticationContext {
  isReady: boolean
  isAuthenticated: boolean
  user: IUser | undefined
  groups: string[]
  updateUser: (user: IUser) => void
  updateInformation: (
    data: PartialNull<IUpdateUserInformationPayload>,
    avatar: File | undefined,
    examinationReport: File | undefined,
    cv: File | undefined,
    degreeReport: File | undefined,
  ) => Promise<unknown>
  login: (redirectUri?: string) => Promise<void>
  loginWithPasskey: () => Promise<void>
  registerPasskey: () => Promise<void>
  /** Logs in to Keycloak again and comes back to this page. The session of the application stays as it is until then. */
  renewLogin: () => Promise<void>
  /** Fails with a `KeycloakLoginRequiredError` if the login to Keycloak has expired. */
  listCredentials: () => Promise<IKeycloakCredential[]>
  deleteCredential: (credentialId: string) => Promise<void>
  logout: (redirectUrl: string) => unknown
  researchGroups: ILightResearchGroup[]
  /** Applies saved settings of a group without loading all groups again. */
  updateResearchGroup: (groupId: string, changes: Partial<ILightResearchGroup>) => void
  isPasskeySupported: boolean | undefined
}

export const AuthenticationContext = createContext<IAuthenticationContext | undefined>(undefined)

export interface IDecodedAccessToken extends KeycloakTokenParsed {
  given_name: string
  family_name: string
  email: string
  preferred_username: string
  [key: string]: unknown
}
