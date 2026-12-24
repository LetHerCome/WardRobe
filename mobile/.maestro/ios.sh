#!/bin/bash
# Walks through the app on the simulator, one stage per call, and keeps what it sees in ./walk
# Each stage has its own time limit: a simulator that stops answering must not take the machine with it.
export MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_DRIVER_STARTUP_TIMEOUT=600000
app=app.wardrobe.mobile
mkdir -p walk

within() { perl -e 'alarm shift; exec @ARGV or die "cannot run @ARGV"' "$@"; }
# A simulator that has just started keeps the whole machine busy for minutes, and nothing answers in time.
settle() {
  for _ in $(seq 48); do
    [ "$(sysctl -n vm.loadavg | awk '{ print int($2) }')" -lt 20 ] && break
    sleep 10
  done
  uptime
  top -l 2 -n 6 -o cpu -stats command,cpu,mem | tail -6
}
reels() { echo "$(xcrun simctl get_app_container booted $app data)/Library/Caches/reels"; }

case $1 in
  boot)
    xcrun simctl list runtimes | tail -5
    device=$(xcrun simctl list devices available | grep -m1 -E 'iPhone [0-9]+ Pro \(' | grep -oE '[0-9A-F-]{36}')
    within 60 xcrun simctl boot "$device"
    within 420 xcrun simctl bootstatus "$device" -b | tail -3
    settle
    ;;
  install)
    within 480 xcrun simctl install booted ios/build/Build/Products/Release-iphonesimulator/WardRobe.app || exit 1
    within 180 xcrun simctl addmedia booted art/photos/*.jpg
    within 180 xcrun simctl launch booted $app
    sleep 10
    within 30 xcrun simctl io booted screenshot walk/00-first.png
    # The sky of the first page never stands still, and would keep the machine busy while Maestro gets ready.
    within 30 xcrun simctl terminate booted $app
    within 30 xcrun simctl listapps booted | grep -c $app
    settle
    ;;
  walk)
    within 1700 maestro test .maestro/walk.yaml || exit 1
    cp -R "$(reels)" walk/free && bash .maestro/reels.sh walk/free
    ;;
  premium)
    within 900 maestro test .maestro/premium.yaml || exit 1
    cp -R "$(reels)" walk/premium && bash .maestro/reels.sh walk/premium
    ;;
  add) within 540 maestro test .maestro/add.yaml ;;
  collect)
    cp -R ~/.maestro/tests walk/screens
    within 30 xcrun simctl io booted screenshot walk/99-last.png
    within 60 xcrun simctl spawn booted log show --last 20m --style compact --predicate 'process == "WardRobe" AND messageType >= 16' > walk/log.txt
    grep -iE 'wardrobestudio|fatal|exception' walk/log.txt | head -30
    ls ~/Library/Logs/DiagnosticReports 2>/dev/null | grep -i wardrobe
    exit 0
    ;;
esac
