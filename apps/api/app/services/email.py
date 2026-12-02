import logging
import smtplib
from email.message import EmailMessage
from email.utils import formatdate, make_msgid, parseaddr
from html import escape

from app.config import settings

logger = logging.getLogger(__name__)

# Ports where the SMTP server expects TLS from the first byte (no STARTTLS).
_IMPLICIT_TLS_PORTS = {465, 2465}


def mail_is_configured() -> bool:
    """True when an SMTP host and a From address are set; senders no-op otherwise."""
    return all([settings.SMTP_HOST, settings.MAIL_FROM])


# Kept for existing callers.
_mail_is_configured = mail_is_configured


def _mask(email: str) -> str:
    """j***@example.com - keeps logs useful without storing the full address."""
    local, _, domain = email.partition("@")
    return f"{local[:1]}***@{domain}" if domain else "***"


def _sender_address() -> str:
    return parseaddr(settings.MAIL_FROM)[1]


def _contact_address() -> str:
    """Where replies and unsubscribe requests go."""
    return parseaddr(settings.REPLY_TO_EMAIL)[1] or _sender_address()


def _site_url() -> str:
    return settings.FRONTEND_URL.rstrip("/")


def _new_message(subject: str, to: str) -> EmailMessage:
    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = settings.MAIL_FROM
    message["To"] = to
    message["Date"] = formatdate(localtime=True)
    domain = _sender_address().partition("@")[2] or None
    message["Message-ID"] = make_msgid(domain=domain)
    if settings.REPLY_TO_EMAIL:
        message["Reply-To"] = settings.REPLY_TO_EMAIL
    return message


def _deliver(message: EmailMessage, *, raise_errors: bool = False) -> bool:
    """Send through the configured SMTP server. Returns True when the server accepted it.

    Port 465/2465 uses implicit TLS; any other port upgrades with STARTTLS when
    SMTP_USE_TLS is on. Failures are logged (address masked) and swallowed unless
    ``raise_errors`` is set, so a mail outage never breaks the request that sent it.
    """
    try:
        if settings.SMTP_PORT in _IMPLICIT_TLS_PORTS:
            server = smtplib.SMTP_SSL(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15)
        else:
            server = smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15)
        with server:
            if settings.SMTP_PORT not in _IMPLICIT_TLS_PORTS and settings.SMTP_USE_TLS:
                server.starttls()
            if settings.SMTP_USERNAME:
                # Gmail shows app passwords in groups of four; spaces are not part of it.
                server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD.replace(" ", ""))
            server.send_message(message)
        return True
    except Exception:
        logger.exception("Failed to send %r to %s", message["Subject"], _mask(str(message["To"])))
        if raise_errors:
            raise
        return False


def _first_name(name: str | None, email: str) -> str:
    if name:
        return name.strip().split()[0]
    local = email.split("@")[0].replace(".", " ").replace("_", " ").split()
    return local[0].capitalize() if local else "there"


def _waitlist_email_copy(position: int) -> dict[str, str]:
    inside = position <= settings.WAITLIST_TOTAL_SEATS
    return {
        "subject": "You're in - Ittera beta waitlist confirmed" if inside else "You're on the Ittera waitlist",
        "headline": "You're in." if inside else "You're on the list.",
        "position": f"#{position}",
        "position_label": f"Seat {position} of {settings.WAITLIST_TOTAL_SEATS}" if inside else "Your place in line",
        "summary": (
            f"You're one of the first {settings.WAITLIST_TOTAL_SEATS} people on the Ittera waitlist, "
            "so you're in the first group we invite when the beta opens."
        ) if inside else (
            f"The first {settings.WAITLIST_TOTAL_SEATS} seats get the earliest beta access. "
            "We'll keep working through the list as capacity opens up."
        ),
    }


def build_waitlist_confirmation_email(email: str, position: int, name: str | None = None) -> EmailMessage:
    """The confirmation a new waitlist member receives. Same palette as the site:
    cool paper, blue-black ink, one signal orange; square corners, no images."""
    first = _first_name(name, email)
    c = _waitlist_email_copy(position)
    site = _site_url()
    contact = _contact_address()
    unsubscribe = f"mailto:{contact}?subject=Unsubscribe"

    text_body = (
        f"Hey {first},\n\n"
        f"{c['headline']} {c['position_label']}.\n\n"
        f"{c['summary']}\n\n"
        "What happens next\n"
        "1. Create your Ittera account with this email. It links to your seat automatically.\n"
        "2. We'll email you when your beta access opens. Nothing to do until then.\n"
        "3. You'll test the product first and vote on what we build next.\n\n"
        f"{site}\n\n"
        "- The Ittera team\n\n"
        "---\n"
        f"You're getting this because {email} joined the Ittera waitlist. "
        f"One email now, one when beta opens. To unsubscribe, reply with \"unsubscribe\" or write to {contact}.\n"
    )

    mono = "'SFMono-Regular',Menlo,Consolas,'Courier New',monospace"
    sans = "'Helvetica Neue',Helvetica,Arial,sans-serif"
    narrow = "'Arial Narrow','Helvetica Neue',Arial,sans-serif"
    steps = [
        "Create your Ittera account with this email. It links to your seat automatically.",
        "We'll email you when your beta access opens. Nothing to do until then.",
        "You'll test the product first and vote on what we build next.",
    ]
    step_rows = "".join(
        f"""<tr>
          <td valign="top" width="34" style="padding:14px 0;border-top:1px solid #DDE2E8;font-family:{mono};font-size:11px;color:#BA4300;">0{i + 1}</td>
          <td style="padding:14px 0;border-top:1px solid #DDE2E8;font-family:{sans};font-size:14px;line-height:1.6;color:#3A3F47;">{escape(step)}</td>
        </tr>"""
        for i, step in enumerate(steps)
    )

    html_body = f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <meta name="x-apple-disable-message-reformatting"/>
  <meta name="color-scheme" content="light"/>
  <title>{escape(c["subject"])}</title>
  <style>
    @media only screen and (max-width:600px) {{
      .pad {{ padding:24px 16px !important; }}
      .card {{ padding:28px 20px !important; }}
      .headline {{ font-size:40px !important; }}
      .seat {{ font-size:56px !important; }}
      .cta a {{ display:block !important; text-align:center !important; }}
    }}
  </style>
</head>
<body style="margin:0;padding:0;background:#F4F6F8;-webkit-font-smoothing:antialiased;">
<div style="display:none;max-height:0;overflow:hidden;">{escape(c["position_label"])}. {escape(c["summary"])}</div>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#F4F6F8;">
<tr><td align="center" class="pad" style="padding:40px 16px;">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:560px;">
    <tr>
      <td style="padding:0 0 16px;font-family:{narrow};font-size:22px;font-weight:800;letter-spacing:-0.02em;text-transform:uppercase;color:#111419;">
        &#10022; Ittera
      </td>
    </tr>
    <tr>
      <td class="card" style="background:#FFFFFF;border:1px solid #DDE2E8;padding:36px 32px;">
        <div style="font-family:{mono};font-size:11px;letter-spacing:0;text-transform:uppercase;color:#BA4300;">[Waitlist] Confirmed</div>
        <h1 class="headline" style="margin:14px 0 0;font-family:{narrow};font-size:48px;line-height:0.95;font-weight:800;letter-spacing:-0.02em;text-transform:uppercase;color:#111419;">
          Hey {escape(first)}.<br/>{escape(c["headline"])}
        </h1>
        <p style="margin:18px 0 0;font-family:{sans};font-size:15px;line-height:1.65;color:#3A3F47;">{escape(c["summary"])}</p>

        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-top:28px;">
          <tr>
            <td style="background:#111419;padding:22px 24px;">
              <div style="font-family:{mono};font-size:11px;text-transform:uppercase;color:#A9AEB6;">{escape(c["position_label"])}</div>
              <div class="seat" style="margin-top:6px;font-family:{narrow};font-size:72px;line-height:0.9;font-weight:800;letter-spacing:-0.03em;color:#FB7111;">{escape(c["position"])}</div>
            </td>
          </tr>
        </table>

        <div style="margin-top:28px;font-family:{mono};font-size:11px;text-transform:uppercase;color:#5A6069;">What happens next</div>
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-top:8px;">
          {step_rows}
        </table>

        <table role="presentation" cellpadding="0" cellspacing="0" border="0" class="cta" style="margin-top:24px;">
          <tr>
            <td style="background:#111419;">
              <a href="{escape(site)}" style="display:inline-block;padding:14px 22px;font-family:{mono};font-size:12px;text-transform:uppercase;color:#F4F6F8;text-decoration:none;">Go to Ittera &#8594;</a>
            </td>
          </tr>
        </table>

        <p style="margin:28px 0 0;font-family:{sans};font-size:14px;line-height:1.6;color:#5A6069;">Glad to have you early.<br/>- The Ittera team</p>
      </td>
    </tr>
    <tr>
      <td style="padding:18px 4px 0;font-family:{sans};font-size:11px;line-height:1.7;color:#7A808A;">
        You're getting this because {escape(email)} joined the Ittera waitlist. One email now, one when beta opens.<br/>
        <a href="{escape(site)}" style="color:#5A6069;">{escape(site.split("://")[-1])}</a>
        &nbsp;&middot;&nbsp;
        <a href="{escape(unsubscribe)}" style="color:#5A6069;">Unsubscribe</a>
      </td>
    </tr>
  </table>
</td></tr>
</table>
</body>
</html>"""

    message = _new_message(c["subject"], email)
    message["List-Unsubscribe"] = f"<{unsubscribe}>"
    message.set_content(text_body)
    message.add_alternative(html_body, subtype="html")
    return message


def send_waitlist_confirmation_email(
    email: str,
    position: int,
    name: str | None = None,
) -> bool:
    """Send the waitlist confirmation. Returns False (and sends nothing) when mail
    isn't configured or the SMTP server refuses it; never raises."""
    if not mail_is_configured():
        logger.info("Mail is not configured (SMTP_HOST / MAIL_FROM); skipping waitlist confirmation")
        return False
    return _deliver(build_waitlist_confirmation_email(email, position, name))


def send_post_review_email(email: str, name: str | None, draft_id: str, title: str, scheduled_for: str) -> None:
    if not _mail_is_configured():
        return

    first = _first_name(name, email)
    review_url = f"{settings.FRONTEND_URL.rstrip('/')}/calendar?review={draft_id}"
    subject = "Review your scheduled Ittera post"
    text_body = (
        f"Hey {first},\n\n"
        f"Your post is scheduled for {scheduled_for} and is ready for review.\n\n"
        f"{title}\n\n"
        f"Review, edit, approve, or cancel it here:\n{review_url}\n\n"
        "If auto-posting is enabled, Ittera will publish approved posts at the scheduled time.\n"
    )
    html_body = f"""<!doctype html>
<html><body style="font-family:Arial,Helvetica,sans-serif;background:#F4EFE8;padding:24px;">
  <div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #E8E0D6;border-radius:20px;padding:28px;">
    <p style="font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:#A38A70;">Scheduled post review</p>
    <h1 style="font-family:Georgia,serif;color:#1A1614;">Hey {escape(first)}, review this before it goes live.</h1>
    <p style="color:#5F5A54;">Scheduled for {escape(scheduled_for)}.</p>
    <div style="white-space:pre-wrap;background:#F8F4EE;border-radius:14px;padding:16px;color:#2B241E;">{escape(title)}</div>
    <p><a href="{escape(review_url)}" style="display:inline-block;background:#1A1614;color:#F4EFE8;text-decoration:none;border-radius:999px;padding:12px 20px;">Open review</a></p>
  </div>
</body></html>"""
    message = _new_message(subject, email)
    message.set_content(text_body)
    message.add_alternative(html_body, subtype="html")
    _deliver(message)


def send_weekly_insight_email(
    email: str,
    name: str | None,
    platform_insights: list[dict],
) -> None:
    """
    Email a weekly learning digest summarizing what Ittera learned per platform.

    ``platform_insights`` is a list of per-platform dicts derived from the active
    ``LearnedInsight`` rows, each shaped like::

        {"platform": "linkedin", "summary": "...",
         "why_wins": ["..."], "recommendations": ["..."],
         "confidence": 0.8, "based_on_posts": 7}

    Mirrors the smtplib/EmailMessage send pattern used by the other senders and
    early-returns when mail is not configured or there is nothing to report.
    """
    if not _mail_is_configured():
        return
    if not platform_insights:
        return

    first = _first_name(name, email)
    subject = "Your weekly Ittera learning digest"

    # ── plain text ──────────────────────────────────────────────────────────
    text_sections: list[str] = []
    for pi in platform_insights:
        platform = str(pi.get("platform") or "").strip() or "your channel"
        lines = [f"{platform.upper()}"]
        summary = (pi.get("summary") or "").strip()
        if summary:
            lines.append(summary)
        wins = [str(w) for w in (pi.get("why_wins") or []) if str(w).strip()][:3]
        if wins:
            lines.append("What's working:")
            lines.extend(f"  - {w}" for w in wins)
        recs = [str(r) for r in (pi.get("recommendations") or []) if str(r).strip()][:3]
        if recs:
            lines.append("Do next:")
            lines.extend(f"  - {r}" for r in recs)
        text_sections.append("\n".join(lines))

    text_body = (
        f"Hey {first},\n\n"
        "Here's what Ittera learned about your content this week.\n\n"
        + "\n\n".join(text_sections)
        + "\n\nKeep posting - every post sharpens the next one.\n"
        "Open Ittera: https://ittera.in\n\n"
        "- The Ittera team\n"
    )

    # ── html ────────────────────────────────────────────────────────────────
    html_sections: list[str] = []
    for pi in platform_insights:
        platform = escape(str(pi.get("platform") or "").strip() or "your channel")
        summary = escape((pi.get("summary") or "").strip())
        wins = [escape(str(w)) for w in (pi.get("why_wins") or []) if str(w).strip()][:3]
        recs = [escape(str(r)) for r in (pi.get("recommendations") or []) if str(r).strip()][:3]

        win_html = ""
        if wins:
            items = "".join(f"<li style=\"margin:4px 0;\">{w}</li>" for w in wins)
            win_html = (
                "<p style=\"margin:14px 0 4px;font-size:11px;letter-spacing:.12em;"
                "text-transform:uppercase;color:#7A8B76;\">What's working</p>"
                f"<ul style=\"margin:0;padding-left:18px;color:#5F5A54;font-size:14px;line-height:1.6;\">{items}</ul>"
            )
        rec_html = ""
        if recs:
            items = "".join(f"<li style=\"margin:4px 0;\">{r}</li>" for r in recs)
            rec_html = (
                "<p style=\"margin:14px 0 4px;font-size:11px;letter-spacing:.12em;"
                "text-transform:uppercase;color:#8B6F52;\">Do next</p>"
                f"<ul style=\"margin:0;padding-left:18px;color:#5F5A54;font-size:14px;line-height:1.6;\">{items}</ul>"
            )
        summary_html = (
            f"<p style=\"margin:8px 0 0;color:#2B241E;font-size:15px;line-height:1.7;\">{summary}</p>"
            if summary
            else ""
        )
        html_sections.append(
            "<div style=\"background:#F8F4EE;border:1px solid #EDE5D8;border-radius:16px;"
            "padding:20px 22px;margin-top:16px;\">"
            f"<p style=\"margin:0;font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:#A38A70;\">{platform}</p>"
            f"{summary_html}{win_html}{rec_html}"
            "</div>"
        )

    html_body = f"""<!doctype html>
<html><body style="font-family:Arial,Helvetica,sans-serif;background:#F4EFE8;padding:24px;">
  <div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #E8E0D6;border-radius:20px;padding:28px;">
    <p style="font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:#A38A70;">Weekly learning digest</p>
    <h1 style="font-family:Georgia,serif;color:#1A1614;">Hey {escape(first)}, here's what we learned.</h1>
    {''.join(html_sections)}
    <p style="margin-top:24px;"><a href="https://ittera.in" style="display:inline-block;background:#1A1614;color:#F4EFE8;text-decoration:none;border-radius:999px;padding:12px 20px;">Open Ittera &#8594;</a></p>
  </div>
</body></html>"""

    message = _new_message(subject, email)
    message.set_content(text_body)
    message.add_alternative(html_body, subtype="html")
    # The weekly digest task relies on failures raising so it can retry.
    _deliver(message, raise_errors=True)
