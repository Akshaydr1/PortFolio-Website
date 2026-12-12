"""
Generate a hashed admin password for the portfolio's /admin panel.

Run it, type the password you want (it won't show on screen), and copy the
line it prints. Then set that line as the ADMIN_PASSWORD_HASH environment
variable on your hosting dashboard. The real password is never stored — only
this hash, which the login checks against.

    python tools/hash_password.py
"""
import getpass

from werkzeug.security import generate_password_hash


def main():
    pw = getpass.getpass("New admin password: ")
    if not pw:
        print("Nothing entered — aborted.")
        return
    confirm = getpass.getpass("Type it again: ")
    if pw != confirm:
        print("The two entries didn't match — try again.")
        return

    # pbkdf2:sha256 is supported everywhere (no scrypt dependency).
    hashed = generate_password_hash(pw, method="pbkdf2:sha256")
    print("\nSet this as the ADMIN_PASSWORD_HASH environment variable:\n")
    print(hashed)
    print()


if __name__ == "__main__":
    main()
