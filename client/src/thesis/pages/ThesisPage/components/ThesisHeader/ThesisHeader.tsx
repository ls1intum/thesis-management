import { useRef, useState } from 'react'
import { DownloadSimpleIcon, FileTextIcon, GearSixIcon, XCircleIcon } from '@phosphor-icons/react'
import { buttonAttributes } from '@tumaet/ui-react'
import { Link } from 'react-router'
import { ActionMenu } from '@/core/ui/ActionMenu'
import { CopyButton } from '@/core/ui/CopyButton'
import { BackLink } from '@/core/ui/BackLink'
import { PageHeader } from '@/core/ui/PageHeader'
import { Person } from '@/core/ui/Person'
import { Stack } from '@/core/ui/Stack'
import { formatThesisType } from '@/core/utils/format'
import { ThesisStateTag } from '@/thesis/components/ThesisStateTag/ThesisStateTag'
import CloseThesisModal from '@/thesis/pages/ThesisPage/components/CloseThesisButton/CloseThesisModal'
import { useLoadedThesisContext } from '@/thesis/providers/ThesisProvider/hooks'
import { isThesisClosed } from '@/thesis/utils/thesis'
import classes from './ThesisHeader.module.css'
import { useDownloadAllFiles } from './useDownloadAllFiles'

/** What the page is about, and the actions for the thesis as a whole. */
const ThesisHeader = () => {
  const { thesis, access } = useLoadedThesisContext()
  const [downloading, downloadAllFiles] = useDownloadAllFiles()
  const [isClosing, setIsClosing] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)

  return (
    <Stack gap='sm'>
      <BackLink to='/theses'>All theses</BackLink>
      <PageHeader
        title={thesis.title}
        meta={
          <div className={classes.facts}>
            <ThesisStateTag state={thesis.state} />
            {(thesis.students ?? []).map((student) => (
              <Person key={student.userId} user={student} />
            ))}
            <span>{formatThesisType(thesis.type)}</span>
            <span>{thesis.researchGroup?.name}</span>
          </div>
        }
        actions={
          <>
            {access.configuration && (
              <Link
                to={`/theses/${thesis.thesisId}/configuration`}
                {...buttonAttributes({ size: 'small', variant: 'outlined', severity: 'secondary' })}
              >
                <GearSixIcon aria-hidden />
                Configuration
              </Link>
            )}
            <CopyButton value={thesis.title} label='Copy title' />
            <ActionMenu
              label='More actions for this thesis'
              buttonRef={menuButton}
              loading={downloading}
              actions={[
                access.supervisor &&
                  Boolean(thesis.applicationId) && {
                    label: 'Student application',
                    icon: <FileTextIcon />,
                    to: `/applications/${thesis.applicationId}`,
                  },
                {
                  label: 'Download all files',
                  icon: <DownloadSimpleIcon />,
                  onSelect: () => void downloadAllFiles(),
                },
                access.supervisor &&
                  !isThesisClosed(thesis) && {
                    label: 'Close thesis',
                    icon: <XCircleIcon />,
                    danger: true,
                    onSelect: () => setIsClosing(true),
                  },
              ]}
            />
          </>
        }
      />
      <CloseThesisModal
        opened={isClosing}
        onClose={() => setIsClosing(false)}
        finalFocus={menuButton}
      />
    </Stack>
  )
}

export default ThesisHeader
