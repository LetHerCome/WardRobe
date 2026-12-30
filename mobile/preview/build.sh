#!/bin/bash
# Builds the browser copy into the folder given: a page that works from any address, to try the app without a phone.
# Usage, from `mobile`: preview/build.sh /tmp/prova
set -e
here=$(cd "$(dirname "$0")" && pwd)
out=${1:?where to write the page}
web=$(mktemp -d)
eyes=${EYES:-$HOME/.cache/wardrobe-eyes}

cd "$here/.."
EXPO_PUBLIC_DEMO=1 npx expo export -p web --output-dir "$web"

mkdir -p "$out" "$eyes"
find "$out" -mindepth 1 -delete
cp -R "$web/_expo" "$out/expo"
cp -R "$web/assets" "$out/"

if [ ! -f "$eyes/magic_touch.tflite" ]; then
  models=https://storage.googleapis.com/mediapipe-models
  curl -fsS -o "$eyes/selfie_segmenter.tflite" $models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite
  (cd "$eyes" && npm pack --silent @mediapipe/tasks-vision@0.10.21 && tar xzf mediapipe-tasks-vision-*.tgz)
  curl -fsS -o "$eyes/magic_touch.tflite" $models/interactive_segmenter/magic_touch/float32/1/magic_touch.tflite
fi
# A .task file is a zip of models: here it travels like the others.
[ -f "$eyes/pose_landmarker_lite.task" ] || curl -fsS -o "$eyes/pose_landmarker_lite.task" https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task
mkdir "$out/eyes"
# Pages like artifacts serve only common web files: the models travel as base64 text.
for m in "$eyes"/*.tflite; do base64 -w0 "$m" > "$out/eyes/$(basename "$m" .tflite).txt"; done
base64 -w0 "$eyes/pose_landmarker_lite.task" > "$out/eyes/pose_landmarker_lite.txt"
cp "$here/eyes.js" "$eyes/package/vision_bundle.mjs" "$eyes"/package/wasm/vision_wasm_internal.* "$out/eyes/"

cd "$out"
# Folder names with brackets or node_modules are not served everywhere.
mv assets/node_modules assets/pkg 2>/dev/null || true
for f in expo/static/js/web/*.js; do
  sed -i 's#"/_expo/#"./expo/#g; s#"/assets/node_modules#"./assets/pkg#g; s#"/assets#"./assets#g; s#/\[id\]-#/id-#g' "$f"
done
scripts=$(grep -o '<script src="[^"]*" defer></script>' "$web/index.html" | sed 's#src="/_expo/#src="./expo/#g' | tr -d '\n')
reset=$(sed -n '/<style id="expo-reset">/,/<\/style>/p' "$web/index.html")
cat > app.html <<H
<!DOCTYPE html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>WardRobe</title>
$reset
<script>
// The app reads its first screen from the address, so start it at "/" while files keep loading from here.
{ const b = document.createElement('base'); b.href = new URL('.', location.href).href; document.head.append(b);
  const eyes = document.createElement('script'); eyes.type = 'module'; eyes.src = b.href + 'eyes/eyes.js'; document.head.append(eyes);
  try { history.replaceState(null, '', '/'); } catch (e) {} }
</script>
</head><body><div id="root"></div>$scripts</body></html>
H
cp "$here/index.html" index.html
cp "$here/../assets/icon.png" icon.png
rm -rf "$web"
du -sh .
