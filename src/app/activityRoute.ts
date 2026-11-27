/** Known route shapes only. Unknown paths are grouped to avoid storing names or IDs. */
export function routePattern(path: string): string {
  const exact = new Set([
    "/",
    "/register",
    "/sign-in",
    "/onboarding",
    "/verify-email",
    "/marketplace",
    "/marketplace/cart",
    "/marketplace/sell",
    "/learning",
    "/learning/courses",
    "/learning/resources",
    "/projects",
    "/people",
    "/pricing",
    "/blog",
    "/help",
    "/workspace",
    "/workspace/storefront",
    "/workspace/store",
    "/alloy"
  ]);
  if (exact.has(path)) return path;
  const shapes: [RegExp, string][] = [
    [/^\/marketplace\/products\/[^/]+$/, "/marketplace/products/:id"],
    [/^\/stores\/[^/]+$/, "/stores/:id"],
    [/^\/blog\/[^/]+$/, "/blog/:slug"],
    [/^\/help\/[^/]+\/[^/]+$/, "/help/:section/:slug"],
    [/^\/help\/[^/]+$/, "/help/:section"],
    [/^\/projects\/new$/, "/projects/new"],
    [/^\/projects\/[^/]+\/edit$/, "/projects/:id/edit"],
    [/^\/projects\/[^/]+$/, "/projects/:id"],
    [/^\/people\/[^/]+$/, "/people/:id"],
    [/^\/learning\/courses\/[^/]+\/edit$/, "/learning/courses/:id/edit"],
    [/^\/learning\/courses\/[^/]+$/, "/learning/courses/:id"],
    [/^\/learning\/[^/]+$/, "/learning/:id"],
    [/^\/workspace\/marketplace\/products\/[^/]+$/, "/workspace/marketplace/products/:id"],
    [/^\/alloy\/.+$/, "/alloy/:section"]
  ];
  for (const [pattern, shape] of shapes) if (pattern.test(path)) return shape;
  if (/^\/(?:workspace|marketplace|learning|alloy)\/[a-z-]{1,40}$/.test(path)) return path;
  return "/other";
}
