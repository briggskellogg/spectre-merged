#!/usr/bin/bash
# Runs ability measuring sessions one after another, each through start-session-checked.ps1 and only if the one
# before ended clean. Never forces anything.
# - When the runner refuses because a full-screen application is in front, that application's process name is put on
#   the local hold list (logs/hold-while-running.txt, outside the repository), and the starter then refuses every
#   session while an application on that list is still open, in front or not.
# - While the starter refuses for the hold list, this waits until every application on it has been gone for three
#   minutes, then tries the same session again (a refused attempt leaves no transcript, and the session command keeps
#   the files of a refused attempt).
# usage: bash tools/session-helpers/ability-chain.sh "<command name> <tag> [build]" ...
#   e.g. bash tools/session-helpers/ability-chain.sh "abil1a abil1a-v81 81" "abil1b abil1b-v81 81"
cd /c/Users/FLP02/Documents/MineScape/SpectreMerge || exit 1
STARTER='C:\Users\FLP02\Documents\MineScape\SpectreMerge\tools\session-helpers\start-session-checked.ps1'
HOLD=logs/hold-while-running.txt
deadline=$(( $(date +%s) + 12 * 3600 ))

fin() {
  echo "$1 at $(date +%H:%M:%S); game processes: $(tasklist 2>/dev/null | grep -ic spectre); launcher $(sha256sum tools/start-merged.ps1 | cut -c1-12); runner $(sha256sum tools/run-hands-off-session.ps1 | cut -c1-12)"
  exit 0
}

# Returns 0 when the session ended clean, 2 when the runner refused it for a full-screen application, 3 when the
# starter refused it for the hold list, 1 otherwise.
attempt() {
  if [ -n "$3" ]; then
    out=$(powershell -NoProfile -ExecutionPolicy Bypass -File "$STARTER" -Tag "$2" -Command "tools\pending\abilities\measure\run-$1.cmd" -Argument "$3" 2>&1)
  else
    out=$(powershell -NoProfile -ExecutionPolicy Bypass -File "$STARTER" -Tag "$2" -Command "tools\pending\abilities\measure\run-$1.cmd" 2>&1)
  fi
  echo "$out" | grep "started\|NOT STARTED\|DIFFERS" | cut -c1-170
  pid=$(echo "$out" | grep -o "as process [0-9]*" | grep -o "[0-9]*")
  if [ -z "$pid" ]; then
    if echo "$out" | grep "NOT STARTED" | grep -q "^NOT STARTED: an application of the owner[^;]*$"; then return 3; fi
    return 1
  fi
  while tasklist //FI "PID eq $pid" 2>/dev/null | grep -q " $pid "; do sleep 10; done
  echo "$2 ended $(date +%H:%M:%S)"
  if [ ! -f "logs/hands-off-$2.txt" ]; then
    if tail -12 "logs/series-$2.txt" | grep -q "full-screen application"; then return 2; fi
    tail -8 "logs/series-$2.txt" | cut -c1-200
    return 1
  fi
  grep "runner returned\|gate result\|session $2 \(completed\|stopped\)\|game exit code\|ENDED BY ITSELF\|saved settings files\|sound recording\|reader wrote\|stops\|pictures folder after" "logs/series-$2.txt" | cut -c1-215
  echo "readings: $(wc -l < "logs/$2-readings.txt") lines; marks: $(awk -F'|' 'NF>2{m=$1; gsub(/^ +| +$/,"",m); c[m]++} END{for(k in c) printf "[%s]=%d ", k, c[k]}' "logs/$2-readings.txt")"
  grep "^!!" "logs/$2-readings.txt" | sed "s/camera rotation: TypeError: function is not defined on type .BP_SpectreCameraManager_C./CAMERA-ERROR/g" | cut -c1-215 | head -26
  echo "pictures: $(ls logs/shot-$2-*.png 2>/dev/null | wc -l)"
  echo
  grep -q "session $2 completed with the game still running" "logs/series-$2.txt" && ! grep -q "ENDED BY ITSELF" "logs/series-$2.txt" && grep -q "saved settings files are byte for byte as before the run" "logs/series-$2.txt"
}

# Puts the application named in a refusal of the runner on the hold list. The name stays in local files.
note_refusal() {
  grep -o "full-screen application ([^)]*)" "logs/runner-$1.err" 2>/dev/null | sed 's/.*(//; s/)$//' | while IFS= read -r found; do
    grep -qxF "$found" "$HOLD" 2>/dev/null || printf '%s\n' "$found" >> "$HOLD"
  done
}

# Waits until no application on the hold list has been running for three minutes.
wait_hold() {
  [ -s "$HOLD" ] || return 1
  echo "$1 held at $(date +%H:%M:%S): an application of the owner's is open; waiting until it has been closed for three minutes"
  gone=0
  while [ $gone -lt 12 ]; do
    if [ "$(date +%s)" -gt "$deadline" ]; then echo "gave up waiting at $(date +%H:%M:%S)"; return 1; fi
    listing=$(tasklist 2>/dev/null)
    running=0
    while IFS= read -r held; do
      held=$(printf '%s' "$held" | tr -d '\r')
      [ -n "$held" ] && echo "$listing" | grep -qi "^$held" && running=1
    done < "$HOLD"
    if [ $running -eq 1 ]; then gone=0; else gone=$((gone + 1)); fi
    sleep 15
  done
  echo "closed for three minutes at $(date +%H:%M:%S)"
}

for spec in "$@"; do
  set -- $spec
  tries=0
  while :; do
    tries=$((tries + 1))
    attempt "$1" "$2" "$3"
    result=$?
    [ $result -eq 0 ] && break
    if [ $result -eq 2 ]; then note_refusal "$2"; fi
    if { [ $result -eq 2 ] || [ $result -eq 3 ]; } && [ $tries -lt 12 ]; then
      wait_hold "$2" || fin "chain stopped before $2"
      continue
    fi
    fin "chain stopped at $2 (attempt $tries did not end clean)"
  done
done
fin "every session of the chain ended clean"
