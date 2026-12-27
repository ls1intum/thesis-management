import { showSimpleSuccess } from '@/core/utils/notification'
import UserInformationForm from '@/core/user/components/UserInformationForm/UserInformationForm'
import { usePageTitle } from '@/core/hooks/theme'

const MyInformation = () => {
  usePageTitle('My Information')

  return (
    <UserInformationForm
      requireCompletion={false}
      includeAvatar={true}
      submitLabel='Save'
      onComplete={() => showSimpleSuccess('Profile saved')}
    />
  )
}

export default MyInformation
