import { GLOBAL_CONFIG } from '@/core/config/global'
import { hasPresentations } from '@/core/hooks/group-features'
import type { UploadFileType } from '@/core/config/types'
import type { IThesis } from '@/thesis/requests/responses/thesis'

type UploadedFile = NonNullable<IThesis['files']>[number]

/** An uploaded file and which version of its type it is. */
export interface IFileVersion extends UploadedFile {
  version: number
}

/** A file that belongs to a thesis, whether it is uploaded or not. */
export interface IThesisFile {
  type: string
  label: string
  description: string
  accept: UploadFileType
  required: boolean
  /** All uploaded versions, the newest first. */
  versions: IFileVersion[]
}

const PRESENTATION_FILES = ['PRESENTATION', 'PRESENTATION_SOURCE']

/** The thesis itself and the files that this instance of the application asks for. */
export const getThesisFiles = (
  thesis: Pick<IThesis, 'files'> & Partial<Pick<IThesis, 'researchGroup'>>,
): IThesisFile[] => {
  const types: typeof GLOBAL_CONFIG.thesis_files = {
    THESIS: { label: 'Thesis', description: 'Thesis (PDF)', accept: 'pdf', required: true },
  }

  for (const [type, config] of Object.entries(GLOBAL_CONFIG.thesis_files)) {
    types[type] ??= config
  }

  return (
    Object.entries(types)
      .map(([type, config]) => ({
        type,
        ...config,
        versions: (thesis.files ?? [])
          .filter((file) => file.type === type)
          .map((file, index, { length }) => ({ ...file, version: length - index })),
      }))
      // Without presentations nobody has to upload one, but uploaded files stay available
      .filter(
        ({ type, versions }) =>
          versions.length > 0 ||
          !PRESENTATION_FILES.includes(type) ||
          hasPresentations(thesis.researchGroup),
      )
  )
}

/** Says which required files are missing for the final submission. `undefined` if they are all there. */
export const getSubmissionProblem = (files: IThesisFile[]) => {
  const missing = files
    .filter((file) => file.required && file.versions.length === 0)
    .map((file) => `“${file.description}”`)

  return missing.length > 0
    ? `You can mark the submission as final once ${new Intl.ListFormat('en').format(missing)} ${missing.length === 1 ? 'is' : 'are'} uploaded.`
    : undefined
}
