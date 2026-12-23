#!/bin/bash
# Walks through the app on the emulator and keeps what it sees in ./walk
mkdir -p walk
adb logcat -c
adb install -r WardRobe-prova.apk || exit 1
adb push art/photos/. /sdcard/Pictures/ >/dev/null
adb shell 'for f in /sdcard/Pictures/*.jpg; do am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file://$f; done' >/dev/null
status=0
maestro test .maestro/walk.yaml || status=1
adb root >/dev/null; sleep 3
adb pull /data/data/app.wardrobe.mobile/cache/reels walk/free || status=1
if [ $status = 0 ]; then
  maestro test .maestro/premium.yaml || status=1
  adb pull /data/data/app.wardrobe.mobile/cache/reels walk/premium
fi
maestro test .maestro/add.yaml || status=1
adb exec-out screencap -p > walk/99-last.png
adb logcat -d -v time '*:E' ReactNativeJS:V WardrobeStudio:V > walk/log.txt
grep -A30 'FATAL EXCEPTION' walk/log.txt | head -40
exit $status
