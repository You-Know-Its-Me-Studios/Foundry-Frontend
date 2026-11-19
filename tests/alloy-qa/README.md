# Alloy Browser Regressions

Install each repository's locked dependencies with its normal npm workflow. Keep the frontend and backend checkouts as sibling `Frontend` and `Backend` directories. These tests start the existing loopback-only backend fixture and Vite; they do not use production accounts, databases, payment providers, or live AI.

From `Frontend`:

```sh
npx playwright test --config playwright.alloy-qa.config.ts --project chrome
npx playwright test --config playwright.alloy-qa.config.ts --project chrome --grep 'repair:|follow-up:'
```

The Chrome project uses installed Chrome. Firefox and WebKit cases are selected with `@compat` and require those Playwright browser engines to be installed. Mobile widths are emulation, not physical-device checks. Accessibility checks use the declared `axe-core` development dependency.

Output defaults to ignored `test-results/alloy-qa`. Set `ALLOY_QA_OUTPUT_DIR` to a fresh evidence directory to retain separate runs. No previous QA directory or workstation-specific path is required. Backend fixture accounts and MongoDB replica sets are disposable; the fixture refuses a non-test database. Live provider checks are separate, explicitly invoked backend scripts, never part of this configuration.

The correction cases exercise memory-only message composition, delivery retry after reload, explicit Room access choices, disposable Hub ownership transfers, catalog-backed Amity billing, mobile dropdown/switch/action geometry, and screenshot inspection. `/qa-amity-access` changes only the synthetic Alice account in the fixture’s disposable MongoDB. It is a loopback-only test control and is never mounted by the production application. No payment or generation is performed. The visual-viewport keyboard case substitutes viewport events and is not physical-keyboard evidence.
