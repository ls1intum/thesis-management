import { MaintenanceSection } from '@/core/admin/pages/AdminPage/components/MaintenanceSection'
import { UserDeletionSection } from '@/core/admin/pages/AdminPage/components/UserDeletionSection'
import { usePageTitle } from '@/core/hooks/theme'
import { PageHeader } from '@/core/ui/PageHeader'
import { Stack } from '@/core/ui/Stack'
import { pluralize } from '@/core/utils/format'

const AdminPage = () => {
  usePageTitle('Administration')

  return (
    <Stack className='tumaet-ui-root'>
      <PageHeader title='Administration' />
      <MaintenanceSection<{ deletedApplications: number }>
        title='Data retention'
        description='Permanently delete rejected applications that have exceeded the configured retention period. This also happens automatically every night.'
        action='Delete expired applications'
        question='Delete all rejected applications that have exceeded the retention period? The applications and their reviews are permanently deleted. This cannot be undone.'
        url='/v2/data-retention/cleanup-rejected-applications'
        describeResult={({ deletedApplications: count }) =>
          count > 0
            ? `Deleted ${count} expired rejected ${pluralize('application', count)}`
            : 'No expired applications found'
        }
      />
      <MaintenanceSection<{ anonymizedTheses: number }>
        title='Thesis anonymization'
        description='Anonymize theses that have exceeded the 5-year legal retention period. Personal data (files, comments, assessments, feedback, role assignments) is permanently removed. The thesis record (title, type, grade, dates) is kept for statistics.'
        action='Anonymize expired theses'
        question='Anonymize all theses whose retention period is over? Their files, comments, assessments, feedback and role assignments are permanently deleted. This cannot be undone.'
        url='/v2/data-retention/anonymize-expired-theses'
        describeResult={({ anonymizedTheses: count }) =>
          count > 0
            ? `Anonymized ${count} expired ${count === 1 ? 'thesis' : 'theses'}`
            : 'No expired theses found'
        }
      />
      <UserDeletionSection />
    </Stack>
  )
}

export default AdminPage
