import { useRef } from 'react'
import { Button } from '@tumaet/ui-react'
import UploadArea from '@/core/components/UploadArea/UploadArea'
import {
  getLogoUrl,
  ResearchGroupLogo,
} from '@/core/group/components/ResearchGroupLogo/ResearchGroupLogo'
import { useStoredForm } from '@/core/group/hooks/useStoredForm'
import type { IResearchGroup } from '@/core/group/requests/responses/researchGroup'
import { useObjectUrl } from '@/core/hooks/object-url'
import { useSaveBar } from '@/core/hooks/save-bar'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { Row } from '@/core/ui/Row'
import { Stack } from '@/core/ui/Stack'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'
import { ResearchGroupSettingsCard } from './ResearchGroupSettingsCard'

/** The server has the same limit. */
const MAX_LOGO_SIZE = 2 * 1024 * 1024

interface ILogoValues {
  /** A chosen file, the version of the stored logo, or null without a logo. */
  logo: File | string | null
}

interface ILogoSettingsCardProps {
  group: IResearchGroup
  onSaved: (logoVersion: string | undefined) => void
}

/** The logo of a group, which the page with its topics shows next to the name. */
const LogoSettingsCard = ({ group, onSaved }: ILogoSettingsCardProps) => {
  const form = useStoredForm<ILogoValues>({ logo: group.logoVersion ?? null })
  const { logo } = form.values

  const chosenFile = logo instanceof File ? logo : undefined
  const chosenUrl = useObjectUrl(chosenFile)
  const element = useRef<HTMLDivElement>(null)

  const formProps = useSaveBar(form, async () => {
    const path = `/v2/research-groups/${group.id}/logo`
    let logoVersion: string | undefined

    if (chosenFile) {
      const formData = new FormData()
      formData.append('logo', chosenFile)
      const response = await doRequest<IResearchGroup>(path, {
        method: 'PUT',
        requiresAuth: true,
        formData,
      })
      if (!response.ok) {
        showSimpleError(getApiResponseErrorMessage(response))
        return
      }
      logoVersion = response.data.logoVersion
    } else {
      const response = await doRequest(path, { method: 'DELETE', requiresAuth: true })
      if (!response.ok) {
        showSimpleError(getApiResponseErrorMessage(response))
        return
      }
    }

    onSaved(logoVersion)
    // The version stays the same when somebody chose the stored logo again
    form.reset({ logo: logoVersion ?? null })
    showSimpleSuccess(logoVersion ? 'Logo saved.' : 'Logo removed.')
  })

  const remove = () => {
    form.setValue('logo', null)
    // The button is gone, so the focus moves to the field
    element.current?.querySelector('input')?.focus()
  }

  return (
    <ResearchGroupSettingsCard
      title='Logo'
      subtle='Everybody sees it next to the name on the page with the topics of your group. A transparent or white background works best.'
    >
      <form noValidate {...formProps}>
        <Stack>
          {logo !== null && (
            <Row gap='md' wrap>
              <ResearchGroupLogo
                src={chosenFile ? chosenUrl : getLogoUrl(group)}
                alt={chosenFile ? 'Chosen logo' : 'Current logo'}
              />
              <Button severity='secondary' variant='outlined' size='small' onClick={remove}>
                Remove logo
              </Button>
            </Row>
          )}
          <div ref={element}>
            <UploadArea
              value={undefined}
              onChange={(file) => file && form.setValue('logo', file)}
              accept='webImage'
              maxSize={MAX_LOGO_SIZE}
            />
          </div>
        </Stack>
      </form>
    </ResearchGroupSettingsCard>
  )
}

export default LogoSettingsCard
