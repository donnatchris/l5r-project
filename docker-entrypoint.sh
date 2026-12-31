#!/bin/sh
set -eu

: "${DATABASE_URL:?DATABASE_URL manquante}"
: "${BETTER_AUTH_URL:?BETTER_AUTH_URL manquante}"
: "${BETTER_AUTH_SECRET:?BETTER_AUTH_SECRET manquant}"
: "${RESEND_API_KEY:?RESEND_API_KEY manquante}"
: "${EMAIL_FROM:?EMAIL_FROM manquant}"

export HOSTNAME=0.0.0.0
exec node server.js
