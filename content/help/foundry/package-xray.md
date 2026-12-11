---
title: "Package X-Ray"
description: "What Foundry checks in every Marketplace release file, how Package X-Ray v2 inspects binaries, APKs, AI skills, and lockfiles, and how to verify downloads offline with Ed25519 attestations."
keywords: [xray, x-ray, file inspection, malware, scan, checksum, sha-256, ed25519, attestation, badge, apk, lockfile, openssf, review required, threat detected, readme preview, whats inside]
---

Package X-Ray is Foundry's 100% self-hosted static security inspection engine for every Marketplace release file, Testing build, and public upload on [Package X-Ray](/try/package-xray). Nothing in a package is ever executed, and no uploaded files ever leave Foundry's servers.

## What Gets Checked

A Marketplace release file stays private until inspection passes. Inspection reads every file purely as data within fixed bounds:

- **Archive and Format Hardening**: Supports `.zip`, `.apk`, `.tar`, `.tar.gz`, and `.tgz` archives (up to four nested levels, 10,000 entries, and strict ratio/size limits). Rejects path traversal, duplicate or ambiguous paths, symlinks, encrypted entries, polyglot image/PDF payloads, RTLO spoofing, and double-extension spoofing (`readme.pdf.exe`). Images are fully decoded; PDFs are structurally parsed for active scripts and launch actions.
- **Deep Binary Forensics (PE, Mach-O, ELF)**: Computes per-section Shannon entropy, detects known packers (UPX, VMProtect, Themida), maps Import Address Table (IAT) APIs (process injection, credential access, keylogging, shell, persistence, network), extracts Windows Authenticode and macOS `LC_CODE_SIGNATURE` signing status, and scans bounded ASCII and UTF-16LE binary strings for embedded URLs and exfiltration endpoints.
- **Android APK Manifest and Signing Inspection**: Parses binary `AndroidManifest.xml` directly to surface package metadata, SDK targets, debuggable flags, cleartext traffic, sensitive permissions (`READ_SMS`, `BIND_ACCESSIBILITY_SERVICE`, `REQUEST_INSTALL_PACKAGES`, `RECORD_AUDIO`, and similar), and APK v1/v2/v3 signing certificate SHA-256 fingerprints.
- **AI and Supply-Chain Shield**: Scans all text and markdown files (including `SKILL.md`, `CLAUDE.md`, `AGENTS.md`, and MCP manifests) for invisible Unicode Tag smuggling (`U+E0000`-`U+E007F`), Trojan Source bidirectional overrides, AI prompt-injection patterns, npm/Python/IDE/Git install hooks (`postinstall`, `.vscode/tasks.json` `folderOpen`, `.git/hooks/*`), and commodity infostealer or webhook exfiltration sinks.
- **Self-Hosted OpenSSF Lockfile Audit**: Parses `package-lock.json`, `pnpm-lock.yaml`, `yarn.lock`, `requirements.txt`, `Cargo.lock`, and `package.json` locally against Foundry's MongoDB snapshot of active OpenSSF `MAL-*` malicious-package advisories (`npm`, `PyPI`, `crates.io`).
- **Known-Threat Hashes and Byte Signatures**: Checks every file's SHA-256 and SHA-1 hashes against ESET `malware-ioc` indicators plus Foundry's native byte-signature rules (EICAR test signature, reverse shells, Defender/AMSI tampering, cryptocurrency clippers, Stratum miners, C2 stagers, and multi-target stealer bundles).
- **Release-to-Release Anti-Rug-Pull Guard**: Compares every new Marketplace release against the product's previous published release. Sudden high-risk jumps (such as a readable-source release introducing unsigned compiled binaries, a code-signing certificate change or removal, newly flagged signals, or simultaneous new install hooks and credential access) escalate automatically to human review. Unexpected standalone executables inside pure Audio or Game Assets listings also require review.

> [!NOTE]
> Package X-Ray is an automated static inspection and transparency system, not an absolute guarantee that arbitrary compiled binaries are safe. Always review a package's Trust Tier, Code-Signing status, and Capability Diff before running it, and report anything suspicious from its listing.

## Package X-Ray Trust Tiers

Every inspected file receives an evidence-based Trust Tier derived solely from static signals:

- **X-Ray Verified: Transparent Source**: 100% readable source code, zero compiled binaries, zero obfuscation, zero hidden Unicode, and zero flagged security signals.
- **X-Ray Inspected: Signed Binary**: Compiled executable or Android APK with a valid Authenticode, Apple, or APK developer code signature, normal entropy, and zero flagged signals.
- **X-Ray Inspected: Unsigned Binary**: Passed static, entropy, import, string, and signature checks, but is unsigned (buyers should expect Windows SmartScreen or macOS Gatekeeper prompts).
- **X-Ray Inspected: Media & Assets**: Non-code media, textures, audio, fonts, or documents.
- **Flagged Signals**: Contains obfuscation, packed sections, suspicious binary APIs, hidden Unicode, exfiltration indicators, signature matches, or malicious dependencies.

## What Buyers See

On any product page, open the **Deliverables** tab or click the **Package X-Ray** badge in the purchase panel:

| Section | What it shows |
| --- | --- |
| Release Diff Banner | Compares the latest release against the prior published version, highlighting newly added outbound hosts, binaries, install hooks, touchpoints, APK permissions, or signing-certificate changes. |
| Source Readability | Readable source, mixed source and binaries, compiled binaries only, or media and non-code assets, with file counts by extension and obfuscation notice. |
| Binary & Code Signing | Executable format (PE, Mach-O, ELF), Authenticode / Apple signer identity or unsigned warning, max section entropy, binary-string scan status, and flagged binary APIs. |
| Android APK Manifest | Package ID, version, min/target SDK, release vs debuggable build, signing cert SHA-256, and sensitive permissions. |
| AI & Supply-Chain Shield | Hidden Unicode, Bidi/Trojan Source, AI prompt-injection checks, install/IDE hooks, infostealer/webhook sinks, byte-signature checks, and OpenSSF lockfile audit counts. |
| Network Footprint | Public hostnames extracted across source files and compiled binary strings. |
| System Touchpoints | Shell execution, filesystem writes, system or registry config, and environment or credential paths. |
| Cryptographic Integrity | File SHA-256 checksum plus 1-click PowerShell (`Get-FileHash`), macOS (`shasum -a 256`), and Linux (`sha256sum`) verification commands. |
| Publisher Trust | Verified Creator identity, [Proofline](/help/foundry/security-and-trust#proofline) status, and shipped Foundry product count. |

The card reports counts, flags, certificates, and public hostnames only. It never exposes a seller's source code, file contents, or internal paths unless the seller explicitly enables **Files & README Preview**.

## Ed25519 Signed Attestations & Live README Badges

Every listed Marketplace product's Package X-Ray can be verified offline and embedded anywhere:

- **Download Signed Attestation (`.json`)**: Downloads a canonical JSON summary of the latest release's SHA-256 checksums, Trust Tier, and X-Ray signals signed with Foundry's persistent Ed25519 signing key (`/api/public/xray-attestations/:id.json`).
- **Public Verification Keys**: Verify any downloaded attestation offline against Foundry's published Ed25519 JWK set at `https://api.joinfoundry.xyz/.well-known/foundry-xray-keys.json`.
- **Embed README Badge**: Open **Embed README Badge** on any product's X-Ray footer to copy a live self-contained SVG badge (Compact Pill or Full Card) in Markdown or HTML. Badges update automatically on every new release and work on both light and dark GitHub READMEs.

## Files and README Preview

For a ZIP package, the seller can choose to show its contents before purchase. Buyers then see the package's file count, unpacked size and file types, and can choose **Inspect Files & README** to read its README and the full file list. After you get a product, **Explore Contents** in [Your Library](/workspace/library) lets you browse a ZIP package file by file before downloading it.

## Inspection Results for Sellers

Each file in your release shows its inspection status:

| Status | What to do |
| --- | --- |
| Awaiting Inspection or Inspecting File | Nothing yet. The upload is saved and private while the checks run. |
| Inspection Passed | The file can be published. This is a static inspection result, not a guarantee of safety. |
| Inspection Failed | The checks couldn't finish. Your upload is saved. Choose **Retry Inspection** on the release or in [My Files](/workspace/files). |
| File Rejected | The contents don't match the file's format. Upload a corrected file. |
| Review Required | Flagged for human review (for example, packed binary, unexpected executable in an asset category, Gatekeeper bypass, or a high-risk release capability jump). Contact Foundry support with the file name or upload a corrected build. |
| Threat Detected | Matches known-threat hashes, OpenSSF malicious packages, or high-confidence malware signatures and can't be published or downloaded. Remove the file from the draft and upload a clean build. |

See [Selling and Storefronts](/help/foundry/selling-and-storefronts#upload-releases) for the rest of the release steps.
