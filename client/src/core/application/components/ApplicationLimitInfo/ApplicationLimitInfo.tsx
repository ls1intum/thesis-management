import { Stack, Text } from '@mantine/core'
import {
  type IApplicationLimit,
  isApplicationLimitReached,
} from '@/core/application/requests/responses/applicationLimit'
import { pluralize } from '@/core/utils/format'

interface IApplicationLimitInfoProps {
  limit: IApplicationLimit | undefined
  /** False if the limit does not apply, e.g. when editing an application that already counts. */
  showLimitReached?: boolean
}

/** Tells students how many open applications a research group accepts per student, and how many they have. */
const ApplicationLimitInfo = ({ limit, showLimitReached = true }: IApplicationLimitInfoProps) => {
  const maxOpenApplications = limit?.maxOpenApplications

  if (maxOpenApplications === undefined) {
    return null
  }

  const openApplicationsLabel = `open ${pluralize('application', maxOpenApplications)}`

  return (
    <Stack gap={2}>
      <Text size='sm' c='dimmed'>
        This research group accepts up to {maxOpenApplications} {openApplicationsLabel} per student.
      </Text>
      {limit?.openApplications !== undefined && (
        <Text size='sm' c='dimmed'>
          You have {limit.openApplications} of {maxOpenApplications} {openApplicationsLabel} in this
          research group.
        </Text>
      )}
      {showLimitReached && isApplicationLimitReached(limit) && (
        <Text size='sm' c='red'>
          You can apply again once one of your open applications in this research group has been
          accepted or rejected.
        </Text>
      )}
    </Stack>
  )
}

export default ApplicationLimitInfo
