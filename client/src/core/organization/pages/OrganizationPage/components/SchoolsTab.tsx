import { useState } from 'react'
import { BuildingsIcon, PencilSimpleIcon, PlusIcon } from '@phosphor-icons/react'
import { Button, EmptyState, Tag } from '@tumaet/ui-react'
import ConfirmationButton from '@/core/components/ConfirmationButton/ConfirmationButton'
import LabeledItem from '@/core/components/LabeledItem/LabeledItem'
import DepartmentFormModal from '@/core/organization/pages/OrganizationPage/components/DepartmentFormModal'
import SchoolFormModal from '@/core/organization/pages/OrganizationPage/components/SchoolFormModal'
import { deleteEntity } from '@/core/organization/pages/OrganizationPage/components/deleteEntity'
import type { IDepartment, ISchool } from '@/core/organization/requests/responses/organization'
import { Disclosure } from '@/core/ui/Disclosure'
import { IconButton } from '@/core/ui/IconButton'
import { Row } from '@/core/ui/Row'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import uiClasses from '@/core/ui/ui.module.css'
import classes from './SchoolsTab.module.css'

interface ISchoolsTabProps {
  schools: ISchool[]
  onChanged: () => void
}

const SchoolsTab = ({ schools, onChanged }: ISchoolsTabProps) => {
  const [schoolModal, setSchoolModal] = useState<{ school?: ISchool } | undefined>()
  const [departmentModal, setDepartmentModal] = useState<
    { school: ISchool; department?: IDepartment } | undefined
  >()

  return (
    <Section
      title='Schools'
      actions={
        <Button size='small' icon={<PlusIcon />} onClick={() => setSchoolModal({})}>
          Add school
        </Button>
      }
    >
      <Stack>
        <p className={classes.hint}>
          Schools (faculties) group departments and study programs. Research groups belong to a
          school and a department of it.
        </p>
        {schools.length === 0 ? (
          <EmptyState
            variant='plain'
            headingLevel={3}
            icon={<BuildingsIcon />}
            title='No schools yet'
            description='Create the first school to structure research groups and study programs.'
          />
        ) : (
          <ul className={classes.schools}>
            {schools.map((school) => (
              <li key={school.id} data-testid={`school-${school.abbreviation}`}>
                <Disclosure
                  title={school.name}
                  meta={
                    <>
                      <Tag size='sm'>{school.abbreviation}</Tag>
                      {school.active === false && <InactiveTag />}
                    </>
                  }
                >
                  <SchoolDetails
                    school={school}
                    onChanged={onChanged}
                    onEdit={() => setSchoolModal({ school })}
                    onEditDepartment={(department) => setDepartmentModal({ school, department })}
                  />
                </Disclosure>
              </li>
            ))}
          </ul>
        )}
      </Stack>

      <SchoolFormModal
        opened={schoolModal !== undefined}
        school={schoolModal?.school}
        onClose={() => setSchoolModal(undefined)}
        onSaved={onChanged}
      />
      <DepartmentFormModal
        opened={departmentModal !== undefined}
        school={departmentModal?.school}
        department={departmentModal?.department}
        onClose={() => setDepartmentModal(undefined)}
        onSaved={onChanged}
      />
    </Section>
  )
}

interface ISchoolDetailsProps {
  school: ISchool
  onChanged: () => void
  onEdit: () => void
  /** Without a department, a new one is added. */
  onEditDepartment: (department?: IDepartment) => void
}

const SchoolDetails = ({ school, onChanged, onEdit, onEditDepartment }: ISchoolDetailsProps) => {
  const departments = school.departments ?? []

  return (
    <>
      <div className={uiClasses.fields}>
        <LabeledItem
          label='Website'
          value={school.websiteUrl ? <ExternalLink url={school.websiteUrl} /> : 'None'}
        />
        <LabeledItem
          label='Thesis portal'
          value={
            school.thesisPortalUrl ? (
              <ExternalLink url={school.thesisPortalUrl} />
            ) : (
              'Default portal'
            )
          }
        />
      </div>
      <Row wrap>
        <Button
          variant='outlined'
          severity='secondary'
          size='small'
          icon={<PencilSimpleIcon />}
          onClick={onEdit}
        >
          Edit school
        </Button>
        <ConfirmationButton
          variant='outlined'
          severity='danger'
          size='small'
          confirmationTitle='Delete school?'
          confirmationText={
            `Delete ${school.name}? This only works if it has no departments, study programs or ` +
            'research groups. Deactivate it instead to keep the history.'
          }
          onClick={() => void deleteEntity(`/v2/schools/${school.id}`, 'School deleted', onChanged)}
        >
          Delete school
        </ConfirmationButton>
      </Row>
      <Stack gap='xs'>
        <Row spread wrap>
          <h3 className={classes.departmentsTitle}>Departments</h3>
          <Button
            variant='text'
            severity='secondary'
            size='small'
            icon={<PlusIcon />}
            onClick={() => onEditDepartment()}
          >
            Add department
          </Button>
        </Row>
        {departments.length === 0 ? (
          <p className={classes.hint}>No departments yet.</p>
        ) : (
          <ul aria-label={`Departments of ${school.name}`} className={classes.departments}>
            {departments.map((department) => (
              <li key={department.id}>
                <span className={classes.department}>
                  <span>{department.name}</span>
                  {department.abbreviation && <Tag size='sm'>{department.abbreviation}</Tag>}
                  {department.active === false && <InactiveTag />}
                </span>
                <Row gap='xs'>
                  <IconButton
                    label={`Edit department ${department.name}`}
                    icon={<PencilSimpleIcon />}
                    onClick={() => onEditDepartment(department)}
                  />
                  <ConfirmationButton
                    variant='text'
                    severity='danger'
                    size='small'
                    aria-label={`Delete department ${department.name}`}
                    confirmationTitle='Delete department?'
                    confirmationText={`Delete ${department.name}? This only works if no research group belongs to it.`}
                    confirmLabel='Delete department'
                    onClick={() =>
                      void deleteEntity(
                        `/v2/departments/${department.id}`,
                        'Department deleted',
                        onChanged,
                      )
                    }
                  >
                    Delete
                  </ConfirmationButton>
                </Row>
              </li>
            ))}
          </ul>
        )}
      </Stack>
    </>
  )
}

const InactiveTag = () => (
  <Tag size='sm' severity='warn'>
    Inactive
  </Tag>
)

const ExternalLink = ({ url }: { url: string }) => (
  <a href={url} target='_blank' rel='noopener noreferrer'>
    {url}
  </a>
)

export default SchoolsTab
