#!/bin/bash
export MAESTRO_CLI_NO_ANALYTICS=1
app=app.wardrobe.mobile
pid=$(pgrep -f qemu-system | head -1)
sudo prlimit --pid $pid --core=unlimited:unlimited; tr '\0' ' ' < /proc/$pid/cmdline | cut -c1-600; echo
adb root >/dev/null; sleep 3; adb wait-for-device
adb shell settings put global hide_error_dialogs 1
adb shell "grep -m1 flags /proc/cpuinfo" | grep -oE 'avx512[a-z_0-9]*|amx_[a-z0-9]*|avx2 |avx_vnni|fma' | tr '\n' ' ' | sed 's/^/GUEST /'; echo
adb shell am force-stop com.google.android.apps.nexuslauncher
adb logcat -c; adb logcat -v time > log.txt &
case $WHICH in still*) for k in window_animation_scale transition_animation_scale animator_duration_scale; do adb shell settings put global $k 0; done ;; esac
adb install -r WardRobe-prova.apk
touch -d '2 hours ago' art/photos/*; touch -d '1 hour ago' art/photos/person.jpg
adb push art/photos/. /sdcard/Pictures/ >/dev/null
adb shell 'for f in /sdcard/Pictures/*.jpg; do am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file://$f; done' >/dev/null
cat > .maestro/t1.yaml <<'Y'
appId: app.wardrobe.mobile
---
- launchApp: { clearState: true, permissions: { all: allow } }
- extendedWaitUntil: { visible: { id: begin }, timeout: 60000 }
- tapOn: { id: begin }
- tapOn: { id: style-woman }
- tapOn: { id: you-later }
- tapOn: { id: ambient }
- tapOn: { id: ambient-studio }
Y
cat > .maestro/t2.yaml <<'Y'
appId: app.wardrobe.mobile
---
- launchApp: { stopApp: true }
- tapOn: { id: tab-closet }
- tapOn: { id: "add" }
- tapOn: { id: gallery }
- waitForAnimationToEnd: { timeout: 6000 }
- tapOn: { text: ".*[Pp]hoto taken.*", index: 1 }
- tapOn: { text: "Add.*|Done.*", optional: true }
- extendedWaitUntil: { visible: { id: "fix-cut|cut-canvas" }, timeout: 90000 }
Y
look() { adb exec-out screencap -p > shot.png; ffmpeg -loglevel error -y -i shot.png -vf scale=300:-1 -q:v 7 shot.jpg && echo "PICTURE $1 $(base64 -w0 shot.jpg)"; }
for t in 1 2 3; do
  maestro test .maestro/t1.yaml > t1.txt; ok=$?; grep -E "FAILED|COMPLETED" t1.txt | tail -1
  [ $ok = 0 ] && break
  look start$t
  adb shell dumpsys activity activities | grep -E "topResumedActivity|mCurrentFocus" | head -3; adb shell uptime
  grep -E "$app|FATAL|DEBUG  |ReactNativeJS|SoLoader|libc  |ANR in" log.txt | grep -vE "AppOp|SystemServiceReg" | tail -60 | cut -c1-240
done
look end0
case $WHICH in still*)
  mkdir -p walk; cat > .maestro/t3.yaml <<'Y'
appId: app.wardrobe.mobile
---
- openLink: wardrobe://samples
- extendedWaitUntil: { visible: { id: "rack-off|rail-bag" }, timeout: 60000 }
- takeScreenshot: walk/s1-home
- tapOn: { id: quick }
- tapOn: { id: quick-text }
- inputText: "dinner with Tom tomorrow at 8pm"
- extendedWaitUntil: { visible: { id: fact-time }, timeout: 10000 }
- takeScreenshot: walk/s2-sheet
- tapOn: { id: appointment-save }
- tapOn: { id: tab-agenda }
- takeScreenshot: walk/s3-agenda
- tapOn: { id: tab-closet }
- takeScreenshot: walk/s4-closet
- tapOn: { id: "garment-sample-.*", index: 0 }
- extendedWaitUntil: { visible: { id: wear }, timeout: 10000 }
- takeScreenshot: walk/s5-garment
- tapOn: { id: back }
- tapOn: { id: tab-looks }
- takeScreenshot: walk/s6-looks
- tapOn: { id: tab-me }
- takeScreenshot: walk/s7-you
Y
  maestro test .maestro/t3.yaml | grep -E "FAILED|COMPLETED" | tail -8
  for f in $(find ~/.maestro/tests walk -name "s[1-7]-*.png" | sort -t/ -k99); do ffmpeg -nostdin -loglevel error -y -i $f -vf scale=300:-1 -q:v 7 shot.jpg && echo "PICTURE $(basename $f .png) $(base64 -w0 shot.jpg)"; done
esac
adb shell dumpsys SurfaceFlinger | grep -m1 GLES
for i in $(seq 1 ${ROUNDS:-4}); do
  from=$(wc -l < log.txt)
  maestro test .maestro/t2.yaml > t2.txt; ok=$?; grep -E "FAILED|fix-cut" t2.txt
  if [ $ok != 0 ] && kill -0 $pid 2>/dev/null; then
    look fail$i; grep -vE "Assertion|debug" t2.txt | tail -14 | cut -c1-160
    adb shell dumpsys activity activities | grep -E "topResumedActivity" | head -1
    tail -n +$from log.txt | grep -E "$app|ReactNativeJS|WardrobeStudio|ri3|photopicker|PhotoPicker|ImagePicker|lowmemorykiller|FATAL|ANR in" | grep -vE "AppOp|SystemServiceReg" | tail -50 | cut -c1-220
  fi
  if ! kill -0 $pid 2>/dev/null; then echo "ROUND $i GONE"; sudo dmesg | grep -A3 -iE "segfault|Code:" | tail -4 | cut -c1-240; break; fi
  echo "ROUND $i alive"; [ $i = 1 ] && look cut
done
adb shell dumpsys gfxinfo $app | grep -E "Total frames|50th|90th" | head -3
exit 0
