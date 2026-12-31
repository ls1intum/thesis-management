import { useEffect, useState } from 'react'
import { Combobox } from '@tumaet/ui-react'
import { useDebounced } from '@/core/hooks/debounce'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { ignoresEscape } from '@/core/ui/combobox'
import { ComboboxFrame } from '@/core/ui/ComboboxFrame'
import type { IFieldProps } from '@/core/ui/field-props'
import uiClasses from '@/core/ui/ui.module.css'
import type { IKeycloakUserElement } from '@/core/user/requests/responses/keycloakUser'
import { showSimpleError } from '@/core/utils/notification'

const TYPING_PAUSE = 300
const MAX_RESULTS = 10

export interface IDirectoryPerson {
  username: string
  name: string
}

const toPerson = (user: IKeycloakUserElement): IDirectoryPerson => ({
  username: user.username,
  name: `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim() || user.username,
})

const isSamePerson = (a: IDirectoryPerson, b: IDirectoryPerson) => a.username === b.username

interface IKeycloakUserAutocompleteProps extends IFieldProps {
  value: IDirectoryPerson | null
  onChange: (value: IDirectoryPerson | null) => void
  /** Members of this research group can be chosen, too. */
  researchGroupId?: string
}

/**
 * Choice of one person from the directory of the university, also of those who have never logged in.
 * People who belong to another research group are shown, but cannot be chosen: nobody can be in two groups.
 */
const KeycloakUserAutocomplete = (props: IKeycloakUserAutocompleteProps) => {
  const { value, onChange, researchGroupId, disabled, ...frame } = props

  // Only what was typed. The name of the chosen person in the field is nothing to search for.
  const [text, setText] = useState('')
  const settledText = useDebounced(text.trim(), TYPING_PAUSE)
  /** `undefined` while the search is running. */
  const [found, setFound] = useState<IKeycloakUserElement[]>()

  useEffect(() => {
    setFound(undefined)

    if (!settledText) {
      return
    }

    return doRequest<IKeycloakUserElement[]>(
      '/v2/users/keycloak',
      { method: 'GET', requiresAuth: true, params: { searchKey: settledText } },
      (res) => {
        if (res.ok) {
          setFound(res.data.slice(0, MAX_RESULTS))
        } else {
          setFound([])
          showSimpleError(getApiResponseErrorMessage(res))
        }
      },
    )
  }, [settledText])

  const users = new Map(found?.map((user) => [user.username, user]))
  const people = [...users.values()].map(toPerson)
  const known = value && !users.has(value.username) ? [...people, value] : people

  const isInOtherGroup = (user: IKeycloakUserElement | undefined) =>
    Boolean(user?.researchGroupId) && user?.researchGroupId !== researchGroupId

  let emptyMessage = 'Enter a name, username or email address'
  if (text.trim()) {
    emptyMessage = found ? 'Nobody found' : 'Searching…'
  }

  return (
    <Combobox
      items={known.map((person) => ({
        key: person.username,
        value: person,
        label: person.name,
        disabled: isInOtherGroup(users.get(person.username)),
      }))}
      filteredItems={people}
      filter={null}
      isItemEqualToValue={isSamePerson}
      renderItem={(item) => {
        const user = users.get(item.value.username)
        return (
          <>
            {item.label}
            {user && (
              <span className={uiClasses.optionDescription}>
                {[user.username, user.email].filter(Boolean).join(' · ')}
              </span>
            )}
            {isInOtherGroup(user) && (
              <span className={uiClasses.optionDescription}>
                {researchGroupId
                  ? 'Already in another research group'
                  : 'Already in a research group'}
              </span>
            )}
          </>
        )
      }}
      value={value}
      onValueChange={(next, details) => {
        if (!ignoresEscape(details)) {
          onChange(next)
        }
      }}
      onInputValueChange={(next, details) => {
        // Otherwise Escape would empty the text of the closed field and leave the choice as it is
        if (!ignoresEscape(details)) {
          setText(details.reason === 'input-change' ? next : '')
        }
      }}
      disabled={disabled}
    >
      <ComboboxFrame {...frame} placeholder='Search…' emptyMessage={emptyMessage} />
    </Combobox>
  )
}

export default KeycloakUserAutocomplete
