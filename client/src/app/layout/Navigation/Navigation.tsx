import type { ComponentType } from 'react'
import {
  BuildingsIcon,
  ChatsCircleIcon,
  FolderSimplePlusIcon,
  GearIcon,
  GearSixIcon,
  KanbanIcon,
  NewspaperClippingIcon,
  PaperPlaneTiltIcon,
  PresentationIcon,
  ScrollIcon,
  ShieldCheckIcon,
  TableIcon,
  UsersThreeIcon,
} from '@phosphor-icons/react'
import {
  Tooltip,
  TooltipPopup,
  TooltipPortal,
  TooltipPositioner,
  TooltipTrigger,
} from '@tumaet/ui-react'
import { Link, useLocation } from 'react-router'
import { useAuthenticationContext } from '@/core/hooks/authentication'
import { hasPresentations, useHasInterviews } from '@/core/hooks/group-features'
import classes from './Navigation.module.css'

interface INavigationItem {
  link: string
  label: string
  icon: ComponentType<{ size?: number | string; className?: string }>
}

const MANAGEMENT = ['admin', 'advisor', 'supervisor']

/** Pages that the user may open: the daily ones first, then the ones to administrate. */
const useNavigationItems = (): INavigationItem[][] => {
  const { user, researchGroups } = useAuthenticationContext()
  const hasInterviews = useHasInterviews()
  const isIn = (...groups: string[]) => user?.groups?.some((x) => groups.includes(x)) ?? false

  const pages: Array<INavigationItem & { visible?: boolean }> = [
    { link: '/dashboard', label: 'Dashboard', icon: NewspaperClippingIcon },
    {
      link: '/presentations',
      label: 'Presentations',
      icon: PresentationIcon,
      visible: researchGroups.some(hasPresentations),
    },
    {
      link: '/submit-application',
      label: 'Submit application',
      icon: PaperPlaneTiltIcon,
      visible: !isIn('advisor', 'supervisor'),
    },
    {
      link: '/applications',
      label: 'Review applications',
      icon: ScrollIcon,
      visible: isIn(...MANAGEMENT),
    },
    {
      link: '/topics',
      label: 'Manage topics',
      icon: FolderSimplePlusIcon,
      visible: isIn(...MANAGEMENT),
    },
    { link: '/theses', label: 'Browse theses', icon: TableIcon },
    {
      link: '/overview',
      label: 'Theses overview',
      icon: KanbanIcon,
      visible: isIn(...MANAGEMENT),
    },
    {
      link: '/interviews',
      label: 'Interviews',
      icon: ChatsCircleIcon,
      visible: isIn(...MANAGEMENT) && hasInterviews,
    },
  ]
  const administration: typeof pages = [
    {
      link: `/research-groups/${user?.researchGroupId}`,
      label: 'Group settings',
      icon: GearIcon,
      visible: isIn('group-admin'),
    },
    {
      link: '/research-groups',
      label: 'Research groups',
      icon: UsersThreeIcon,
      visible: isIn('admin'),
    },
    {
      link: '/admin/organization',
      label: 'Organization',
      icon: BuildingsIcon,
      visible: isIn('admin'),
    },
    { link: '/admin', label: 'Administration', icon: GearSixIcon, visible: isIn('admin') },
    {
      link: '/admin/dependencies',
      label: 'Dependencies',
      icon: ShieldCheckIcon,
      visible: isIn('admin'),
    },
  ]

  return [pages, administration]
    .map((items) => items.filter((item) => item.visible !== false))
    .filter((items) => items.length > 0)
}

interface INavigationProps {
  /** Shows only the icons, the names appear as tooltips. */
  collapsed?: boolean
  onNavigate?: () => void
}

/** Links to the pages of the application. */
const Navigation = ({ collapsed = false, onNavigate }: INavigationProps) => {
  const { pathname } = useLocation()
  const groups = useNavigationItems()

  // /admin/dependencies lies below /admin: only the entry that fits best is marked
  const current = groups
    .flat()
    .map((item) => item.link)
    .filter((link) => pathname === link || pathname.startsWith(`${link}/`))
    .sort((a, b) => b.length - a.length)
    .at(0)

  return (
    <nav aria-label='Main' className={classes.navigation}>
      {groups.map((items) => (
        <ul key={items[0].link} className={classes.items}>
          {items.map(({ link, label, icon: Icon }) => (
            <li key={link}>
              <Tooltip disabled={!collapsed}>
                <TooltipTrigger
                  delay={150}
                  render={
                    <Link
                      to={link}
                      className={classes.link}
                      data-collapsed={collapsed || undefined}
                      aria-current={link === current ? 'page' : undefined}
                      onClick={onNavigate}
                    />
                  }
                >
                  <Icon size={20} />
                  <span className={collapsed ? 'tumaet-ui-sr-only' : undefined}>{label}</span>
                </TooltipTrigger>
                <TooltipPortal>
                  <TooltipPositioner side='right'>
                    <TooltipPopup>{label}</TooltipPopup>
                  </TooltipPositioner>
                </TooltipPortal>
              </Tooltip>
            </li>
          ))}
        </ul>
      ))}
    </nav>
  )
}

export default Navigation
