"""
Akshay Jargad — AI Filmmaker portfolio.
Flask app factory. No database: all content is loaded once from data/*.json.
"""
import json
import os
import re
import datetime
from functools import wraps
from pathlib import Path

# Load local secrets from a .env file (if present) BEFORE importing anything
# that reads the environment at import time (e.g. the Cloudinary SDK). The
# .env file is gitignored — real secrets never get committed.
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

from flask import (
    Flask, render_template, request, redirect, url_for,
    flash, abort, Response, session,
)
from werkzeug.security import check_password_hash

import admin_store

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _load(name):
    with open(DATA_DIR / name, encoding="utf-8") as fh:
        return json.load(fh)


def create_app():
    app = Flask(__name__)
    app.config.from_object("config.Config")

    # --- content, loaded once at startup -------------------------------
    DATA = {
        "films": _load("films.json"),
        "festivals": _load("festivals.json"),
        "timeline": _load("timeline.json"),
        "site": _load("site.json"),
    }
    films_by_slug = {f["slug"]: f for f in DATA["films"]}

    # --- helpers -------------------------------------------------------
    def active_festival():
        """Return the active festival key (query override wins), else None."""
        override = request.args.get("festival")
        if override is not None:
            return override if override in DATA["festivals"] else None
        today = datetime.date.today().isoformat()
        for key, fest in DATA["festivals"].items():
            if not isinstance(fest, dict):
                continue
            for rng in fest.get("ranges", []):
                if len(rng) == 2 and rng[0] <= today <= rng[1]:
                    return key
        return None

    def media_available(path):
        if not path:
            return False
        if path.startswith(("http://", "https://")):
            return True
        return (BASE_DIR / "static" / path).is_file()

    def video_exists(film):
        """True when the film has a remote source or a local video file."""
        return media_available((film.get("video") or {}).get("mp4"))

    def watchable_films():
        return [film for film in DATA["films"]
                if not film.get("coming_soon") and video_exists(film)]

    @app.context_processor
    def _inject():
        return {
            "site": DATA["site"],
            "festivals": DATA["festivals"],
            "active_festival": active_festival(),
            "current_year": datetime.date.today().year,
            "video_exists": video_exists,
            "all_films": watchable_films(),
            "web3forms_key": app.config.get("WEB3FORMS_ACCESS_KEY", ""),
        }

    # Cache-busting: append the file's mtime as ?v=... to every static URL,
    # so the browser always re-fetches an asset after it changes (no more
    # stale CSS/JS requiring a hard refresh). Overrides url_for in templates.
    _static_v_cache = {}

    def dated_url_for(endpoint, **values):
        if endpoint == "static":
            filename = values.get("filename")
            if filename:
                try:
                    full = os.path.join(app.static_folder, filename)
                    mtime = os.stat(full).st_mtime
                    cached = _static_v_cache.get(filename)
                    if not cached or cached[0] != mtime:
                        cached = (mtime, str(int(mtime)))
                        _static_v_cache[filename] = cached
                    values["v"] = cached[1]
                except OSError:
                    pass
        return url_for(endpoint, **values)

    def media(path):
        """Resolve a media value: a full URL is returned as-is (Cloudinary);
        a relative path is served from static/ (with cache-busting)."""
        if not path:
            return ""
        if path.startswith("http://") or path.startswith("https://"):
            return path
        return dated_url_for("static", filename=path)

    @app.context_processor
    def _override_url_for():
        return {"url_for": dated_url_for, "media": media}

    # --- routes --------------------------------------------------------
    @app.route("/healthz")
    def healthz():
        # Lightweight liveness check for uptime monitors (keeps the host
        # awake on free tiers without rendering a full page).
        return "OK", 200, {"Content-Type": "text/plain; charset=utf-8"}

    @app.route("/")
    def index():
        ready = watchable_films()
        hero_pool = [film for film in ready if film.get("hero") and film.get("thumbnail")]
        hero = next((film for film in hero_pool if film["slug"] == "after-her"),
                    next(iter(hero_pool), None))
        commission = next((film for film in ready if film["category"] == "commissioned"), None)
        brand_film = next((film for film in ready if film["category"] == "brand"), None)
        reel_films = [film for film in ready if film not in (hero, commission, brand_film)]
        reel_previews = {
            film["slug"]: film["preview"] if media_available(film.get("preview")) else film["video"]["mp4"]
            for film in reel_films
        }
        return render_template("index.html", hero=hero, commission=commission, brand_film=brand_film,
                               reel_films=reel_films, reel_previews=reel_previews)

    @app.route("/work")
    def work():
        ready = watchable_films()
        return render_template("work.html", films=ready,
                               available_categories={film["category"] for film in ready})

    @app.route("/work/<slug>")
    def film(slug):
        film = films_by_slug.get(slug)
        if film is None:
            abort(404)
        ready = watchable_films()
        next_film = None
        if len(ready) > 1 and film in ready:
            next_film = ready[(ready.index(film) + 1) % len(ready)]
        return render_template("film.html", film=film, next_film=next_film)

    @app.route("/story")
    def story():
        return render_template(
            "story.html",
            timeline=DATA["timeline"], festivals=DATA["festivals"],
        )

    @app.route("/process")
    def process():
        return render_template("process.html")

    @app.route("/contact", methods=["GET", "POST"])
    def contact():
        if request.method == "POST":
            # Honeypot: real users never fill this hidden field.
            if request.form.get("company_url"):
                flash("Thanks — your message is on its way.", "success")
                return redirect(url_for("contact"))

            form = request.form
            errors = {}
            name = form.get("name", "").strip()
            email = form.get("email", "").strip()
            message = form.get("message", "").strip()

            if not name:
                errors["name"] = "Please add your name."
            if not EMAIL_RE.match(email):
                errors["email"] = "Please add a valid email address."
            if len(message) < 10:
                errors["message"] = "Tell me a little about the project."

            if errors:
                return render_template(
                    "contact.html", errors=errors, form=form), 400

            entry = {
                "at": datetime.datetime.now().isoformat(timespec="seconds"),
                "name": name,
                "email": email,
                "company": form.get("company", "").strip(),
                "project_type": form.get("project_type", "").strip(),
                "budget": form.get("budget", "").strip(),
                "message": message,
            }
            # Store messages locally when the external form provider is not configured.
            try:
                with open(BASE_DIR / app.config["CONTACT_LOG"],
                          "a", encoding="utf-8") as fh:
                    fh.write(json.dumps(entry, ensure_ascii=False) + "\n")
            except OSError:
                app.logger.exception("Could not save a contact enquiry")
                flash("Your message couldn't be saved. Please email me directly.", "error")
                return render_template("contact.html", errors={}, form=form), 503

            flash("Thanks — your message has been saved.", "success")
            return redirect(url_for("contact"))

        return render_template("contact.html", errors={}, form={})

    @app.route("/robots.txt")
    def robots():
        body = "User-agent: *\nAllow: /\nSitemap: {}sitemap.xml\n".format(
            request.url_root)
        return Response(body, mimetype="text/plain")

    @app.route("/sitemap.xml")
    def sitemap():
        urls = [url_for("index", _external=True),
                url_for("work", _external=True),
                url_for("story", _external=True),
                url_for("process", _external=True),
                url_for("contact", _external=True)]
        urls += [url_for("film", slug=f["slug"], _external=True)
                 for f in watchable_films()]
        items = "".join("<url><loc>{}</loc></url>".format(u) for u in urls)
        xml = ('<?xml version="1.0" encoding="UTF-8"?>'
               '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
               + items + "</urlset>")
        return Response(xml, mimetype="application/xml")

    # --- admin: content editor (/admin) --------------------------------
    STATIC_DIR = BASE_DIR / "static"

    def rebuild_index():
        films_by_slug.clear()
        films_by_slug.update({f["slug"]: f for f in DATA["films"]})

    def _password_ok(candidate):
        """Check a typed password. Prefer the hashed env var; fall back to
        the dev plaintext only when no hash is configured."""
        pw_hash = app.config.get("ADMIN_PASSWORD_HASH")
        if pw_hash:
            try:
                return check_password_hash(pw_hash, candidate)
            except ValueError:
                return False  # malformed hash in the env var
        return candidate == app.config["ADMIN_PASSWORD"]

    def login_required(view):
        @wraps(view)
        def wrapped(*args, **kwargs):
            if not session.get("admin"):
                return redirect(url_for("admin_login", next=request.path))
            return view(*args, **kwargs)
        return wrapped

    @app.route("/admin/login", methods=["GET", "POST"])
    def admin_login():
        if session.get("admin"):
            return redirect(url_for("admin_dashboard"))
        if request.method == "POST":
            if _password_ok(request.form.get("password", "")):
                session["admin"] = True
                session.permanent = True
                return redirect(url_for("admin_dashboard"))
            flash("That password isn't right.", "error")
        return render_template("admin/login.html")

    @app.route("/admin/logout")
    def admin_logout():
        session.pop("admin", None)
        return redirect(url_for("admin_login"))

    @app.route("/admin")
    @login_required
    def admin_dashboard():
        return render_template("admin/dashboard.html", films=DATA["films"])

    @app.route("/admin/new", methods=["GET", "POST"])
    @login_required
    def admin_new():
        if request.method == "POST":
            try:
                film = admin_store.save_film(
                    request.form, request.files, DATA["films"],
                    STATIC_DIR, DATA_DIR)
                rebuild_index()
                flash("Added “{}”.".format(film["title"]), "success")
                return redirect(url_for("admin_dashboard"))
            except ValueError as exc:
                flash(str(exc), "error")
        return render_template("admin/form.html", film=None, mode="new")

    @app.route("/admin/edit/<slug>", methods=["GET", "POST"])
    @login_required
    def admin_edit(slug):
        film = films_by_slug.get(slug)
        if film is None:
            abort(404)
        if request.method == "POST":
            try:
                admin_store.save_film(
                    request.form, request.files, DATA["films"],
                    STATIC_DIR, DATA_DIR, edit_slug=slug)
                rebuild_index()
                flash("Saved your changes.", "success")
                return redirect(url_for("admin_dashboard"))
            except ValueError as exc:
                flash(str(exc), "error")
        return render_template("admin/form.html", film=film, mode="edit")

    @app.route("/admin/delete/<slug>", methods=["POST"])
    @login_required
    def admin_delete(slug):
        try:
            admin_store.delete_film(slug, DATA["films"], STATIC_DIR, DATA_DIR)
            rebuild_index()
            flash("Deleted.", "success")
        except ValueError as exc:
            flash(str(exc), "error")
        return redirect(url_for("admin_dashboard"))

    @app.errorhandler(413)
    def too_large(_):
        flash("That file is too large. Please compress the video first "
              "(under {} MB).".format(app.config["MAX_CONTENT_LENGTH"]
                                      // (1024 * 1024)), "error")
        return redirect(url_for("admin_new"))

    @app.errorhandler(404)
    def not_found(_):
        return render_template("404.html"), 404

    # Security headers on every response.
    CSP = (
        "default-src 'self'; "
        "script-src 'self' 'unsafe-inline'; "
        "style-src 'self' 'unsafe-inline'; "
        "img-src 'self' data: blob: https://res.cloudinary.com; "
        "media-src 'self' blob: https://res.cloudinary.com; "
        "font-src 'self'; "
        "connect-src 'self' https://api.web3forms.com https://res.cloudinary.com; "
        "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; "
        "form-action 'self' https://api.web3forms.com"
    )

    @app.after_request
    def _security_headers(resp):
        resp.headers.setdefault("X-Content-Type-Options", "nosniff")
        resp.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
        resp.headers.setdefault(
            "Referrer-Policy", "strict-origin-when-cross-origin")
        resp.headers.setdefault("Content-Security-Policy", CSP)
        return resp

    return app


app = create_app()

if __name__ == "__main__":
    # Debug is OFF unless explicitly enabled (FLASK_DEBUG=1). Never enable it
    # in production — the debugger allows remote code execution.
    app.run(debug=os.environ.get("FLASK_DEBUG") == "1")
