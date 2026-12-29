import { useState } from 'react'
import { XCircleIcon } from '@phosphor-icons/react'
import { Button } from '@tumaet/ui-react'
import CloseThesisModal from './CloseThesisModal'

/** Closes the thesis after a question. The same action is in the menu of the thesis page. */
const CloseThesisButton = () => {
  const [opened, setOpened] = useState(false)

  return (
    <>
      <Button
        variant='outlined'
        severity='danger'
        icon={<XCircleIcon />}
        onClick={() => setOpened(true)}
      >
        Close thesis
      </Button>
      <CloseThesisModal opened={opened} onClose={() => setOpened(false)} />
    </>
  )
}

export default CloseThesisButton
