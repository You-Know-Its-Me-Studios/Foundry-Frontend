(function () {
  function apply(pathname, target = document) {
    let path = pathname;
    try { path = decodeURIComponent(pathname).toLowerCase(); } catch { path = "/"; }
    const alloy = /^\/alloy(?:\/|$)/.test(path);
    target.title = alloy ? "Alloy" : "Foundry";
    const icon = target.querySelector('link[rel="icon"]') || target.head.appendChild(target.createElement("link"));
    icon.rel = "icon";
    icon.type = alloy ? "image/svg+xml" : "image/webp";
    icon.href = alloy ? "/media/alloy-emblem.svg?v=amber" : "/media/foundry-mark.webp?v=amber";
  }
  window.applyApplicationBranding = apply;
  const shared = /^\/(?:sign-in(?:\/mfa)?|register|verify-email|forgot-password|reset-password|onboarding)\/?$/.test(location.pathname.toLowerCase());
  apply(shared && new URLSearchParams(location.search).get("app") === "alloy" ? "/alloy" : location.pathname);
})();
