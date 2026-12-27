import { useEffect, useState } from 'react'

/** The value once it has not changed for a while, such as text to search for. */
export const useDebounced = <Value>(value: Value, milliseconds: number): Value => {
  const [settled, setSettled] = useState(value)

  useEffect(() => {
    const timeout = setTimeout(() => setSettled(value), milliseconds)
    return () => clearTimeout(timeout)
  }, [value, milliseconds])

  return settled
}
