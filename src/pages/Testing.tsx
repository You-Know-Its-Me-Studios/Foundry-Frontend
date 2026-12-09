import { TestingDirectory } from "../testing/TestingDirectory";

/**
 * Public `/testing` entry used by edge SSR (`src/app/publicPages.tsx`).
 * Authenticated sub-routes (`/testing/new`, `/testing/:id`, `/testing/claims/:claimId`,
 * `/testing/manage/:id`, `/workspace/testing`) are lazy-split directly in `src/main.tsx`
 * so the Cloudflare Worker bundle stays minimal and DOM-free.
 */
export function Testing() {
  return <TestingDirectory />;
}

export { TestingDirectory };
