(function () {
  if (/^\/alloy(?:\/|$)/.test(location.pathname)) {
    document.documentElement.setAttribute("data-alloy-startup", "");
  }
  function apply(pathname, target = document, title) {
    let path = pathname;
    try { path = decodeURIComponent(pathname).toLowerCase(); } catch { path = "/"; }
    const alloy = /^\/alloy(?:\/|$)/.test(path);
    const titleNode = target.querySelector("title");
    const initialTitle = titleNode?.getAttribute("data-foundry-path") === pathname ? target.title : undefined;
    target.title = alloy ? "Alloy" : title || initialTitle || "Foundry";
    target.querySelector("title")?.setAttribute("data-foundry-path", pathname);
    const icon = target.querySelector('link[rel="icon"]') || target.head.appendChild(target.createElement("link"));
    icon.rel = "icon";
    icon.type = alloy ? "image/svg+xml" : "image/webp";
    icon.href = alloy ? "/media/alloy-emblem.svg?v=amber" : "/media/foundry-mark.webp?v=amber";
  }
  window.applyApplicationBranding = apply;
  const shared = /^\/(?:sign-in(?:\/mfa)?|register|verify-email|forgot-password|reset-password|onboarding)\/?$/.test(location.pathname.toLowerCase());
  apply(shared && new URLSearchParams(location.search).get("app") === "alloy" ? "/alloy" : location.pathname);
})();
