import { useCallback, useEffect, useState } from 'react'
import { Button, Tag } from '@tumaet/ui-react'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { Loading } from '@/core/ui/Loading'
import { Row } from '@/core/ui/Row'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import { formatDateTime } from '@/core/utils/format'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'
import { Entry, EntryList } from '../EntryList'

interface IUserSession {
  id: string
  createdAt?: string
  lastUsedAt?: string
  ip?: string
  device?: string
  current?: boolean
}

const formatSessionTimestamp = (value?: string) => (value ? formatDateTime(value) : 'unknown')

const describeSession = ({ ip, createdAt, lastUsedAt }: IUserSession) =>
  [
    ...(ip ? [`IP ${ip}`] : []),
    `Signed in ${formatSessionTimestamp(createdAt)}`,
    `Last active ${formatSessionTimestamp(lastUsedAt)}`,
  ].join(' · ')

const ActiveSessions = () => {
  const [sessions, setSessions] = useState<IUserSession[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [endingSessionId, setEndingSessionId] = useState<string>()
  const [isEndingOthers, setIsEndingOthers] = useState(false)

  const loadSessions = useCallback(async () => {
    const response = await doRequest<IUserSession[]>('/v2/auth/sessions', {
      method: 'GET',
      requiresAuth: true,
    })

    if (response.ok) {
      setSessions(response.data ?? [])
      setLoadFailed(false)
    } else {
      setLoadFailed(true)
      showSimpleError(getApiResponseErrorMessage(response))
    }
  }, [])

  useEffect(() => {
    void loadSessions().finally(() => setIsLoading(false))
  }, [loadSessions])

  const endSession = async (sessionId: string) => {
    setEndingSessionId(sessionId)

    try {
      const response = await doRequest(`/v2/auth/sessions/${sessionId}`, {
        method: 'DELETE',
        requiresAuth: true,
      })

      if (response.ok) {
        showSimpleSuccess('Session ended')
        await loadSessions()
      } else {
        showSimpleError(getApiResponseErrorMessage(response))
      }
    } finally {
      setEndingSessionId(undefined)
    }
  }

  const endOtherSessions = async () => {
    setIsEndingOthers(true)

    try {
      const response = await doRequest('/v2/auth/sessions', {
        method: 'DELETE',
        requiresAuth: true,
      })

      if (response.ok) {
        showSimpleSuccess('All other sessions ended')
        await loadSessions()
      } else {
        showSimpleError(getApiResponseErrorMessage(response))
      }
    } finally {
      setIsEndingOthers(false)
    }
  }

  const hasOtherSessions = sessions.some((session) => !session.current)

  return (
    <Section title='Active sessions'>
      <Stack>
        <p>
          These are your active Thesis Management sessions. Ending a session invalidates its current
          access, but a browser still signed in with your university login can sign in again
          automatically. On a shared computer, log out before leaving.
        </p>
        {isLoading && <Loading>Loading active sessions</Loading>}
        {!isLoading && sessions.length === 0 && (
          <p>
            {loadFailed
              ? 'The active sessions could not be loaded. Please try again later.'
              : 'No active sessions found.'}
          </p>
        )}
        {sessions.length > 0 && (
          <EntryList label='Active sessions'>
            {sessions.map((session) => (
              <Entry
                key={session.id}
                title={session.device ?? 'Unknown device'}
                tag={
                  session.current && (
                    <Tag size='sm' severity='info'>
                      This device
                    </Tag>
                  )
                }
                details={describeSession(session)}
                action={
                  !session.current && (
                    <Button
                      size='small'
                      variant='outlined'
                      severity='secondary'
                      onClick={() => void endSession(session.id)}
                      loading={endingSessionId === session.id}
                      aria-label={`End session on ${session.device ?? 'unknown device'}`}
                    >
                      End session
                    </Button>
                  )
                }
              />
            ))}
          </EntryList>
        )}
        {hasOtherSessions && (
          <Row>
            <Button
              variant='outlined'
              severity='secondary'
              onClick={() => void endOtherSessions()}
              loading={isEndingOthers}
            >
              End all other sessions
            </Button>
          </Row>
        )}
      </Stack>
    </Section>
  )
}

export default ActiveSessions
