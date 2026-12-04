(function () {
  // Startup theme and branding for the four interfaces: Foundry, Alloy, Foundry Play and Play Studio.
  // This script only marks the document (data-surface, data-theme, data-density, color-scheme).
  // Every palette lives in CSS under those attributes, so each surface owns its own colors.
  // Each surface keeps its own theme preference; the Play arcade is dark-only and stores nothing.
  const root = document.documentElement;
  const shareDomain = /(?:^|\.)joinfoundry\.xyz$/i.test(location.hostname);
  const darkQuery = window.matchMedia?.("(prefers-color-scheme: dark)");

  const playHost = root.hasAttribute("data-play");
  const playByPath = !shareDomain;
  const alloyHost = location.hostname === "alloy.joinfoundry.xyz";
  const accountPath = /^\/(?:sign-in(?:\/mfa)?|register|verify-email|forgot-password|reset-password|onboarding)\/?$/i;

  const onPlay = path => playHost || (playByPath && /^\/play(?:\/|$)/i.test(path));
  const onPlayKids = path => onPlay(path) && /^\/(?:play\/)?kids(?:\/|$)/i.test(path);
  const onPlayStudio = path => onPlay(path) && /^\/(?:play\/)?studio(?:\/|$)/i.test(path);
  const onAlloy = (path, search = location.search) =>
    alloyHost ||
    /^\/alloy(?:\/|$)/i.test(path) ||
    (accountPath.test(path) && new URLSearchParams(search).get("app") === "alloy");

  function detectSurface(path, search = location.search) {
    if (onPlayKids(path)) return "kids";
    if (onPlayStudio(path)) return "play-studio";
    if (onPlay(path)) return "play";
    if (onAlloy(path, search)) return "alloy";
    return "foundry";
  }

  // The page ground of each surface, for the browser's own chrome. Keep in step with the CSS tokens.
  const grounds = {
    foundry: ["#f5efe3", "#16130f"],
    alloy: ["#eef1f4", "#0e141a"],
    play: ["#0a1224", "#0a1224"],
    "play-studio": ["#edf4ee", "#0f1b16"],
    kids: ["#f6f2e8", "#f6f2e8"]
  };

  const cookieNameFor = surface =>
    surface === "alloy" ? "alloy_theme" : surface === "play-studio" ? "play_studio_theme" : "foundry_theme";
  const storageKeyFor = surface =>
    surface === "alloy" ? "alloy-theme" : surface === "play-studio" ? "play-studio-theme" : "foundry-theme";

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

  function readPreference(surface) {
    if (surface === "play") return "dark";
    if (surface === "kids") return "light";
    try {
      const cookie = document.cookie.match(new RegExp(`(?:^|;\\s*)${cookieNameFor(surface)}=([^;]*)`))?.[1];
      const shared = parse(cookie);
      if (shared !== undefined) return shared;
    } catch {
      // Cookie access can be restricted.
    }
    const stored = parse(fromStorage(storageKeyFor(surface)));
    if (stored !== undefined) return stored;
    if (surface === "play-studio") return parse(fromStorage("foundry.play-studio-theme"));
    return undefined;
  }

  function persistPreference(surface, value) {
    if (surface === "play" || surface === "kids") return;
    const domain = shareDomain ? "; Domain=joinfoundry.xyz" : "";
    const secure = location.protocol === "https:" ? "; Secure" : "";
    try {
      document.cookie = `${cookieNameFor(surface)}=${value}; Path=/; Max-Age=31536000; SameSite=Lax${domain}${secure}`;
    } catch {
      // Local storage is the fallback for the current origin.
    }
    toStorage(storageKeyFor(surface), value);
  }

  let activeSurface = detectSurface(location.pathname, location.search);
  let persisted = readPreference(activeSurface);
  let preference = persisted ?? (activeSurface === "play" ? "dark" : activeSurface === "kids" ? "light" : "system");
  let snapshot;
  const subscribers = new Set();
  let started = false;
  let timer;

  function mark(dark) {
    const play = activeSurface === "play" || activeSurface === "play-studio" || activeSurface === "kids";
    root.toggleAttribute("data-play", play);
    root.dataset.theme = dark ? "dark" : "light";
    root.dataset.surface = activeSurface;
    root.dataset.density = activeSurface === "alloy" ? "compact" : "comfortable";
    root.style.colorScheme = dark ? "dark" : "light";
    const ground = grounds[activeSurface][dark ? 1 : 0];
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta && document.head) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      document.head.appendChild(meta);
    }
    if (meta && meta.getAttribute("content") !== ground) meta.setAttribute("content", ground);
  }

  function applyPreference(force = false) {
    const dark =
      activeSurface === "kids"
        ? false
        : activeSurface === "play" || (preference === "system" ? !!darkQuery?.matches : preference === "dark");
    const value = dark ? 1 : 0;
    if (!force && snapshot?.preference === preference && snapshot.value === value && root.dataset.surface === activeSurface) return;
    mark(dark);
    snapshot = { preference, value };
    subscribers.forEach(listener => listener());
  }

  function switchSurface(next) {
    if (next === activeSurface) return;
    activeSurface = next;
    persisted = readPreference(activeSurface);
    preference = persisted ?? (activeSurface === "play" ? "dark" : activeSurface === "kids" ? "light" : "system");
    snapshot = undefined;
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
      const next = readPreference(activeSurface);
      if (next !== persisted) {
        preference = next ?? (activeSurface === "play" ? "dark" : activeSurface === "kids" ? "light" : "system");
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
        if (event.key === storageKeyFor(activeSurface) || event.key === null) refresh();
      });
      document.addEventListener("visibilitychange", refresh);
      darkQuery?.addEventListener("change", () => applyPreference());
      window.cookieStore?.addEventListener("change", event => {
        const name = cookieNameFor(activeSurface);
        if ([...event.changed, ...event.deleted].some(cookie => cookie.name === name)) refresh();
      });
      refresh();
    },
    setPreference(next) {
      if (activeSurface === "play" || activeSurface === "kids") return;
      if (parse(next) !== next) return;
      preference = next;
      persistPreference(activeSurface, preference);
      persisted = readPreference(activeSurface);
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
      play = surface === "play",
      studio = surface === "play-studio",
      kids = surface === "kids";
    if (target === document) switchSurface(surface);
    const titleNode = target.querySelector("title");
    const initialTitle = titleNode?.getAttribute("data-foundry-path") === pathname ? target.title : undefined;
    target.title = alloy
      ? "Alloy"
      : title || initialTitle || (kids ? "Glint Kids" : studio ? "Glint Studio · Glint" : play ? "Glint" : "Foundry");
    target.querySelector("title")?.setAttribute("data-foundry-path", pathname);
    const icon = target.querySelector('link[rel="icon"]') || target.head.appendChild(target.createElement("link"));
    const type = alloy || play || studio || kids ? "image/svg+xml" : "image/png";
    const href = play || studio || kids ? "/play/favicon.svg?v=glint" : alloy ? "/media/alloy-mark.svg?v=bond" : "/media/foundry-f.png";
    if (icon.rel !== "icon") icon.rel = "icon";
    if (icon.getAttribute("type") !== type) icon.type = type;
    if (icon.getAttribute("href") !== href) icon.href = href;
  }

  window.applyApplicationBranding = apply;
  const shared = accountPath.test(location.pathname.toLowerCase());
  apply(shared && new URLSearchParams(location.search).get("app") === "alloy" ? "/alloy/messages" : location.pathname);
})();
