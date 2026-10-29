# Asset provenance

Foundry is a local frontend concept with fictional projects and identities. The photographs below serve as environment/mood references for sample games; they are not screenshots of shipped games or evidence of work by the fictional contributors. The initial phase used existing media only. Six software mockups were generated in the subsequent user-requested preview replacement pass.

## Supplied design reference

The user's original file remains unchanged at `C:/Users/Josh/Downloads/Foundry_ Build what comes next.png`. A byte-for-byte working reference is preserved at `references/Foundry-reference.png` (1484 × 1060).

The following WebP assets were extracted from that user-supplied reference with Pillow and saved at quality 95. Crops exclude navigation, labels, and other interface text. Their underlying rights were not independently established; their use here is limited to this requested local concept.

| Local asset                    | Dimensions | Source crop (left, top, right, bottom) | Use                                     |
| ------------------------------ | ---------- | -------------------------------------- | --------------------------------------- |
| `public/media/afterlight.webp` | 846 × 400  | 638, 85, 1484, 485                     | Featured Afterlight environment artwork |
| `public/media/avery.webp`      | 117 × 107  | 1101, 729, 1218, 836                   | Fictional Avery Chen preview portrait   |
| `public/media/morgan.webp`     | 117 × 108  | 1101, 849, 1218, 957                   | Fictional Morgan Vale preview portrait  |

The names paired with these supplied portrait images identify sample personas only. They make no claim about the pictured subjects' real names, occupations, or endorsement.

## Existing photographs

The five photographs were retrieved from Unsplash's original image CDN and converted to local WebP files at quality 90. Images were proportionally resized so neither dimension exceeds 1400 px. The site does not rely on remote image hotlinks.

License basis: [Unsplash License](https://unsplash.com/license), inspected during implementation. It permits downloading, copying, modifying, and using ordinary Unsplash images for commercial or noncommercial purposes. These are image references, not items offered for resale or an image collection competing with Unsplash. No Unsplash+ assets were selected.

| Local asset                   | Dimensions  | Original image URL                                           | Source/context                                                                                                                                                                                                                |
| ----------------------------- | ----------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `public/media/coastline.webp` | 1400 × 933  | https://images.unsplash.com/photo-1518837695005-2083093ee35b | Ocean waves; environmental mood reference for coastal ecology game                                                                                                                                                            |
| `public/media/orbit.webp`     | 1400 × 932  | https://images.unsplash.com/photo-1446776811953-b23d57bd21aa | Earth from orbit; setting reference for orbital salvage game                                                                                                                                                                  |
| `public/media/rain-city.webp` | 1138 × 1400 | https://images.unsplash.com/photo-1694947022267-37bf6a255f25 | Alex varela, “a city street at night in the rain,” published September 17, 2023; [original photo page](https://unsplash.com/photos/a-city-street-at-night-in-the-rain-_feTI3bCcp8) explicitly identifies the Unsplash License |
| `public/media/woodland.webp`  | 1400 × 933  | https://images.unsplash.com/photo-1448375240586-882707db888b | Woodland landscape; environment reference for woodland game                                                                                                                                                                   |
| `public/media/desert.webp`    | 1400 × 927  | https://images.unsplash.com/photo-1509316785289-025f5b846b35 | Desert mesas; terrain reference for tactical robot game                                                                                                                                                                       |

The image CDN retrieval parameters were `auto=format&fit=crop&w=1400&q=90`; the rain photo was additionally resized proportionally to a maximum height of 1400 px. All eight final WebP files were successfully decoded with Pillow and inspected together in `references/asset-inspection.jpg`.

Software projects now use individually generated interface mockups, documented below. Foundry itself remains real HTML, CSS and interactive React components. Other contributor avatars use initials.

## Foundry mark

The authoritative mark is the owner's supplied `../External Logos/` asset set. Its existing shapes use Foundry amber `#FFBF00`, applied through deterministic pixel and SVG edits. No artwork was generated or redrawn. `public/media/foundry-mark.webp` is a lossless conversion of the supplied transparent `png/foundry-mark-128.png`, retaining its dimensions and alpha mask. The main Foundry navigation and favicon consume this stable WebP filename. Alloy uses its own emblem and palette. Project covers, portraits, news imagery and other media are unchanged.

| Supplied source | Files | Preserved properties |
| --- | ---: | --- |
| `foundry-mark.svg` | 1 | Paths, viewBox, dimensions and `fill="none"`; only the existing group fill changed |
| `png/foundry-mark-{size}.png` | 11 | Original 16, 32, 48, 64, 128, 180, 192, 256, 512, 1024 and 2048px dimensions; every alpha value and antialiased contour |
| `web/apple-touch-icon.png`, `web/icon-192.png`, `web/icon-512.png` | 3 | Original opaque `#111111` background and alpha; amber foreground composited using each matching transparent source's unchanged coverage |
| `web/favicon.ico` | 1 | All 16, 32 and 48px frames; original 32-bit DIB headers, alpha bytes and AND masks |

The source folder contains 16 files and sits outside the frontend Git repository. Its SVG, ICO, web PNGs and other PNG sizes are supplied exports, not additional runtime files. The frontend currently consumes only the derived WebP. Recoloring uses the existing local Sharp package for lossless image encoding and direct ICO color-byte edits; no dependency or CSS filter was added. Earlier recoloring evidence under ignored `artifacts/redesign/brand-assets-*` is historical and does not document the current amber release. The current conversion changes foreground RGB values while retaining source alpha and ICO masks. No image inspection, screenshots or separate verification pass was performed for this correction.

Bodoni Moda, Source Serif 4 and Inter are locally bundled from their Fontsource packages under the SIL Open Font License 1.1. Bodoni Moda 600/700 is scoped to the homepage's display typography; other pages retain their current fonts. Their license texts are bundled at `public/licenses/bodoni-moda-ofl.txt`, `public/licenses/source-serif-4-ofl.txt` and `public/licenses/inter-ofl.txt`. [Bodoni Moda's upstream license](https://github.com/google/fonts/blob/main/ofl/bodonimoda/OFL.txt) permits redistribution with its license notice. Phosphor Icons are provided by `@phosphor-icons/react` under its MIT license, included at `public/licenses/phosphor-mit.txt`. No runtime remote font service is used. News images, if individually approved, retain their publisher-hosted source and attribution.


## Generated Software Previews

Created with the built-in image_gen tool as separate `ui-mockup` requests. Full prompts, tool output source paths and consuming asset paths are in `references/generated/software-preview-prompts.json`. Original PNGs are preserved in `references/generated/`; optimized WebP outputs are local at `public/media/products/` (1600 px wide, quality 91). These are fictional product concepts, not evidence that software was shipped, independently audited or deployed. They are not interactive controls.

| Project | File | Depicted Product |
| --- | --- | --- |
| patchwork | `public/media/products/patchwork-component-inspector.webp` | Component browser, state matrix and accessibility inspector |
| fieldnotes | `public/media/products/fieldnotes-observation-notebook.webp` | Observation notebook, relevant attachments, location and offline capture |
| quiet-hours | `public/media/products/quiet-hours-handover-timeline.webp` | Working-hour timeline, handovers, availability and decisions |
| waypoint | `public/media/products/waypoint-model-evaluation.webp` | Local evaluation comparisons, latency charts, test table and human review |
| threadline | `public/media/products/threadline-research-synthesis.webp` | Research sources, synthesis cards and linked decision |
| relay | `public/media/products/relay-workflow-inspector.webp` | Workflow graph, evaluation failure, run inspector and retry |

Every product uses its assigned asset in cards, detail pages and draft previews. Software images use a full 16:9 contain frame. Version 2 to 3 migration replaces only the six recognized old sample-cover assignments; custom covers and unrelated records are preserved. The repeated HTML workspace, unrelated photo triptych and component-state headline have been removed.


## Interface Image Quality Corrections

After reviewing the generated outputs at full resolution, five interfaces were rebuilt as deterministic SVG and exported with the locally installed Inter font. Fieldnotes retains its generated notebook artwork with the incorrect All Notes count corrected from 3 to 4. All six final WebP assets were reopened after conversion (1600 × 900, quality 94). `scripts/build-product-previews.mjs` generates the precise SVG/PNG sources in `references/precise/`. The original generations remain under `references/generated/` for provenance.

Threadline has exactly four explicit relationships, attached at visible ports: Interview 04 to Recovery, Usability Notes to Trust, then Recovery and Trust to their matching Linked Evidence records. Quotes and references match verbatim. Accessibility is an unconnected researcher observation. Quiet Hours' UTC bars, current time and five-hour overlap agree. Relay's failed evaluation leaves human review waiting and output blocked; executed durations total 1,471 ms. Patchwork's primary contrast is calculated from its displayed color, and its preview dimensions match the drawn component. Waypoint uses 16/20 and 18/20 pass counts, matching 80% and 90% bars, with a selected review matching the result table. Category badges retain their original image-overlay placement for all projects.

The complete image audit is recorded in `qa/project-image-audit.md`.

## Marketplace Showcase Previews

`public/media/products/release-notes-template.svg` and `workflow-handover-template.svg` are original, code-authored interface diagrams created for Foundry's explicitly labeled demo downloads. They illustrate the Markdown documents actually delivered by those sample listings. No generated imagery or external photographs were added. The Component Review Kit reuses the existing licensed/project-owned Patchwork component-inspector preview; it does not imply that the kit delivers the Patchwork application.


## 2026 Reference Redesign

The six owner-supplied design references are in `references/redesign/`. These are design input only, excluded from Vite's public output. Their illustrated people, news, products and logos were not copied into production records or runtime assets. The existing Foundry mark is retained. Source Serif 4 replaces Anton; see `public/licenses/source-serif-4-ofl.txt`. Existing Inter and Phosphor licenses remain.
