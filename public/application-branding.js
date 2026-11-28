(function () {
  // Multi-surface theme bootstrap per Brand Architecture (You Know Its Me Studios).
  // Runs synchronously in <head> before CSS and React so every surface paints its own
  // verified palette on byte zero with zero theme flash:
  // - Foundry: Warm paper (#F6F0E5 / #1B1916) + Ochre (#805000 / #EDB85F)
  // - Alloy:   Cool green-slate (#F2F3EE / #151817) + Clay (#963F2D / #D86B52)
  // - Play & Play Studio: Dark-only midnight (#0B0A1A) + Lime (#C6F64A); never writes user storage.
  const shareDomain = /(?:^|\.)joinfoundry\.xyz$/i.test(location.hostname);
  const darkQuery = window.matchMedia?.("(prefers-color-scheme: dark)");

  const playHost = document.documentElement.hasAttribute("data-play");
  const playByPath = !/(?:^|\.)joinfoundry\.xyz$/i.test(location.hostname);
  const alloyHost = location.hostname === "alloy.joinfoundry.xyz";

  const onPlay = path => playHost || (playByPath && /^\/play(?:\/|$)/i.test(path));
  const onAlloy = (path, search = location.search) =>
    alloyHost ||
    /^\/alloy(?:\/|$)/i.test(path) ||
    (/^\/(?:sign-in(?:\/mfa)?|register|verify-email|forgot-password|reset-password|onboarding)\/?$/i.test(path) &&
      new URLSearchParams(search).get("app") === "alloy");

  function detectSurface(path, search = location.search) {
    if (onPlay(path)) return "play";
    if (onAlloy(path, search)) return "alloy";
    return "foundry";
  }

  let activeSurface = detectSurface(location.pathname, location.search);
  let playActive = activeSurface === "play";
  if (playActive) document.documentElement.setAttribute("data-play", "");

  // Verified WCAG AA+ opaque hex pairs: [light, dark] for Foundry and shared semantic tokens.
  const foundryPalettes = {
    surfaces: {
      "foundry-bg": ["#f6f0e5", "#1b1916"],
      "foundry-nav": ["#eee5d7", "#24211d"],
      "foundry-panel": ["#fffcf6", "#24211d"],
      "foundry-panel-raised": ["#eee5d7", "#302b25"],
      "foundry-floating": ["#fffcf6", "#302b25"],
      "foundry-accent-soft": ["#eee5d7", "#302b25"],
      "foundry-selected": ["#eee5d7", "#302b25"],
      "paper-alt": ["#fffcf6", "#24211d"],
      "card-warm": ["#eee5d7", "#302b25"],
      "note-paper": ["#eee5d7", "#302b25"],
      "highlight-fill": ["#eee5d7", "#302b25"],
      "amber-fill": ["#805000", "#edb85f"],
      "success-bg": ["#eaf4ee", "#1a2c22"],
      "warning-bg": ["#f9f0dc", "#332814"],
      "error-bg": ["#fae9ec", "#381c21"],
      "info-bg": ["#e8f2f9", "#172936"],
      "alloy-hover": ["#e7eae3", "#2e3230"],
      "alloy-input": ["#fafbf7", "#1e2120"]
    },
    text: {
      "foundry-text": ["#252019", "#faf1e2"],
      "foundry-muted": ["#51493f", "#c5b9a8"],
      "foundry-accent": ["#805000", "#edb85f"],
      "foundry-accent-hover": ["#704500", "#f4c879"],
      "foundry-accent-pressed": ["#603b00", "#dbaa50"],
      "foundry-selected-text": ["#252019", "#faf1e2"],
      "foundry-ink": ["#ffffff", "#241b09"],
      "focus-ring": ["#075b96", "#88cbff"],
      outline: ["#252019", "#faf1e2"],
      graphite: ["#51493f", "#c5b9a8"],
      wood: ["#805000", "#edb85f"],
      "wood-dark": ["#704500", "#f4c879"],
      success: ["#11633c", "#82d9a3"],
      error: ["#a52334", "#ff9dab"],
      warning: ["#784c00", "#edc774"],
      info: ["#115b89", "#8dccff"],
      "live-signal": ["#a62336", "#ff665e"]
    },
    boundaries: {
      "foundry-line": ["#dfd5c5", "#3b352d"],
      "control-boundary": ["#746858", "#897f71"],
      "strong-line": ["#b5a996", "#575046"],
      pencil: ["#746858", "#897f71"]
    },
    meters: {
      "alloy-meter-calm": ["#d4d9cf", "#2e3230"],
      "alloy-meter-warn": ["#784c00", "#edc774"],
      "alloy-meter-hot": ["#a52334", "#ff9dab"]
    }
  };

  function cookieNameFor(surface) {
    return surface === "alloy" ? "alloy_theme" : "foundry_theme";
  }
  function storageKeyFor(surface) {
    return surface === "alloy" ? "alloy-theme" : "foundry-theme";
  }

  function fromStorage(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function toStorage(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Current document continues working when storage is blocked.
    }
  }

  // Backward-compatible parser for legacy "auto", "time-<minute>", and numeric values.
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
    const cName = cookieNameFor(surface);
    const sKey = storageKeyFor(surface);
    try {
      const re = new RegExp(`(?:^|;\\s*)${cName}=([^;]*)`);
      const cookie = document.cookie.match(re)?.[1];
      const shared = parse(cookie);
      if (shared !== undefined) return shared;
    } catch {
      // Cookie access can be restricted in an embedded or private browser.
    }
    return parse(fromStorage(sKey));
  }

  function persistPreference(surface, value) {
    if (surface === "play") return;
    const cName = cookieNameFor(surface);
    const sKey = storageKeyFor(surface);
    const domain = shareDomain ? "; Domain=joinfoundry.xyz" : "";
    const secure = location.protocol === "https:" ? "; Secure" : "";
    try {
      document.cookie = `${cName}=${value}; Path=/; Max-Age=31536000; SameSite=Lax${domain}${secure}`;
    } catch {
      // Local storage is the fallback for the current origin.
    }
    toStorage(sKey, value);
  }

  function defaultPreferenceFor(surface) {
    if (surface === "play") return "dark";
    if (surface === "alloy") return "dark";
    return "system";
  }

  function applyPalette(dark, surface) {
    const root = document.documentElement;
    const side = dark ? 1 : 0;

    for (const group of [
      foundryPalettes.surfaces,
      foundryPalettes.text,
      foundryPalettes.boundaries,
      foundryPalettes.meters
    ]) {
      for (const [token, pair] of Object.entries(group)) {
        root.style.setProperty(`--${token}`, pair[side]);
      }
    }

    root.style.setProperty("--grid-line", dark ? "rgba(250, 241, 226, 0.045)" : "rgba(37, 32, 25, 0.05)");
    root.style.setProperty("--rail-dots", dark ? "#3b352d" : "#dfd5c5");
    root.style.setProperty("--theme-shadow", dark ? "rgba(0, 0, 0, 0.42)" : "rgba(37, 32, 25, 0.12)");
    root.style.setProperty("--theme-backdrop", dark ? "rgba(11, 13, 12, 0.72)" : "rgba(37, 32, 25, 0.42)");

    root.dataset.surface = surface;
    root.dataset.theme = dark ? "dark" : "light";
    root.dataset.density = surface === "alloy" ? "compact" : "comfortable";
    root.style.colorScheme = surface === "play" ? "dark" : root.dataset.theme;

    const themeColor =
      surface === "play"
        ? "#0b0a1a"
        : surface === "alloy"
          ? dark ? "#151817" : "#f2f3ee"
          : dark ? "#1b1916" : "#f6f0e5";
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", themeColor);
  }

  const subscribers = new Set();
  let persisted = readPreference(activeSurface);
  let preference = persisted ?? defaultPreferenceFor(activeSurface);
  let snapshot;
  let timer;
  let started = false;

  function applyPreference(force = false) {
    const dark =
      playActive ||
      (preference === "system" ? !!darkQuery?.matches : preference === "dark");
    const value = dark ? 1 : 0;
    if (
      !force &&
      snapshot?.preference === preference &&
      snapshot.value === value &&
      document.documentElement.dataset.surface === activeSurface
    ) {
      return;
    }
    applyPalette(dark, activeSurface);
    snapshot = { preference, value };
    subscribers.forEach(listener => listener());
  }

  function switchSurface(nextSurface) {
    if (nextSurface === activeSurface) return;
    activeSurface = nextSurface;
    playActive = activeSurface === "play";
    document.documentElement.toggleAttribute("data-play", playActive);
    persisted = readPreference(activeSurface);
    preference = persisted ?? defaultPreferenceFor(activeSurface);
    snapshot = undefined;
    applyPreference(true);
  }

  // Foundry and Alloy share cookies across subdomains; a change in the other app has no storage event.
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
        preference = next ?? defaultPreferenceFor(activeSurface);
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
        const cName = cookieNameFor(activeSurface);
        if ([...event.changed, ...event.deleted].some(cookie => cookie.name === cName)) refresh();
      });
      refresh();
    },
    setPreference(next) {
      if (activeSurface === "play") return;
      if (parse(next) !== next) return;
      preference = next;
      persistPreference(activeSurface, preference);
      persisted = readPreference(activeSurface);
      applyPreference(true);
    }
  };
  applyPreference(true);

  if (onAlloy(location.pathname, location.search)) {
    document.documentElement.setAttribute("data-alloy-startup", "");
  }

  function apply(pathname, target = document, title) {
    let path = pathname;
    try { path = decodeURIComponent(pathname).toLowerCase(); } catch { path = "/"; }
    const nextSurface = detectSurface(path, target === document ? location.search : "");
    const alloy = nextSurface === "alloy";
    const play = nextSurface === "play";
    if (target === document) {
      switchSurface(nextSurface);
    }
    const titleNode = target.querySelector("title");
    const initialTitle = titleNode?.getAttribute("data-foundry-path") === pathname ? target.title : undefined;
    target.title = alloy ? "Alloy" : title || initialTitle || (play ? "Foundry Play" : "Foundry");
    target.querySelector("title")?.setAttribute("data-foundry-path", pathname);
    const icon = target.querySelector('link[rel="icon"]') || target.head.appendChild(target.createElement("link"));
    // Rewriting an unchanged icon makes the browser fetch and repaint it again.
    const type = alloy || play ? "image/svg+xml" : "image/png";
    const href = play ? "/play/favicon.svg" : alloy ? "/media/alloy-mark.svg?v=copper" : "/media/foundry-f.png";
    if (icon.rel !== "icon") icon.rel = "icon";
    if (icon.getAttribute("type") !== type) icon.type = type;
    if (icon.getAttribute("href") !== href) icon.href = href;
  }

  window.applyApplicationBranding = apply;
  const shared = /^\/(?:sign-in(?:\/mfa)?|register|verify-email|forgot-password|reset-password|onboarding)\/?$/.test(location.pathname.toLowerCase());
  apply(shared && new URLSearchParams(location.search).get("app") === "alloy" ? "/alloy/messages" : location.pathname);
})();
