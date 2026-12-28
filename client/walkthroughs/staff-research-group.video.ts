import type { Page } from '@playwright/test'
import { expect } from '@playwright/test'
import { seedId, walkthrough } from './walkthrough'

const GROUP = { role: 'group-admin', path: `/research-groups/${seedId('a000', 1)}` } as const

/** The person to add comes from Keycloak, whose test accounts have no real names. */
async function nameNewMember(page: Page) {
  await page.route(/\/api\/v2\/(users|research-groups)/, async (route) => {
    const request = route.request()
    const response = await route.fetch({
      url: request.url().replace('nina.hoffmann', 'passkey_user').replace(/nina/gi, 'passkey'),
      postData: request.postData()?.replaceAll('nina.hoffmann', 'passkey_user'),
    })
    if (!response.headers()['content-type']?.includes('json')) {
      return route.fulfill({ response })
    }
    const body = (await response.text())
      .replaceAll('passkey_user@test.local', 'nina.hoffmann@example.org')
      .replaceAll('passkey_user', 'nina.hoffmann')
      .replace(
        /"firstName":"Passkey","lastName":"User"/g,
        '"firstName":"Nina","lastName":"Hoffmann"',
      )
    return route.fulfill({ response, body })
  })
}

walkthrough('staff-group-information', GROUP, async (video, page) => {
  const section = page.getByRole('region', { name: 'Group information' })

  await video.say('As head or group admin, you can change the information about your group.')
  await video.say('Name and abbreviation appear next to all topics and theses of the group.')
  await video.show(section.getByRole('textbox', { name: 'Name', exact: true }))

  await video.say('Keep the website and the description up to date.')
  await video.replace(section.getByRole('textbox', { name: 'Website' }), 'https://ase.example.org')
  await video.replace(
    section.getByRole('textbox', { name: 'Description' }),
    'We research how teams build and maintain software, with a focus on testing, automation and teaching.',
  )

  await video.say('Save your changes, or discard them.')
  await video.click(section.getByRole('button', { name: 'Save group information' }))
  await expect(section.getByRole('button', { name: 'Save group information' })).toBeDisabled()
})

walkthrough('staff-group-settings', GROUP, async (video, page) => {
  const rejection = page.getByRole('region', { name: 'Automatic rejection' })
  const limit = page.getByRole('region', { name: 'Application limit' })
  const guide = page.getByRole('region', { name: 'Scientific writing guide' })

  await video.say('The settings below the group information apply to the whole group.')
  await video.say('Link your writing guide. Students get a task that leads to it.')
  await video.type(
    guide.getByRole('textbox', { name: 'Address of the writing guide' }),
    'https://ase.example.org/writing-guide',
  )
  await video.click(guide.getByRole('button', { name: 'Save writing guide' }))

  await video.say('Applications that nobody decides on can be rejected after some weeks.')
  await video.replace(rejection.getByRole('textbox', { name: 'Rejection period in weeks' }), '6')
  await video.click(rejection.getByRole('button', { name: 'Save rejection period' }))

  await video.say('You can also limit how many open applications a student has in your group.')
  await video.click(limit.getByRole('switch', { name: 'Limit open applications per student' }))
  await video.replace(
    limit.getByRole('textbox', { name: 'Maximum open applications per student' }),
    '5',
  )
  await video.click(limit.getByRole('button', { name: 'Save maximum' }))

  await video.say('If your group works without proposals, turn off the proposal phase.')
  await video.show(page.getByRole('region', { name: 'Proposal phase' }))

  await video.say('The grading scheme defines the components of every assessment.')
  await video.show(page.getByRole('region', { name: 'Grading scheme' }))
})

walkthrough('staff-add-group-member', { ...GROUP, prepare: nameNewMember }, async (video, page) => {
  const dialog = page.getByRole('dialog', { name: /^Add member to/ })

  await video.say('The tab "Members" shows everybody in your research group.')
  await video.click(page.getByRole('tab', { name: 'Members' }))

  await video.say('Add a member and search by name, username or email address.')
  await video.click(page.getByRole('button', { name: 'Add member' }))
  await video.choose(dialog.getByRole('combobox', { name: 'Person' }), /Nina Hoffmann/, 'Nina')
  await video.click(dialog.getByRole('button', { name: 'Add member' }))
  await expect(dialog).toBeHidden()

  await video.say('Then choose the role: examiner or supervisor.')
  await video.choose(page.getByRole('combobox', { name: 'Role of Nina Hoffmann' }), 'Supervisor')

  await video.say('New members can work with the topics, applications and theses of the group.')
  await video.show(page.getByRole('row', { name: /Nina Hoffmann/ }))
})

// Changing the role of somebody renews their session. Only choose people who are not the user of another video.
walkthrough('staff-group-admin', { ...GROUP, prepare: nameNewMember }, async (video, page) => {
  await video.say('Group admins can change the settings and the members of the group.')
  await video.click(page.getByRole('tab', { name: 'Members' }))

  await video.say('Open the menu next to the member and choose "Make group admin".')
  await video.click(page.getByRole('button', { name: 'More actions for Mira Schmid' }))
  await video.click(page.getByRole('menuitem', { name: 'Make group admin' }))
  await expect(page.getByRole('row', { name: /Mira Schmid.*Group admin/ })).toBeVisible()

  await video.say('The member keeps the role as supervisor or examiner.')
  await video.show(page.getByRole('row', { name: /Mira Schmid/ }))

  await video.say('In the same menu, you can take the admin role away again.')
  await video.click(page.getByRole('button', { name: 'More actions for Mira Schmid' }))
})
