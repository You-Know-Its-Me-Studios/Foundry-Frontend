---
title: "Passkeys"
description: "Add a passkey to your Foundry account, sign in with your fingerprint, face or device PIN, and rename or remove passkeys."
keywords: [passkey, passwordless, webauthn, fingerprint, face id, touch id, windows hello, security key, biometric]
---

A passkey lets you sign in with your fingerprint, face or device PIN instead of typing your password. Your device or password manager creates and keeps it. One passkey signs you in to Foundry, Alloy and Foundry Play.

A passkey is an extra way to sign in. Your password, Google and GitHub sign-in keep working as before.

## What You Need

- A browser and a device that support passkeys, such as a phone, a computer with a fingerprint reader or PIN, a password manager, or a hardware security key.
- Your current password, or for accounts without a password, your connected Google or GitHub account.

If your browser can't use passkeys, the Security page says so and the sign-in page doesn't show the passkey button.

## Add a Passkey

1. Open [Security](/workspace/security) and choose **Add a Passkey**.
2. If Foundry asks you to **Confirm Your Sign-In**, do so. See [Confirming It's You](/help/foundry/two-factor-authentication#confirming-its-you).
3. Enter a **Passkey Name** that tells you which device it's on, then choose **Create Passkey**.
4. If you turned on [two-factor authentication](/help/foundry/two-factor-authentication), enter a code from your authenticator app, or a recovery code.
5. Follow your device's prompt to create the passkey.

The same controls also appear in the account pages of Alloy and Foundry Play.

## Sign In With a Passkey

1. On the sign-in page, choose **Sign In with a Passkey**.
2. Pick the passkey if your device asks, then verify with your fingerprint, face or device PIN.

If you turned on [two-factor authentication](/help/foundry/two-factor-authentication), a passkey sign-in doesn't ask for an authenticator code, because your device already verified you. Signing in with your password, Google or GitHub still asks for one.

## Rename or Remove a Passkey

Security lists each passkey with its name, the date you added it and the date you last used it.

- Choose **Rename**, change the name and choose **Save Name**.
- Choose **Remove**, confirm your sign-in if asked, then choose **Remove Passkey**.

> [!NOTE]
> Removing a passkey from Foundry doesn't delete it from your device or password manager. Delete it there too, or your device will keep offering a passkey that no longer works.

Removing your last passkey doesn't lock you out. You can still sign in with your password, Google or GitHub.

## If You Lose a Device

Sign in with your password, Google or GitHub, open [Security](/workspace/security) and remove that device's passkey.

## If Someone Else May Have Your Account

Resetting or changing your password doesn't remove passkeys, and a passkey signs in without your password. Open [Security](/workspace/security), remove every passkey you don't recognize, then change your password. See [Your Account and Sign-In](/help/foundry/account-and-sign-in#change-your-password).

## What Happens When Passkeys Change

- Foundry emails you each time a passkey is added or removed, with **Your Foundry Security Settings Changed**. If you didn't add a passkey, remove it on Security, change your password and contact [support@joinfoundry.xyz](mailto:support@joinfoundry.xyz).
- Your other signed-in devices stay signed in.

## Limits

| Item | Limit |
| --- | --- |
| Passkeys per account | 10 |
| Passkey name | 60 characters |
| Passkey prompt | Expires after 5 minutes |
| Sign-in confirmation | Lasts 5 minutes |
