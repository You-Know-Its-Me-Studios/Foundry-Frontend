---
title: "Security & Trust"
description: "How Package X-Ray inspects uploaded files, how Proofline is earned, and how Foundry isolates downloads, processes payments, and protects accounts and identity verification data."
keywords: [security, trust, safety, malware, file inspection, scanning, stripe, payments, status, vulnerability, proofline, package x-ray]
---

This page explains how Package X-Ray inspects uploaded files, how Proofline is earned, and how Foundry isolates downloads, processes payments, and protects member accounts and identity verification data.

## Automated File Inspection & Isolated Delivery

Every file uploaded to Foundry, Alloy, Courses or the Marketplace passes automated file inspection and a known-threat check before it becomes downloadable, and each Marketplace release file gets a [Package X-Ray](#package-xray) summary. Files that fail inspection or trigger a threat detection are quarantined and blocked from distribution.

Approved downloads are served from isolated Cloudflare R2 delivery origins using short-lived, signed access links. For ZIP packages where the creator turns on the preview, buyers can inspect the file list and README in the browser, in the product page's **Package X-Ray: Files & README** section, before downloading anything to their machine.

## Package X-Ray {#package-xray}

Package X-Ray inspects every Marketplace release file before anyone can download it. It reads files without running them: archives are opened within fixed size and file-count limits, and binaries and PDFs are examined as data. Nothing in a package is executed.

Each file's Package X-Ray card shows buyers:

- **Source Readability**: whether it holds readable source or compiled binaries, broken down by file extension, and whether obfuscated or heavily minified code was found.
- **Network Footprint**: the public hostnames the package names, so you can see where it may connect.
- **System Touchpoints**: the kinds of system access its code refers to: shell execution, filesystem writes, system or registry configuration, and environment or credential paths.
- **Cryptographic Integrity**: its SHA-256 checksum, so a download can be checked against it.
- **Publisher Trust**: whether the seller has earned Proofline or verified their identity, and how many products they have shipped on Foundry.
- A **Files & README** preview of the package, when the seller turns it on.

Package X-Ray never shows a seller's source code, file contents, names or secrets. It reports counts, categories and hostnames only. When very large text files could be read only in part, the card says it is a partial scan.

> [!WARNING]
> Package X-Ray is an automated static summary, not a guarantee that a file is safe. Review a package before you run it, and report anything suspicious from its listing.

[Package X-Ray](/help/foundry/package-xray) explains how to read each part of the card.

## Proofline

The green Proofline mark appears on a member's Profile, Storefront and Package X-Ray cards when Foundry's records show all four milestones:

1. **Verified identity.** Government-ID verification through Didit.
2. **Shipped work.** At least one listed Marketplace product, with its files cleared by Package X-Ray, or a published course.
3. **Real traction.** 5 unique members across your work through purchases, free claims, downloads or course enrollments, or 1 accepted team role on a public project.
4. **Complete profile in good standing.** A profile photo and bio, and no active restriction on the account.

Proofline is computed automatically from platform activity each time it is shown. It cannot be bought, requested or edited by hand, and it is removed on its own if a milestone stops holding, such as when an account's standing changes. Track your progress in [Profile Settings](/workspace/settings?tab=profile), and read [Profiles and Proofline](/help/foundry/profiles-and-proofline) for exactly what counts toward each milestone.

## Direct Stripe Payments & Zero Payout Holds

All paid memberships and Marketplace transactions are processed by Stripe. Foundry never sees or stores full credit card numbers or bank account credentials.

Paid Marketplace sales run as direct charges on the seller's own Stripe Connected Account. Sellers receive payouts directly on Stripe's schedule rather than waiting on Foundry to hold or manually release funds. See [Payouts and Refunds](/help/foundry/payouts-and-refunds).

## Account Protection & Abuse Prevention

Passwords are stored as salted hashes, and application sessions use HTTP-only cookies. Members can turn on time-based (TOTP) multi-factor authentication and add passkeys on the [Security](/workspace/security) page, and review or sign out signed-in devices in [Account & Sign-In](/workspace/account). See [Two-Factor Authentication](/help/foundry/two-factor-authentication), [Passkeys](/help/foundry/passkeys) and [Your Account and Sign-In](/help/foundry/account-and-sign-in).

Authentication endpoints and anonymous free downloads are protected by Cloudflare Turnstile and rate limiting to block automated credential stuffing and download abuse.

## Privacy-First Identity Verification

Paid selling requires government-ID verification handled by Didit. Foundry receives only the verification decision and check references, never your ID images, selfie or face data. Didit destroys captured verification images and biometric data within 30 days. See the [Biometric Data Policy](/biometric-data-policy) for full details, and [Identity Verification](/help/foundry/identity-verification) for how to verify. A verified identity is also the first [Proofline](#proofline) milestone.

## Live Uptime & Service Status

Check live availability and incident history for Foundry Web, Foundry API and Alloy Workspaces anytime at [status.joinfoundry.xyz](https://status.joinfoundry.xyz).

## Reporting Vulnerabilities or Malicious Files

If you discover a security issue, suspicious package or rights violation, report it directly from the listing or email [legal@joinfoundry.xyz](mailto:legal@joinfoundry.xyz). For general account support, email [support@joinfoundry.xyz](mailto:support@joinfoundry.xyz). [Reporting and Moderation](/help/foundry/reporting-and-moderation) explains what happens after you report.
