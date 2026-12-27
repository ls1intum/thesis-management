import type { ReactElement, Ref } from 'react'
import { DotsThreeIcon } from '@phosphor-icons/react'
import {
  Button,
  Menu,
  MenuItem,
  MenuLinkItem,
  MenuPopup,
  MenuPortal,
  MenuPositioner,
  MenuTrigger,
} from '@tumaet/ui-react'
import { Link } from 'react-router'
import classes from './ui.module.css'

export interface IAction {
  label: string
  icon?: ReactElement
  /** Page of the application. Use `onSelect` for everything else. */
  to?: string
  onSelect?: () => void
  disabled?: boolean
  /** Deletes something. */
  danger?: boolean
}

interface IActionMenuProps {
  /** Says what the actions belong to, such as "More actions for {title}". */
  label: string
  actions: ReadonlyArray<IAction | false | undefined>
  /** Pass it to a dialog as `finalFocus`, because the chosen entry is gone when the dialog closes. */
  buttonRef?: Ref<HTMLButtonElement>
  loading?: boolean
}

/** Less important actions behind a button with three dots. There is no button without actions. */
export const ActionMenu = ({ label, actions, buttonRef, loading }: IActionMenuProps) => {
  const visible = actions.filter((action): action is IAction => Boolean(action))

  if (visible.length === 0) {
    return null
  }

  return (
    <Menu>
      <MenuTrigger
        ref={buttonRef}
        render={
          <Button
            size='small'
            variant='text'
            severity='secondary'
            icon={<DotsThreeIcon weight='bold' size={20} />}
            loading={loading}
          />
        }
        aria-label={label}
      />
      <MenuPortal>
        <MenuPositioner align='end'>
          <MenuPopup>
            {visible.map(({ label: text, icon, to, onSelect, disabled, danger }) =>
              to ? (
                <MenuLinkItem key={text} render={<Link to={to} />}>
                  {icon}
                  {text}
                </MenuLinkItem>
              ) : (
                <MenuItem
                  key={text}
                  disabled={disabled}
                  className={danger ? classes.dangerItem : undefined}
                  onClick={onSelect}
                >
                  {icon}
                  {text}
                </MenuItem>
              ),
            )}
          </MenuPopup>
        </MenuPositioner>
      </MenuPortal>
    </Menu>
  )
}
