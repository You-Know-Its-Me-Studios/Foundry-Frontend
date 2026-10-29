(function () {
  function apply(pathname, target = document) {
    const alloy = /^\/alloy(?:\/|$)/.test(pathname);
    target.title = alloy ? "Alloy" : "Foundry";
    const icon = target.querySelector('link[rel="icon"]') || target.head.appendChild(target.createElement("link"));
    icon.rel = "icon";
    icon.type = alloy ? "image/svg+xml" : "image/webp";
    icon.href = alloy ? "/media/alloy-emblem.svg?v=amber" : "/media/foundry-mark.webp?v=amber";
  }
  window.applyApplicationBranding = apply;
  apply(location.pathname);
})();
