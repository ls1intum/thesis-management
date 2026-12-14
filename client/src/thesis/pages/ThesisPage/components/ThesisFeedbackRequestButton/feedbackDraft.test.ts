import { beforeEach, describe, expect, test } from 'vitest'
import {
  clearFeedbackDraft,
  feedbackDraftKey,
  loadFeedbackDraft,
  saveFeedbackDraft,
} from '@/thesis/pages/ThesisPage/components/ThesisFeedbackRequestButton/feedbackDraft'

const KEY = feedbackDraftKey('user-1', 'thesis-1', 'THESIS')

describe('feedbackDraft', () => {
  beforeEach(() => {
    window.sessionStorage.clear()
  })

  test('scopes the key to the user, the thesis and the feedback type', () => {
    expect(feedbackDraftKey('user-1', 'thesis-1', 'THESIS')).not.toBe(
      feedbackDraftKey('user-2', 'thesis-1', 'THESIS'),
    )
    expect(feedbackDraftKey('user-1', 'thesis-1', 'THESIS')).not.toBe(
      feedbackDraftKey('user-1', 'thesis-1', 'PROPOSAL'),
    )
  })

  test('saves, loads and clears a draft', () => {
    saveFeedbackDraft(KEY, { entries: [{ feedback: 'a' }], editChanges: [], notes: 'n' })

    const draft = loadFeedbackDraft<{ feedback: string }, never>(KEY)
    expect(draft?.entries).toEqual([{ feedback: 'a' }])
    expect(draft?.notes).toBe('n')
    expect(typeof draft?.savedAt).toBe('number')

    clearFeedbackDraft(KEY)
    expect(loadFeedbackDraft(KEY)).toBeUndefined()
  })

  test('ignores unreadable JSON', () => {
    window.sessionStorage.setItem(KEY, '{not json')

    expect(loadFeedbackDraft(KEY)).toBeUndefined()
  })

  test('drops a draft with an unexpected shape', () => {
    window.sessionStorage.setItem(KEY, JSON.stringify({ entries: 'nope' }))

    expect(loadFeedbackDraft(KEY)).toBeUndefined()
    expect(window.sessionStorage.getItem(KEY)).toBeNull()
  })
})
