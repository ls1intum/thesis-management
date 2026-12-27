import type { Dispatch, SetStateAction } from 'react'
import { useState } from 'react'
import { doRequest } from '@/core/requests/request'
import { showSimpleError } from '@/core/utils/notification'
import { getApiResponseErrorMessage } from '@/core/requests/handler'

export interface INotificationSetting {
  name: string
  /** "none", "all" or one of the values that the setting offers. */
  email: string
}

/** The stored settings of the user, and what replaces them after a change. */
export interface INotificationSettings {
  settings: INotificationSetting[]
  setSettings: Dispatch<SetStateAction<INotificationSetting[] | undefined>>
}

export const useNotificationSetting = (
  name: string,
  { settings, setSettings }: INotificationSettings,
  defaultValue?: string,
) => {
  const [loading, setLoading] = useState(false)

  const currentSetting = settings.find((setting) => setting.name === name)
  const currentEmail = currentSetting?.email ?? defaultValue ?? 'all'

  const updateSetting = async (newEmail: string) => {
    setLoading(true)
    try {
      const response = await doRequest<INotificationSetting[]>('/v2/user-info/notifications', {
        method: 'PUT',
        requiresAuth: true,
        data: { name, email: newEmail },
      })
      if (response.ok) {
        setSettings(response.data)
      } else {
        showSimpleError(getApiResponseErrorMessage(response))
      }
    } finally {
      setLoading(false)
    }
  }

  return { loading, currentEmail, updateSetting }
}
