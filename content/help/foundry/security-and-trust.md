---
title: "Security & Trust"
description: "How Package X-Ray inspects uploads, how Proofline works, and how Foundry isolates downloads, processes Stripe payments, and protects account and identity data."
keywords: [security, trust, safety, malware, file inspection, scanning, stripe, payments, status, vulnerability, proofline, package x-ray]
---

This page summarizes how Foundry inspects uploaded files, awards Proofline, processes payments through Stripe, and protects account access and identity verification records.

## Automated File Inspection and Isolated Delivery

Every file uploaded to Foundry, Alloy, Courses, Glint, UX Testing, or the Marketplace undergoes automated static inspection and threat screening before becoming downloadable. Files that fail inspection or trigger threat detection are quarantined and blocked from distribution.

Approved downloads are served from isolated delivery origins using temporary signed download links. When enabled by a Marketplace seller, buyers can also preview a ZIP package's file list and README before downloading.

## Package X-Ray {#package-xray}

Package X-Ray inspects every Marketplace release file, Glint browser-game build, and UX Testing APK or ZIP upload statically on Foundry's own servers without executing uploaded code or sending files to third-party scanning vendors. Archives, executables, APKs, and documents are parsed strictly as data within fixed bounds.

Each Package X-Ray summary gives buyers, players, and testers clear static evidence before running a download:

- **Trust Tier and Release Diff**: classifies each file (`Transparent Source`, `Signed Binary`, `Unsigned Binary`, `Media & Assets`, or `Flagged Signals`) and compares Marketplace releases against prior versions, escalating sudden high-risk capability jumps to human review.
- **Source, Binary, and APK Signals**: reports file types, readability, obfuscation checks, code-signing metadata, executable API touchpoints, and Android APK manifest permissions.
- **Supply-Chain and Dependency Checks**: scans text, scripts, AI skill files, install hooks, and dependency lockfiles for tampering patterns and known malicious advisories.
- **Network Footprint and System Touchpoints**: lists referenced public hostnames alongside shell, filesystem, system config, and credential path indicators.
- **Cryptographic Verification**: publishes SHA-256 checksums, offline Ed25519-signed attestation files verifiable against Foundry's public key set (`/.well-known/foundry-xray-keys.json`), and live README status badges.
- **Publisher Trust**: shows the creator's [Proofline](#proofline) status and shipped Foundry catalog count.

> [!WARNING]
> Package X-Ray provides static transparency and threat screening, not an absolute guarantee that arbitrary compiled binaries are safe. Review a package's Trust Tier, code-signing status, and release diff before running it, and report anything suspicious from its listing.

See [Package X-Ray](/help/foundry/package-xray) for full check details, seller inspection statuses, and offline verification instructions.

## Proofline

The green **Proofline Approved** mark appears on a member's Profile, Storefront, Alloy Pulse posts, Glint creator page, and Package X-Ray cards once Foundry's records confirm four automatic milestones:

1. **Verified identity**: government-ID verification completed through Didit.
2. **Shipped work**: at least one listed Marketplace product cleared by Package X-Ray, or one published course.
3. **Member traction**: 5 unique members across your work (purchases, free claims, signed-in downloads, or course enrollments), or 1 accepted role on a public project team.
4. **Complete profile in good standing**: a profile photo and bio with no active account restriction or hidden profile.

Proofline is derived solely from platform records. It cannot be purchased, requested, or edited manually, and is removed automatically if a milestone is no longer met. Track your milestones in [Profile & Resume](/workspace/profile) and read [Profiles and Proofline](/help/foundry/profiles-and-proofline) for full details.

## Direct Stripe Payments

Paid memberships, Marketplace products, Courses, paid Glint games, Foundry Live monetization, and paid UX Testing reports are processed by Stripe. Foundry never receives or stores full credit card numbers or bank account credentials.

Creator sales and paid UX Testing unlocks run directly through connected Stripe accounts. Stripe pays creators and testers on its own payout schedule without Foundry holding funds. See [Payouts and Refunds](/help/foundry/payouts-and-refunds).

## Account Protection & Abuse Prevention

Passwords are stored as salted cryptographic hashes, and web sessions use HTTP-only cookies. Manage time-based (TOTP) two-factor authentication and passkeys in [Security](/workspace/security), and inspect or sign out active sessions in [Account & sign-in](/workspace/account). See [Two-Factor Authentication](/help/foundry/two-factor-authentication), [Passkeys](/help/foundry/passkeys), and [Your Account and Sign-In](/help/foundry/account-and-sign-in).

Authentication flows and anonymous free downloads use automated bot verification and rate limiting to stop credential stuffing and automated download abuse.

## Identity Verification Privacy {#privacy-first-identity-verification}

Monetized selling, paid project roles, and Adult (18+) access require government-ID verification handled by Didit. Foundry receives only the verification decision and encrypted check references, never your ID images, selfie, or face geometry. Didit permanently deletes captured verification images and biometric data within 30 days. Read the [Biometric Data Policy](/biometric-data-policy) and [Identity Verification](/help/foundry/identity-verification) for full details. A verified identity also satisfies the first [Proofline](#proofline) milestone.

## Live Uptime and Service Status

Check live availability and incident history for Foundry Web, Foundry API, Alloy Workspaces, and Glint at [status.joinfoundry.xyz](https://status.joinfoundry.xyz).

## Reporting Vulnerabilities or Malicious Files

Report suspicious listings directly from the product, game, or test page, or email security and rights reports to [legal@joinfoundry.xyz](mailto:legal@joinfoundry.xyz). For general account support, email [support@joinfoundry.xyz](mailto:support@joinfoundry.xyz). See [Reporting and Moderation](/help/foundry/reporting-and-moderation) for how reports are handled.
