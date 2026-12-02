"""Product access: only approved waitlist members (and admins) may use the product.

The web app hides product pages from people who are signed in but not yet
approved, but a page guard in the browser is not a security boundary: anyone
with a session token can call the API directly. ``require_product_access`` is
the server-side check, applied to every product router in ``main.py``.

Rules:
  * the caller must be authenticated (``get_current_user``), and
  * their email must be in ``ADMIN_EMAILS``, or
  * their waitlist entry must have ``access_approved = True``.

Not gated (they must work before approval): auth, waitlist, health, and the
public OAuth start/callback routes.
"""

from fastapi import Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.config import settings
from app.dependencies.auth import get_current_user
from app.dependencies.db import get_db
from app.models.user import User
from app.models.waitlist import WaitlistEntry

PRODUCT_ACCESS_DENIED = (
    "Product access opens when your waitlist seat is approved. "
    "You can check your status on the waitlist page."
)


def admin_emails() -> set[str]:
    return {email.strip().lower() for email in settings.ADMIN_EMAILS.split(",") if email.strip()}


def is_admin(user: User) -> bool:
    return (user.email or "").strip().lower() in admin_emails()


def has_product_access(db: Session, user: User) -> bool:
    if is_admin(user):
        return True
    email = (user.email or "").strip().lower()
    if not email:
        return False
    entry = db.query(WaitlistEntry).filter(WaitlistEntry.email == email).first()
    return bool(entry is not None and entry.access_approved)


def require_product_access(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> User:
    if not has_product_access(db, current_user):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=PRODUCT_ACCESS_DENIED)
    return current_user
