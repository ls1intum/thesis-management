import type { IThesis } from '@/thesis/requests/responses/thesis'
import React from 'react'

export interface IThesisContext {
  thesis: IThesis | undefined | false
  updateThesis: (thesis: IThesis) => unknown
  access: {
    student: boolean
    supervisor: boolean
    examiner: boolean
    /** Can change the people, dates and settings, also as admin of the research group. */
    configuration: boolean
  }
}

export const ThesisContext = React.createContext<IThesisContext | undefined>(undefined)
