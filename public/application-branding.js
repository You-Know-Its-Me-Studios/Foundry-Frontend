(function () {
  // Light or dark, shared across Foundry and Alloy (see src/app/theme.ts). Applied before first paint.
  let theme = "light";
  try {
    const cookie = document.cookie.match(/(?:^|;\s*)foundry_theme=(light|dark)(?:;|$)/);
    theme = cookie ? cookie[1] : localStorage.getItem("foundry-theme") === "dark" ? "dark" : "light";
  } catch {}
  document.documentElement.setAttribute("data-theme", theme);
  document.documentElement.style.colorScheme = theme;
  if (theme === "dark") document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "#161A18");
  const alloyHost = location.hostname === "alloy.joinfoundry.xyz";
  const adminHost = location.hostname === "admin.joinfoundry.xyz";
  if (alloyHost || /^\/alloy\/.+/.test(location.pathname) || (/^\/(?:sign-in(?:\/mfa)?|register|verify-email|forgot-password|reset-password|onboarding)\/?$/.test(location.pathname) && new URLSearchParams(location.search).get("app") === "alloy")) {
    document.documentElement.setAttribute("data-alloy-startup", "");
  }
  function apply(pathname, target = document, title) {
    let path = pathname;
    try { path = decodeURIComponent(pathname).toLowerCase(); } catch { path = "/"; }
    const alloy = alloyHost || /^\/alloy\/.+/.test(path);
    const titleNode = target.querySelector("title");
    const initialTitle = titleNode?.getAttribute("data-foundry-path") === pathname ? target.title : undefined;
    target.title = alloy ? "Alloy" : adminHost ? "Foundry Administration" : title || initialTitle || "Foundry";
    target.querySelector("title")?.setAttribute("data-foundry-path", pathname);
    const icon = target.querySelector('link[rel="icon"]') || target.head.appendChild(target.createElement("link"));
    icon.rel = "icon";
    icon.type = "image/svg+xml";
    icon.href = alloy ? "/media/alloy-mark.svg?v=copper" : "/media/foundry-mark.svg?v=copper";
  }
  window.applyApplicationBranding = apply;
  const shared = /^\/(?:sign-in(?:\/mfa)?|register|verify-email|forgot-password|reset-password|onboarding)\/?$/.test(location.pathname.toLowerCase());
  apply(shared && new URLSearchParams(location.search).get("app") === "alloy" ? "/alloy/messages" : location.pathname);
})();
