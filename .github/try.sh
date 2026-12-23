#!/bin/bash
# Photographs the screens of the phone, by day in Italian and by night in English.
app=app.wardrobe.mobile
look() {
  adb exec-out screencap -p > shot.png
  ffmpeg -loglevel error -y -i shot.png -vf scale=360:-1 -q:v 6 shot.jpg && echo "PICTURE $1 $(base64 -w0 shot.jpg)"
}
go() { adb shell am start -a android.intent.action.VIEW -d "wardrobe://$1" $app >/dev/null; sleep ${2:-6}; }
touch_at() { adb shell input tap $1 $2; sleep ${3:-4}; }
back() { adb shell input keyevent 4; sleep 4; }
adb root >/dev/null; sleep 3; adb wait-for-device
adb shell settings put global hide_error_dialogs 1
adb shell am force-stop com.google.android.apps.nexuslauncher
if [ "$1" = day ]; then
  adb shell settings put global auto_time 0
  adb shell date 122312002026.00
fi
adb install -r -g ready.apk
[ "$1" = day ] && adb shell cmd locale set-app-locales $app --locales it-IT
command touch -d '2 hours ago' art/photos/*; command touch -d '1 hour ago' art/photos/person.jpg
adb push art/photos/. /sdcard/Pictures/ >/dev/null
adb shell 'for f in /sdcard/Pictures/*.jpg; do am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file://$f; done' >/dev/null
adb logcat -c
adb shell am start -W -n $app/.MainActivity | grep -E 'Total|Wait'
sleep 10; look 01-welcome
touch_at 540 2230
touch_at 790 1000
look 02-photo
touch_at 540 2260 8
go samples 12
touch_at 950 230; touch_at 262 488; look 05-backdrops; touch_at 950 230
maestro test .maestro/you.yaml | tail -8
sleep 3; look 03-home
touch_at 950 230; touch_at 131 488; touch_at 950 230; look 03-sky
adb shell input swipe 700 1000 250 1000 200; sleep 0.3; look 04-sliding; sleep 3
touch_at 960 2050; adb shell input text 'festa%sdi%sLuca%ssabato%salle%s22'; sleep 4; look 06-appointment
back; back
touch_at 340 2272; touch_at 290 1200 6; look 07-garment
adb shell input swipe 540 1900 540 900 300; sleep 3; look 08-garment-low
back
touch_at 540 2272; touch_at 290 1200 6; look 09-look
back
for page in premium settings video add privacy; do go $page 8; look "1-$page"; back; done
adb logcat -d -v brief '*:E' ReactNativeJS:V | grep -iE 'ReactNativeJS|FATAL|AndroidRuntime' | head -20
exit 0
