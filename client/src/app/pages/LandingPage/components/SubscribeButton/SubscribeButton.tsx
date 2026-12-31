import { useEffect, useState } from 'react'
import { BellIcon, BellRingingIcon } from '@phosphor-icons/react'
import { Button } from '@tumaet/ui-react'
import { Link } from 'react-router'
import { useIsSmallerBreakpoint } from '@/core/hooks/theme'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import {
  changeTopicSubscription,
  loadTopicSubscriptions,
} from '@/core/topic/requests/topicSubscriptions'
import { IconButton } from '@/core/ui/IconButton'
import { Row } from '@/core/ui/Row'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'

/** Turns the emails about new topics of a research group on. On phones, it is a bell that also turns them off. */
export const SubscribeButton = ({ groupId }: { groupId: string }) => {
  const isPhone = useIsSmallerBreakpoint('sm')
  // Unknown until it is loaded, and if that fails: the page works without the button
  const [isSubscribed, setSubscribed] = useState<boolean>()
  const [isSaving, setSaving] = useState(false)

  useEffect(
    () =>
      loadTopicSubscriptions((response) => {
        if (response.ok) {
          setSubscribed(response.data.researchGroupIds?.includes(groupId) ?? false)
        }
      }),
    [groupId],
  )

  const toggle = async () => {
    setSaving(true)
    const response = await changeTopicSubscription(groupId, !isSubscribed)
    setSaving(false)

    if (response.ok) {
      setSubscribed(!isSubscribed)
      showSimpleSuccess(
        isSubscribed
          ? 'You no longer get emails about new topics of this research group.'
          : 'You get an email when this research group publishes new topics.',
      )
    } else {
      showSimpleError(getApiResponseErrorMessage(response))
    }
  }

  if (isSubscribed === undefined) {
    return null
  }

  if (isPhone) {
    return (
      <IconButton
        label={isSubscribed ? 'Stop emails about new topics' : 'Get new topics by email'}
        icon={isSubscribed ? <BellRingingIcon weight='fill' /> : <BellIcon />}
        variant='outlined'
        severity={isSubscribed ? 'primary' : 'secondary'}
        loading={isSaving}
        onClick={() => void toggle()}
      />
    )
  }

  return isSubscribed ? (
    <Row gap='xs'>
      <BellRingingIcon aria-hidden weight='fill' />
      <span>
        You get new topics by email. <Link to='/settings/notifications'>Change</Link>
      </span>
    </Row>
  ) : (
    <Button
      variant='outlined'
      severity='secondary'
      size='small'
      icon={<BellIcon />}
      loading={isSaving}
      onClick={() => void toggle()}
    >
      Get new topics by email
    </Button>
  )
}
