"""
Cloudinary media storage (optional).

When Cloudinary credentials are in the environment, uploaded videos and images
go to Cloudinary — which compresses/optimises them automatically and serves
them from a global CDN. The stored value in films.json becomes a full https URL.

When no credentials are set (e.g. local development), `configured()` returns
False and the admin panel falls back to saving files on local disk instead, so
nothing here is required to run the site locally.

Credentials: set CLOUDINARY_URL (a single line Cloudinary gives you), or the
three discrete vars CLOUDINARY_CLOUD_NAME / CLOUDINARY_API_KEY /
CLOUDINARY_API_SECRET.
"""
import os
import subprocess
import tempfile

import cloudinary
import cloudinary.api
import cloudinary.uploader

VIDEO_FOLDER = "akshay/videos"
IMAGE_FOLDER = "akshay/stills"

_checked = False
_ready = False


def configured():
    """True when Cloudinary credentials are available (checked once)."""
    global _checked, _ready
    if _checked:
        return _ready
    _checked = True
    # The SDK auto-reads CLOUDINARY_URL on import.
    if cloudinary.config().cloud_name:
        _ready = True
    else:
        name = os.environ.get("CLOUDINARY_CLOUD_NAME")
        key = os.environ.get("CLOUDINARY_API_KEY")
        secret = os.environ.get("CLOUDINARY_API_SECRET")
        if name and key and secret:
            cloudinary.config(cloud_name=name, api_key=key,
                              api_secret=secret, secure=True)
            _ready = True
    return _ready


def _save_temp(file_storage, suffix):
    fd, path = tempfile.mkstemp(suffix=suffix)
    os.close(fd)
    file_storage.save(path)
    return path


def _optimized(url):
    """Insert automatic format + quality into a Cloudinary delivery URL."""
    marker = "/upload/"
    if marker in url and "/upload/f_auto" not in url:
        return url.replace(marker, marker + "f_auto,q_auto/")
    return url


def _compress_video(src):
    """Transcode a video to a web-ready H.264 mp4 (≤1080p) with a bundled
    ffmpeg. Returns the output path, or None if ffmpeg/compression is
    unavailable (caller then uploads the original)."""
    try:
        import imageio_ffmpeg
        exe = imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        return None
    out = src + ".web.mp4"
    cmd = [
        exe, "-y", "-hide_banner", "-loglevel", "error", "-i", src,
        "-vf", "scale='min(1920,iw)':-2:flags=lanczos",
        "-c:v", "libx264", "-crf", "24", "-preset", "veryfast",
        "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "128k",
        "-movflags", "+faststart",
        out,
    ]
    try:
        subprocess.run(cmd, check=True, timeout=1800,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except Exception:
        try:
            os.remove(out)
        except OSError:
            pass
        return None
    return out if (os.path.exists(out) and os.path.getsize(out) > 0) else None


def upload_video(file_storage, slug):
    """Compress an uploaded video to web size (so it fits Cloudinary's limits
    and loads fast), then upload it. Returns a web-ready mp4 URL."""
    raw = _save_temp(file_storage, ".src")
    web = None
    try:
        web = _compress_video(raw)
        source = web or raw  # fall back to the original if ffmpeg is missing
        res = cloudinary.uploader.upload_large(
            source, resource_type="video", public_id=slug,
            folder=VIDEO_FOLDER, overwrite=True,
        )
    finally:
        for path in (raw, web):
            if path:
                try:
                    os.remove(path)
                except OSError:
                    pass
    return res.get("secure_url", "")


def upload_image(file_storage, slug, name):
    """Upload an image; returns an auto-optimised delivery URL."""
    tmp = _save_temp(file_storage, ".img")
    try:
        res = cloudinary.uploader.upload(
            tmp, resource_type="image", public_id=name,
            folder="{}/{}".format(IMAGE_FOLDER, slug), overwrite=True,
        )
    finally:
        try:
            os.remove(tmp)
        except OSError:
            pass
    return _optimized(res.get("secure_url", ""))


def delete_for_slug(slug):
    """Best-effort removal of a film's Cloudinary assets."""
    try:
        cloudinary.api.delete_resources_by_prefix(
            "{}/{}".format(VIDEO_FOLDER, slug), resource_type="video")
        cloudinary.uploader.destroy(
            "{}/{}".format(VIDEO_FOLDER, slug), resource_type="video")
    except Exception:
        pass
    try:
        cloudinary.api.delete_resources_by_prefix(
            "{}/{}/".format(IMAGE_FOLDER, slug), resource_type="image")
    except Exception:
        pass
