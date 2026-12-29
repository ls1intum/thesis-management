import { GearSixIcon, NewspaperClippingIcon, SignOutIcon } from '@phosphor-icons/react'
import {
  Menu,
  MenuLinkItem,
  MenuPopup,
  MenuPortal,
  MenuPositioner,
  MenuTrigger,
} from '@tumaet/ui-react'
import { Link } from 'react-router'
import { CustomAvatar } from '@/core/components/CustomAvatar/CustomAvatar'
import type { IUser } from '@/core/user/requests/responses/user'
import { formatUser } from '@/core/utils/format'
import classes from './Header.module.css'

interface IAccountMenuProps {
  user: IUser
  /** Adds the dashboard where the header has no room for a button. */
  withDashboard: boolean
}

const AccountMenu = ({ user, withDashboard }: IAccountMenuProps) => (
  <Menu>
    <MenuTrigger className={classes.account} aria-label='Your account'>
      <CustomAvatar user={user} />
    </MenuTrigger>
    <MenuPortal>
      <MenuPositioner align='end'>
        <MenuPopup>
          <div className={classes.accountName}>{formatUser(user)}</div>
          {withDashboard && (
            <MenuLinkItem
              closeOnClick
              className={classes.dashboardItem}
              render={<Link to='/dashboard' />}
            >
              <NewspaperClippingIcon size={16} />
              Dashboard
            </MenuLinkItem>
          )}
          <MenuLinkItem closeOnClick render={<Link to='/settings' />}>
            <GearSixIcon size={16} />
            Settings
          </MenuLinkItem>
          <MenuLinkItem closeOnClick render={<Link to='/logout' />}>
            <SignOutIcon size={16} />
            Log out
          </MenuLinkItem>
        </MenuPopup>
      </MenuPositioner>
    </MenuPortal>
  </Menu>
)

export default AccountMenu
