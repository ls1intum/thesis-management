import { ToggleSwitch } from '@tumaet/ui-react'
import type { INotificationSettings } from '@/core/hooks/notification'
import { useNotificationSetting } from '@/core/hooks/notification'
import type { IOption } from '@/core/ui/SelectField'
import { SelectField } from '@/core/ui/SelectField'
import { SwitchField } from '@/core/ui/SwitchField'

interface INotificationProps {
  /** Name of the setting on the server. */
  name: string
  label: string
  stored: INotificationSettings
}

interface INotificationSwitchProps extends INotificationProps {
  hint: string
}

/** Turns emails about something on or off. */
export const NotificationSwitch = ({ name, label, hint, stored }: INotificationSwitchProps) => {
  const { loading, currentEmail, updateSetting } = useNotificationSetting(name, stored)

  return (
    <SwitchField
      label={label}
      hint={hint}
      checked={currentEmail !== 'none'}
      onChange={(checked) => void updateSetting(checked ? 'all' : 'none')}
      disabled={loading}
    />
  )
}

/** The same without a visible label, for a table whose rows say what it is about. */
export const NotificationTableSwitch = ({ name, label, stored }: INotificationProps) => {
  const { loading, currentEmail, updateSetting } = useNotificationSetting(name, stored)

  return (
    <ToggleSwitch
      aria-label={label}
      checked={currentEmail !== 'none'}
      onChange={(event) => void updateSetting(event.currentTarget.checked ? 'all' : 'none')}
      disabled={loading}
    />
  )
}

interface INotificationSelectProps extends INotificationSwitchProps {
  options: IOption[]
  defaultValue: string
}

/** Chooses which things there are emails about. */
export const NotificationSelect = (props: INotificationSelectProps) => {
  const { name, label, hint, stored, options, defaultValue } = props
  const { loading, currentEmail, updateSetting } = useNotificationSetting(
    name,
    stored,
    defaultValue,
  )

  return (
    <SelectField
      label={label}
      hint={hint}
      options={options}
      value={currentEmail}
      onChange={(value) => void updateSetting(value)}
      disabled={loading}
    />
  )
}
