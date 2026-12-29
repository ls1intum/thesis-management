import { describe, expect, test } from 'vitest'
import { Editor } from '@tiptap/core'
import type { IMailVariableDto } from '@/core/group/requests/responses/emailtemplate'
import {
  convertHtmlToTemplateVariables,
  convertTemplateVariablesToHtml,
  createEmailEditorExtensions,
  fillInExamples,
} from './template'

// Saving a template in the editor used to drop Thymeleaf attributes: links to `${thesisUrl}`,
// `th:if` conditions and `th:each` loops disappeared from the email without notice.

const variables: IMailVariableDto[] = [
  {
    label: 'Thesis Title',
    templateVariable: '[[${thesis.title}]]',
    example: 'A thesis',
    group: 'Thesis',
  },
  {
    label: 'Thesis URL',
    templateVariable: '[[${thesisUrl}]]',
    example: 'https://example.org',
    group: 'Thesis',
  },
  {
    label: 'Email Signature',
    templateVariable: '[(${emailSignature})]',
    example: 'Regards',
    group: 'General',
  },
]

/** Loads a template into the editor and returns what saving it would store. */
const roundTrip = (bodyHtml: string) => {
  const editor = new Editor({
    extensions: createEmailEditorExtensions(variables),
    content: convertTemplateVariablesToHtml(bodyHtml, variables),
  })
  const saved = convertHtmlToTemplateVariables(editor.getHTML(), variables)
  editor.destroy()
  return saved
}

/** Each element that carries Thymeleaf attributes, as `tag th:name="value"` pairs (th:inline aside). */
const thymeleafAttributes = (html: string) => {
  const document = new DOMParser().parseFromString(html, 'text/html')
  return Array.from(document.body.querySelectorAll('*')).flatMap((element) =>
    element
      .getAttributeNames()
      .filter((name) => name.startsWith('th:') && name !== 'th:inline')
      .map((name) => `${element.tagName.toLowerCase()} ${name}="${element.getAttribute(name)}"`)
      // Attribute order does not matter in HTML.
      .sort(),
  )
}

describe('email template editor round trip', () => {
  test.each([
    [
      'a link to a Thymeleaf URL',
      '<p>Full Details: <a target="_blank" rel="noopener noreferrer nofollow" th:href="${thesisUrl}" th:text="${thesisUrl}">link</a></p>',
    ],
    [
      'a link with literal text',
      '<p><a th:href="${config.clientHost + \'/settings/notifications\'}">Notification settings</a></p>',
    ],
    [
      'a conditional list with a loop',
      '<ul th:if="${!#lists.isEmpty(applications)}"><li th:each="app : ${applications}"><p><strong th:text="${app.name}">Name</strong>: <span th:text="${app.topicTitle}">Topic</span></p></li></ul>',
    ],
    [
      'conditional inline text',
      '<p>Booked.<span th:if="${slot.location != null and !#strings.isEmpty(slot.location)}"> Location: <strong th:text="${slot.location}">Room</strong></span></p>',
    ],
    [
      'a conditional block',
      '<div th:if="${presentation.streamUrl != null}"><p>Stream: <a th:href="${presentation.streamUrl}">join</a></p></div>',
    ],
    ['raw HTML from a field', '<p>Abstract:</p><div th:utext="${thesis.abstractText}"></div>'],
    [
      'the application digest list',
      '<ul><li th:each="app : ${applications}"><strong>[[${app.studentName}]]</strong><span th:if="${app.thesisTitle != \'\'}"> applied for "[[${app.thesisTitle}]]"</span>: <a target="_blank" rel="noopener noreferrer nofollow" th:href="${app.applicationUrl}">[[${app.applicationUrl}]]</a></li></ul>',
    ],
  ])('keeps %s', (_, template) => {
    const saved = roundTrip(template)

    expect(thymeleafAttributes(saved)).toEqual(thymeleafAttributes(template))
  })

  test('keeps a Thymeleaf link a link without an empty href', () => {
    const saved = roundTrip('<p><a th:href="${thesisUrl}">Open thesis</a></p>')

    expect(saved).toContain('th:href="${thesisUrl}"')
    expect(saved).toContain('>Open thesis</a>')
    expect(saved).not.toContain('href=""')
  })

  test('gives an empty link filled by th:text its text, so it survives', () => {
    // 20 default templates end with "Full Details: <a th:href=… th:text=…></a>".
    const saved = roundTrip(
      '<p>Full Details: <a target="_blank" rel="noopener noreferrer nofollow" th:href="${thesisUrl}" th:text="${thesisUrl}"></a></p>',
    )

    expect(saved).toBe(
      '<p>Full Details: <a target="_blank" rel="noopener noreferrer nofollow" th:href="${thesisUrl}">[[${thesisUrl}]]</a></p>',
    )
  })

  test('turns an empty unlisted th:utext span into the equivalent inlined expression', () => {
    expect(roundTrip('<p>Summary: <span th:utext="${assessment.summary}"></span></p>')).toBe(
      '<p>Summary: [(${assessment.summary})]</p>',
    )
  })

  test('keeps listed variables and the signature', () => {
    const template =
      '<p>Dear student, [[${thesis.title}]] is closed.</p><p>[(${emailSignature})]</p>'

    expect(roundTrip(template)).toBe(template)
  })

  test('saving twice changes nothing more', () => {
    const template =
      '<p th:inline="text">See <a target="_blank" rel="noopener noreferrer nofollow" th:href="${thesisUrl}">[[${thesisUrl}]]</a></p>'
    const once = roundTrip(template)

    expect(roundTrip(once)).toBe(once)
  })
})

describe('email with example data', () => {
  test('replaces variables, also those of a link without a text', () => {
    expect(
      fillInExamples(
        '<p>[[${thesis.title}]]: <a th:href="${thesisUrl}" th:text="${thesisUrl}"></a></p><p>[(${emailSignature})]</p>',
        variables,
      ),
    ).toBe('<p>A thesis: <a th:href="${thesisUrl}">https://example.org</a></p><p>Regards</p>')
  })
})
