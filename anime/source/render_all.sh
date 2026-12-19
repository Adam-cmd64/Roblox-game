#!/bin/bash
# Rendu complet : images en 4 morceaux parallèles + audio -> anime.mp4
set -e
cd "$(dirname "$0")"
TOTAL=$(python3 -c "import json,math;t=json.load(open('build/timeline.json'));print(math.ceil(t['duration']*t['fps']))")
P=4; STEP=$(( (TOTAL + P - 1) / P ))
rm -f build/seg/part*.mp4 build/seg/list.txt
for i in $(seq 0 $((P-1))); do
  A=$((i*STEP)); B=$(( (i+1)*STEP )); [ $B -gt $TOTAL ] && B=$TOTAL
  node render/main.js $A $B build/seg/part$i.mp4 &
  echo "file 'part$i.mp4'" >> build/seg/list.txt
done
wait
ffmpeg -y -loglevel error -f concat -safe 0 -i build/seg/list.txt -i build/audio.wav -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart build/anime.mp4
ls -la build/anime.mp4
