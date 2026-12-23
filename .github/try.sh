#!/bin/bash
# Measures how hard the phone works while nothing happens on a few screens.
app=app.wardrobe.mobile
look() {
  adb exec-out screencap -p > shot.png
  ffmpeg -loglevel error -y -i shot.png -vf scale=270:-1 -q:v 7 shot.jpg && echo "PICTURE $1 $(base64 -w0 shot.jpg)"
}
measure() {
  echo "=== $1"
  adb shell dumpsys gfxinfo $app reset >/dev/null
  sleep 10
  adb shell dumpsys gfxinfo $app | grep -E 'Total frames|Janky frames:|50th|90th|Total GPU|HISTOGRAM' | cut -c1-200 | head -8
  adb shell top -H -b -n 1 -d 3 -m 14 -o PID,%CPU,CMD,NAME | tail -14
  look "$1"
}
adb root >/dev/null; sleep 3; adb wait-for-device
adb shell settings put global hide_error_dialogs 1
adb shell am force-stop com.google.android.apps.nexuslauncher
adb install -r ready.apk
adb shell am start -W -n $app/.MainActivity | grep -E 'Total|Wait'
sleep 25
measure welcome
pid=$(adb shell pidof $app)
adb shell "cd /data/local/tmp && simpleperf record -p $pid --duration 5 -o p.data >/dev/null 2>&1; simpleperf report -i p.data --sort comm 2>/dev/null | head -14; simpleperf report -i p.data --sort comm,dso,symbol 2>/dev/null | head -45" | cut -c1-190
adb shell input tap 540 2230; sleep 8; look who
adb shell input tap 290 1000; sleep 6; look photo
adb shell input tap 540 2260; sleep 15
measure home
adb shell am start -a android.intent.action.VIEW -d wardrobe://samples $app >/dev/null; sleep 25
measure samples
adb shell "cd /data/local/tmp && simpleperf record -p $pid --duration 5 -o p.data >/dev/null 2>&1; simpleperf report -i p.data --sort comm,dso,symbol 2>/dev/null | head -40" | cut -c1-190
exit 0
