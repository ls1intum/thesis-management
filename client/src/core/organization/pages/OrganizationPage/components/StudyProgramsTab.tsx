import { useMemo, useState } from 'react'
import { GraduationCapIcon, PlusIcon } from '@phosphor-icons/react'
import { Button, EmptyState, SearchField, Tag } from '@tumaet/ui-react'
import ConfirmationButton from '@/core/components/ConfirmationButton/ConfirmationButton'
import StudyProgramFormModal from '@/core/organization/pages/OrganizationPage/components/StudyProgramFormModal'
import { deleteEntity } from '@/core/organization/pages/OrganizationPage/components/deleteEntity'
import type { ISchool, IStudyProgram } from '@/core/organization/requests/responses/organization'
import { ListTable } from '@/core/ui/ListTable'
import { Section } from '@/core/ui/Section'
import classes from './StudyProgramsTab.module.css'

interface IStudyProgramsTabProps {
  studyPrograms: IStudyProgram[]
  schools: ISchool[]
  onChanged: () => void
}

const StudyProgramsTab = ({ studyPrograms, schools, onChanged }: IStudyProgramsTabProps) => {
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState<{ studyProgram?: IStudyProgram } | undefined>()

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()

    return studyPrograms.filter(
      (program) =>
        !query ||
        program.name.toLowerCase().includes(query) ||
        program.key.toLowerCase().includes(query) ||
        (program.school?.name.toLowerCase().includes(query) ?? false) ||
        (program.school?.abbreviation.toLowerCase().includes(query) ?? false),
    )
  }, [studyPrograms, search])

  return (
    <Section
      title='Study programs'
      flush
      actions={
        <Button size='small' icon={<PlusIcon />} onClick={() => setModal({})}>
          Add study program
        </Button>
      }
    >
      {studyPrograms.length > 0 && (
        <div className={classes.search}>
          <SearchField
            placeholder='Search study programs'
            value={search}
            onValueChange={setSearch}
          />
        </div>
      )}
      {filtered.length === 0 ? (
        <EmptyState
          className={classes.empty}
          variant='plain'
          headingLevel={3}
          icon={<GraduationCapIcon />}
          title={search ? 'No study programs found' : 'No study programs yet'}
          description={search ? 'Try changing the search term.' : 'Create the first study program.'}
        />
      ) : (
        <ListTable
          label='Study programs'
          rows={filtered}
          rowKey={({ id }) => id}
          columns={[
            { key: 'name', title: 'Name', render: ({ name }) => <strong>{name}</strong> },
            {
              key: 'key',
              title: 'Key',
              render: ({ key }) => <span className={classes.key}>{key}</span>,
            },
            {
              key: 'school',
              title: 'School',
              render: ({ school }) =>
                school ? <Tag size='sm'>{school.abbreviation}</Tag> : 'None',
            },
            {
              key: 'status',
              title: 'Status',
              render: ({ active }) => (
                <Tag size='sm' severity={active === false ? 'warn' : 'success'}>
                  {active === false ? 'Inactive' : 'Active'}
                </Tag>
              ),
            },
            {
              key: 'actions',
              title: 'Actions',
              render: (program) => (
                <div className={classes.actions}>
                  <Button
                    variant='text'
                    severity='secondary'
                    size='small'
                    aria-label={`Edit study program ${program.name}`}
                    onClick={() => setModal({ studyProgram: program })}
                  >
                    Edit
                  </Button>
                  <ConfirmationButton
                    variant='text'
                    severity='danger'
                    size='small'
                    aria-label={`Delete study program ${program.name}`}
                    confirmationTitle='Delete study program?'
                    confirmationText={`Delete ${program.name}? This only works if no student or thesis uses it. Deactivate it instead to keep the history.`}
                    confirmLabel='Delete study program'
                    onClick={() =>
                      void deleteEntity(
                        `/v2/study-programs/${program.id}`,
                        'Study program deleted',
                        onChanged,
                      )
                    }
                  >
                    Delete
                  </ConfirmationButton>
                </div>
              ),
            },
          ]}
        />
      )}

      <StudyProgramFormModal
        opened={modal !== undefined}
        studyProgram={modal?.studyProgram}
        schools={schools}
        onClose={() => setModal(undefined)}
        onSaved={onChanged}
      />
    </Section>
  )
}

export default StudyProgramsTab
