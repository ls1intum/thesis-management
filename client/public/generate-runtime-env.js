const { promises: fsp } = require('fs')

const ALLOWED_ENVIRONMENT_VARIABLES = [
  'SERVER_HOST',
  'KEYCLOAK_HOST',
  'KEYCLOAK_REALM_NAME',
  'KEYCLOAK_CLIENT_ID',
  'PASSKEY_RP_ID',
  'PASSKEY_RP_NAME',
  'PASSKEY_PROMPT_APPS',
  'CHAIR_NAME',
  'CHAIR_URL',
  // environments with defaults
  'ALLOW_SUGGESTED_TOPICS',
  'AI_FEATURES_ENABLED',
  'APPLICATION_TITLE',
  'GENDERS',
  'STUDY_DEGREES',
  'THESIS_PORTAL_URL',
  'LANGUAGES',
  'THESIS_TYPES',
  'CUSTOM_DATA',
  'THESIS_FILES',
  'TOPIC_VIEWS_OPTIONS',
  'RESEARCH_GROUPS_LOCATION',
  // Optional environment marker shown as a banner above the header and
  // suffixed onto the footer version (production / staging / test / dev).
  'ENVIRONMENT',
  // Optional maintenance notice shown as a banner on every page when set.
  'MAINTENANCE_MESSAGE',
  // Optional extra footer links, e.g. a deployment's own thesis guide: a JSON array of
  // {"label": "...", "url": "https://..."}.
  'FOOTER_LINKS',
]

async function generateConfig() {
  const runtimeEnvironment = {}

  for (const key of ALLOWED_ENVIRONMENT_VARIABLES) {
    if (process.env[key]) {
      runtimeEnvironment[key] = process.env[key]
    }
  }

  await fsp.writeFile(
    'runtime-env.js',
    `window.RUNTIME_ENVIRONMENT_VARIABLES=${JSON.stringify(runtimeEnvironment)};\n`,
    'utf-8',
  )
}

void generateConfig()
