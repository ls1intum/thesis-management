import { use, useMemo, useState } from 'react'
import { ThesisContext } from '@/thesis/providers/ThesisProvider/context'
import type { IPublishedThesis, IThesis } from '@/thesis/requests/responses/thesis'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'
import { useUser } from '@/core/hooks/authentication'

export function useThesisContext() {
  const data = use(ThesisContext)

  if (!data) {
    throw new Error('ThesisContext not initialized')
  }

  return data
}

export function useLoadedThesisContext() {
  const { thesis, access, updateThesis } = useThesisContext()

  if (!thesis) {
    throw new Error('Thesis not loaded')
  }

  return { thesis, access, updateThesis }
}

export function useThesisContextUpdater() {
  const data = use(ThesisContext)

  if (!data) {
    return () => undefined
  }

  return data.updateThesis
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- generic constraint must accept any function shape so callers can pass functions with arbitrary parameter types; narrowing to `unknown[]` would reject all real callers
export function useThesisUpdateAction<T extends (...args: any[]) => any>(
  fn: (...args: Parameters<T>) => PromiseLike<IThesis>,
  successMessage?: string,
): [boolean, (...args: Parameters<T>) => unknown] {
  const updateThesis = useThesisContextUpdater()

  const [loading, setLoading] = useState(false)

  return [
    loading,
    async (...args: Parameters<T>) => {
      setLoading(true)
      try {
        updateThesis(await fn(...args))

        if (successMessage) {
          showSimpleSuccess(successMessage)
        }
      } catch (e) {
        if (e instanceof Error) {
          showSimpleError(e.message)
        } else {
          showSimpleError(String(e))
        }
      } finally {
        setLoading(false)
      }
    },
  ]
}

export function useThesisAccess(thesis: IThesis | IPublishedThesis | undefined | false) {
  const user = useUser()

  return useMemo(() => {
    const access = {
      examiner: false,
      supervisor: false,
      student: false,
      configuration: false,
    }

    if (user && thesis) {
      if (
        user.groups?.includes('admin') ||
        (thesis.examiners ?? []).some((examiner) => user.userId === examiner.userId)
      ) {
        access.examiner = true
      }

      if (
        access.examiner ||
        (thesis.supervisors ?? []).some((supervisor) => user.userId === supervisor.userId)
      ) {
        access.supervisor = true
      }

      if (
        access.supervisor ||
        (thesis.students ?? []).some((student) => user.userId === student.userId)
      ) {
        access.student = true
      }

      access.configuration =
        access.supervisor ||
        Boolean(
          user.groups?.includes('group-admin') &&
          user.researchGroupId &&
          user.researchGroupId === thesis.researchGroup?.id,
        )
    }

    return access
  }, [thesis, user])
}
