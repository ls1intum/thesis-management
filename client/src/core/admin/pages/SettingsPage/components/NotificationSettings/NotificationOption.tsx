import { ToggleSwitch } from '@tumaet/ui-react'
import type { INotificationForm } from '@/core/hooks/notification'
import type { IOption } from '@/core/ui/SelectField'
import { SelectField } from '@/core/ui/SelectField'
import { SwitchField } from '@/core/ui/SwitchField'

interface INotificationProps {
  /** Name of the setting on the server. */
  name: string
  label: string
  notifications: INotificationForm
}

interface INotificationSwitchProps extends INotificationProps {
  hint: string
}

/** Turns emails about something on or off. */
export const NotificationSwitch = (props: INotificationSwitchProps) => {
  const { name, label, hint, notifications } = props

  return (
    <SwitchField
      label={label}
      hint={hint}
      checked={notifications.getEmail(name) !== 'none'}
      onChange={(checked) => notifications.setEmail(name, checked ? 'all' : 'none')}
    />
  )
}

/** The same without a visible label, for a table whose rows say what it is about. */
export const NotificationTableSwitch = ({ name, label, notifications }: INotificationProps) => (
  <ToggleSwitch
    aria-label={label}
    checked={notifications.getEmail(name) !== 'none'}
    onChange={(event) => notifications.setEmail(name, event.currentTarget.checked ? 'all' : 'none')}
  />
)

interface INotificationSelectProps extends INotificationSwitchProps {
  options: IOption[]
  defaultValue: string
}

/** Chooses which things there are emails about. */
export const NotificationSelect = (props: INotificationSelectProps) => {
  const { name, label, hint, notifications, options, defaultValue } = props

  return (
    <SelectField
      label={label}
      hint={hint}
      options={options}
      value={notifications.getEmail(name, defaultValue)}
      onChange={(email) => notifications.setEmail(name, email, defaultValue)}
    />
  )
}
