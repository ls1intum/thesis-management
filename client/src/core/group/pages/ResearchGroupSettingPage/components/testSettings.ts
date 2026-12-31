import type { IResearchGroupSettings } from '@/core/group/requests/responses/researchGroupSettings'

/** Settings of a new group, for tests. */
export const testSettings = (
  changes: Partial<IResearchGroupSettings> = {},
): IResearchGroupSettings => ({
  rejectSettings: { automaticRejectEnabled: false, rejectDuration: 8 },
  presentationSettings: { presentationSlotDuration: 30 },
  phaseSettings: { proposalPhaseActive: true },
  emailSettings: {},
  writingGuideSettings: {},
  applicationEmailSettings: { includeApplicationDataInEmail: false },
  applicationLimitSettings: { applicationLimitEnabled: false, maxOpenApplications: 3 },
  applicationDigestSettings: {
    applicationDigestEnabled: false,
    applicationDigestInterval: 'DAILY',
  },
  featureSettings: { presentationsEnabled: true, interviewsEnabled: true },
  ...changes,
})
