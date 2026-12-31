import { renderHook } from '@testing-library/react'
import { describe, expect, test, vi } from 'vitest'
import type { IThesis } from '@/thesis/requests/responses/thesis'
import { useThesisAccess } from './hooks'

const useUser = vi.hoisted(() => vi.fn())
vi.mock('@/core/hooks/authentication', () => ({ useUser }))

const thesis = {
  researchGroup: { id: 'g1' },
  supervisors: [{ userId: 'grace' }],
  students: [{ userId: 'ada' }],
} as unknown as IThesis

const accessOf = (user: object) => {
  useUser.mockReturnValue(user)
  return renderHook(() => useThesisAccess(thesis)).result.current
}

describe('useThesisAccess', () => {
  test('lets admins of the group only configure the thesis', () => {
    expect(
      accessOf({ userId: 'x', groups: ['advisor', 'group-admin'], researchGroupId: 'g1' }),
    ).toEqual({ examiner: false, supervisor: false, student: false, configuration: true })
  })

  test.each([
    ['admins of another group', { groups: ['group-admin'], researchGroupId: 'g2' }],
    ['members of the group', { groups: ['advisor'], researchGroupId: 'g1' }],
  ])('gives %s nothing', (_name, user) => {
    expect(accessOf({ userId: 'x', ...user }).configuration).toBe(false)
  })

  test('lets supervisors, but not students configure the thesis', () => {
    expect(accessOf({ userId: 'grace' }).configuration).toBe(true)
    expect(accessOf({ userId: 'ada', groups: ['student'] }).configuration).toBe(false)
  })
})
