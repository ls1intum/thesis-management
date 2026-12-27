import ExplainedTag from '@/thesis/components/ExplainedTag/ExplainedTag'
import type { ThesisFeedbackCategory } from '@/thesis/requests/responses/thesis'
import { CATEGORY_DESCRIPTION, humanizeFeedbackCategory } from '@/thesis/utils/feedbackLabels'
import { Row } from '@/core/ui/Row'

interface IFeedbackCategoryCountsProps {
  counts: Map<ThesisFeedbackCategory, number>
}

/**
 * "Structure: 3  Citation: 1" tags summarising how feedback items are spread over the categories.
 * Rendered identically for saved feedback (overview) and unsaved AI drafts (request-changes
 * dialog), so it lives here rather than in either of them.
 */
const FeedbackCategoryCounts = ({ counts }: IFeedbackCategoryCountsProps) =>
  counts.size > 0 && (
    <Row wrap>
      {Array.from(counts.entries()).map(([category, count]) => (
        <ExplainedTag key={category} explanation={CATEGORY_DESCRIPTION[category]}>
          {`${humanizeFeedbackCategory(category)}: ${count}`}
        </ExplainedTag>
      ))}
    </Row>
  )

export default FeedbackCategoryCounts
