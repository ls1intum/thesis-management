import { showSimpleSuccess } from '@/core/utils/notification'
import UserInformationForm from '@/core/user/components/UserInformationForm/UserInformationForm'

const MyInformation = () => (
  <UserInformationForm
    requireCompletion={false}
    includeAvatar={true}
    onComplete={() => showSimpleSuccess('Profile saved')}
  />
)

export default MyInformation
