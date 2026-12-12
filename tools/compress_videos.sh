#!/usr/bin/env bash
# ------------------------------------------------------------------
# Compress the source films into web-ready assets for the portfolio.
# Requires ffmpeg on PATH.
#
#   bash tools/compress_videos.sh [SOURCE_DIR]
#
# SOURCE_DIR defaults to ".." (the folder that holds the originals,
# i.e. D:\Akshay Website). Outputs land in static/videos, static/
# videos/previews and static/posters. Run from the project root.
# ------------------------------------------------------------------
set -euo pipefail

SRC="${1:-..}"
OUT_V="static/videos"
OUT_P="static/videos/previews"
OUT_POST="static/posters"
POSTER_TS="00:00:03"            # frame grabbed for the poster

mkdir -p "$OUT_V" "$OUT_P" "$OUT_POST"

command -v ffmpeg >/dev/null 2>&1 || { echo "ffmpeg not found on PATH."; exit 1; }

# original filename -> slug (see brief §10)
declare -A MAP=(
  ["Teaser for Mahesh Manjrekar.mp4"]="devakinandan"
  ["After her.mp4"]="after-her"
  ["THE BOX_V02 movie.mp4"]="the-box"
  ["LITTLE BOY.mp4"]="little-boy"
  ["hope_.mp4"]="hope"
  ["Sequence 01_8 (online-video-cutter.com).mp4"]="monet"
  ["James wan style.mov"]="james-wan-style"    # ProRes — ffmpeg transcodes it
)

for name in "${!MAP[@]}"; do
  slug="${MAP[$name]}"
  in="$SRC/$name"
  if [ ! -f "$in" ]; then echo "skip (missing): $name"; continue; fi
  echo "== $slug =="

  # Web MP4 (H.264, max 1080p; 4K Devakinandan is downscaled here)
  ffmpeg -y -i "$in" -vf "scale='min(1920,iw)':-2" \
    -c:v libx264 -crf 23 -preset slow -pix_fmt yuv420p -movflags +faststart \
    -c:a aac -b:a 128k "$OUT_V/$slug.mp4"

  # WebM (VP9 + Opus)
  ffmpeg -y -i "$in" -vf "scale='min(1920,iw)':-2" \
    -c:v libvpx-vp9 -crf 34 -b:v 0 -row-mt 1 \
    -c:a libopus -b:a 128k "$OUT_V/$slug.webm"

  # 6-second muted preview for card hover (720p, no audio)
  ffmpeg -y -i "$in" -t 6 -an -vf "scale='min(1280,iw)':-2" \
    -c:v libx264 -crf 26 -preset slow -pix_fmt yuv420p -movflags +faststart \
    "$OUT_P/$slug-6s.mp4"

  # Poster
  ffmpeg -y -ss "$POSTER_TS" -i "$in" -frames:v 1 \
    -vf "scale='min(1600,iw)':-2" -q:v 3 "$OUT_POST/$slug.jpg"
done

echo
echo "Done. Keep the 4K original of Devakinandan OUT of the repo."
echo "Each film now has videos/<slug>.mp4 (+ .webm), a previews/<slug>-6s.mp4"
echo "and posters/<slug>.jpg. The film pages pick these up automatically."
