"""Configuration for the Akshay Jargad portfolio (no database)."""
import os


class Config:
    # Change SECRET_KEY in production via the environment.
    SECRET_KEY = os.environ.get("SECRET_KEY", "dev-akshay-jargad-portfolio")
    TEMPLATES_AUTO_RELOAD = True
    # Dev: don't let the browser cache JS/CSS, so edits always load.
    # For production, set this to a long max-age and version your assets.
    SEND_FILE_MAX_AGE_DEFAULT = 0
    # Where the contact form appends a local backup copy of messages.
    CONTACT_LOG = os.environ.get("CONTACT_LOG", "contact_messages.log")
    # Contact delivery: a free Web3Forms access key (from web3forms.com). The
    # form submits to Web3Forms from the browser, which emails the address
    # registered with this key. It's a public form key (lives in client HTML),
    # so a default here is fine; override per-host with WEB3FORMS_ACCESS_KEY.
    WEB3FORMS_ACCESS_KEY = os.environ.get(
        "WEB3FORMS_ACCESS_KEY", "6d97aedd-ec65-4192-9589-4b45de3da04c")

    # --- Admin panel (/admin) -----------------------------------------
    # Preferred: a HASHED password in the ADMIN_PASSWORD_HASH env var
    # (generate it with: python tools/hash_password.py). The plain password
    # is never stored anywhere — only its hash, which the login checks against.
    ADMIN_PASSWORD_HASH = os.environ.get("ADMIN_PASSWORD_HASH")
    # Dev-only fallback, used ONLY when no hash is set. Never relied on in
    # production: set ADMIN_PASSWORD_HASH there and this is ignored.
    ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "akshay")
    # Biggest upload the editor accepts (videos). 1000 MB default; override
    # per-host with the MAX_UPLOAD_MB env var. Compress before uploading.
    MAX_CONTENT_LENGTH = int(os.environ.get("MAX_UPLOAD_MB", "1000")) * 1024 * 1024

    # Session cookie hardening. Set SECURE_COOKIES=1 in production (HTTPS) so
    # the login cookie is only ever sent over https. Left off for local http.
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = "Lax"
    SESSION_COOKIE_SECURE = os.environ.get("SECURE_COOKIES", "") == "1"
