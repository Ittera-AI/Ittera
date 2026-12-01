"""Pure canonical Content rules with no framework or persistence dependency."""

from dataclasses import dataclass
from typing import Literal

from twitter_text import parse_tweet


Channel = Literal["x", "linkedin"]
MAX_BODY_CHARACTERS = 10_000
CHANNEL_LIMITS: dict[Channel, int] = {"x": 280, "linkedin": 3_000}
RENDERER_VERSIONS: dict[Channel, str] = {
    "x": "x-weighted-text.v2",
    "linkedin": "linkedin-plain-text.v1",
}


class ContentDomainError(ValueError):
    """Base class for expected canonical Content validation errors."""


class InvalidContentBody(ContentDomainError):
    """Raised when a canonical body cannot be normalized and stored."""


class RenderingComputationError(RuntimeError):
    """Raised when a channel renderer cannot produce a trustworthy result."""


@dataclass(frozen=True)
class ChannelLimitExceeded(ContentDomainError):
    channel: Channel
    renderer_version: str
    limit: int
    actual: int

    def __str__(self) -> str:
        return f"{self.channel} rendering exceeds {self.limit} characters"


@dataclass(frozen=True)
class RenderedContent:
    channel: Channel
    renderer_version: str
    rendered_text: str
    character_count: int


def normalize_body(value: str) -> str:
    """Normalize platform newlines and Unicode edge whitespace, then validate."""
    if not isinstance(value, str):
        raise InvalidContentBody("Content body must be a string")
    normalized = value.replace("\r\n", "\n").replace("\r", "\n").strip()
    if not normalized:
        raise InvalidContentBody("Content body must not be empty")
    if len(normalized) > MAX_BODY_CHARACTERS:
        raise InvalidContentBody(
            f"Content body must contain at most {MAX_BODY_CHARACTERS} characters"
        )
    for character in normalized:
        codepoint = ord(character)
        if codepoint == 0 or (codepoint < 32 and character not in {"\t", "\n"}):
            raise InvalidContentBody("Content body contains an unsupported control character")
    return normalized


def render_body(body: str, channel: Channel) -> RenderedContent:
    """Render one normalized exact revision using fixed B2 application rules."""
    normalized = normalize_body(body)
    limit = CHANNEL_LIMITS[channel]
    version = RENDERER_VERSIONS[channel]
    if channel == "x":
        try:
            parsed = parse_tweet(normalized).asdict()
            actual = parsed["weightedLength"]
            valid = parsed["valid"]
        except Exception as exc:
            raise RenderingComputationError("X rendering calculation failed") from exc
        if not isinstance(actual, int) or isinstance(actual, bool) or actual < 1:
            raise RenderingComputationError("X rendering calculation failed")
        if actual > limit:
            raise ChannelLimitExceeded(channel, version, limit, actual)
        if valid is not True:
            raise RenderingComputationError("X rendering calculation failed")
    else:
        actual = len(normalized)
        if actual > limit:
            raise ChannelLimitExceeded(channel, version, limit, actual)
    return RenderedContent(channel, version, normalized, actual)
