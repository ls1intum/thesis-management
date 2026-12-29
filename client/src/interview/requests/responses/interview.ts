import type {
  ApplicationState,
  IApplicationSummary,
} from '@/core/application/requests/responses/application'
import type { ILightUser, IMinimalUser } from '@/core/user/requests/responses/user'

export enum InterviewState {
  UNCONTACTED = 'Uncontacted',
  INVITED = 'Invited',
  SCHEDULED = 'Scheduled',
  COMPLETED = 'Completed',
}

export interface IInterviewProcess {
  interviewProcessId: string
  topicTitle: string
  completed: boolean
  totalInterviewees: number
  statesNumbers: Record<InterviewState, number>
}

export interface IUpcomingInterview {
  interviewProcessId: string
  topicTitle: string
  slot: IInterviewSlot
}

export interface IInterviewSlot {
  slotId: string
  startDate: Date
  endDate: Date
  /** Without the score, because interviewees see their own booking. */
  bookedBy: Omit<IIntervieweeLight, 'score'> | null
  location?: string
  streamUrl?: string
}

export interface IIntervieweeLight {
  intervieweeId: string
  user: IMinimalUser
  score: number | null
  lastInvited: Date | null
}

export interface IIntervieweeLightWithNextSlot extends IIntervieweeLight {
  nextSlot: IInterviewSlot | null
  applicationId: string
  applicationState: ApplicationState
}

export interface IInterviewee extends Omit<IIntervieweeLight, 'user'> {
  user: ILightUser
  interviewNote: string | null
  application: IApplicationSummary | null
}

export interface ITopicInterviewProcess {
  topicId: string
  topicTitle: string
  interviewProcessExists: boolean
}

export interface IApplicationInterviewProcess {
  applicationId: string
  applicantName: string
  state: ApplicationState
}

export interface IInterviewCalendar {
  /** Secret last part of the calendar address. */
  token: string
}
