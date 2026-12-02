"""Send the waitlist confirmation email to one address, to check mail setup.

Usage:
    make email-test TO=you@example.com
    python scripts/send_test_email.py you@example.com [position]

Reads the same settings as the API (.env / environment). Prints which mail
settings are present (never their values), then sends and reports the result.
Nothing is written to the database.
"""

from __future__ import annotations

import logging
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO_ROOT / "apps" / "api"))

KEYS = ("SMTP_HOST", "SMTP_PORT", "SMTP_USERNAME", "SMTP_PASSWORD", "SMTP_USE_TLS", "MAIL_FROM", "REPLY_TO_EMAIL", "FRONTEND_URL")


def main() -> int:
    if len(sys.argv) < 2 or "@" not in sys.argv[1]:
        print(__doc__)
        return 2
    to = sys.argv[1].strip()
    position = int(sys.argv[2]) if len(sys.argv) > 2 else 1

    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    from app.config import settings  # noqa: PLC0415 - after sys.path patch
    from app.services.email import mail_is_configured, send_waitlist_confirmation_email  # noqa: PLC0415

    print("Mail settings:")
    for key in KEYS:
        value = getattr(settings, key, "")
        shown = value if key in {"SMTP_HOST", "SMTP_PORT", "SMTP_USE_TLS", "FRONTEND_URL"} else ("set" if value else "missing")
        print(f"  {key:<16} {shown if shown not in ('', None) else 'missing'}")

    if not mail_is_configured():
        print("\nSMTP_HOST and MAIL_FROM must both be set. See the Email block in .env.example.")
        return 1

    print(f"\nSending the waitlist confirmation (seat #{position}) to {to} ...")
    ok = send_waitlist_confirmation_email(to, position, None)
    print("Sent. Check the inbox (and the spam folder the first time)." if ok else "Not sent; see the error above.")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
