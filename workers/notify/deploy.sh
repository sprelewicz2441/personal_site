#!/bin/sh
# Deploys the chat-notify Worker. The alert recipient comes from $NOTIFY_TO so it stays out of git.
set -e
: "${NOTIFY_TO:?set NOTIFY_TO to the address that should receive new-message alerts}"
cd "$(dirname "$0")"
npx wrangler deploy --var "TO:$NOTIFY_TO"
