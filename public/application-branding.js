(function () {
  // Four-interface startup theme bootstrap ("Three products, four interfaces"):
  // - Product A · Foundry:       Letterpress quarterly (#FAF5E9 / #211C19, oxblood #882C31 / rose #F09690)
  // - Product B · Alloy:         Precision bench (#F2F5F8 / #121B25, instrument blue #1259A1 / sky #78BAFF)
  // - Product C · Play Arcade:   Dark-only aubergine enamel (#170D28, acid yellow #D9FF45, hot pink #FF8CD5)
  // - Product C · Play Studio:   Broadcast release log (#EDF5EE / #101D18, deep green #14593D / mint #82D8A5)
  // Each surface owns its own theme preference; Play Arcade is dark-only and never writes user storage.
  const shareDomain = /(?:^|\.)joinfoundry\.xyz$/i.test(location.hostname);
  const darkQuery = window.matchMedia?.("(prefers-color-scheme: dark)");

  const playHost = document.documentElement.hasAttribute("data-play");
  const playByPath = !/(?:^|\.)joinfoundry\.xyz$/i.test(location.hostname);
  const alloyHost = location.hostname === "alloy.joinfoundry.xyz";

  const onPlay = path => playHost || (playByPath && /^\/play(?:\/|$)/i.test(path));
  const onPlayStudio = path => onPlay(path) && /^\/(?:play\/)?studio(?:\/|$)/i.test(path);
  const onAlloy = (path, search = location.search) =>
    alloyHost ||
    /^\/alloy(?:\/|$)/i.test(path) ||
    (/^\/(?:sign-in(?:\/mfa)?|register|verify-email|forgot-password|reset-password|onboarding)\/?$/i.test(path) &&
      new URLSearchParams(search).get("app") === "alloy");

  function detectSurface(path, search = location.search) {
    if (onPlayStudio(path)) return "play-studio";
    if (onPlay(path)) return "play";
    if (onAlloy(path, search)) return "alloy";
    return "foundry";
  }

  let activeSurface = detectSurface(location.pathname, location.search);
  let playActive = activeSurface === "play" || activeSurface === "play-studio";
  if (playActive) document.documentElement.setAttribute("data-play", "");

  // Verified WCAG AA+ opaque sRGB pairs for Product A (Foundry): [light, dark]
  const foundryPalettes = {
    surfaces: {
      "foundry-bg": ["#faf5e9", "#211c19"],
      "foundry-nav": ["#f2ead8", "#2a231e"],
      "foundry-panel": ["#fffcf5", "#2a231e"],
      "foundry-panel-raised": ["#f2ead8", "#342b24"],
      "foundry-floating": ["#fffcf5", "#342b24"],
      "foundry-accent-soft": ["#f2ead8", "#342b24"],
      "foundry-selected": ["#f2ead8", "#342b24"],
      "paper-alt": ["#f2ead8", "#2a231e"],
      "card-warm": ["#f2ead8", "#342b24"],
      "note-paper": ["#f2ead8", "#342b24"],
      "highlight-fill": ["#f2ead8", "#342b24"],
      "amber-fill": ["#882c31", "#f09690"],
      "success-bg": ["#edf4ef", "#1d2b22"],
      "warning-bg": ["#f8efe0", "#312618"],
      "error-bg": ["#f8eaec", "#361e21"],
      "info-bg": ["#ebf1f6", "#1a2733"],
      "alloy-hover": ["#e7edf2", "#24323f"],
      "alloy-input": ["#ffffff", "#1a2531"]
    },
    text: {
      "foundry-text": ["#291f1a", "#f8eedd"],
      "foundry-muted": ["#625046", "#d4c2aa"],
      "foundry-accent": ["#882c31", "#f09690"],
      "foundry-accent-hover": ["#75232a", "#f6b2aa"],
      "foundry-accent-pressed": ["#601c23", "#db827c"],
      "foundry-secondary-accent": ["#305e51", "#a3d2ba"],
      "foundry-selected-text": ["#291f1a", "#f8eedd"],
      "foundry-ink": ["#fff9ef", "#241412"],
      "focus-inner": ["#ffffff", "#000000"],
      "focus-outer": ["#000000", "#ffffff"],
      "focus-ring": ["#000000", "#ffffff"],
      outline: ["#291f1a", "#f8eedd"],
      graphite: ["#625046", "#d4c2aa"],
      wood: ["#305e51", "#a3d2ba"],
      "wood-dark": ["#305e51", "#a3d2ba"],
      success: ["#315d40", "#aacd9f"],
      error: ["#942f38", "#f1a0a4"],
      warning: ["#7b4f12", "#ecc477"],
      info: ["#355b77", "#a9cde6"],
      "live-signal": ["#882c31", "#f09690"]
    },
    boundaries: {
      "foundry-line": ["#91816d", "#948675"],
      "control-boundary": ["#796653", "#b19d85"],
      "strong-line": ["#796653", "#b19d85"],
      pencil: ["#796653", "#b19d85"]
    },
    meters: {
      "alloy-meter-calm": ["#e7edf2", "#24323f"],
      "alloy-meter-warn": ["#805214", "#eac786"],
      "alloy-meter-hot": ["#a12f43", "#f7a7b8"]
    }
  };

  function cookieNameFor(surface) {
    if (surface === "alloy") return "alloy_theme";
    if (surface === "play-studio") return "play_studio_theme";
    return "foundry_theme";
  }
  function storageKeyFor(surface) {
    if (surface === "alloy") return "alloy-theme";
    if (surface === "play-studio") return "play-studio-theme";
    return "foundry-theme";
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
      // Cookie access can be restricted.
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
    // Product A (Foundry), Product B (Alloy), and Product C Publisher (Play Studio) default to system.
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
      for (const [name, pair] of Object.entries(group)) {
        root.style.setProperty(`--${name}`, pair[side]);
      }
    }

    root.style.setProperty("--theme-value", String(side));
    root.style.setProperty("--theme-shadow", dark ? "#0000004d" : "#291f1a1f");
    root.style.setProperty("--theme-backdrop", dark ? "#00000099" : "#291f1a66");
    root.dataset.theme = dark ? "dark" : "light";
    root.dataset.surface = surface;
    root.dataset.density = surface === "alloy" ? "compact" : "comfortable";
    root.style.colorScheme = dark ? "dark" : "light";
  }

  let persisted = readPreference(activeSurface);
  let preference = persisted ?? defaultPreferenceFor(activeSurface);
  let snapshot;
  const subscribers = new Set();
  let started = false;
  let timer;

  function applyPreference(force = false) {
    const dark =
      activeSurface === "play" ||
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
    playActive = activeSurface === "play" || activeSurface === "play-studio";
    document.documentElement.toggleAttribute("data-play", playActive);
    persisted = readPreference(activeSurface);
    preference = persisted ?? defaultPreferenceFor(activeSurface);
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
    const studio = nextSurface === "play-studio";
    if (target === document) {
      switchSurface(nextSurface);
    }
    const titleNode = target.querySelector("title");
    const initialTitle = titleNode?.getAttribute("data-foundry-path") === pathname ? target.title : undefined;
    target.title = alloy
      ? "Alloy"
      : title || initialTitle || (studio ? "Play Studio · Foundry Play" : play ? "Foundry Play" : "Foundry");
    target.querySelector("title")?.setAttribute("data-foundry-path", pathname);
    const icon = target.querySelector('link[rel="icon"]') || target.head.appendChild(target.createElement("link"));
    const type = alloy || play || studio ? "image/svg+xml" : "image/png";
    const href = play || studio ? "/play/favicon.svg" : alloy ? "/media/alloy-mark.svg?v=copper" : "/media/foundry-f.png";
    if (icon.rel !== "icon") icon.rel = "icon";
    if (icon.getAttribute("type") !== type) icon.type = type;
    if (icon.getAttribute("href") !== href) icon.href = href;
  }

  window.applyApplicationBranding = apply;
  const shared = /^\/(?:sign-in(?:\/mfa)?|register|verify-email|forgot-password|reset-password|onboarding)\/?$/.test(location.pathname.toLowerCase());
  apply(shared && new URLSearchParams(location.search).get("app") === "alloy" ? "/alloy/messages" : location.pathname);
})();
