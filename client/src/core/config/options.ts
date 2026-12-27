import { GLOBAL_CONFIG } from '@/core/config/global'
import { formatLanguage, formatThesisType } from '@/core/utils/format'

export const thesisTypeOptions = () =>
  Object.keys(GLOBAL_CONFIG.thesis_types).map((value) => ({
    value,
    label: formatThesisType(value),
  }))

export const languageOptions = () =>
  Object.keys(GLOBAL_CONFIG.languages).map((value) => ({ value, label: formatLanguage(value) }))
