import { test as setup } from '@playwright/test'
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

/** Overwrite it if the database does not run in the container of docker-compose.yml. */
const PSQL =
  process.env.WALKTHROUGH_PSQL ??
  'docker exec -i thesis-management-db psql -U thesis-management-postgres -d thesis-management'

setup('fill the database with the data for the videos', () => {
  if (process.env.WALKTHROUGH_CHANGE_DATA !== '1') {
    throw new Error(
      'This changes names, titles and dates in the whole database. Set WALKTHROUGH_CHANGE_DATA=1 if it only contains seed data.',
    )
  }
  execSync(`${PSQL} -q -v ON_ERROR_STOP=1`, {
    input: fs.readFileSync(path.join(__dirname, 'demo-data.sql')),
    stdio: ['pipe', 'ignore', 'inherit'],
  })
})
