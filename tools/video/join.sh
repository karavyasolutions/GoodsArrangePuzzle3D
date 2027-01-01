#!/usr/bin/env bash
# tools/video/join.sh <sound.wav> <out.mp4> <part.mp4>...   Joins the parts and sets the loudness YouTube uses (-14 LUFS).
set -euo pipefail
wav="$1"; out="$2"; shift 2; list="$(mktemp)"; for p in "$@"; do printf "file '%s'\n" "$(realpath "$p")"; done > "$list"; A="aformat=channel_layouts=stereo"; N="loudnorm=I=-14:TP=-1.5:LRA=9"
m="$(ffmpeg -hide_banner -i "$wav" -af "$A,$N:print_format=json" -f null - 2>&1)"; g() { grep "\"$1\"" <<<"$m" | grep -oE -- '-?[0-9]+\.[0-9]+'; }
ffmpeg -y -loglevel error -f concat -safe 0 -i "$list" -i "$wav" -af "$A,$N:measured_I=$(g input_i):measured_TP=$(g input_tp):measured_LRA=$(g input_lra):measured_thresh=$(g input_thresh):offset=$(g target_offset):linear=true,aresample=48000,$A" -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart "$out"; rm "$list"
