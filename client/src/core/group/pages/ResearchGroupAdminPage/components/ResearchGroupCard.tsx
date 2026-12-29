import { Link } from 'react-router'
import type { IResearchGroup } from '@/core/group/requests/responses/researchGroup'
import { ListCard } from '@/core/ui/CardList'
import { Person } from '@/core/ui/Person'
import { pluralize } from '@/core/utils/format'
import classes from './ResearchGroupCard.module.css'

/** Entry in the list of research groups. It opens the settings of the group. */
const ResearchGroupCard = ({ group }: { group: IResearchGroup }) => {
  const memberCount = group.memberCount ?? 0

  return (
    <ListCard
      title={<Link to={`/research-groups/${group.id}`}>{group.name}</Link>}
      details={
        <>
          {[group.abbreviation, group.campus, `${memberCount} ${pluralize('member', memberCount)}`]
            .filter(Boolean)
            .join(' · ')}
          {group.description && <p className={classes.description}>{group.description}</p>}
        </>
      }
    >
      {group.head && (
        <div className={classes.head}>
          <span className={classes.label}>Head</span>
          <Person user={group.head} />
        </div>
      )}
    </ListCard>
  )
}

export default ResearchGroupCard
