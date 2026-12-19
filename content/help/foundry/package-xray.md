---
title: "Package X-Ray"
description: "What Foundry's static file inspection checks across Marketplace releases, Glint builds, Testing builds, and guest uploads, plus Trust Tiers and offline Ed25519 verification."
keywords: [xray, x-ray, file inspection, malware, scan, checksum, sha-256, ed25519, attestation, badge, apk, lockfile, review required, threat detected, readme preview]
---

Package X-Ray is Foundry's static security inspection engine for Marketplace release files, Glint browser-game builds, UX Testing uploads, and standalone checks on [Package X-Ray](/try/package-xray). Inspection runs entirely on Foundry's infrastructure without executing uploaded code or sending files to third-party scanning services.

## What Gets Checked

Uploaded release and build files stay private until static inspection passes. Every file is parsed purely as data within strict size and structural bounds:

- **Archive and Format Checks**: Inspects `.zip`, `.apk`, `.tar`, `.tar.gz`, and `.tgz` archives within bounded nesting, entry, and expansion limits. Blocks path traversal, duplicate or ambiguous paths, symlinks, encrypted archive entries, polyglot image or PDF payloads, right-to-left filename spoofing, and double-extension spoofing (`readme.pdf.exe`). Images are decoded and validated; PDFs are parsed for active scripts and launch actions.
- **Executable Binary Analysis (PE, Mach-O, ELF)**: Measures section entropy, checks for packed or obfuscated executables, inspects imported system APIs (process injection, credential access, input capture, shell execution, persistence, and networking), extracts Windows Authenticode and macOS code-signing details, and scans readable strings for embedded URLs and endpoints.
- **Android APK Manifest and Signing Inspection**: Parses `AndroidManifest.xml` to surface package ID, SDK targets, debuggable and cleartext traffic flags, sensitive permissions (`READ_SMS`, `BIND_ACCESSIBILITY_SERVICE`, `REQUEST_INSTALL_PACKAGES`, `RECORD_AUDIO`, and similar), and APK signing certificate SHA-256 fingerprints.
- **Text, AI Skill, and Supply-Chain Checks**: Scans text, source, and markdown files (including `SKILL.md`, `CLAUDE.md`, `AGENTS.md`, and MCP manifests) for hidden Unicode characters, bidirectional text overrides, prompt-injection patterns, automatic install or IDE hooks (`postinstall`, `.vscode/tasks.json`, `.git/hooks/*`), and suspicious exfiltration patterns.
- **Dependency Lockfile Audit**: Parses common lockfiles (`package-lock.json`, `pnpm-lock.yaml`, `yarn.lock`, `requirements.txt`, `Cargo.lock`, and `package.json`) against active malicious-package advisories.
- **Known-Threat Matching**: Checks file cryptographic hashes and static threat signatures to block known malicious payloads before distribution.
- **Glint Web Build Awareness**: For Glint builds, standard minified production JavaScript bundles (such as Vite, Rollup, esbuild, Three.js, Unity, Godot, and `glint.js`) are recognized so normal web game builds are not flagged as obfuscation.
- **Release-to-Release Capability Diffs**: Compares each new Marketplace release against the prior published version. High-risk shifts (such as a source-only product introducing unsigned executables, a changed or removed code-signing certificate, newly flagged signals, or added install hooks combined with credential access) escalate automatically to human review. Unexpected standalone executables inside pure audio or art asset listings also trigger review.

> [!NOTE]
> Package X-Ray is an automated static inspection and transparency tool, not an absolute guarantee that arbitrary compiled binaries are safe. Review a package's Trust Tier, code-signing status, and release diff before running it, and report anything suspicious from its listing.

## Package X-Ray Trust Tiers

Each inspected package receives an evidence-based Trust Tier from its static signals:

- **X-Ray Verified: Transparent Source**: Readable source code with no compiled binaries, no obfuscation, no hidden Unicode, and no flagged security signals.
- **X-Ray Inspected: Signed Binary**: Compiled executable or Android APK carrying a valid Authenticode, Apple, or APK developer code signature, normal entropy, and no flagged signals.
- **X-Ray Inspected: Unsigned Binary**: Passed static structure, entropy, import, string, and threat checks without a developer code signature (expect Windows SmartScreen or macOS Gatekeeper prompts).
- **X-Ray Inspected: Media & Assets**: Non-code media, textures, audio, fonts, or documents.
- **Flagged Signals**: Contains obfuscation, packed sections, high-risk binary APIs, hidden Unicode, exfiltration indicators, threat matches, or known malicious dependencies.

## What Buyers and Players See

On Marketplace product pages, open the **Deliverables** tab or select the **Package X-Ray** badge in the purchase panel. Glint games display a build summary on the game page and full details inside Glint Studio, and UX Testing campaigns show X-Ray summaries on downloadable APK and ZIP builds.

| Section | What it shows |
| --- | --- |
| Release Diff Banner | Highlights changes from the prior published release, including new outbound hosts, binaries, install hooks, touchpoints, APK permissions, or signing-certificate changes. |
| Source Readability | Readable source, mixed source and binaries, compiled binaries only, or media/assets, with file counts by extension and any obfuscation notice. |
| Binary & Code Signing | Executable format (PE, Mach-O, ELF), Authenticode or Apple signer identity (or unsigned warning), entropy status, string scan summary, and flagged binary APIs. |
| Android APK Manifest | Package ID, version, min/target SDK, release vs debuggable state, signing certificate SHA-256, and sensitive permissions. |
| Supply-Chain & Script Signals | Hidden Unicode, bidirectional overrides, prompt-injection checks, install/IDE hooks, exfiltration indicators, threat checks, and dependency lockfile audit counts. |
| Network Footprint | Public hostnames referenced in source files and compiled binary strings. |
| System Touchpoints | Shell execution, filesystem writes, system or registry config, and environment or credential paths. |
| Cryptographic Integrity | File SHA-256 checksum with 1-click PowerShell (`Get-FileHash`), macOS (`shasum -a 256`), and Linux (`sha256sum`) verification commands. |
| Publisher Trust | [Proofline](/help/foundry/security-and-trust#proofline) status and shipped Foundry product count. |

The summary reports counts, flags, signing metadata, and public hostnames only. It never exposes private source code, file contents, or internal paths unless the seller opts in to **Files & README Preview**.

## Ed25519 Signed Attestations and Live README Badges

Every listed Marketplace product's Package X-Ray report supports offline verification and external embeds:

- **Download Signed Attestation (`.json`)**: Downloads a canonical JSON record of the latest release's SHA-256 checksums, Trust Tier, and X-Ray signals signed with Foundry's Ed25519 signing key.
- **Public Verification Keys**: Verify any downloaded attestation offline against Foundry's published Ed25519 JWK set at `https://api.joinfoundry.xyz/.well-known/foundry-xray-keys.json`.
- **Embed README Badge**: Open **Embed README Badge** in a product's X-Ray footer to copy a live SVG badge (Compact Pill or Full Card) in Markdown or HTML. Badges update automatically with each new release.

## Files and README Preview

For ZIP packages, sellers can enable pre-purchase browsing. Buyers see the file count, unpacked size, and file types, and can choose **Inspect Files & README** to read the README and file list before purchasing. After acquiring a product, **Explore Contents** in [Your Library](/workspace/library) lets you browse ZIP files in the browser before downloading.

## Inspection Results for Sellers

Each uploaded file displays its current inspection status:

| Status | What to do |
| --- | --- |
| Awaiting Inspection or Inspecting File | Wait for checks to finish. The file stays private while scanning. |
| Inspection Passed | Ready to publish. Static inspection provides transparency rather than a guarantee of safety. |
| Inspection Failed | The check could not complete. Your upload is saved; choose **Retry Inspection** on the release or in [My Files](/workspace/files). |
| File Rejected | Contents do not match the declared format or violate archive safety rules. Upload a corrected file. |
| Review Required | Escalated for human review (for example, a packed binary, unexpected executable in an asset category, or a high-risk release capability jump). Contact [support@joinfoundry.xyz](mailto:support@joinfoundry.xyz) with the file name or upload a revised build. |
| Threat Detected | Matched a known threat signature or malicious package advisory and cannot be published or downloaded. Remove the file from the draft and upload a clean build. |

See [Selling and Storefronts](/help/foundry/selling-and-storefronts#upload-releases) for the remaining release steps.
