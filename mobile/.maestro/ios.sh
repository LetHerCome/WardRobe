#!/bin/bash
# Walks through the app on the simulator and keeps what it sees in ./walk
export MAESTRO_CLI_NO_ANALYTICS=1
mkdir -p walk
device=$(xcrun simctl list devices available | grep -m1 -E 'iPhone [0-9]+ Pro \(' | grep -oE '[0-9A-F-]{36}')
xcrun simctl boot "$device" && xcrun simctl bootstatus "$device" -b >/dev/null
xcrun simctl install booted ios/build/Build/Products/Release-iphonesimulator/WardRobe.app || exit 1
xcrun simctl addmedia booted art/photos/*.jpg
xcrun simctl spawn booted log stream --level error --predicate 'process == "WardRobe"' > walk/log.txt &
status=0
maestro test .maestro/walk.yaml || status=1
data=$(xcrun simctl get_app_container booted app.wardrobe.mobile data)
cp -R "$data/Library/Caches/reels" walk/free && bash .maestro/reels.sh walk/free || status=1
if [ $status = 0 ]; then
  maestro test .maestro/premium.yaml || status=1
  cp -R "$data/Library/Caches/reels" walk/premium && bash .maestro/reels.sh walk/premium || status=1
fi
maestro test .maestro/add.yaml || status=1
cp -R ~/.maestro/tests walk/screens
xcrun simctl io booted screenshot walk/99-last.png
grep -iE "wardrobestudio|fatal|exception" walk/log.txt | head -30
exit $status
