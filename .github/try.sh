#!/bin/bash
# Measures how hard the phone works on a few screens, still and moving.
app=app.wardrobe.mobile
look() {
  adb exec-out screencap -p > shot.png
  ffmpeg -loglevel error -y -i shot.png -vf scale=${2:-270}:-1 -q:v 6 shot.jpg && echo "PICTURE $1 $(base64 -w0 shot.jpg)"
}
count() { adb shell dumpsys gfxinfo $app | grep -E 'Total frames|^50th percentile|^90th percentile'; adb shell dumpsys gfxinfo $app reset >/dev/null; }
still() { echo "=== $1"; adb shell dumpsys gfxinfo $app reset >/dev/null; sleep 8; count; look "$1" $2; }
# Four slides, a second apart.
slide() { echo "=== $1"; adb shell dumpsys gfxinfo $app reset >/dev/null; adb shell "for i in 1 2 3 4; do input swipe $2 $3 $4 $5 250; sleep 0.8; done"; count; look "$1"; }
touch() { adb shell input tap $1 $2; sleep ${3:-3}; }
adb root >/dev/null; sleep 3; adb wait-for-device
adb shell settings put global hide_error_dialogs 1
adb shell am force-stop com.google.android.apps.nexuslauncher
adb install -r ready.apk
adb logcat -c
adb shell am start -W -n $app/.MainActivity | grep -E 'Total|Wait'
sleep 15
still welcome 360
touch 540 2230 5; look who
touch 290 1000 5
touch 540 2260 10
still home 360
adb shell am start -a android.intent.action.VIEW -d wardrobe://samples $app >/dev/null; sleep 20
still samples 360
slide change 700 900 250 900
touch 340 2272; look closet 360
slide closet-scroll 540 1900 540 1000
adb shell input swipe 540 1000 540 2000 200; sleep 2
echo "=== open-close"; adb shell dumpsys gfxinfo $app reset >/dev/null
adb shell "input tap 290 1200; sleep 1.5"; look garment 360
adb shell "input keyevent 4; sleep 1.5"; count; look closet-again
touch 540 2272; look looks
touch 732 2272; look agenda
touch 928 2272; look me 360
slide me-scroll 540 1900 540 1000
touch 148 2272
touch 960 2050 4; look sheet 360
adb logcat -d -v brief '*:E' ReactNativeJS:V | grep -iE 'ReactNativeJS|FATAL|AndroidRuntime' | head -20
exit 0
