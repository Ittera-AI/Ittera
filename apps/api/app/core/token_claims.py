"""Issuance and exact validation for backend-signed token classes."""

from dataclasses import dataclass
from datetime import datetime
from enum import Enum
from typing import Any

from jose import JWTError, jwt

from app.config import settings

ACCESS_TOKEN_AUDIENCE = "ittera-api"
ACCESS_TOKEN_TYPE = "access"
LOGIN_STATE_AUDIENCE = "ittera-oauth-login"
LOGIN_STATE_TYPE = "oauth-login-state"
CONNECT_STATE_AUDIENCE = "ittera-oauth-connect"
CONNECT_STATE_TYPE = "oauth-connect-state"


class LocalAccessTokenStatus(str, Enum):
    VALID = "valid"
    SIGNED_LOCAL_INVALID = "signed-local-invalid"
    NOT_SIGNED_LOCAL = "not-signed-local"


@dataclass(frozen=True)
class LocalAccessTokenInspection:
    status: LocalAccessTokenStatus
    payload: dict[str, Any] | None = None


def _encode(payload: dict[str, Any]) -> str:
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def _decode_signed(token: str, *, verify_exp: bool = True) -> dict[str, Any]:
    return jwt.decode(
        token,
        settings.SECRET_KEY,
        algorithms=[settings.ALGORITHM],
        options={"verify_aud": False, "verify_exp": verify_exp},
    )


def _non_empty_string(value: object) -> bool:
    return isinstance(value, str) and bool(value.strip())


def issue_access_token(user_id: str, expires_at: datetime) -> str:
    if not _non_empty_string(user_id):
        raise ValueError("Access-token subject must be a non-empty string")
    now = datetime.now(expires_at.tzinfo)
    return _encode(
        {
            "sub": user_id,
            "aud": ACCESS_TOKEN_AUDIENCE,
            "typ": ACCESS_TOKEN_TYPE,
            "iat": now,
            "exp": expires_at,
        }
    )


def issue_login_state(purpose: str, nonce: str, expires_at: datetime) -> str:
    if not _non_empty_string(purpose) or not _non_empty_string(nonce):
        raise ValueError("Login state requires non-empty purpose and nonce")
    now = datetime.now(expires_at.tzinfo)
    return _encode(
        {
            "aud": LOGIN_STATE_AUDIENCE,
            "typ": LOGIN_STATE_TYPE,
            "purpose": purpose,
            "nonce": nonce,
            "iat": now,
            "exp": expires_at,
        }
    )


def issue_connect_state(
    user_id: str,
    platform: str,
    expires_at: datetime,
    extra: dict[str, Any] | None = None,
) -> str:
    if not _non_empty_string(user_id) or not _non_empty_string(platform):
        raise ValueError("Connect state requires non-empty subject and platform")
    now = datetime.now(expires_at.tzinfo)
    return _encode(
        {
            **(extra or {}),
            "sub": user_id,
            "aud": CONNECT_STATE_AUDIENCE,
            "typ": CONNECT_STATE_TYPE,
            "platform": platform,
            "iat": now,
            "exp": expires_at,
        }
    )


def inspect_local_access_token(token: str) -> LocalAccessTokenInspection:
    try:
        payload = _decode_signed(token)
    except JWTError:
        try:
            _decode_signed(token, verify_exp=False)
        except JWTError:
            return LocalAccessTokenInspection(LocalAccessTokenStatus.NOT_SIGNED_LOCAL)
        return LocalAccessTokenInspection(LocalAccessTokenStatus.SIGNED_LOCAL_INVALID)

    if (
        payload.get("aud") != ACCESS_TOKEN_AUDIENCE
        or payload.get("typ") != ACCESS_TOKEN_TYPE
        or not _non_empty_string(payload.get("sub"))
    ):
        return LocalAccessTokenInspection(LocalAccessTokenStatus.SIGNED_LOCAL_INVALID)
    return LocalAccessTokenInspection(LocalAccessTokenStatus.VALID, payload)


def decode_login_state(token: str, expected_purpose: str) -> dict[str, Any] | None:
    try:
        payload = _decode_signed(token)
    except JWTError:
        return None
    if (
        payload.get("aud") != LOGIN_STATE_AUDIENCE
        or payload.get("typ") != LOGIN_STATE_TYPE
        or payload.get("purpose") != expected_purpose
        or not _non_empty_string(payload.get("nonce"))
        or "sub" in payload
    ):
        return None
    return payload


def decode_connect_state(
    token: str, expected_platform: str
) -> dict[str, Any] | None:
    try:
        payload = _decode_signed(token)
    except JWTError:
        return None
    if (
        payload.get("aud") != CONNECT_STATE_AUDIENCE
        or payload.get("typ") != CONNECT_STATE_TYPE
        or payload.get("platform") != expected_platform
        or not _non_empty_string(payload.get("sub"))
    ):
        return None
    return payload
