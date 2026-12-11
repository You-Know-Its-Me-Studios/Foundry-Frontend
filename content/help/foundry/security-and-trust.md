---
title: "Security & Trust"
description: "How Package X-Ray inspects uploaded files, how Proofline is earned, and how Foundry isolates downloads, processes payments, and protects accounts and identity verification data."
keywords: [security, trust, safety, malware, file inspection, scanning, stripe, payments, status, vulnerability, proofline, package x-ray]
---

This page explains how Foundry checks uploaded files, awards the Proofline badge, takes payments through Stripe and protects your account and identity verification data.

## Automated File Inspection & Isolated Delivery

Every file uploaded to Foundry, Alloy, Courses or the Marketplace passes automated file inspection and a known-threat check before it becomes downloadable, and each Marketplace release file gets a [Package X-Ray](#package-xray) summary. Files that fail inspection or trigger a threat detection are quarantined and blocked from distribution.

Approved downloads are served from isolated Cloudflare R2 delivery origins using short-lived, signed access links. When a seller enables previews on a ZIP package, buyers can view its file list and README in the product page's **Package X-Ray: Files & README** section before downloading.

## Package X-Ray {#package-xray}

Package X-Ray v2 inspects every Marketplace release file before anyone can download it, running 100% on Foundry's own servers with zero files sent to third-party scanning vendors. It never runs uploaded files. Archives (`.zip`, `.apk`, `.tar`, `.tar.gz`, `.tgz`) are opened within fixed size and file-count limits, and executables and PDFs are read strictly as data.

Each file's Package X-Ray card shows buyers:

- **Trust Tier & Release Diff**: an evidence-based classification (`Transparent Source`, `Signed Binary`, `Unsigned Binary`, `Media & Assets`, or `Flagged Signals`) plus a capability diff against the previous published release. Sudden high-risk capability jumps (such as signing-certificate swaps or readable-source releases introducing unsigned binaries) escalate automatically to human review.
- **Source Readability**: readable source vs compiled binaries by extension, plus obfuscation detection.
- **Binary & Code Signing**: PE, Mach-O, and ELF section entropy, packer detection, Windows Authenticode or macOS signature identity, suspicious IAT API checks, and binary-string scanning.
- **Android APK Manifest**: package ID, SDK targets, signing certificate fingerprint, and sensitive Android permissions.
- **AI & Supply-Chain Shield**: invisible Unicode Tag smuggling, Trojan Source Bidi overrides, AI skill prompt-injection checks, npm/IDE/Git install hooks, infostealer/webhook sinks, native malware byte signatures, and local OpenSSF `malicious-packages` lockfile auditing.
- **Network Footprint & System Touchpoints**: public hostnames and shell, filesystem, registry, or credential touchpoints extracted across source files and compiled binary strings.
- **Cryptographic Integrity & Offline Proof**: SHA-256 checksum, 1-click PowerShell/macOS/Linux verify commands, downloadable Ed25519-signed attestation JSON (verifiable via `/.well-known/foundry-xray-keys.json`), and live embeddable README SVG badges.
- **Publisher Trust**: whether the seller has earned Proofline or verified their identity, and how many products they have shipped on Foundry.

Package X-Ray never shows a seller's source code, file contents, or internal paths unless the seller opts into **Files & README Preview**. When text files are too large to read in full, the card clearly marks a partial scan.

> [!WARNING]
> Package X-Ray is an automated static inspection and cryptographic transparency system, not a guarantee that an arbitrary binary is safe. Review a package's Trust Tier, code-signing status, and capability diff before running it, and report anything suspicious from its listing.

[Package X-Ray](/help/foundry/package-xray) explains every check and verification tool in detail.

## Proofline

The green Proofline mark appears on a member's Profile, Storefront and Package X-Ray cards when Foundry's records show all four milestones:

1. **Verified identity.** Government-ID verification through Didit.
2. **Shipped work.** At least one listed Marketplace product, with its files cleared by Package X-Ray, or a published course.
3. **Member traction.** 5 unique members across your work through purchases, free claims, downloads or course enrollments, or 1 accepted team role on a public project.
4. **Complete profile in good standing.** A profile photo and bio, and no active restriction on the account.

Foundry works out Proofline from platform activity. It can't be bought, requested or edited by hand, and it's removed automatically if you stop meeting a requirement, for example after an account restriction. Track your progress in [Profile Settings](/workspace/settings?tab=profile), and read [Profiles and Proofline](/help/foundry/profiles-and-proofline) for exactly what counts toward each milestone.

## Direct Stripe Payments & Zero Payout Holds

All paid memberships and Marketplace transactions are processed by Stripe. Foundry never sees or stores full credit card numbers or bank account credentials.

Paid Marketplace sales run as direct charges on the seller's own Stripe Connected Account. Stripe pays sellers on its own schedule, and Foundry doesn't hold or release their funds. See [Payouts and Refunds](/help/foundry/payouts-and-refunds).

## Account Protection & Abuse Prevention

Passwords are stored as salted hashes, and application sessions use HTTP-only cookies. Members can turn on time-based (TOTP) multi-factor authentication and add passkeys on the [Security](/workspace/security) page, and review or sign out signed-in devices in [Account & Sign-In](/workspace/account). See [Two-Factor Authentication](/help/foundry/two-factor-authentication), [Passkeys](/help/foundry/passkeys) and [Your Account and Sign-In](/help/foundry/account-and-sign-in).

Authentication endpoints and anonymous free downloads are protected by Cloudflare Turnstile and rate limiting to block automated credential stuffing and download abuse.

## Identity Verification Privacy {#privacy-first-identity-verification}

Paid selling requires government-ID verification handled by Didit. Foundry receives only the verification decision and check references, never your ID images, selfie or face data. Didit destroys captured verification images and biometric data within 30 days. See the [Biometric Data Policy](/biometric-data-policy) for full details, and [Identity Verification](/help/foundry/identity-verification) for how to verify. A verified identity is also the first [Proofline](#proofline) milestone.

## Live Uptime & Service Status

Check live availability and incident history for Foundry Web, Foundry API and Alloy Workspaces at [status.joinfoundry.xyz](https://status.joinfoundry.xyz).

## Reporting Vulnerabilities or Malicious Files

If you discover a security issue, suspicious package or rights violation, report it directly from the listing or email [legal@joinfoundry.xyz](mailto:legal@joinfoundry.xyz). For general account support, email [support@joinfoundry.xyz](mailto:support@joinfoundry.xyz). [Reporting and Moderation](/help/foundry/reporting-and-moderation) explains what happens after you report.
