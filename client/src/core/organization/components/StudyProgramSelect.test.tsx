import { describe, expect, test, vi } from 'vitest'
import { render, screen, userEvent } from '@/../test/render'
import StudyProgramSelect from '@/core/organization/components/StudyProgramSelect'
import type { IStudyProgram } from '@/core/organization/requests/responses/organization'

const cit = { id: 's1', name: 'TUM School of CIT', abbreviation: 'CIT' }
const mgt = { id: 's2', name: 'TUM School of Management', abbreviation: 'MGT' }

const programs: IStudyProgram[] = [
  { id: 'p2', key: 'MANAGEMENT', name: 'Management', school: mgt },
  { id: 'p1', key: 'INFORMATICS', name: 'Informatics', school: cit },
  { id: 'p3', key: 'OLD', name: 'Discontinued Program', active: false, school: cit },
  { id: 'p4', key: 'OTHER', name: 'Other' },
]

const renderSelect = (value: string | null = null) => {
  const onChange = vi.fn()
  render(
    <StudyProgramSelect
      label='Study program'
      studyPrograms={programs}
      value={value}
      onChange={onChange}
    />,
  )
  return { onChange, field: screen.getByRole('combobox', { name: 'Study program' }) }
}

describe('StudyProgramSelect', () => {
  test('lists the programs by name and says which school offers them', async () => {
    const { field } = renderSelect()
    await userEvent.click(field)
    await screen.findByRole('listbox')
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'InformaticsTUM School of CIT',
      'ManagementTUM School of Management',
      'Other',
    ])
  })

  test('hides deactivated programs unless they are the selected one', () => {
    const { field } = renderSelect('p3')
    expect(field).toHaveValue('Discontinued Program')
  })

  test('names the current program before the others are loaded, and lists it only once', async () => {
    const current = { id: 'p1', name: 'Informatics' }
    const select = (studyPrograms: IStudyProgram[]) => (
      <StudyProgramSelect
        label='Study program'
        studyPrograms={studyPrograms}
        current={current}
        value='p1'
        onChange={vi.fn()}
      />
    )
    const { rerender } = render(select([]))
    const field = screen.getByRole('combobox', { name: 'Study program' })
    expect(field).toHaveValue('Informatics')

    rerender(select(programs))
    await userEvent.click(field)
    await screen.findByRole('listbox')
    expect(screen.getAllByRole('option', { name: /^Informatics/ })).toHaveLength(1)
  })

  test('reports the selected id', async () => {
    const { onChange, field } = renderSelect()
    await userEvent.type(field, 'mana')
    await userEvent.click(await screen.findByRole('option', { name: /^Management/ }))
    expect(onChange).toHaveBeenCalledWith('p2')
  })
})
