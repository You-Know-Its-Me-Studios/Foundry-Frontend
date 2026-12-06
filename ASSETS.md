# Asset provenance

This inventory records the provenance and licensing of Foundry's runtime visual assets.

## Brand marks and social card

Foundry, Alloy, and Glint use vector marks and integrated wordmarks across all three surfaces:

| File | Format / Size | Use |
| --- | --- | --- |
| `public/media/foundry-mark.svg` | Vector SVG | Foundry Luminous Glass `F` favicon, Stripe window icon, and worker icon. Inline component in `src/components/FoundryBrand.tsx`. |
| `public/media/foundry-f.png` | 144 × 144 PNG | Rasterized Foundry Luminous Glass `F` mark for Organization structured-data logo. |
| `public/favicon.ico` | 16, 32, 48 px ICO | Fallback root favicon. |
| `public/media/foundry-share-card.png` | 1200 × 630 PNG | Open Graph and Twitter/X social preview card for Foundry. |
| `public/media/alloy-mark.svg` | Vector SVG | Alloy interlocking Cyan-Teal and Platinum hexagonal mark. Inline component in `src/alloy/AlloyBrand.tsx`. |
| `public/glint/favicon.svg` | Vector SVG | Glint Electric Lime four-point star mark. Inline component in `src/glint/brand.tsx`. |

## Fonts

IBM Plex Sans, IBM Plex Sans Condensed, and IBM Plex Mono are self-hosted via Fontsource under the SIL Open Font License 1.1. Inter (regular and bold) is bundled solely for the Convert Profile to Resume PDF, with its license at `public/licenses/inter-ofl.txt`. Gochi Hand is self-hosted from Fontsource for standalone business cards, with its license at `public/licenses/gochi-hand-ofl.txt`. No remote font CDN is used.

## UI icons

Foundry, Alloy, and Glint draw interface icons from `src/assets/icons/ui` (one 24px `currentColor` SVG per icon). `npm run icons` (`scripts/generate-icon-drawings.mjs`) compiles them into `src/assets/icons/ui.json`, which `src/components/icons.tsx` imports so both the Vite client and Cloudflare Worker render identical icons.

## Sign-in provider marks

`src/components/ProviderLogos.tsx` renders Google's and GitHub's marks on sign-in buttons and in Connected Accounts.

| File | Source | Rules |
| --- | --- | --- |
| `src/assets/brand/google-g.svg` | Google Sign-In branding assets (`https://developers.google.com/static/identity/images/signin-assets.zip`, Light, no text, square). | Never recoloured or monochrome. |
| `src/assets/brand/github-invertocat-black.svg`, `github-invertocat-white.svg` | GitHub Invertocat (`https://brand.github.com/GitHub_Logos.zip`), unchanged. | Black on light surfaces, white on dark surfaces; never recoloured or altered. |

## Amity AI mark

- `public/media/amity-ai.png`: Square Amity icon (256 × 256 transparent PNG) used for Amity avatars and compact badges.
- `public/media/amity-wordmark.png`: Full Amity wordmark (483 × 144 transparent PNG) used in the Alloy sidebar and Amity page header.

## Content rating badges

`public/media/ratings/` holds the five Foundry content rating badges (`everyone`, `teen`, `mature`, `adult`, `not-rated`) at `small` (20 px tall) and `regular` (28 px tall), each at 1x and 2x in lossless WebP with PNG fallbacks. Only `src/components/RatingBadge.tsx` references these paths; the Admin console keeps copies of the small set in `Admin/public/media/ratings/`.
