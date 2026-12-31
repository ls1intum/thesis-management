export interface IResearchGroupSettings {
  rejectSettings: IResearchGroupSettingsReject
  presentationSettings: IResearchGroupSettingsPresentation
  phaseSettings: IResearchGroupSettingsPhase
  emailSettings: IResearchGroupSettingsEmail
  writingGuideSettings: IResearchGroupSettingsWritingGuide
  applicationEmailSettings: IResearchGroupSettingsApplicationEmail
  gradingSchemeSettings?: IResearchGroupSettingsGradingScheme
  applicationLimitSettings: IResearchGroupSettingsApplicationLimit
  applicationDigestSettings?: IResearchGroupSettingsApplicationDigest
  featureSettings?: IResearchGroupSettingsFeatures
}

/** Parts of the application that a group can turn off. What is missing stays as it is. */
export interface IResearchGroupSettingsFeatures {
  presentationsEnabled?: boolean
  interviewsEnabled?: boolean
}

export interface IResearchGroupSettingsReject {
  automaticRejectEnabled: boolean
  rejectDuration: number
}

export interface IResearchGroupSettingsApplicationLimit {
  applicationLimitEnabled: boolean
  maxOpenApplications: number
}

export interface IResearchGroupSettingsPresentation {
  presentationSlotDuration: number
}

export interface IResearchGroupSettingsPhase {
  proposalPhaseActive: boolean
}

export interface IResearchGroupSettingsEmail {
  applicationNotificationEmail?: string | null
  emailSignature?: string | null
}

export interface IResearchGroupSettingsWritingGuide {
  scientificWritingGuideLink?: string | null
}

export interface IResearchGroupSettingsApplicationEmail {
  includeApplicationDataInEmail: boolean
}

export type ApplicationDigestInterval = 'DAILY' | 'WEEKLY'

export interface IResearchGroupSettingsApplicationDigest {
  applicationDigestEnabled?: boolean
  applicationDigestInterval?: ApplicationDigestInterval
}

export interface IGradingSchemeComponent {
  componentId?: string
  name: string
  weight: number
  isBonus: boolean
  position: number
}

export interface IResearchGroupSettingsGradingScheme {
  components: IGradingSchemeComponent[]
}
