#!/usr/bin/env bash
# Usage: ./live-backend-test.sh "https://script.google.com/macros/s/XXXX/exec"
# Runs against the REAL Launchpad script: ping, one test row, a duplicate resubmission, a honeypot drop.
# Afterwards mark the test row as test in Notes (never delete rows).
set -euo pipefail
U="$1"
call() { curl -sSL --max-time 30 -G "$U" --data-urlencode "action=$1" ${2:+--data-urlencode "p=$2"}; echo; }
echo "ping:      $(call ping)"
SID=$(date +%s)
echo "submit:    $(call submit "{\"name\":\"Launchpad Test\",\"street\":\"1 Launchpad Test Way\",\"city\":\"Jupiter\",\"state\":\"FL\",\"zip\":\"33458\",\"phone\":\"\",\"email\":\"launchpad.test.$SID@example.com\",\"hp\":\"\",\"elapsed\":9000,\"sid\":\"t$SID\"}")"
echo "duplicate: $(call submit "{\"name\":\"Launchpad Test\",\"street\":\"1 Launchpad Test Way\",\"city\":\"Jupiter\",\"state\":\"FL\",\"zip\":\"33458\",\"phone\":\"5615550100\",\"email\":\"\",\"hp\":\"\",\"elapsed\":9000,\"sid\":\"d$SID\"}")"
echo "honeypot:  $(call submit "{\"name\":\"Bot\",\"street\":\"2 Spam St\",\"city\":\"Jupiter\",\"state\":\"FL\",\"zip\":\"33458\",\"phone\":\"5615550101\",\"email\":\"\",\"hp\":\"x\",\"elapsed\":9000,\"sid\":\"h$SID\"}")"
echo "too fast:  $(call submit "{\"name\":\"Bot Two\",\"street\":\"3 Spam St\",\"city\":\"Jupiter\",\"state\":\"FL\",\"zip\":\"33458\",\"phone\":\"5615550102\",\"email\":\"\",\"hp\":\"\",\"elapsed\":500,\"sid\":\"f$SID\"}")"
echo "invalid:   $(call submit "{\"name\":\"X Y\",\"street\":\"4 Bad St\",\"city\":\"Jupiter\",\"state\":\"FL\",\"zip\":\"123\",\"phone\":\"\",\"email\":\"a@b.co\",\"hp\":\"\",\"elapsed\":9000,\"sid\":\"i$SID\"}")"
echo "Expected: ping/submit/duplicate/honeypot/too fast = {\"ok\":true}; invalid = {\"ok\":false,\"error\":\"invalid\",\"field\":\"zip\"}."
echo "Sheet check: exactly ONE new row 'Launchpad Test' (Added By Launchpad), phone filled 561-555-0100 by the duplicate, Notes has 'Launchpad resubmission'. No 'Bot' rows."
