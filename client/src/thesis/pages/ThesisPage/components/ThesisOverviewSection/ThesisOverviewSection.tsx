import { Stack } from '@/core/ui/Stack'
import DeadlineSection from './components/DeadlineSection'
import DetailsSection from './components/DetailsSection'
import PeopleSection from './components/PeopleSection'

/** What matters in every phase of a thesis. It stays next to the phase that is shown. */
const ThesisOverviewSection = () => (
  <Stack>
    <DeadlineSection />
    <PeopleSection />
    <DetailsSection />
  </Stack>
)

export default ThesisOverviewSection
