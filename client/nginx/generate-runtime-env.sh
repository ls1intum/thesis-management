#!/bin/sh
# Writes the configuration of the client to runtime-env.js in the current directory. nginx runs this script at every
# start of the container, so one image can be used for all environments. Only the variables below reach the browser.
set -eu

ALLOWED_ENVIRONMENT_VARIABLES="
  SERVER_HOST
  KEYCLOAK_HOST
  KEYCLOAK_REALM_NAME
  KEYCLOAK_CLIENT_ID
  PASSKEY_RP_ID
  PASSKEY_RP_NAME
  PASSKEY_PROMPT_APPS
  CHAIR_NAME
  CHAIR_URL
  ALLOW_SUGGESTED_TOPICS
  AI_FEATURES_ENABLED
  APPLICATION_TITLE
  GENDERS
  STUDY_DEGREES
  THESIS_PORTAL_URL
  LANGUAGES
  THESIS_TYPES
  CUSTOM_DATA
  THESIS_FILES
  TOPIC_VIEWS_OPTIONS
  RESEARCH_GROUPS_LOCATION
  ENVIRONMENT
  MAINTENANCE_MESSAGE
  FOOTER_LINKS
"
# ENVIRONMENT: shown as a banner above the header and in the footer (production / staging / test / dev)
# MAINTENANCE_MESSAGE: shown as a banner on every page
# FOOTER_LINKS: extra links in the footer, a JSON array of {"label": "...", "url": "https://..."}

# awk is part of the image. ENVIRON gives it the values as they are, without any interpretation by the shell.
NAMES="$ALLOWED_ENVIRONMENT_VARIABLES" awk '
  function quote(text,    i, character, result) {
    for (i = 1; i <= length(text); i++) {
      character = substr(text, i, 1)
      result = result (character in escaped ? escaped[character] : character)
    }
    return "\"" result "\""
  }
  BEGIN {
    for (i = 1; i < 32; i++) escaped[sprintf("%c", i)] = sprintf("\\u%04x", i)
    escaped["\""] = "\\\""
    escaped["\\"] = "\\\\"
    count = split(ENVIRON["NAMES"], name, " ")
    for (i = 1; i <= count; i++) {
      if (ENVIRON[name[i]] == "") continue
      entries = entries separator quote(name[i]) ":" quote(ENVIRON[name[i]])
      separator = ","
    }
    printf "window.RUNTIME_ENVIRONMENT_VARIABLES={%s};\n", entries
  }
' > runtime-env.js
