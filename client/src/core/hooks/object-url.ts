import { useEffect, useState } from 'react'

/** Address to show a file that is not on the server yet. */
export const useObjectUrl = (file: File | undefined) => {
  // The object URL is created and revoked in the same effect, so a render that is thrown away (or a
  // Strict Mode remount) can neither leak nor break it.
  const [objectUrl, setObjectUrl] = useState<string>()

  useEffect(() => {
    if (!file) {
      setObjectUrl(undefined)
      return
    }

    const url = URL.createObjectURL(file)
    setObjectUrl(url)

    return () => {
      URL.revokeObjectURL(url)
    }
  }, [file])

  return objectUrl
}
