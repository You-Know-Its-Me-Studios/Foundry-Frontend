---
title: "Passkeys"
description: "Add a passkey to your Foundry account, sign in with your fingerprint, face, or device PIN, and rename or remove passkeys."
keywords: [passkey, passwordless, webauthn, fingerprint, face id, touch id, windows hello, security key, biometric]
---

A passkey lets you sign in with your fingerprint, face, or device PIN instead of typing a password. Your device or password manager creates and stores it, and one passkey signs you in across Foundry, Alloy, and Glint.

A passkey is an additional sign-in method. Your password, Google, and GitHub sign-in continue working as before.

## What You Need

- A browser and device that support passkeys, such as a phone, a computer with a fingerprint reader or PIN, a password manager, or a hardware security key.
- Your current password, or for accounts without a password, your connected Google or GitHub account.

Passkey controls appear only in browsers that support them.

## Add a Passkey

1. Open [Security](/workspace/security) and choose **Add a Passkey**.
2. If Foundry asks you to **Confirm Your Sign-In**, complete the prompt. See [Confirming It's You](/help/foundry/two-factor-authentication#confirming-its-you).
3. Enter a **Passkey Name** identifying the device, then choose **Create Passkey**.
4. If you enabled [two-factor authentication](/help/foundry/two-factor-authentication), enter a code from your authenticator app or a recovery code.
5. Follow your device's prompt to create the passkey.

All passkeys are managed centrally in Foundry [Security](/workspace/security); Alloy and Glint account menus link back there.

## Sign In With a Passkey

1. On the sign-in page, choose **Sign In with a Passkey**.
2. Pick the passkey if your device prompts you, then verify with your fingerprint, face, or device PIN.

If you enabled [two-factor authentication](/help/foundry/two-factor-authentication), signing in with a passkey skips the authenticator code prompt because your device already verified you. Signing in with a password, Google, or GitHub still prompts for a code.

## Rename or Remove a Passkey

[Security](/workspace/security) lists each passkey with its name, date added, and last-used date.

- Choose **Rename** to change a passkey's label.
- Choose **Remove**, confirm your sign-in if prompted, then choose **Remove Passkey**.

> [!NOTE]
> Removing a passkey from Foundry does not delete it from your device or password manager. Delete it there as well so your device stops offering an inactive passkey.

Removing your last passkey does not lock you out. You can still sign in with your password, Google, or GitHub.

## If You Lose a Device

Sign in with your password, Google, or GitHub, open [Security](/workspace/security), and remove that device's passkey.

## If Someone Else May Have Your Account

Resetting or changing your password does not remove passkeys, and a passkey signs in without a password. Open [Security](/workspace/security), remove every passkey you do not recognize, and then change your password. See [Your Account and Sign-In](/help/foundry/account-and-sign-in#change-your-password).

## What Happens When Passkeys Change

- Foundry emails you whenever a passkey is added or removed with the subject **Your Foundry Security Settings Changed**. If you did not make the change, remove the passkey on [Security](/workspace/security), change your password, and contact [support@joinfoundry.xyz](mailto:support@joinfoundry.xyz).
- Your other signed-in devices stay signed in.

## Limits

| Item | Limit |
| --- | --- |
| Passkeys per account | 10 |
| Passkey name | 60 characters |
| Passkey prompt | Expires after 5 minutes |
| Sign-in confirmation | Lasts 5 minutes |
