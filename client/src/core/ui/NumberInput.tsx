import type { ComponentProps } from 'react'
import { InputNumber } from '@tumaet/ui-react'

type NumberInputProps = Omit<
  ComponentProps<typeof InputNumber>,
  'locale' | 'onInput' | 'onKeyDown' | 'onPaste'
>

/** Spaces go away as well: they often come along with a copied number, and the library would refuse all of it. */
const withDecimalPoint = (text: string) => {
  const [whole, ...decimals] = text.replace(/\s/g, '').split(/[.,]/)
  return decimals.length > 0 ? `${whole}.${decimals.join('')}` : whole
}

/**
 * Input for a number. The decimal sign may be a point or a comma, whatever the language of the
 * browser is. The library alone takes the sign of the other language for a thousands separator and
 * makes 13 out of 1.3.
 */
export const NumberInput = ({ format, ...props }: NumberInputProps) => (
  <InputNumber
    {...props}
    locale='en-US'
    format={{ useGrouping: false, ...format }}
    onKeyDown={(event) => {
      if (event.key === ',') {
        event.preventBaseUIHandler()
      }
    }}
    // The browser inserts the text, so it goes the same way as typed text
    onPaste={(event) => event.preventBaseUIHandler()}
    onInput={({ currentTarget: input }) => {
      const text = withDecimalPoint(input.value)
      if (text !== input.value) {
        const caret = input.selectionStart
        input.value = text
        input.setSelectionRange(caret, caret)
      }
    }}
  />
)
