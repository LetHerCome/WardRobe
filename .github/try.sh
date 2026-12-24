#!/bin/bash
export MAESTRO_CLI_NO_ANALYTICS=1
app=app.wardrobe.mobile
pid=$(pgrep -f qemu-system | head -1)
sudo prlimit --pid $pid --core=unlimited:unlimited; tr '\0' ' ' < /proc/$pid/cmdline | cut -c1-600; echo
adb root >/dev/null; sleep 3; adb wait-for-device
adb shell settings put global hide_error_dialogs 1
adb shell "grep -m1 flags /proc/cpuinfo" | grep -oE 'avx512[a-z_0-9]*|amx_[a-z0-9]*|avx2 |avx_vnni|fma' | tr '\n' ' ' | sed 's/^/GUEST /'; echo
adb logcat -c; adb logcat -v time > log.txt &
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
maestro test .maestro/t1.yaml | grep -E "FAILED|COMPLETED" | tail -2
for i in 1 2 3 4; do
  maestro test .maestro/t2.yaml | grep -E "FAILED|fix-cut" ; kill -0 $pid 2>/dev/null && { echo "ROUND $i alive"; continue; }
  echo "ROUND $i GONE"; sleep 20
  sudo dmesg | tail -8 | cut -c1-300
  grep -vE "SystemServiceRegistry|AppOp" log.txt | tail -40 | cut -c1-220
  ls -la /mnt | tail -4
  core=$(ls /mnt/core.* 2>/dev/null | head -1)
  [ -n "$core" ] && timeout 300 sudo gdb -batch -ex "info signal" -ex "bt 25" -ex "info sharedlibrary" -ex "x/6i \$pc" -ex "info registers" $(ls -d $ANDROID_HOME/emulator/qemu/linux-x86_64/qemu-system-x86_64* | grep -v headless | head -1) "$core" 2>&1 | grep -vE "^\[New LWP|warning" | cut -c1-200 | head -120
  exit 0
done
exit 0
