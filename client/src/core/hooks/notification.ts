import type { Dispatch, SetStateAction } from 'react'
import { useForm } from '@/core/hooks/form'
import { useSaveBar } from '@/core/hooks/save-bar'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'

export interface INotificationSetting {
  name: string
  /** "none", "all" or one of the values that the setting offers. */
  email: string
}

export interface INotificationForm {
  /** What is chosen for a setting, also if that is not saved yet. */
  getEmail: (name: string, defaultValue?: string) => string
  setEmail: (name: string, email: string, defaultValue?: string) => void
}

/** The notification settings of the user, which are saved together. */
export const useNotificationForm = (
  settings: INotificationSetting[],
  setSettings: Dispatch<SetStateAction<INotificationSetting[] | undefined>>,
) => {
  // Only what differs from the stored settings, so that nothing is left to save after switching back
  const form = useForm<{ changes: Record<string, string> }>({ initialValues: { changes: {} } })
  const { changes } = form.values

  const getStored = (name: string, defaultValue = 'all') =>
    settings.find((setting) => setting.name === name)?.email ?? defaultValue

  const save = async () => {
    for (const [name, email] of Object.entries(changes)) {
      const response = await doRequest<INotificationSetting[]>('/v2/user-info/notifications', {
        method: 'PUT',
        requiresAuth: true,
        data: { name, email },
      })

      if (!response.ok) {
        showSimpleError(getApiResponseErrorMessage(response))
        return
      }
      setSettings(response.data)
    }

    form.reset()
    showSimpleSuccess('Notification settings saved.')
  }

  const formProps = useSaveBar(form, save)

  const notifications: INotificationForm = {
    getEmail: (name, defaultValue) => changes[name] ?? getStored(name, defaultValue),
    setEmail: (name, email, defaultValue) => {
      const { [name]: _, ...others } = changes
      form.setValue(
        'changes',
        email === getStored(name, defaultValue) ? others : { ...others, [name]: email },
      )
    },
  }

  return { formProps, notifications }
}
