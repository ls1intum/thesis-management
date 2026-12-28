import { useId, useState } from 'react'
import { CaretDownIcon } from '@phosphor-icons/react'
import { Tag } from '@tumaet/ui-react'
import type { IApplication } from '@/core/application/requests/responses/application'
import { AuthenticatedFilePreview } from '@/core/components/AuthenticatedFilePreview/AuthenticatedFilePreview'
import LabeledItem from '@/core/components/LabeledItem/LabeledItem'
import { AVAILABLE_COUNTRIES } from '@/core/config/countries'
import { GLOBAL_CONFIG } from '@/core/config/global'
import TopicData from '@/core/topic/components/TopicData/TopicData'
import { RichText } from '@/core/ui/rich-text/RichText'
import { enrollmentDateToSemester } from '@/core/utils/converter'
import { renderCustomDataValue } from '@/core/utils/customDataLink'
import {
  formatApplicationFilename,
  formatDate,
  formatDateTime,
  formatThesisType,
} from '@/core/utils/format'
import { getHtmlTextLength } from '@/core/utils/validation'
import classes from './ApplicationData.module.css'

interface IApplicationDataProps {
  application: IApplication
  /** The student looks at their own application. */
  own?: boolean
}

/** What the student applied for, who they are, what they wrote and the files they uploaded. */
const ApplicationData = ({ application, own = false }: IApplicationDataProps) => (
  <>
    <Facts application={application} own={own} />
    <Answers application={application} />
    <Documents application={application} />
  </>
)

const Facts = ({ application, own }: { application: IApplication; own: boolean }) => {
  const { topic, user } = application

  const topicId = useId()
  const [topicOpened, setTopicOpened] = useState(false)

  return (
    <div className={classes.block}>
      <div className={classes.facts}>
        <div className={classes.wide}>
          {topic ? (
            <LabeledItem
              label='Topic'
              value={
                <>
                  <button
                    type='button'
                    className={classes.topic}
                    aria-expanded={topicOpened}
                    aria-controls={topicId}
                    onClick={() => setTopicOpened(!topicOpened)}
                  >
                    {topic.title}
                    <CaretDownIcon aria-hidden />
                  </button>{' '}
                  {topic.closedAt && <Tag size='sm'>Closed</Tag>}
                </>
              }
            />
          ) : (
            <Fact label='Suggested topic' value={application.thesisTitle} />
          )}
        </div>
        <Fact
          label={own ? 'Thesis type' : 'Wants to write a'}
          value={formatThesisType(application.thesisType)}
        />
        <Fact
          label={own ? 'Desired start' : 'Wants to start'}
          value={formatDate(application.desiredStartDate)}
        />
        {topic && (
          <div id={topicId} className={classes.topicDetails} hidden={!topicOpened}>
            {topicOpened && <TopicData topic={topic} />}
          </div>
        )}
        <div className={classes.email}>
          <Fact label='Email' value={user.email} copyable />
        </div>
        <Fact label='Matriculation number' value={user.matriculationNumber} copyable />
        <Fact
          label='Nationality'
          value={AVAILABLE_COUNTRIES[user.nationality ?? ''] ?? user.nationality}
        />
        <Fact label='Applied' value={formatDateTime(application.createdAt)} />
        <Fact label='University ID' value={user.universityId} copyable />
        <Fact label='Gender' value={GLOBAL_CONFIG.genders[user.gender ?? ''] ?? user.gender} />
        <Fact label='Semester' value={enrollmentDateToSemester(user.enrolledAt)?.toString()} />
        {application.reviewedAt && (
          <Fact label='Decided' value={formatDateTime(application.reviewedAt)} />
        )}
        {Object.entries(user.customData ?? {}).map(([key, value]) => (
          <LabeledItem
            key={key}
            label={GLOBAL_CONFIG.custom_data[key]?.label ?? key}
            value={renderCustomDataValue(key, value)}
          />
        ))}
      </div>
    </div>
  )
}

interface IFactProps {
  label: string
  value: string | null | undefined
  copyable?: boolean
}

const Fact = ({ label, value, copyable = false }: IFactProps) => {
  const text = value ?? ''

  return (
    <LabeledItem
      label={label}
      value={text || <span className={classes.missing}>Not known</span>}
      copyText={copyable ? text : undefined}
    />
  )
}

const Answers = ({ application }: { application: IApplication }) => {
  const { user } = application

  const answers = [
    { title: 'Motivation', text: application.motivation },
    { title: 'Interests', text: user.interests },
    { title: 'Projects', text: user.projects },
    { title: 'Special skills', text: user.specialSkills },
  ]
  const isFilledIn = ({ text }: (typeof answers)[number]) => getHtmlTextLength(text ?? '') > 0
  const missing = answers.filter((answer) => !isFilledIn(answer))

  return (
    <div className={classes.block}>
      {answers.filter(isFilledIn).map(({ title, text }) => (
        <section key={title} className={classes.answer}>
          <h3>{title}</h3>
          <RichText value={text} />
        </section>
      ))}
      {missing.length > 0 && (
        <p className={classes.missing}>
          Not filled in: {missing.map(({ title }) => title.toLowerCase()).join(', ')}.
        </p>
      )}
    </div>
  )
}

const Documents = ({ application }: { application: IApplication }) => {
  const { user } = application

  const documents = [
    { title: 'CV', path: 'cv', name: 'CV', exists: user.hasCv },
    {
      title: 'Examination report',
      path: 'examination-report',
      name: 'Examination Report',
      exists: user.hasExaminationReport,
    },
    {
      title: 'Bachelor report',
      path: 'degree-report',
      name: 'Degree Report',
      exists: user.hasDegreeReport,
    },
  ]
  const existing = documents.filter(({ exists }) => exists)

  return (
    existing.length > 0 && (
      <div className={classes.block}>
        <div className={classes.documents}>
          {existing.map(({ title, path, name }) => (
            <AuthenticatedFilePreview
              key={path}
              url={`/v2/users/${user.userId}/${path}`}
              filename={formatApplicationFilename(application, name, 'file.pdf')}
              type='pdf'
            >
              {(document, actions) => (
                <section className={classes.answer}>
                  <div className={classes.documentHeader}>
                    <h3>{title}</h3>
                    {actions}
                  </div>
                  {document}
                </section>
              )}
            </AuthenticatedFilePreview>
          ))}
        </div>
      </div>
    )
  )
}

export default ApplicationData
