"""
Notification utility — sends real Email (SMTP) and SMS (Twilio) OTPs.

Configuration via .env:
  # Email (Gmail example):
  SMTP_HOST=smtp.gmail.com
  SMTP_PORT=587
  SMTP_USER=yourapp@gmail.com
  SMTP_PASS=your_gmail_app_password   # NOT your real password — use Gmail App Password

  # SMS (Twilio):
  TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
  TWILIO_AUTH_TOKEN=your_auth_token
  TWILIO_FROM_NUMBER=+12345678901

If credentials are not set, OTP is only logged to server terminal (local dev mode).
"""
from __future__ import annotations

import logging
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

from app.config import settings

logger = logging.getLogger(__name__)


# ── Email via SMTP ────────────────────────────────────────────────────────────

async def send_email_otp(recipient_email: str, otp: str, username: str, subject_type: str = "verify") -> bool:
    """
    Send OTP email via SMTP.
    Returns True if sent successfully, False otherwise.
    subject_type: 'verify' | 'reset'
    """
    import os
    import sys
    if "pytest" in sys.modules or os.environ.get("TESTING") == "1":
        logger.info(f"[NOTIFICATIONS] [TEST MODE] Skipped sending real OTP email to {recipient_email}")
        return True

    if not settings.SMTP_HOST or not settings.SMTP_USER or not settings.SMTP_PASS:
        logger.warning(
            f"[NOTIFICATIONS] SMTP not configured. OTP for {recipient_email}: {otp}\n"
            f"  → Set SMTP_HOST, SMTP_USER, SMTP_PASS in backend/.env to enable real email delivery."
        )
        return False

    # Fetch custom brand logo settings from DB if they exist
    logo_data = ""
    logo_radius = 8
    try:
        from app.database.session import AsyncSessionLocal
        from sqlalchemy import select
        from app.database.models import Settings
        import json
        async with AsyncSessionLocal() as db:
            result = await db.execute(select(Settings).where(Settings.key == "global:branding_settings"))
            row = result.scalar_one_or_none()
            if row and row.value:
                branding = json.loads(row.value)
                logo_data = branding.get("logoData", "")
                if logo_data == "null" or not logo_data:
                    logo_data = ""
                logo_radius = int(branding.get("logoRadius", 8))
    except Exception as e:
        logger.warning(f"[NOTIFICATIONS] Failed to load branding logo from database: {e}")

    # Prepare logo HTML or fallback text logo
    logo_attached = False
    logo_mime_type = "image/png"
    logo_ext = "png"
    msg_img = None

    if logo_data and ";base64," in logo_data:
        try:
            import base64
            from email.mime.nonmultipart import MIMENonMultipart
            import email.encoders

            header, encoded = logo_data.split(";base64,", 1)
            if "data:" in header:
                logo_mime_type = header.split("data:", 1)[1]
                if "/" in logo_mime_type:
                    logo_ext = logo_mime_type.split("/")[1]
                    if "+" in logo_ext:
                        logo_ext = logo_ext.split("+")[0]

            img_data = base64.b64decode(encoded)

            maintype, subtype = logo_mime_type.split("/", 1)
            msg_img = MIMENonMultipart(maintype, subtype)
            msg_img.set_payload(img_data)
            email.encoders.encode_base64(msg_img)

            msg_img.add_header("Content-ID", "<logo_image>")
            # Omit filename to prevent Gmail from listing the inline logo as a downloadable attachment card in the email list
            msg_img.add_header("Content-Disposition", "inline")
            logo_attached = True
        except Exception as le:
            logger.warning(f"[NOTIFICATIONS] Failed to prepare logo attachment: {le}")

    if logo_attached:
        logo_html = f'<img src="cid:logo_image" alt="Solid Strategy" style="max-height: 52px; max-width: 240px; display: block; border-radius: {logo_radius}px; margin: 0 auto;" />'
    else:
        # Falling back to a clean, dark-on-light CSS lockup to look stunning inside the white card capsule
        logo_html = """
        <div style="text-align: center;">
          <table border="0" cellpadding="0" cellspacing="0" style="margin: 0 auto;">
            <tr>
              <td align="center" valign="middle" style="width: 42px; height: 42px; border-radius: 10px; background: linear-gradient(135deg, #7c3aed 0%, #6366f1 100%); background-color: #7c3aed; text-align: center;">
                <span style="font-size: 22px; font-weight: 900; color: #ffffff; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 42px; display: block; margin-top: -1px; letter-spacing: -1px;">S</span>
              </td>
              <td style="padding-left: 12px; text-align: left; vertical-align: middle;">
                <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 19px; font-weight: 900; color: #0f172a; letter-spacing: -0.02em; line-height: 1.1;">
                  Solid<span style="color: #10b981;">Strategy</span>
                </div>
                <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 8px; font-weight: 700; color: #64748b; letter-spacing: 0.15em; text-transform: uppercase; margin-top: 2px; line-height: 1;">
                  The Market Hood
                </div>
              </td>
            </tr>
          </table>
        </div>
        """

    if subject_type == "reset":
        subject = f"🔑 {otp} is your Solid Strategy reset code"
        header_title = "Reset Your Password"
        badge_text = "SECURE AUTHORIZATION"
        body_text = (
            "We received a request to reset the password associated with your Solid Strategy trading account. "
            "To complete this request and configure a new password, please use the 6-digit authorization code below. "
            "This authorization code ensures the security of your account credentials."
        )
    else:
        subject = f"📧 {otp} is your Solid Strategy activation code"
        header_title = "Verify Your Identity"
        badge_text = "ACCOUNT ACTIVATION"
        body_text = (
            "Welcome to Solid Strategy — The Market Hood. We are excited to have you join our elite trading community. "
            "To activate your institutional-grade SMC trading account, verify your contact email by entering the 6-digit verification code below:"
        )

    expiry_text_minutes = "10 minutes" if subject_type != "reset" else "15 minutes"
    expiry_text = f"Expires in {expiry_text_minutes}"
    footer_disclaimer = (
        "If you did not initiate this registration request, you can safely ignore this email. No action is required to keep your email secure."
        if subject_type != "reset"
        else "If you did not request this password reset, please ignore this email. Your password will remain completely secure."
    )

    # Render digits as styled table cells for bulletproof cross-client centering and clean appearance
    otp_digits_html = "".join([
        f'<td align="center" valign="middle" style="width: 44px; height: 52px; background-color: #0b0f19; border: 1.5px solid rgba(16, 185, 129, 0.35); border-radius: 8px; color: #10b981; font-family: -apple-system, BlinkMacSystemFont, \'Segoe UI\', Roboto, sans-serif; font-size: 30px; font-weight: 800; line-height: 52px; box-shadow: 0 4px 12px rgba(16,185,129,0.06);">{d}</td>'
        for d in otp
    ])

    body_html = f"""<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{subject}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #030712; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased;">
  
  <!-- Hidden Preheader for Inbox Snippet preview -->
  <div style="display: none; max-height: 0px; overflow: hidden; font-size: 1px; color: #030712; line-height: 1px; opacity: 0; max-width: 0px; mso-hide: all;">
    {otp} is your Solid Strategy security code. Valid for {expiry_text_minutes}. Do not share this code.
  </div>

  <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #030712; padding: 45px 10px;">
    <tr>
      <td align="center">
        <!-- Card Container -->
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 480px; background-color: #0b0f19; border: 1.5px solid #1e293b; border-radius: 16px; overflow: hidden; box-shadow: 0 20px 40px rgba(0, 0, 0, 0.65);">
          
          <!-- Top Accent Line -->
          <tr>
            <td height="4" style="background: linear-gradient(90deg, #7c3aed 0%, #6366f1 50%, #10b981 100%); background-color: #6366f1;"></td>
          </tr>
          
          <!-- Header (Logo wrapped inside a premium white rounded card) -->
          <tr>
            <td style="padding: 40px 30px 25px 30px;" align="center">
              <table border="0" cellpadding="0" cellspacing="0" style="margin: 0 auto; background: linear-gradient(135deg, #ffffff 0%, #f8fafc 100%); border-radius: 16px; border: 1px solid rgba(16, 185, 129, 0.12); box-shadow: 0 8px 20px rgba(0, 0, 0, 0.08), 0 0 15px rgba(16, 185, 129, 0.04);">
                <tr>
                  <td style="padding: 14px 28px;" align="center">
                    {logo_html}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          
          <!-- Subtle Divider -->
          <tr>
            <td style="padding: 0 35px;">
              <div style="border-top: 1px solid #1e293b; height: 1px;"></div>
            </td>
          </tr>
          
          <!-- Content Body -->
          <tr>
            <td style="padding: 35px 35px 25px 35px; text-align: left;">
              <!-- Header Title Section with modern centered pill badge -->
              <div style="margin-bottom: 28px; text-align: center;">
                <div style="display: inline-block; padding: 5px 12px; background-color: rgba(16, 185, 129, 0.08); border: 1px solid rgba(16, 185, 129, 0.20); border-radius: 30px; margin-bottom: 12px;">
                  <span style="font-size: 10px; font-weight: 700; color: #10b981; letter-spacing: 1.2px; text-transform: uppercase; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; display: block; line-height: 1.2;">
                    {badge_text}
                  </span>
                </div>
                <h1 style="margin: 0; color: #ffffff; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 24px; font-weight: 700; letter-spacing: -0.03em; line-height: 1.2;">
                  {header_title}
                </h1>
              </div>

              <p style="margin: 0 0 28px 0; color: #94a3b8; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 14px; line-height: 1.6;">
                Hi <strong style="color: #ffffff; font-weight: 600;">{username}</strong>,<br><br>
                {body_text}
              </p>
              
              <!-- OTP Display Card -->
              <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #050811; border: 1px solid #1e293b; border-radius: 12px; margin-bottom: 28px; box-shadow: inset 0 2px 8px rgba(0,0,0,0.5);">
                <tr>
                  <td align="center" style="padding: 24px 16px;">
                    <table border="0" cellpadding="0" cellspacing="6" style="margin: 0 auto;">
                      <tr>
                        {otp_digits_html}
                      </tr>
                    </table>
                    <div style="margin-top: 14px; color: #64748b; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; text-align: center;">⏱ {expiry_text}</div>
                  </td>
                </tr>
              </table>
              
              <!-- Security Warning Banner -->
              <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: rgba(245, 158, 11, 0.02); border-left: 4px solid #f59e0b; border-top: 1px solid rgba(245, 158, 11, 0.08); border-right: 1px solid rgba(245, 158, 11, 0.08); border-bottom: 1px solid rgba(245, 158, 11, 0.08); border-radius: 0 8px 8px 0; margin-bottom: 28px;">
                <tr>
                  <td style="padding: 14px 18px; text-align: left; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                    <div style="color: #f59e0b; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 5px;">⚠️ Security Warning</div>
                    <div style="color: #cbd5e1; font-size: 12.5px; line-height: 1.5;">
                      Never disclose this verification code to anyone. Solid Strategy support representatives will never contact you to request this code.
                    </div>
                  </td>
                </tr>
              </table>
              
              <p style="margin: 0; color: #475569; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 11.5px; line-height: 1.65;">
                {footer_disclaimer}
              </p>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="background-color: #070b14; padding: 28px 35px; text-align: center; border-top: 1px solid #1e293b;">
              <p style="margin: 0 0 5px 0; color: #ffffff; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 12.5px; font-weight: 800; letter-spacing: 0.5px;">Solid Strategy</p>
              <p style="margin: 0 0 16px 0; color: #64748b; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 9px; text-transform: uppercase; letter-spacing: 1.5px; font-weight: 700;">The Market Hood</p>
              <p style="margin: 0; color: #475569; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 10px; line-height: 1.55;">
                © 2026 Solid Strategy. All rights reserved.<br>
                This email is a secure transactional message regarding your account operations. Replies to this address are not monitored.
              </p>
            </td>
          </tr>
          
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
"""

    try:
        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"]    = f"{settings.EMAIL_FROM_NAME} <{settings.SMTP_USER}>"
        msg["To"]      = recipient_email
        msg.attach(MIMEText(f"Your OTP code is: {otp}", "plain"))
        msg.attach(MIMEText(body_html, "html"))

        if logo_attached and msg_img:
            related_msg = MIMEMultipart("related")
            related_msg["Subject"] = msg["Subject"]
            related_msg["From"] = msg["From"]
            related_msg["To"] = msg["To"]
            related_msg.attach(msg)
            related_msg.attach(msg_img)
            final_msg = related_msg
        else:
            final_msg = msg

        if settings.SMTP_PORT == 465:
            with smtplib.SMTP_SSL(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
                server.login(settings.SMTP_USER, settings.SMTP_PASS)
                server.sendmail(settings.SMTP_USER, recipient_email, final_msg.as_string())
        else:
            with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
                server.ehlo()
                server.starttls()
                server.login(settings.SMTP_USER, settings.SMTP_PASS)
                server.sendmail(settings.SMTP_USER, recipient_email, final_msg.as_string())

        logger.info(f"[NOTIFICATIONS] Email OTP sent to {recipient_email}")
        return True

    except Exception as e:
        logger.error(f"[NOTIFICATIONS] Failed to send email OTP to {recipient_email}: {e}")
        logger.warning(f"[NOTIFICATIONS] FALLBACK — OTP for {recipient_email}: {otp}")
        return False


# ── SMS via Twilio ────────────────────────────────────────────────────────────

def send_sms_otp(phone_number: str, otp: str, username: str) -> bool:
    """
    Send OTP SMS via Twilio.
    Returns True if sent successfully, False otherwise.
    """
    if not settings.TWILIO_ACCOUNT_SID or not settings.TWILIO_AUTH_TOKEN or not settings.TWILIO_FROM_NUMBER:
        logger.warning(
            f"[NOTIFICATIONS] Twilio not configured. SMS OTP for {phone_number}: {otp}\n"
            f"  → Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER in backend/.env"
        )
        return False

    try:
        from twilio.rest import Client  # type: ignore
        client = Client(settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN)
        message = client.messages.create(
            body=f"Solid Strategy OTP: {otp}\n\nEnter this code to verify your account. Expires in 10 minutes. Do not share.",
            from_=settings.TWILIO_FROM_NUMBER,
            to=phone_number,
        )
        logger.info(f"[NOTIFICATIONS] SMS OTP sent to {phone_number} — SID: {message.sid}")
        return True

    except ImportError:
        logger.error(
            "[NOTIFICATIONS] Twilio library not installed. "
            "Run: pip install twilio"
        )
        logger.warning(f"[NOTIFICATIONS] FALLBACK — SMS OTP for {phone_number}: {otp}")
        return False

    except Exception as e:
        logger.error(f"[NOTIFICATIONS] Failed to send SMS to {phone_number}: {e}")
        logger.warning(f"[NOTIFICATIONS] FALLBACK — SMS OTP for {phone_number}: {otp}")
        return False


# ── Convenience: auto-detect phone vs email ───────────────────────────────────

async def send_otp(recipient: str, otp: str, username: str, subject_type: str = "verify") -> bool:
    """
    Auto-detect: if recipient starts with '+' or is all digits → SMS.
    Otherwise → Email.
    """
    cleaned = recipient.strip()

    # Write OTP to dashboard/backend/otp_log.txt for easy local testing
    try:
        import os
        from datetime import datetime
        backend_dir = os.path.dirname(os.path.dirname(os.path.dirname(__file__)))
        log_file = os.path.join(backend_dir, "otp_log.txt")
        timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        with open(log_file, "a", encoding="utf-8") as f:
            f.write(f"[{timestamp}] User: {username} | Recipient: {cleaned} | OTP: {otp} | Type: {subject_type}\n")
        logger.info(f"[NOTIFICATIONS] OTP logged locally in backend/otp_log.txt for {cleaned}")
    except Exception as fe:
        logger.error(f"[NOTIFICATIONS] Failed to write OTP to log file: {fe}")

    if cleaned.startswith("+") or (cleaned.replace(" ", "").replace("-", "").isdigit() and len(cleaned) > 7):
        sent = send_sms_otp(cleaned, otp, username)
    else:
        sent = await send_email_otp(cleaned, otp, username, subject_type)

    if not sent and settings.DEBUG:
        logger.warning(
            f"[NOTIFICATIONS] OTP sending failed or not configured, but DEBUG=True. "
            f"Bypassing failure. OTP for {cleaned}: {otp} (logged to backend/otp_log.txt)"
        )
        return True

    return sent


_last_sent_notifications = {}


def normalize_message(msg: str) -> str:
    import re
    return re.sub(r'\d+(\.\d+)?', 'X', msg)


async def send_notification(user_id: int | None, event_type: str, message: str, details: dict | None = None) -> None:
    """
    Persists system/trade alerts into the NotificationHistory DB table
    and broadcasts them via WebSocket connection.
    """
    if not user_id:
        logger.info(f"[NOTIFICATIONS] Broadcast/System: {event_type} - {message}")
        return

    # Deduplication and Throttling logic (600 seconds = 10 minutes)
    from datetime import datetime, timezone
    now = datetime.now(timezone.utc).timestamp()

    symbol = (details or {}).get("symbol") or ""
    trade_id = (details or {}).get("trade_id") or ""
    pending_id = (details or {}).get("pending_id") or ""
    norm_msg = normalize_message(message)

    cache_key = (user_id, event_type, symbol, trade_id, pending_id, norm_msg)
    last_sent = _last_sent_notifications.get(cache_key, 0)

    if now - last_sent < 600:
        logger.debug(f"[NOTIFICATIONS] Throttled duplicate notification: {event_type} - {message}")
        return

    _last_sent_notifications[cache_key] = now

    try:
        from app.database.session import AsyncSessionLocal
        from app.database.models import NotificationHistory

        async with AsyncSessionLocal() as db:
            note = NotificationHistory(
                user_id=user_id,
                title=event_type,
                message=message,
                read=False
            )
            db.add(note)
            await db.commit()
        logger.info(f"[NOTIFICATIONS] Saved alert for user {user_id}: {event_type} - {message}")

        # Broadcast live websocket notification to all active browser dashboards
        try:
            from app.ws.connection_manager import manager as ws_manager
            await ws_manager.send_to_user(
                user_id=user_id,
                message={
                    "type": "notification",
                    "user_id": user_id,
                    "title": event_type,
                    "message": message,
                    "details": details or {}
                }
            )
        except Exception as ws_err:
            logger.debug(f"[NOTIFICATIONS] WS broadcast failed/skipped: {ws_err}")

    except Exception as e:
        logger.error(f"[NOTIFICATIONS] Failed to save/broadcast alert for user {user_id}: {e}")


async def notify_trade_opened(user_id: int | None, trade: any) -> None:
    """Notify when a live/paper trade is successfully opened."""
    filled_qty = float(trade.filled_quantity or trade.quantity or 0.0)
    message = f"Trade {trade.side} opened for {trade.symbol} at {trade.entry_price:.6f}. Filled: {filled_qty:g} [Mode: {trade.mode}]."
    await send_notification(
        user_id=user_id,
        event_type="TRADE_OPENED",
        message=message,
        details={"trade_id": trade.id, "symbol": trade.symbol, "side": trade.side, "entry_price": trade.entry_price}
    )

    if user_id:
        try:
            from app.database.session import AsyncSessionLocal
            from app.database.models import User, BotConfig
            async with AsyncSessionLocal() as db:
                user_row = await db.get(User, user_id)
                if user_row and user_row.email:
                    bot_name = ""
                    if getattr(trade, "bot_id", None):
                        bot_row = await db.get(BotConfig, trade.bot_id)
                        if bot_row:
                            bot_name = bot_row.name
                    
                    bot_suffix = f" - {bot_name}" if bot_name else ""
                    subject_mode = f" [{trade.mode.upper()}{bot_suffix}]"

                    await send_system_email(
                        recipient_email=user_row.email,
                        subject=f"Trade Opened{subject_mode}: {trade.symbol} ({trade.side})",
                        message=(
                            f"Trade Direction: {trade.side}\n"
                            f"Symbol: {trade.symbol}\n"
                            f"Entry Price: {trade.entry_price:.6f}\n"
                            f"Filled Quantity: {filled_qty:g}\n"
                            f"Requested Quantity: {float(trade.quantity or 0.0):g}\n"
                            f"Leverage: {trade.leverage}x\n"
                            f"Market Type: {trade.market_type}\n"
                            f"Execution Mode: {trade.mode}\n\n"
                            f"Take Profit: {trade.take_profit:.6f}\n"
                            f"Stop Loss: {trade.stop_loss:.6f}"
                        ),
                        username=user_row.username,
                        action_url=_trade_action_url(trade),
                    )
        except Exception as e:
            logger.warning(f"Failed to send email for notify_trade_opened: {e}")


async def notify_trade_closed(user_id: int | None, trade: any, exit_reason: str, net_pnl: float) -> None:
    """Notify when a trade is closed via TP, SL, or manual execution."""
    message = f"Trade {trade.side} closed for {trade.symbol} via {exit_reason}. Net PnL: {net_pnl:.2f} [Mode: {trade.mode}]."
    await send_notification(
        user_id=user_id,
        event_type="TRADE_CLOSED",
        message=message,
        details={"trade_id": trade.id, "symbol": trade.symbol, "exit_reason": exit_reason, "net_pnl": net_pnl}
    )

    if user_id and str(exit_reason).upper() in ("TP", "SL"):
        try:
            from app.database.session import AsyncSessionLocal
            from app.database.models import User, BotConfig
            async with AsyncSessionLocal() as db:
                user_row = await db.get(User, user_id)
                if user_row and user_row.email:
                    bot_name = ""
                    if getattr(trade, "bot_id", None):
                        bot_row = await db.get(BotConfig, trade.bot_id)
                        if bot_row:
                            bot_name = bot_row.name
                    
                    bot_suffix = f" - {bot_name}" if bot_name else ""
                    subject_mode = f" [{trade.mode.upper()}{bot_suffix}]"

                    exit_price_val = trade.exit_price
                    exit_price_str = f"{exit_price_val:.6f}" if exit_price_val is not None else "N/A"
                    await send_system_email(
                        recipient_email=user_row.email,
                        subject=f"Trade Closed{subject_mode}: {trade.symbol} ({exit_reason})",
                        message=(
                            f"Trade Direction: {trade.side}\n"
                            f"Symbol: {trade.symbol}\n"
                            f"Exit Price: {exit_price_str}\n"
                            f"Quantity: {trade.quantity}\n"
                            f"Exit Reason: {exit_reason}\n"
                            f"Net PnL: ${net_pnl:.2f}\n"
                            f"Gross PnL: ${float(trade.pnl or 0.0):.2f}\n"
                            f"Fees: ${float(trade.fee_paid or 0.0):.4f}\n"
                            f"Market Type: {trade.market_type}\n"
                            f"Execution Mode: {trade.mode}"
                        ),
                        username=user_row.username,
                        action_url=_trade_action_url(trade),
                    )
        except Exception as e:
            logger.warning(f"Failed to send email for notify_trade_closed: {e}")


async def notify_trade_queued(user_id: int | None, pending: any) -> None:
    """Notify when a trade signal is added to the Smart Queue."""
    message = f"Signal for {pending.symbol} ({pending.side}) queued. R:R={pending.risk_reward_ratio:.2f}, Score={pending.score:.2f} [Mode: {pending.market_type}]."
    await send_notification(
        user_id=user_id,
        event_type="TRADE_QUEUED",
        message=message,
        details={"pending_id": pending.id, "symbol": pending.symbol, "side": pending.side, "score": pending.score}
    )

    return


# Module-level cache to throttle duplicate email warnings (1 hour duration)
_last_notified_limits = {}

async def notify_limit_reached(
    user_id: int | None,
    symbol: str,
    reason: str,
    market_type: str = "futures",
    mode: str = "live",
    available_balance: float | None = None,
    required_amount: float | None = None,
    bot_name: str | None = None,
    signal_time: str | None = None,
) -> None:
    """Notify when portfolio capital or risk limits block a signal, with throttled alerts."""
    from datetime import datetime, timezone
    now = datetime.now(timezone.utc).timestamp()
    
    # Generic cache key for email throttling (12 hours) per user, mode, and market_type
    email_cache_key = (user_id, mode.lower(), market_type.lower(), "limit_email_throttle")
    ws_cache_key = (user_id, symbol, reason, market_type.lower(), mode.lower(), "ws")

    send_ws = False
    last_ws_sent = _last_notified_limits.get(ws_cache_key, 0)
    if now - last_ws_sent >= 300:
        _last_notified_limits[ws_cache_key] = now
        send_ws = True

    send_email = False
    if user_id:
        last_sent = _last_notified_limits.get(email_cache_key, 0)
        # 12-Hour Email Deduplication Throttle = 43,200 seconds
        if now - last_sent >= 43200:
            _last_notified_limits[email_cache_key] = now
            send_email = True

    if send_ws:
        await send_notification(
            user_id=user_id,
            event_type="LIMIT_REACHED",
            message=f"Trade for {symbol} ({market_type.upper()} {mode.upper()}) blocked: {reason}.",
            details={"symbol": symbol, "reason": reason, "market_type": market_type, "mode": mode}
        )

    if send_email and user_id:
        if any(k in reason.lower() for k in ["margin", "funds", "balance", "exposure", "exhausted"]):
            try:
                import re
                from app.database.session import AsyncSessionLocal
                from app.database.models import User

                req_val = required_amount
                avail_val = available_balance

                # Fallback to regex parsing if explicit values were not passed
                if req_val is None:
                    req_match = re.search(r'(?:Cost|Margin)\s*(?:Required)?:?\s*\$?([\d,]+\.?\d*)', reason, re.IGNORECASE)
                    if req_match:
                        req_val = float(req_match.group(1).replace(',', ''))
                
                if avail_val is None:
                    avail_match = re.search(r'Available:?\s*\$?([\d,]+\.?\d*)', reason, re.IGNORECASE)
                    if avail_match:
                        avail_val = float(avail_match.group(1).replace(',', ''))
                    else:
                        alloc_match = re.search(r'Allowed trading balance\s*\$?([\d,]+\.?\d*)', reason, re.IGNORECASE)
                        if alloc_match:
                            avail_val = 0.0  # Balance is exhausted, so available to trade is $0.00
                            if req_val is None:
                                req_val = float(alloc_match.group(1).replace(',', ''))

                req_str = f"${req_val:,.2f}" if req_val is not None and req_val > 0 else "N/A"
                avail_str = f"${avail_val:,.2f}" if avail_val is not None else "N/A"
                
                if req_val is not None and avail_val is not None:
                    shortfall_val = max(0.0, req_val - avail_val)
                    shortfall_str = f"${shortfall_val:,.2f}" if shortfall_val > 0 else "$0.00 (Sufficient)"
                else:
                    shortfall_str = "N/A"

                signal_time_str = signal_time or datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
                bot_name_str = bot_name or "Active Bot"
                display_symbol = symbol if symbol and "/" not in symbol else "Multiple Pairs / Bot Allocation"

                async with AsyncSessionLocal() as db:
                    user_row = await db.get(User, user_id)
                    if user_row and user_row.email:
                        m_type_str = market_type.upper()
                        mode_labels_map = {
                            "paper": "Paper Trading (Simulated)",
                            "testnet": "Demo Trading (Testnet)",
                            "live": "Real Live Trading",
                        }
                        mode_name = mode_labels_map.get(mode.lower(), mode.upper())
                        subject_line = f"⚠️ RSC Bot Alert: [{mode_name}] {display_symbol} Trade Blocked — Insufficient Funds"
                        
                        email_body = (
                            f"Hello,\n\n"
                            f"This is an automated alert from RSC Strategy Bot System.\n\n"
                            f"--------------------------------------------------\n"
                            f"TRADE SETUP DETAILS\n"
                            f"--------------------------------------------------\n"
                            f"Target Symbol:          {display_symbol}\n"
                            f"Bot Name:               {bot_name_str}\n"
                            f"Trading Mode:           {mode_name}\n"
                            f"Market Type:            {m_type_str}\n"
                            f"Signal Verified Time:   {signal_time_str}\n"
                            f"Status:                 Blocked / Kept in Signal Queue\n\n"
                            f"FINANCIAL BREAKDOWN:\n"
                            f"• Current Available Balance:   {avail_str}\n"
                            f"• Required Position Size:      {req_str}\n"
                            f"• Additional Funds Needed:     {shortfall_str}\n"
                            f"• Details / Reason:            {reason}\n"
                            f"--------------------------------------------------\n\n"
                            f"DEDUPLICATION POLICY:\n"
                            f"To prevent inbox clutter, identical email alerts for this bot are throttled and will NOT be sent again for the next 12 hours.\n\n"
                            f"WHAT HAPPENS NEXT?\n"
                            f"The bot will hold this signal in the queue and automatically attempt execution as soon as margin or funds become available (e.g. when active positions close).\n\n"
                            f"Best regards,\n"
                            f"RSC Strategy Bot System"
                        )
                        await send_system_email(
                            recipient_email=user_row.email,
                            subject=subject_line,
                            message=email_body,
                        )
            except Exception as e:
                logger.warning(f"Failed to send email notification for blocked trade: {e}")

    return


async def notify_margin_warning(user_id: int | None, margin_usage_pct: float) -> None:
    """Notify user of critical margin usage (e.g. >= 80%)."""
    await send_notification(
        user_id=user_id,
        event_type="MARGIN_WARNING",
        message=f"Margin usage warning: {margin_usage_pct:.2f}% of tradable capital exceeded.",
        details={"margin_usage_pct": margin_usage_pct}
    )

    if user_id:
        try:
            from app.database.session import AsyncSessionLocal
            from app.database.models import User
            async with AsyncSessionLocal() as db:
                user_row = await db.get(User, user_id)
                if user_row and user_row.email:
                    await send_system_email(
                        recipient_email=user_row.email,
                        subject="⚠️ Margin Usage Warning Alert",
                        message=(
                            f"Critical Margin Usage Warning!\n\n"
                            f"Your active margin usage has reached {margin_usage_pct:.2f}% of your allocated capital.\n"
                            f"Please evaluate open positions or add margin to avoid liquidations."
                        ),
                        username=user_row.username
                    )
        except Exception as e:
            logger.warning(f"Failed to send email for notify_margin_warning: {e}")


async def notify_trade_removed(user_id: int | None, sig: any, reason: str) -> None:
    """Notify when a pending queued signal is cancelled or expired."""
    await send_notification(
        user_id=user_id,
        event_type="TRADE_REMOVED",
        message=f"Signal for {sig.symbol} ({sig.side}) removed: {reason}.",
        details={"pending_id": sig.id, "symbol": sig.symbol, "side": sig.side, "reason": reason}
    )

    return


def _trade_action_url(trade: any | None = None) -> str:
    base_url = str(getattr(settings, "PUBLIC_APP_URL", "") or "https://solidstrategythemarkethood.site/dashboard").rstrip("/")
    if trade is not None and getattr(trade, "id", None):
        return f"{base_url}?trade_id={trade.id}&symbol={getattr(trade, 'symbol', '')}#positions"
    return f"{base_url}#positions"


_last_sent_system_emails = {}

def normalize_email_text(text: str) -> str:
    import re
    # Replace numbers, hex IDs, dates/times, and dynamic float quantities with X
    t = text.lower()
    t = re.sub(r'\d+(\.\d+)?', 'X', t)
    t = re.sub(r'0x[a-f0-9]+', 'X', t)
    # Remove whitespace to compare structural content only
    t = "".join(t.split())
    return t


async def send_system_email(recipient_email: str, subject: str, message: str, username: str = "User", action_url: str | None = None) -> bool:
    """
    Send critical system error/crash/delisting alert email via SMTP.
    """
    from datetime import datetime, timezone
    now = datetime.now(timezone.utc).timestamp()

    subj_lower = subject.lower()
    is_auth_email = any(k in subj_lower for k in ["otp", "password reset", "verification", "welcome"])

    if not is_auth_email:
        norm_subject = normalize_email_text(subject)
        norm_message = normalize_email_text(message)
        cache_key_full = (recipient_email.lower(), norm_subject, norm_message)
        cache_key_subject = (recipient_email.lower(), norm_subject)

        last_sent_full = _last_sent_system_emails.get(cache_key_full, 0)
        last_sent_subj = _last_sent_system_emails.get(cache_key_subject, 0)

        if (now - last_sent_full < 43200) or (now - last_sent_subj < 43200):  # 12-hour deduplication throttle
            logger.info(f"[NOTIFICATIONS] Suppressing duplicate system email to {recipient_email}: {subject}")
            return True  # Return True as if successful to prevent caller crash

        _last_sent_system_emails[cache_key_full] = now
        _last_sent_system_emails[cache_key_subject] = now

    import os
    import sys
    if "pytest" in sys.modules or os.environ.get("TESTING") == "1":
        logger.info(f"[NOTIFICATIONS] [TEST MODE] Skipped sending real system email to {recipient_email}")
        return True

    if not settings.SMTP_HOST or not settings.SMTP_USER or not settings.SMTP_PASS:
        logger.warning(
            f"[NOTIFICATIONS] SMTP not configured. System email failed to send to {recipient_email}: {message}"
        )
        return False

    # Log to dashboard/backend/otp_log.txt for local debugging/transparency
    try:
        import os
        from datetime import datetime
        backend_dir = os.path.dirname(os.path.dirname(os.path.dirname(__file__)))
        log_file = os.path.join(backend_dir, "otp_log.txt")
        timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        with open(log_file, "a", encoding="utf-8") as f:
            f.write(f"[{timestamp}] SYSTEM ALERT | Recipient: {recipient_email} | Subject: {subject} | Msg: {message}\n")
        logger.info(f"[NOTIFICATIONS] System email logged locally in backend/otp_log.txt for {recipient_email}")
    except Exception as fe:
        logger.error(f"[NOTIFICATIONS] Failed to write system email to log file: {fe}")

    # Dynamic badge styling based on notification topic
    subj_lower = subject.lower()
    if "opened" in subj_lower:
        badge_text = "ENTRY FILLED"
        badge_color = "#10b981"
        badge_bg = "rgba(16, 185, 129, 0.08)"
        badge_border = "rgba(16, 185, 129, 0.20)"
        accent_gradient = "linear-gradient(90deg, #10b981 0%, #6366f1 100%)"
        desc_text = "The strategy entry has been fully filled and the position is now live:"
    elif "closed" in subj_lower:
        badge_text = "TRADE CLOSED"
        badge_color = "#f59e0b"
        badge_bg = "rgba(245, 158, 11, 0.08)"
        badge_border = "rgba(245, 158, 11, 0.20)"
        accent_gradient = "linear-gradient(90deg, #f59e0b 0%, #10b981 100%)"
        desc_text = "The strategy position has closed at its protected exit:"
    elif "queued" in subj_lower or "signal" in subj_lower:
        badge_text = "SIGNAL QUEUED"
        badge_color = "#6366f1"
        badge_bg = "rgba(99, 102, 241, 0.08)"
        badge_border = "rgba(99, 102, 241, 0.20)"
        accent_gradient = "linear-gradient(90deg, #6366f1 0%, #7c3aed 100%)"
        desc_text = "A new high-priority trade signal has been added to the queue:"
    elif "warning" in subj_lower or "limit" in subj_lower or "margin" in subj_lower:
        badge_text = "RISK WARNING"
        badge_color = "#f59e0b"
        badge_bg = "rgba(245, 158, 11, 0.08)"
        badge_border = "rgba(245, 158, 11, 0.20)"
        accent_gradient = "linear-gradient(90deg, #ef4444 0%, #f59e0b 100%)"
        desc_text = "The SMC Trading System has triggered a risk or limit boundary alert:"
    else:
        badge_text = "SYSTEM CRITICAL ALERT"
        badge_color = "#ef4444"
        badge_bg = "rgba(239, 68, 68, 0.08)"
        badge_border = "rgba(239, 68, 68, 0.20)"
        accent_gradient = "linear-gradient(90deg, #ef4444 0%, #f59e0b 100%)"
        desc_text = "The SMC Trading System has detected an event requiring your attention:"

    action_url = action_url or _trade_action_url()
    action_button_html = f"""
              <div style="margin: 24px 0 4px 0;">
                <a href="{action_url}" style="display: inline-block; background: {accent_gradient}; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 13px; padding: 12px 18px; border-radius: 10px;">Open Dashboard</a>
              </div>
"""

    # Build beautiful HTML body
    body_html = f"""<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{subject}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #030712; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
  <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #030712; padding: 45px 10px;">
    <tr>
      <td align="center">
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 480px; background-color: #0b0f19; border: 1.5px solid #1e293b; border-radius: 16px; overflow: hidden; box-shadow: 0 20px 40px rgba(0, 0, 0, 0.65);">
          <tr>
            <td height="4" style="background: {accent_gradient}; background-color: {badge_color};"></td>
          </tr>
          <tr>
            <td style="padding: 35px; text-align: left;">
              <div style="display: inline-block; padding: 5px 12px; background-color: {badge_bg}; border: 1px solid {badge_border}; border-radius: 30px; margin-bottom: 12px;">
                <span style="font-size: 10px; font-weight: 700; color: {badge_color}; letter-spacing: 1.2px; text-transform: uppercase;">{badge_text}</span>
              </div>
              <h1 style="margin: 0 0 20px 0; color: #ffffff; font-size: 22px; font-weight: 700;">{subject}</h1>
              <p style="margin: 0 0 20px 0; color: #94a3b8; font-size: 14px; line-height: 1.6;">
                Hi <strong style="color: #ffffff;">{username}</strong>,<br><br>
                {desc_text}
              </p>
              <div style="background-color: #050811; border: 1px solid #1e293b; border-radius: 12px; padding: 20px; margin-bottom: 20px; box-shadow: inset 0 2px 8px rgba(0,0,0,0.5);">
                <p style="margin: 0; color: #f8fafc; font-family: 'Courier New', Courier, monospace; font-size: 13.5px; line-height: 1.5; white-space: pre-wrap;">{message}</p>
              </div>
              {action_button_html}
              <p style="margin: 0; color: #64748b; font-size: 12px; line-height: 1.5;">
                One click opens your dashboard so you can review the active position and trade ledger.
              </p>
            </td>
          </tr>
          <tr>
            <td style="background-color: #070b14; padding: 20px; text-align: center; border-top: 1px solid #1e293b; color: #475569; font-size: 10px;">
              © 2026 Solid Strategy. All rights reserved. Secure transaction log email.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
"""

    try:
        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"]    = f"{settings.EMAIL_FROM_NAME} <{settings.SMTP_USER}>"
        msg["To"]      = recipient_email
        plain_message = f"{message}\n\nOpen Dashboard: {action_url}"
        msg.attach(MIMEText(plain_message, "plain"))
        msg.attach(MIMEText(body_html, "html"))

        if settings.SMTP_PORT == 465:
            with smtplib.SMTP_SSL(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
                server.login(settings.SMTP_USER, settings.SMTP_PASS)
                server.sendmail(settings.SMTP_USER, recipient_email, msg.as_string())
        else:
            with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
                server.ehlo()
                server.starttls()
                server.login(settings.SMTP_USER, settings.SMTP_PASS)
                server.sendmail(settings.SMTP_USER, recipient_email, msg.as_string())

        logger.info(f"[NOTIFICATIONS] System alert email sent to {recipient_email}")
        return True
    except Exception as e:
        logger.error(f"[NOTIFICATIONS] Failed to send system alert email to {recipient_email}: {e}")
        return False

