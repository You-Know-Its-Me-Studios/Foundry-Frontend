# Foundry News

The right-hand homepage promotion is replaced by **Latest in AI Development**: one prominent story and up to three smaller headlines, with original publisher/date attribution and **View All News**. `/news` provides public pagination and URL-persisted topic filters. The existing introduction, buttons, main navigation and dark/orange design remain. News also has a footer link.

`src/services/news.ts` reads the backend's public `/api/news` and `/api/news/home` endpoints directly without cookies or session initialization. This is shared editorial content on live/demo hosts, not sample news. Components never fetch external feeds or import fixtures. Story links use `target="_blank"` with `rel="noopener noreferrer"`. Imported content is React text; no HTML insertion, image proxy or publisher image request is used.

Topic query values: `ai-news`, `game-development`, `software-development`, `tools-models`. Repeated `topic` values match any selected topic; `page` tracks pagination. All clears topic selections. Loading, empty catalog, empty topic/page, retryable request error and retained last-loaded homepage content are separate states.

The backend automatically imports four usable sources: GitHub AI & ML, Hugging Face, InfoQ and Simon Willison. NVIDIA and Game Developer are configured but blocked pending publisher permission for commercial syndication. InfoQ permits a short summary with its link; other enabled sources use headline/date/attribution only. No image or full-article license is assumed. The authoritative source URLs, restrictions, refresh/security rules and operator commands are in **Backend/docs/NEWS.md**.

Removed: the previous featured-project/fallback Start a Project hero panel, its role/compensation selector state, unused imports, and all `.featured-project`, `.featured-top`, `.featured-caption` and `.live-featured-action` styles. `afterlight.webp` remains an active project fixture/card/detail asset through the seed's dynamic cover path; it is not a dead promotional-only asset.

`src/domain/news.test.ts` checks multi-topic URL restoration and safe text/external-link rendering. Production builds/type checks remain required. No browser visual review, screenshots or usability certification is claimed for this task; the owner will judge the rendered result. Exact revisions, real feed import counts and release checks are recorded in ignored `artifacts/news-release.json`.
