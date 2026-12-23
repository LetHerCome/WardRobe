#!/bin/bash
# Counts what the phone still draws when nothing moves, and photographs the home as it opens.
app=app.wardrobe.mobile
look() {
  adb exec-out screencap -p > shot.png
  ffmpeg -loglevel error -y -i shot.png -vf scale=360:-1 -q:v 6 shot.jpg && echo "PICTURE $1 $(base64 -w0 shot.jpg)"
}
idle() { adb shell dumpsys gfxinfo $app reset >/dev/null; sleep 9; echo "IDLE $1 $(adb shell dumpsys gfxinfo $app | grep -E 'Total frames' | head -1)"; }
touch_at() { adb shell input tap $1 $2; sleep ${3:-4}; }
tabs() { touch_at 340 2272; idle $1-closet; touch_at 540 2272; idle $1-looks; touch_at 732 2272; idle $1-agenda; touch_at 928 2272; idle $1-me; touch_at 148 2272; }
adb root >/dev/null; sleep 3; adb wait-for-device
adb shell settings put global hide_error_dialogs 1
adb shell am force-stop com.google.android.apps.nexuslauncher
adb install -r -g ready.apk
adb shell am start -W -n $app/.MainActivity | grep -E 'Total|Wait'
sleep 10
touch_at 540 2230; idle who
touch_at 790 1000; idle photo
touch_at 540 2260 8
idle home-sky
adb shell am start -a android.intent.action.VIEW -d wardrobe://samples $app >/dev/null; sleep 14
idle home-samples; tabs sky
touch_at 950 230; touch_at 262 488; touch_at 950 230; idle home-wall; look wall; tabs wall
adb shell am force-stop $app; sleep 2; adb shell am start -W -n $app/.MainActivity | grep Total; for i in 1 2 3 4; do look "open-$i"; done; sleep 6; look open-9
idle again-home; tabs again
exit 0
