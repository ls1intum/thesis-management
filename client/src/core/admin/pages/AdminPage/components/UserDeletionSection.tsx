import type { FormEvent } from 'react'
import { useEffect, useState } from 'react'
import { WarningIcon } from '@phosphor-icons/react'
import { Button, Message, SearchField } from '@tumaet/ui-react'
import classes from '@/core/admin/pages/AdminPage/AdminPage.module.css'
import ConfirmationButton from '@/core/components/ConfirmationButton/ConfirmationButton'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import { Loading } from '@/core/ui/Loading'
import { Person } from '@/core/ui/Person'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import type { IUser } from '@/core/user/requests/responses/user'
import { formatDate, formatUser } from '@/core/utils/format'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'

const MAX_RESULTS = 10

interface IDeletionPreview {
  canBeFullyDeleted: boolean
  retentionBlockedThesisCount: number
  earliestFullDeletionDate?: string
  isResearchGroupHead: boolean
}

interface IDeletionResult {
  result: 'DELETED' | 'DEACTIVATED'
}

/** Search for a user whose account is deleted after a look at the consequences. */
export const UserDeletionSection = () => {
  const [text, setText] = useState('')
  /** `undefined` before the first search. */
  const [users, setUsers] = useState<IUser[]>()
  const [searching, setSearching] = useState(false)
  const [selected, setSelected] = useState<IUser>()

  const search = async (event: FormEvent) => {
    event.preventDefault()
    if (!text.trim() || searching) {
      return
    }

    setSearching(true)
    setSelected(undefined)

    try {
      const response = await doRequest<PaginationResponse<IUser>>('/v2/users', {
        method: 'GET',
        requiresAuth: true,
        params: { searchQuery: text.trim(), page: 0, limit: MAX_RESULTS },
      })

      if (response.ok) {
        setUsers(response.data.content ?? [])
      } else {
        showSimpleError(getApiResponseErrorMessage(response))
      }
    } finally {
      setSearching(false)
    }
  }

  return (
    <Section title='User account deletion'>
      <Stack>
        <p className={classes.text}>
          Search for a user to see what happens to their data before you delete the account.
        </p>
        <form role='search' className={classes.search} onSubmit={(event) => void search(event)}>
          <SearchField
            placeholder='Search by name, email, or ID'
            value={text}
            onValueChange={setText}
            className={classes.searchField}
          />
          <Button type='submit' variant='outlined' severity='secondary' loading={searching}>
            Search
          </Button>
        </form>
        {users?.length === 0 && (
          <p role='status' className={classes.text}>
            Nobody found. Check the spelling or search for the university ID.
          </p>
        )}
        {users && users.length > 0 && (
          <ul aria-label='Found users' className={classes.results}>
            {users.map((user) => (
              <li key={user.userId}>
                <button
                  type='button'
                  className={classes.result}
                  aria-pressed={selected?.userId === user.userId}
                  onClick={() => setSelected(user)}
                >
                  <Person user={user} withUniversityId />
                </button>
              </li>
            ))}
          </ul>
        )}
        {selected && (
          <DeletionPreview
            key={selected.userId}
            user={selected}
            onDeleted={() => {
              setSelected(undefined)
              setUsers(undefined)
            }}
          />
        )}
      </Stack>
    </Section>
  )
}

interface IDeletionPreviewProps {
  user: IUser
  onDeleted: () => void
}

const DeletionPreview = ({ user, onDeleted }: IDeletionPreviewProps) => {
  const { userId } = user
  const name = formatUser(user)

  /** `undefined` while it is loading, `false` if that failed. */
  const [preview, setPreview] = useState<IDeletionPreview | false>()
  const [deleting, setDeleting] = useState(false)

  useEffect(
    () =>
      doRequest<IDeletionPreview>(
        `/v2/user-deletion/${userId}/preview`,
        { method: 'GET', requiresAuth: true },
        (response) => {
          if (!response.ok) {
            showSimpleError(getApiResponseErrorMessage(response))
          }
          setPreview(response.ok ? response.data : false)
        },
      ),
    [userId],
  )

  if (preview === undefined) {
    return <Loading>Loading the consequences</Loading>
  }

  if (!preview) {
    return null
  }

  const deleteUser = async () => {
    setDeleting(true)

    try {
      const response = await doRequest<IDeletionResult>(`/v2/user-deletion/${userId}`, {
        method: 'DELETE',
        requiresAuth: true,
      })

      if (response.ok) {
        showSimpleSuccess(
          response.data.result === 'DEACTIVATED'
            ? `The account of ${name} was deactivated. The retained data will be deleted later.`
            : `The account of ${name} was deleted`,
        )
        onDeleted()
      } else {
        showSimpleError(getApiResponseErrorMessage(response))
      }
    } finally {
      setDeleting(false)
    }
  }

  const consequences = describeConsequences(preview)

  return (
    <div className={classes.preview}>
      <h3>Deletion preview for {name}</h3>
      {preview.isResearchGroupHead ? (
        <Message severity='warn' icon={<WarningIcon />}>
          This user is a research group head. Choose another head for the group before you delete
          the account.
        </Message>
      ) : (
        <p className={classes.text}>{consequences}</p>
      )}
      <ConfirmationButton
        severity='danger'
        disabled={preview.isResearchGroupHead}
        loading={deleting}
        confirmationTitle={`Delete ${name}?`}
        confirmationText={`${consequences} This cannot be undone.`}
        onClick={() => void deleteUser()}
      >
        Delete user
      </ConfirmationButton>
    </div>
  )
}

// The message of the server speaks to the people who delete their own account
const describeConsequences = (preview: IDeletionPreview) => {
  if (preview.canBeFullyDeleted) {
    return 'The account and all associated data will be permanently deleted.'
  }

  const count = preview.retentionBlockedThesisCount
  return (
    'The account will be deactivated and data that is no longer needed deleted immediately. ' +
    `The profile and the data of ${count} ${count === 1 ? 'thesis' : 'theses'} must be retained until ` +
    `${formatDate(preview.earliestFullDeletionDate)} for legal reasons. After that, everything will be deleted.`
  )
}
