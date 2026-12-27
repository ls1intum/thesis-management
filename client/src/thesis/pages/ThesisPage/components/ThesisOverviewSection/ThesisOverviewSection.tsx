import { Stack } from '@/core/ui/Stack'
import { useLoadedThesisContext } from '@/thesis/providers/ThesisProvider/hooks'
import DeadlineSection from './components/DeadlineSection'
import DetailsSection from './components/DetailsSection'
import InternalCommentsSection from './components/InternalCommentsSection'
import PeopleSection from './components/PeopleSection'

/** What matters in every phase of a thesis. It stays next to the phase that is shown. */
const ThesisOverviewSection = () => {
  const { access } = useLoadedThesisContext()

  return (
    <Stack>
      <DeadlineSection />
      <PeopleSection />
      <DetailsSection />
      {access.supervisor && <InternalCommentsSection />}
    </Stack>
  )
}

export default ThesisOverviewSection
