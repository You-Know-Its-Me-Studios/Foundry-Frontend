(function () {
  // Startup theme and branding for every interface: Foundry, Alloy, Glint, Glint Studio and Glint Kids.
  // This script only marks the document (data-surface, data-theme, data-density, color-scheme) before paint.
  // The one palette lives in CSS under those attributes (src/styles/tokens.css); a surface adds only its accent.
  // One Light, Dark or System choice serves every surface on every subdomain: the foundry_theme cookie,
  // shared across joinfoundry.xyz, and localStorage foundry-theme. Without a saved choice the device decides.
  const root = document.documentElement;
  const shareDomain = /(?:^|\.)joinfoundry\.xyz$/i.test(location.hostname);
  const darkQuery = window.matchMedia?.("(prefers-color-scheme: dark)");

  const glintHost = root.hasAttribute("data-glint");
  const glintByPath = !shareDomain;
  const alloyHost = location.hostname === "alloy.joinfoundry.xyz";
  const accountPath = /^\/(?:sign-in(?:\/mfa)?|register|verify-email|forgot-password|reset-password)\/?$/i;

  const onGlint = path => glintHost || (glintByPath && /^\/glint(?:\/|$)/i.test(path));
  const onGlintKids = path => onGlint(path) && /^\/(?:glint\/)?kids(?:\/|$)/i.test(path);
  const onGlintStudio = path => onGlint(path) && /^\/(?:glint\/)?studio(?:\/|$)/i.test(path);
  const onAlloy = (path, search = location.search) =>
    alloyHost ||
    /^\/alloy(?:\/|$)/i.test(path) ||
    (accountPath.test(path) && new URLSearchParams(search).get("app") === "alloy");

  function detectSurface(path, search = location.search) {
    if (onGlintKids(path)) return "kids";
    if (onGlintStudio(path)) return "glint-studio";
    if (onGlint(path)) return "glint";
    if (onAlloy(path, search)) return "alloy";
    return "foundry";
  }

  // The page ground, light then dark, for the browser's own chrome. Keep in step with --ground in tokens.css.
  const grounds = ["#f5efe3", "#15120e"];

  const cookieName = "foundry_theme";
  const storageKey = "foundry-theme";

  function fromStorage(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  function toStorage(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // The current document keeps working when storage is blocked.
    }
  }

  // Values saved by earlier versions of the theme control are read as the nearest current choice.
  function parse(value) {
    if (value === "system" || value === "light" || value === "dark") return value;
    if (value === "auto") return "system";
    const time = /^time-(\d{1,4})$/.exec(value ?? "");
    if (time) {
      const hour = Number(time[1]) / 60;
      return hour >= 7 && hour < 19 ? "light" : "dark";
    }
    if (/^(?:0(?:\.\d{1,3})?|1)$/.test(value || "")) return Number(value) >= 0.5 ? "dark" : "light";
    return undefined;
  }

  function readPreference() {
    try {
      const cookie = document.cookie.match(new RegExp(`(?:^|;\\s*)${cookieName}=([^;]*)`))?.[1];
      const shared = parse(cookie);
      if (shared !== undefined) return shared;
    } catch {
      // Cookie access can be restricted.
    }
    return parse(fromStorage(storageKey));
  }

  function persistPreference(value) {
    const domain = shareDomain ? "; Domain=joinfoundry.xyz" : "";
    const secure = location.protocol === "https:" ? "; Secure" : "";
    try {
      document.cookie = `${cookieName}=${value}; Path=/; Max-Age=31536000; SameSite=Lax${domain}${secure}`;
    } catch {
      // Local storage is the fallback for the current origin.
    }
    toStorage(storageKey, value);
  }

  let activeSurface = detectSurface(location.pathname, location.search);
  let persisted = readPreference();
  let preference = persisted ?? "system";
  let snapshot;
  const subscribers = new Set();
  let started = false;
  let timer;

  function mark(dark) {
    const glint = activeSurface === "glint" || activeSurface === "glint-studio" || activeSurface === "kids";
    root.toggleAttribute("data-glint", glint);
    root.dataset.theme = dark ? "dark" : "light";
    root.dataset.surface = activeSurface;
    root.dataset.density = activeSurface === "alloy" ? "compact" : "comfortable";
    root.style.colorScheme = dark ? "dark" : "light";
    const ground = grounds[dark ? 1 : 0];
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta && document.head) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      document.head.appendChild(meta);
    }
    if (meta && meta.getAttribute("content") !== ground) meta.setAttribute("content", ground);
  }

  function applyPreference(force = false) {
    const dark = preference === "system" ? !!darkQuery?.matches : preference === "dark";
    const value = dark ? 1 : 0;
    if (!force && snapshot?.preference === preference && snapshot.value === value && root.dataset.surface === activeSurface) return;
    mark(dark);
    snapshot = { preference, value };
    subscribers.forEach(listener => listener());
  }

  function switchSurface(next) {
    if (next === activeSurface) return;
    activeSurface = next;
    applyPreference(true);
  }

  function schedule() {
    if (!started) return;
    const needed = document.visibilityState !== "hidden" && shareDomain;
    if (needed && timer === undefined) timer = window.setInterval(refresh, 20000);
    else if (!needed && timer !== undefined) {
      window.clearInterval(timer);
      timer = undefined;
    }
  }

  function refresh() {
    if (document.visibilityState !== "hidden") {
      const next = readPreference();
      if (next !== persisted) {
        preference = next ?? "system";
        persisted = next;
      }
      applyPreference();
    }
    schedule();
  }

  window.foundryTheme = {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      subscribers.add(listener);
      return () => subscribers.delete(listener);
    },
    start() {
      if (started) return;
      started = true;
      window.addEventListener("focus", refresh);
      window.addEventListener("pageshow", refresh);
      window.addEventListener("storage", event => {
        if (event.key === storageKey || event.key === null) refresh();
      });
      document.addEventListener("visibilitychange", refresh);
      darkQuery?.addEventListener("change", () => applyPreference());
      window.cookieStore?.addEventListener("change", event => {
        if ([...event.changed, ...event.deleted].some(cookie => cookie.name === cookieName)) refresh();
      });
      refresh();
    },
    setPreference(next) {
      if (parse(next) !== next) return;
      preference = next;
      persistPreference(preference);
      persisted = readPreference();
      applyPreference(true);
    }
  };
  applyPreference(true);

  if (onAlloy(location.pathname, location.search)) root.setAttribute("data-alloy-startup", "");

  function apply(pathname, target = document, title) {
    let path = pathname;
    try {
      path = decodeURIComponent(pathname).toLowerCase();
    } catch {
      path = "/";
    }
    const surface = detectSurface(path, target === document ? location.search : "");
    const alloy = surface === "alloy",
      glint = surface === "glint",
      studio = surface === "glint-studio",
      kids = surface === "kids";
    if (target === document) switchSurface(surface);
    const titleNode = target.querySelector("title");
    const initialTitle = titleNode?.getAttribute("data-foundry-path") === pathname ? target.title : undefined;
    target.title = alloy
      ? "Alloy"
      : title || initialTitle || (kids ? "Glint Kids" : studio ? "Glint Studio · Glint" : glint ? "Glint" : "Foundry");
    target.querySelector("title")?.setAttribute("data-foundry-path", pathname);
    const icon = target.querySelector('link[rel="icon"]') || target.head.appendChild(target.createElement("link"));
    const type = alloy || glint || studio || kids ? "image/svg+xml" : "image/png";
    const href = glint || studio || kids ? "/glint/favicon.svg?v=glint" : alloy ? "/media/alloy-mark.svg?v=bond" : "/media/foundry-f.png";
    if (icon.rel !== "icon") icon.rel = "icon";
    if (icon.getAttribute("type") !== type) icon.type = type;
    if (icon.getAttribute("href") !== href) icon.href = href;
  }

  window.applyApplicationBranding = apply;
  const shared = accountPath.test(location.pathname.toLowerCase());
  apply(shared && new URLSearchParams(location.search).get("app") === "alloy" ? "/alloy/messages" : location.pathname);
})();
