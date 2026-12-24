#!/bin/bash
# Walks through the app on the emulator and keeps what it sees in ./walk
export MAESTRO_CLI_NO_ANALYTICS=1
app=app.wardrobe.mobile
# The emulator itself may stop. Without a phone Maestro waits forever, so say why it went and end here.
here() {
  timeout 30 adb shell true >/dev/null 2>&1 && return
  echo "The emulated phone is gone"
  free -m
  sudo dmesg | tail -20
  tail -60 walk/log.txt
  exit 1
}
walk() { here; maestro test ".maestro/$1.yaml"; }
layout() { here; maestro hierarchy 2>/dev/null | node .maestro/layout.js "$1"; }
mkdir -p walk
adb root >/dev/null; sleep 3; adb wait-for-device
# A slow emulator's launcher may stop answering, and its alert would cover the app. Our own app stopping still fails: see the end.
adb shell settings put global hide_error_dialogs 1
adb shell am force-stop com.google.android.apps.nexuslauncher
adb logcat -c
# Written as it happens: the phone forgets its older lines.
adb logcat -v time '*:E' ReactNativeJS:V WardrobeStudio:V > walk/log.txt &
trap "kill $!" EXIT
adb install -r WardRobe-prova.apk || exit 1
# The picker shows the newest first: the person, then the clothes.
touch -d '2 hours ago' art/photos/*; touch -d '1 hour ago' art/photos/person.jpg
adb push art/photos/. /sdcard/Pictures/ >/dev/null
adb shell 'for f in /sdcard/Pictures/*.jpg; do am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file://$f; done' >/dev/null
status=0
walk walk || { status=1; layout stuck; }
adb pull /data/data/$app/cache/reels walk/free && bash .maestro/reels.sh walk/free || status=1
if [ $status = 0 ]; then
  walk premium || status=1
  adb pull /data/data/$app/cache/reels walk/premium && bash .maestro/reels.sh walk/premium || status=1
fi
walk add || status=1
layout picker
walk pick || status=1
layout picked
walk you || status=1
layout you
cp -R ~/.maestro/tests walk/screens
adb exec-out screencap -p > walk/99-last.png

adb shell wm size
for tab in index closet looks agenda me; do
  printf 'appId: %s\n---\n- launchApp\n- tapOn: { id: tab-%s }\n- waitForAnimationToEnd: { timeout: 2000 }\n' $app $tab > walk/tab.yaml
  here; maestro test walk/tab.yaml >/dev/null && layout $tab
done
rm -f walk/tab.yaml

grep -iE 'ReactNativeJS|WardrobeStudio|FATAL|mlkit|subject_seg' walk/log.txt | head -40
grep -A30 'FATAL EXCEPTION' walk/log.txt | head -40
grep -A5 "ANR in $app" walk/log.txt && status=1
exit $status
