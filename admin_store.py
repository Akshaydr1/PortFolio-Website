"""
Admin content store — the write side of the (otherwise read-only) site.

The public site reads data/films.json once at startup. The admin panel uses
these helpers to add / edit / delete films: it saves the uploaded media into
static/ and rewrites films.json atomically. No database, no Git — the file on
disk is the source of truth, and the caller also updates the in-memory list so
changes show without a restart.
"""
import json
import os
import re
from pathlib import Path

from werkzeug.utils import secure_filename  # noqa: F401  (kept for future use)

import media_store

ALLOWED_VIDEO = {"mp4", "mov", "m4v", "webm"}
ALLOWED_IMAGE = {"jpg", "jpeg", "png", "webp"}
MAX_STILLS = 6

DEFAULT_PALETTE = {
    "bg": "#0B0A09", "accent": "#C8862E",
    "text": "#EDE6D8", "secondary": "#1F5A5C",
}


# --- small helpers ----------------------------------------------------

def _ext(filename):
    return filename.rsplit(".", 1)[-1].lower() if "." in (filename or "") else ""


def slugify(text):
    text = (text or "").strip().lower()
    text = re.sub(r"[^a-z0-9]+", "-", text).strip("-")
    return text or "film"


def unique_slug(base, existing):
    slug, i = base, 2
    while slug in existing:
        slug, i = f"{base}-{i}", i + 1
    return slug


def persist_films(films, data_dir):
    """Write films.json atomically (temp file + replace)."""
    path = Path(data_dir) / "films.json"
    tmp = path.with_name("films.json.tmp")
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(films, fh, ensure_ascii=False, indent=2)
    os.replace(tmp, path)


def _save_upload(storage, dest_path):
    dest_path.parent.mkdir(parents=True, exist_ok=True)
    storage.save(str(dest_path))


# --- main operations --------------------------------------------------

def save_film(form, files, films, static_dir, data_dir, edit_slug=None):
    """Create or update a film from an admin form submission.

    Returns the film dict. Mutates `films` in place and persists films.json.
    Raises ValueError on bad input (the route shows it as a flash message).
    """
    static_dir = Path(static_dir)
    title = (form.get("title") or "").strip()
    if not title:
        raise ValueError("A title is required.")

    editing = bool(edit_slug)
    other_slugs = {f["slug"] for f in films if f["slug"] != edit_slug}

    if editing:
        film = next((f for f in films if f["slug"] == edit_slug), None)
        if film is None:
            raise ValueError("That film no longer exists.")
        slug = film["slug"]
    else:
        slug = unique_slug(slugify(title), other_slugs)
        film = {}
        films.append(film)

    stills_dir = static_dir / "stills" / slug

    # Media goes to Cloudinary when it's configured (auto-compressed, CDN),
    # otherwise to local disk under static/. Either way the stored value is
    # just the path/URL the templates render.
    cloud = media_store.configured()

    # --- media: video (optional) --------------------------------------
    video = files.get("video")
    if video and video.filename:
        ext = _ext(video.filename)
        if ext not in ALLOWED_VIDEO:
            raise ValueError("Video must be .mp4, .mov or .webm.")
        film.setdefault("video", {})
        if cloud:
            film["video"]["mp4"] = media_store.upload_video(video, slug)
        else:
            rel = f"videos/{slug}.{ext}"
            _save_upload(video, static_dir / rel)
            film["video"]["mp4"] = rel

    # --- media: poster / thumbnail (optional) -------------------------
    thumb = files.get("thumbnail")
    if thumb and thumb.filename:
        ext = _ext(thumb.filename)
        if ext not in ALLOWED_IMAGE:
            raise ValueError("Thumbnail must be .jpg, .png or .webp.")
        if cloud:
            film["thumbnail"] = media_store.upload_image(thumb, slug, "thumb")
        else:
            rel = f"stills/{slug}/thumb.{ext}"
            _save_upload(thumb, static_dir / rel)
            film["thumbnail"] = rel

    # --- media: extra stills (optional, multiple) ---------------------
    stills = [s for s in files.getlist("stills") if s and s.filename]
    if stills:
        saved = []
        for i, s in enumerate(stills[:MAX_STILLS], start=1):
            ext = _ext(s.filename)
            if ext not in ALLOWED_IMAGE:
                raise ValueError("Stills must be .jpg, .png or .webp.")
            if cloud:
                saved.append(media_store.upload_image(s, slug, f"{i:02d}"))
            else:
                rel = f"stills/{slug}/{i:02d}.{ext}"
                _save_upload(s, static_dir / rel)
                saved.append(rel)
        film["stills"] = saved

    # --- scalar fields ------------------------------------------------
    category = (form.get("category") or "short").strip()
    year_raw = (form.get("year") or "").strip()
    try:
        year = int(year_raw) if year_raw else None
    except ValueError:
        raise ValueError("Year must be a number.")

    tools = [t.strip() for t in (form.get("tools") or "").split(",") if t.strip()]
    title_native = (form.get("title_native") or "").strip() or None
    client = (form.get("client") or "").strip()

    credits = [{"role": "Director", "name": "Akshay Jargad"}]
    if client:
        credits.append({"role": "For", "name": client})

    palette = dict(DEFAULT_PALETTE)
    if form.get("accent"):
        palette["accent"] = form.get("accent").strip()
    if form.get("bg"):
        palette["bg"] = form.get("bg").strip()

    # A film has a playable video if the mp4 is a remote URL or on disk.
    mp4 = (film.get("video") or {}).get("mp4")
    has_video = bool(mp4) and (
        mp4.startswith("http") or (static_dir / mp4).exists())
    coming_soon = bool(form.get("coming_soon")) or not has_video

    # Build/refresh the record. Preserve existing media paths on edit.
    film.update({
        "slug": slug,
        "title": title,
        "title_native": title_native,
        "category": category,
        "is_spec": bool(form.get("is_spec")) or category == "brand",
        "featured": bool(form.get("featured")),
        "hero": bool(form.get("hero")),
        "coming_soon": coming_soon,
        "logline": (form.get("logline") or "").strip(),
        "year": year,
        "runtime": (form.get("runtime") or "").strip(),
        "format": (form.get("format") or "").strip(),
        "tools": tools,
        "influence": (form.get("influence") or "").strip() or None,
        "palette": palette,
        "making_of": (form.get("making_of") or "").strip(),
        "credits": credits,
    })
    film.setdefault("stills", [])
    film.setdefault("thumbnail", None)
    film.setdefault("preview", None)

    # video block: keep poster pointed at the thumbnail when we have one.
    vid = film.setdefault("video", {"mp4": None})
    vid.setdefault("mp4", None)
    vid["webm"] = None
    vid["poster"] = film.get("thumbnail") or (film["stills"][0] if film["stills"] else None)

    persist_films(films, data_dir)
    return film


def delete_film(slug, films, static_dir, data_dir):
    """Remove a film and its media. Mutates `films` and persists."""
    static_dir = Path(static_dir)
    film = next((f for f in films if f["slug"] == slug), None)
    if film is None:
        raise ValueError("That film no longer exists.")

    # remove any Cloudinary-hosted assets for this film (best effort)
    if media_store.configured():
        media_store.delete_for_slug(slug)

    # delete local media files (if any)
    mp4 = (film.get("video") or {}).get("mp4")
    if mp4:
        try:
            (static_dir / mp4).unlink(missing_ok=True)
        except OSError:
            pass
    stills_dir = static_dir / "stills" / slug
    if stills_dir.is_dir():
        for p in stills_dir.iterdir():
            try:
                p.unlink()
            except OSError:
                pass
        try:
            stills_dir.rmdir()
        except OSError:
            pass

    films[:] = [f for f in films if f["slug"] != slug]
    persist_films(films, data_dir)
