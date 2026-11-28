(function () {
  // Multi-surface theme bootstrap (Pillar 02).
  // Runs synchronously in <head> before CSS and React so every surface paints its own palette
  // on byte zero with zero theme flash:
  // - Foundry: Warm Parchment + Rust (defaults to system/light)
  // - Alloy:   Cool Green-Slate + Coral (defaults to dark developer workspace)
  // - Play:    Midnight + Lime + Broadcast Red (strictly dark-only, never writes user storage)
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

  // Verified Pillar 02 palettes: [light, dark] hex triples.
  // Foundry uses Warm Parchment + Rust; Alloy uses Green-Slate + Coral.
  const foundryPalettes = {
    surfaces: {
      "foundry-bg": ["#f3efe6", "#181613"],
      "foundry-nav": ["#ebe5d8", "#1c1a16"],
      "foundry-panel": ["#fffcf4", "#201e1a"],
      "foundry-panel-raised": ["#f2ece0", "#2b2822"],
      "foundry-floating": ["#ffffff", "#2b2822"],
      "foundry-accent-soft": ["#f5e7e0", "#3a251d"],
      "foundry-selected": ["#f5e7e0", "#3a251d"],
      "paper-alt": ["#f8f4ea", "#1c1a16"],
      "card-warm": ["#f7f0e0", "#28241d"],
      "note-paper": ["#efe3c6", "#3a3224"],
      "highlight-fill": ["#f4c76a", "#6d4d20"],
      "amber-fill": ["#e59f37", "#8a5a1c"],
      "success-bg": ["#e8f1e8", "#1b2e22"],
      "warning-bg": ["#fff3d6", "#33290f"],
      "error-bg": ["#fdeae7", "#3a1d19"],
      "info-bg": ["#eaf1f5", "#1a2a33"],
      "alloy-hover": ["#ecefe9", "#252927"],
      "alloy-input": ["#fafbf8", "#181c1a"]
    },
    text: {
      "foundry-text": ["#23201d", "#f2ece0"],
      "foundry-muted": ["#60594f", "#bdb4a6"],
      "foundry-accent": ["#91412c", "#efa389"],
      "foundry-accent-hover": ["#7c3523", "#f6b299"],
      "foundry-accent-pressed": ["#692d1e", "#e99478"],
      "foundry-selected-text": ["#692d1e", "#f6b299"],
      "foundry-ink": ["#ffffff", "#231510"],
      outline: ["#23201d", "#e4dccd"],
      graphite: ["#4b423b", "#c9c0b2"],
      wood: ["#91412c", "#e99478"],
      "wood-dark": ["#7c3523", "#efa389"],
      success: ["#216741", "#78d69f"],
      error: ["#a32936", "#ff787d"],
      warning: ["#7d5000", "#ffc262"],
      info: ["#225897", "#81b9ff"]
    },
    boundaries: {
      "foundry-line": ["#d5cfc3", "#3d3831"],
      "control-boundary": ["#8a8174", "#857d70"],
      "strong-line": ["#bdb4a6", "#575046"],
      pencil: ["#8a8174", "#857d70"]
    },
    meters: {
      "alloy-meter-calm": ["#cdd3cc", "#333936"],
      "alloy-meter-warn": ["#eeb048", "#7d5c10"],
      "alloy-meter-hot": ["#ee7d33", "#a8441a"]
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

    root.style.setProperty("--grid-line", dark ? "rgba(228, 220, 205, 0.05)" : "rgba(35, 32, 29, 0.055)");
    root.style.setProperty("--rail-dots", dark ? "#3a352d" : "#d5cfc3");
    root.style.setProperty("--theme-shadow", dark ? "rgba(0, 0, 0, 0.42)" : "rgba(35, 32, 29, 0.12)");
    root.style.setProperty("--theme-backdrop", dark ? "rgba(11, 13, 12, 0.7)" : "rgba(35, 32, 29, 0.42)");

    root.dataset.surface = surface;
    root.dataset.theme = dark ? "dark" : "light";
    root.dataset.density = surface === "alloy" ? "compact" : "comfortable";
    root.style.colorScheme = surface === "play" ? "only dark" : root.dataset.theme;

    const themeColor =
      surface === "play"
        ? "#0b0a1a"
        : surface === "alloy"
          ? dark ? "#151817" : "#f2f4f1"
          : dark ? "#181613" : "#f3efe6";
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
    target.title = alloy ? "Alloy" : title || initialTitle || (play ? "Play" : "Foundry");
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
