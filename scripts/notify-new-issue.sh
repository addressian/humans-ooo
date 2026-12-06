#!/usr/bin/env bash
# Post a new-issue notification to ntfy after Pages deploy.
# Never print NTFY_TOPIC. Callers pass it only through the environment.
set -euo pipefail

if [[ -z "${NTFY_TOPIC:-}" ]]; then
  echo "NTFY_TOPIC is empty; skipping notification"
  exit 0
fi

if [[ "${NTFY_TOPIC}" =~ [^A-Za-z0-9_-] ]]; then
  echo "NTFY_TOPIC is not a usable ntfy topic name; not sending"
  exit 1
fi

event_name="${EVENT_NAME:-}"
before="${EVENT_BEFORE:-}"
test_notification="${TEST_NOTIFICATION:-false}"
sha="${GITHUB_SHA:-}"
send=0

if [[ "${event_name}" == "workflow_dispatch" && "${test_notification}" == "true" ]]; then
  echo "Test notification requested"
  send=1
elif [[ "${event_name}" == "workflow_dispatch" ]]; then
  echo "Test notification was not requested; skipping notification"
elif [[ "${event_name}" == "push" ]]; then
  if [[ -z "${before}" || "${before}" =~ ^0+$ ]]; then
    echo "No previous commit to compare; treating data/latest.json as updated when it exists"
    if [[ -f data/latest.json ]]; then
      send=1
    else
      echo "data/latest.json is missing; skipping notification"
    fi
  elif [[ ! "${before}" =~ ^[0-9a-fA-F]{40}$ || ! "${sha}" =~ ^[0-9a-fA-F]{40}$ ]]; then
    echo "Commit SHA is not usable; skipping notification"
  elif ! git cat-file -e "${before}^{commit}" 2>/dev/null; then
    echo "Previous commit is unavailable; skipping notification"
  elif git diff --name-only "${before}" "${sha}" | grep -qx 'data/latest.json'; then
    echo "data/latest.json changed"
    send=1
  else
    echo "data/latest.json unchanged; skipping notification"
  fi
else
  echo "No notification for this event"
fi

if [[ "${send}" -ne 1 ]]; then
  exit 0
fi

if [[ ! -f data/latest.json ]]; then
  echo "data/latest.json is missing; not sending"
  exit 1
fi

issue_id="$(python3 -c 'import json; print(json.load(open("data/latest.json", encoding="utf-8"))["issue_id"], end="")')"
if [[ ! "${issue_id}" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]]; then
  echo "issue_id is missing or not a date; not sending"
  exit 1
fi

body="${issue_id} 的简报更新了"
# ntfy accepts UTF-8 headers. RFC 2047 keeps the title ASCII on the wire so
# the Chinese title still decodes if a hop would otherwise replace it with ?.
title_b64="$(printf '%s' '人类退休办' | base64 -w 0)"
title_header="=?UTF-8?B?${title_b64}?="

if [[ "${NTFY_DRY_RUN:-}" == "1" ]]; then
  echo "Dry run: would notify for ${issue_id}"
  exit 0
fi

if ! curl -fsS -o /dev/null \
  -H "Title: ${title_header}" \
  -H "Tags: newspaper" \
  -H "Click: https://addressian.github.io/humans-ooo/" \
  -H "Content-Type: text/plain; charset=utf-8" \
  --data-binary "${body}" \
  -- "https://ntfy.sh/${NTFY_TOPIC}" 2>/dev/null; then
  echo "ntfy request failed"
  exit 1
fi

echo "Notification sent for ${issue_id}"
