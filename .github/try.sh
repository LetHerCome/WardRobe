#!/bin/bash
# Opens the app many times and looks for a black line above it, with and without the launcher being stopped just before.
app=app.wardrobe.mobile
black() { ffmpeg -loglevel error -y -i shot.png -vf crop=20:200:530:0,format=gray -f rawvideo top.raw; python3 -I -c "
d=open('top.raw','rb').read(); n=0
while n<200 and max(d[n*20:n*20+20])<14: n+=1
print(n)"; }
adb root >/dev/null; sleep 3; adb wait-for-device
adb shell settings put global hide_error_dialogs 1
case "$1" in with*) adb shell am force-stop com.google.android.apps.nexuslauncher ;; esac
adb install -r -g ready.apk
for i in $(seq 1 14); do
  if [ $i -gt 1 ]; then
    [ $((i % 5)) = 0 ] && adb shell pm clear $app >/dev/null
    adb shell am force-stop $app; adb shell input keyevent 3; sleep 2
    case "$1" in with*) adb shell am force-stop com.google.android.apps.nexuslauncher ;; esac
  fi
  adb shell am start -W -n $app/.MainActivity | grep Total
  sleep 9
  adb exec-out screencap -p > shot.png; n=$(black); echo "TOP $i $n"
  if [ "$n" -gt 0 ]; then
    adb shell dumpsys activity top | grep -A12 'View Hierarchy' | cut -c1-160 | head -14
    adb shell dumpsys SurfaceFlinger | grep -iE "$app.*(transform|pos|tx)|leash" | cut -c1-220 | head -12
    adb shell dumpsys window | grep -iE 'mCurrentFocus|animating|RemoteTransition|leash' | cut -c1-200 | head
  fi
done
exit 0
