# tools/

## compress_videos.sh

Turns the source films into the web assets the site serves. **Requires `ffmpeg`.**

```bash
# from the project root (akshay-portfolio/)
bash tools/compress_videos.sh            # reads originals from ..  (D:\Akshay Website)
bash tools/compress_videos.sh /path/to/sources
```

For each source it writes:

| Output | What |
|---|---|
| `static/videos/<slug>.mp4` | H.264, max 1080p, CRF 23, faststart, AAC 128k |
| `static/videos/<slug>.webm` | VP9 + Opus |
| `static/videos/previews/<slug>-6s.mp4` | 6-second muted 720p hover preview |
| `static/posters/<slug>.jpg` | poster frame (from ~00:00:03) |

The `James wan style.mov` ProRes file is transcoded to H.264 automatically, and the
4K Devakinandan teaser is downscaled to 1080p (keep its 4K original out of the repo).

Once a film's `.mp4` exists under `static/videos/`, the film page swaps its
"Film coming soon" poster for the real player, and card hover previews activate —
no code change needed.

### Installing ffmpeg (Windows)

```powershell
winget install Gyan.FFmpeg
```

## Production note

For production these videos should move to a streaming host (HLS via **Cloudflare
Stream**, **Mux**, or **Bunny**) rather than being served as static MP4s from Flask.
Point the `<video>` sources at the stream URLs and keep the posters local.
