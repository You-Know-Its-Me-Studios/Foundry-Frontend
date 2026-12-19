---
title: "Two-Factor Authentication"
description: "Turn on an authenticator app for your Foundry account, sign in with codes, save and replace recovery codes, and recover access if you lose your phone."
keywords: [2fa, mfa, multi-factor authentication, two-step verification, authenticator, totp, recovery codes, lost phone]
---

Two-factor authentication adds a 6-digit code from an authenticator app to every sign-in so a stolen password alone cannot open your account. It protects your single account across Foundry, Alloy, and Glint. The [Security](/workspace/security) page labels this section **Multi-Factor Authentication** (MFA).

## What You Need

- An authenticator app that supports time-based codes (TOTP), such as Google Authenticator or Microsoft Authenticator.
- Your current password, or for accounts without a password, your connected Google or GitHub account.

All two-factor authentication settings are managed centrally in Foundry [Security](/workspace/security); Alloy and Glint account menus link back there.

## Turn On Two-Factor Authentication

1. Open [Security](/workspace/security) and choose **Set Up Authenticator App**.
2. If Foundry asks you to **Confirm Your Sign-In**, complete the prompt. See [Confirming It's You](#confirming-its-you).
3. Scan the QR code with your authenticator app. If you cannot scan it, enter the **Manual Setup Key** into your app instead. Codes are time-based, six digits long, and rotate every 30 seconds.
4. Enter the 6-digit code shown in your app and choose **Enable MFA**.
5. Save your recovery codes, then choose **I Have Saved These Codes**.

The setup key expires after 10 minutes. If it expires, choose **Return to Security** and start again. Once enabled, [Security](/workspace/security) shows **Enabled**, the activation date, and how many recovery codes remain.

## Save Your Recovery Codes

Foundry generates 10 single-use recovery codes when you enable two-factor authentication and whenever you generate a new set. Each code works once in place of an authenticator code.

- Choose **Copy Codes** or **Download Codes** to store them.
- Keep them somewhere safe and separate from your authenticator app, and never share them.

> [!WARNING]
> Recovery codes are shown only once. Resetting your password or recovering your email does not disable two-factor authentication, so recovery codes are how you regain access if you lose your authenticator app.

## Signing In With Two-Factor Authentication

After signing in with your password, Google, or GitHub, the **Verify Your Sign-In** screen opens.

1. Enter the 6-digit code from your authenticator app.
2. Choose **Verify Sign-In**.

A [passkey](/help/foundry/passkeys) sign-in skips this screen because your device already verified you.

Select **Use a recovery code** if you do not have your authenticator available. Sign-in requests expire after 5 minutes; if yours times out, select **Return to Sign In** and try again.

## Confirming It's You

Turning two-factor authentication on or off, replacing your authenticator, generating new recovery codes, and adding or removing a [passkey](/help/foundry/passkeys) require a recent sign-in within the last 5 minutes. If yours is older, Foundry prompts **Confirm Your Sign-In**:

- If your account has a password, enter your **Current Password** and choose **Confirm Password**.
- If it does not, choose **Confirm with Google** or **Confirm with GitHub**. Foundry may also email you a 6-digit code to enter with **Confirm Code**.

Changes to an active authenticator also require a code from that authenticator or a recovery code.

## Replace Your Authenticator

Use this flow when moving to a new phone or authenticator app.

1. Open [Security](/workspace/security) and choose **Replace Authenticator**.
2. Confirm your sign-in if prompted, enter a code from your current authenticator (or a recovery code), and choose **Set Up Replacement**.
3. Scan the new QR code, enter the new code, and choose **Confirm New Authenticator**.

Your previous authenticator keeps working until you confirm the replacement.

## Generate New Recovery Codes

Choose **Regenerate Recovery Codes**, enter an authenticator or recovery code, and choose **Generate New Codes**. The new set replaces the old one, and previous codes stop working immediately.

## Turn Off Two-Factor Authentication

Choose **Disable MFA**, enter an authenticator or recovery code, and choose **Disable MFA** again. Your account will stop asking for an authenticator code at sign-in.

## If You Lose Your Phone

1. Sign in and choose **Use a recovery code** on the **Verify Your Sign-In** screen.
2. Open [Security](/workspace/security) and choose **Replace Authenticator**, using another recovery code as your current factor.
3. Generate a new set of recovery codes.

If you lost both your authenticator and all recovery codes, contact [support@joinfoundry.xyz](mailto:support@joinfoundry.xyz) from your account email.

## What Happens When Settings Change

- Turning two-factor authentication on or off, replacing your authenticator, or generating new recovery codes signs out all other active sessions.
- Foundry emails you each time with **Your Foundry Security Settings Changed**. If you did not make the change, secure your account and contact support.
- Changing your account email also requires an authenticator or recovery code while two-factor authentication is enabled. See [Your Account and Sign-In](/help/foundry/account-and-sign-in#change-your-email).

## Limits

| Item | Detail |
| --- | --- |
| Authenticator code | 6 digits, rotates every 30 seconds |
| Setup key | Expires after 10 minutes |
| Sign-in request | Expires after 5 minutes |
| Failed code attempts | Temporarily rate-limited after repeated incorrect codes |
| Recovery codes | 10 per set, each usable once |

For how Foundry protects accounts more broadly, see [Security & Trust](/help/foundry/security-and-trust#account-protection-abuse-prevention).
