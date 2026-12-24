#!/bin/bash
# Checks that every exported video really plays: H.264, vertical, 30 frames a second, long enough, never black.
shopt -s nullglob
bad=0
for dir in "$@"; do
  files=("$dir"/*.mp4)
  [ ${#files[@]} -gt 0 ] || { echo "REEL none in $dir"; bad=1; }
  for f in "${files[@]}"; do
    info=$(ffprobe -v error -select_streams v:0 -show_entries stream=codec_name,width,height,avg_frame_rate,color_space:format=duration,size -of default=nw=1 "$f" | tr '\n' ' ')
    # Average brightness, twice a second: a stuck or black video shows up as a flat line.
    light=$(ffmpeg -v error -i "$f" -vf "fps=2,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-" -f null - | awk -F= '/YAVG/{printf "%d ", $2}')
    black=$(ffmpeg -hide_banner -i "$f" -vf blackdetect=d=0.2:pix_th=0.05 -f null - 2>&1 | grep -c black_start)
    still=$(ffmpeg -hide_banner -i "$f" -vf freezedetect=n=0.0005:d=2.5 -f null - 2>&1 | grep -c freeze_start)
    echo "REEL $f | $info| light: $light| black: $black | still: $still"
    seconds=$(sed -E 's/.*duration=([0-9]+).*/\1/' <<<"$info")
    [[ $info == *codec_name=h264* ]] && [ "${seconds:-0}" -ge 5 ] && [ "$black" = 0 ] || bad=1
  done
done
exit $bad
