---
title: "Business Card, Resume, Link-in-Bio, and Portfolios"
description: "Build 3D business cards, watermark-free resumes, link-in-bio hubs, live project presskits, custom-domain portfolios with NDA vaults and Hire Me leads, and try free guest tools."
keywords: [business card, 3d card, vcard, resume builder, docx, pdf export, link-in-bio, link hub, presskit, portfolio, custom domain, white-label, nda vault, hire me, leads, github importer, package xray]
---

Foundry includes free presence tools for sharing your work, credentials, and contact details, alongside Creator Suite and Foundry Complete publishing tools for custom-domain portfolios, gated NDA samples, and client inquiries. Several tools run directly in your browser without requiring an account.

## Overview of Presence Tools

| Tool | Route | Account Required | Plan Availability |
| --- | --- | --- | --- |
| **3D Business Card Studio** | [/business-card](/business-card) | Optional (required for live share link, QR code, and vCard) | Free |
| **Resume Builder** | [/try/resume](/try/resume) or [/workspace/profile](/workspace/profile) | Optional (signed-in members can export from their profile) | Free |
| **Link-in-Bio Hub** | [/workspace/link-hub](/workspace/link-hub) (public `/links/<slug>`) | Yes | Free; 30-day analytics on Creator Suite & Foundry Complete |
| **Live Project Presskit** | `/projects/<id>/presskit` | Yes (project owner) | Free |
| **White-Label Portfolio, NDA Vault & Hire Me** | [/workspace/publishing](/workspace/publishing) (public `/portfolio/<handle>`) | Yes | Creator Suite & Foundry Complete |
| **Guest GitHub Repo Importer** | [/try/github-import](/try/github-import) | No | Free |
| **Guest Package X-Ray** | [/try/package-xray](/try/package-xray) | No | Free |

## 3D Business Card Studio

Open [Business Card Studio](/business-card) to design and export a business card for free, with or without signing in.

- **Templates and Layout**: Choose from 6 unbranded starter templates or start from **Blank Canvas** for a custom layout. Switch between horizontal and vertical orientations and upload your own studio logo.
- **Preview and Print Exports**: Inspect your design in the interactive 3D preview, then export a 300-DPI PNG or a print-ready PDF directly from your browser.
- **Signed-In Sharing**: When signed in, publish a live card link (`/card/<token>`) with a scannable QR code and a downloadable vCard contact file.

## Resume Builder

Build and export clean, watermark-free resumes in PDF or Word (`.docx`) format:

- **Without Signing In**: Use the free local [Resume Builder](/try/resume) in your browser and export PDF or `.docx` files directly.
- **Signed-In Members**: Maintain your work history, skills, and projects in [Profile & Resume](/workspace/profile) and export formatted PDF or `.docx` resumes straight from your profile data. See [Profiles and Proofline](/help/foundry/profiles-and-proofline) for profile editing details.

## Link-in-Bio Hub

Configure your public hub at [Link-in-Bio Hub](/workspace/link-hub); once enabled, it publishes at `/links/<slug>`.

- **Included Free**: Choose from built-in visual themes and accent colors, add custom links with optional subtitles or featured highlights, and toggle automatic links to your Foundry Business Card, Portfolio, Storefront, and Glint games.
- **Analytics**: **Creator Suite** and **Foundry Complete** unlock 30-day page view and per-link click analytics inside [Link-in-Bio Hub](/workspace/link-hub). See [Pricing](/pricing).

## Live Project Presskits

Public projects automatically include a free **Live Project Presskit** at `/projects/<id>/presskit`, managed from the **Roadmap & Sharing** section in project management.

- Compiles your project overview, stage, platforms, media, milestones, verified team credits, Built With stack, and links into a dedicated press page.
- Updates automatically whenever you edit project details, team members, or milestones.
- Includes a downloadable Markdown fact sheet and a quick copy-link action for press and publisher outreach.

## White-Label Portfolios, Custom Domains, NDA Vault, and Hire Me Leads

Your Foundry profile and an external portfolio link are free for every member. Dedicated hosted portfolio publishing at `/portfolio/<handle>` is managed from [Portfolio Publishing](/workspace/publishing) and is included with **Creator Suite** and **Foundry Complete** (see [Pricing](/pricing)).

### Custom Domains and White-Label Branding

- **Custom Domain Support**: Connect your own domain in [Portfolio Publishing](/workspace/publishing) using guided TXT and CNAME DNS records with automatic SSL provisioning.
- **White-Label Toggle**: Hide Foundry branding on your hosted portfolio so visitors see only your own name, studio identity, and work.

### NDA Vault

Enable the **NDA Vault** in [Portfolio Publishing](/workspace/publishing) to protect confidential work samples behind a passcode.

- Set a private passcode that clients, recruiters, or publishers enter on your portfolio to unlock gated samples.
- Add an optional public hint telling visitors how to request the passcode.

### Hire Me Form and Lead Inbox

Turn on the built-in **Hire Me** section in [Portfolio Publishing](/workspace/publishing) to capture project and contract inquiries directly on your portfolio page.

- Configure a custom headline, availability note, and minimum budget display.
- Review incoming inquiries (sender name, email, company, budget, and message) and mark inquiries as replied in your **Hire Me Lead Inbox** inside [Portfolio Publishing](/workspace/publishing).

## Free Public Tryout Tools

Two public utilities let anyone inspect repositories or packages before creating a Foundry account:

- **Guest GitHub Repo Importer** ([/try/github-import](/try/github-import)): Enter a public GitHub repository URL to preview a Foundry project card, detected stack and suggested roles, and a live SVG GitHub README progress badge. If you decide to publish, your draft carries into project creation when you sign in.
- **Guest Package X-Ray** ([/try/package-xray](/try/package-xray)): Upload a ZIP archive up to 15 MB to run Foundry's static security inspection without signing in. Review source readability, outbound hostnames, system touchpoints, findings, and SHA-256 checksums. See [Package X-Ray](/help/foundry/package-xray) for full inspection criteria.
