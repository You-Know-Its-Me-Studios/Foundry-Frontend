(function () {
  // Theme state lives here so startup and React use the same palette and preference.
  // The preference is "system" (follow the device), "light" or "dark".
  const cookieName = "foundry_theme";
  const preferenceKey = "foundry-theme";
  const shareDomain = /(?:^|\.)joinfoundry\.xyz$/i.test(location.hostname);
  const darkQuery = window.matchMedia?.("(prefers-color-scheme: dark)");
  // Play is dark only, with its own name, icon and theme color. Its host's worker marks
  // <html data-play> before this runs; local and preview hosts serve Play under /play.
  const playHost = document.documentElement.hasAttribute("data-play");
  const playByPath = !/(?:^|\.)joinfoundry\.xyz$/i.test(location.hostname);
  const onPlay = path => playHost || (playByPath && /^\/play(?:\/|$)/i.test(path));
  let playActive = onPlay(location.pathname);
  if (playActive) document.documentElement.setAttribute("data-play", "");

  const toLinear = value =>
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  const fromLinear = value =>
    value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
  const rgb = hex => hex.match(/../g).map(channel => toLinear(parseInt(channel, 16) / 255));
  const luminance = ([red, green, blue]) => 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  const mix = (from, to, amount) =>
    from.map((channel, index) => channel + (to[index] - channel) * amount);
  const cssColor = (color, alpha = 1) => {
    const channels = color.map(channel => Math.round(fromLinear(channel) * 255000) / 1000);
    return `rgba(${channels.join(", ")}, ${alpha})`;
  };
  const black = [0, 0, 0];
  const white = [1, 1, 1];
  function withLuminance(color, target) {
    const current = luminance(color);
    if (current === target) return color;
    return target < current
      ? mix(color, black, 1 - target / current)
      : mix(color, white, (target - current) / (1 - current));
  }

  // Each token is [light, dark].
  const surfaces = Object.entries({
    "foundry-bg": ["f5f2eb", "161a18"],
    "foundry-nav": ["ece8df", "1c201e"],
    "foundry-panel": ["ffffff", "202522"],
    "foundry-panel-raised": ["f0ede5", "282e2a"],
    "foundry-floating": ["ffffff", "262b28"],
    "foundry-accent-soft": ["f5e7e0", "3a2620"],
    "foundry-selected": ["f5e7e0", "3a2620"],
    "paper-alt": ["f8f4ea", "1c201e"],
    "card-warm": ["f8f1e1", "2a2721"],
    "note-paper": ["efe3c6", "3a3224"],
    "highlight-fill": ["f4c76a", "6d4d20"],
    "amber-fill": ["e59f37", "8a5a1c"],
    "success-bg": ["e8f1e8", "1b2e22"],
    "warning-bg": ["fff3d6", "33290f"],
    "error-bg": ["fdeae7", "3a1d19"],
    "info-bg": ["eaf1f5", "1a2a33"],
    "alloy-hover": ["f0ede5", "2a302c"],
    "alloy-input": ["ffffff", "1a1e1c"]
  }).map(([token, pair]) => [token, ...pair.map(rgb)]);

  const textColors = Object.entries({
    "foundry-text": ["1f2623", "ece8df"],
    "foundry-muted": ["60665f", "a9afa6"],
    "foundry-accent": ["91412c", "efa389"],
    "foundry-accent-hover": ["7c3523", "f4b49e"],
    "foundry-accent-pressed": ["672b1c", "f7c6b5"],
    "foundry-selected-text": ["6d2d1d", "f4bba8"],
    outline: ["231c17", "d9d1c2"],
    graphite: ["4b423b", "c9c2b6"],
    wood: ["b8693a", "d9915f"],
    "wood-dark": ["97542c", "e0a378"],
    success: ["2f6b45", "7cc496"],
    error: ["b42318", "f28b7d"],
    warning: ["855900", "e3b341"],
    info: ["315f76", "8ec1db"]
  }).map(([token, pair]) => [token, ...pair.map(rgb)]);

  // The Alloy Home Post button meter: calm, then amber, then orange near the limit; red is only
  // ever over the limit (--alloy-meter-over is the danger color). Each fill is chosen so the theme's
  // own text color reads on it, and they stay out of the palette's contrast calculation.
  const meterFills = Object.entries({
    "alloy-meter-calm": ["dcd6ca", "3a403c"],
    "alloy-meter-warn": ["eeb048", "7d5c10"],
    "alloy-meter-hot": ["ee7d33", "a8441a"]
  }).map(([token, pair]) => [token, ...pair.map(rgb)]);

  const boundaryColors = Object.entries({
    "control-boundary": ["82897e", "7a827b"],
    "strong-line": ["aeb4a8", "525a54"],
    pencil: ["9a8c7d", "7d7468"]
  }).map(([token, pair]) => [token, ...pair.map(rgb)]);

  const dayShadow = rgb("1f2623");
  const nightShadow = rgb("000000");
  const nightBackdrop = rgb("0b0d0c");
  function contrasting(color, backgroundY, dark, ratio) {
    const limit = dark ? ratio * (backgroundY + 0.05) - 0.05 : (backgroundY + 0.05) / ratio - 0.05;
    const target = dark ? Math.max(luminance(color), limit) : Math.min(luminance(color), limit);
    return withLuminance(color, Math.max(0, Math.min(1, target)));
  }

  function applyPalette(dark) {
    const root = document.documentElement;
    const side = dark ? 1 : 0;
    const palette = new Map();
    let leastContrast = dark ? 0 : 1;
    for (const [token, ...pair] of surfaces) {
      const color = pair[side];
      palette.set(token, color);
      // Highlighter fills only carry outline-colored text.
      if (token !== "highlight-fill" && token !== "amber-fill") {
        leastContrast = dark
          ? Math.max(leastContrast, luminance(color))
          : Math.min(leastContrast, luminance(color));
      }
    }
    for (const [token, ...pair] of textColors) {
      const backgroundY = token === "outline"
        ? (dark ? Math.max : Math.min)(leastContrast, luminance(palette.get("highlight-fill")))
        : leastContrast;
      palette.set(token, contrasting(pair[side], backgroundY, dark, 4.51));
    }
    for (const [token, ...pair] of boundaryColors)
      palette.set(token, contrasting(pair[side], leastContrast, dark, 3.01));
    for (const [token, ...pair] of meterFills) palette.set(token, pair[side]);

    const accentNames = ["foundry-accent", "foundry-accent-hover", "foundry-accent-pressed", "error"];
    const accentY = (dark ? Math.min : Math.max)(...accentNames.map(token => luminance(palette.get(token))));
    palette.set("foundry-ink", contrasting(dark ? rgb("1a1210") : white, accentY, !dark, 4.51));
    for (const [token, color] of palette) root.style.setProperty(`--${token}`, cssColor(color));

    const line = palette.get("outline");
    const bg = palette.get("foundry-bg");
    root.style.setProperty("--foundry-line", cssColor(mix(bg, line, 0.15)));
    root.style.setProperty("--grid-line", cssColor(line, 0.06));
    root.style.setProperty("--rail-dots", cssColor(mix(palette.get("foundry-nav"), line, 0.13)));
    root.style.setProperty("--theme-shadow", cssColor(dark ? nightShadow : dayShadow, dark ? 0.4 : 0.12));
    root.style.setProperty("--theme-backdrop", cssColor(dark ? nightBackdrop : dayShadow, dark ? 0.7 : 0.4));
    root.dataset.theme = dark ? "dark" : "light";
    root.style.colorScheme = root.dataset.theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", playActive ? "#0b0a1a" : cssColor(bg));
  }

  function fromStorage(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function toStorage(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // The current document can still use the preference when storage is blocked.
    }
  }
  // Earlier versions stored "auto", a time of day ("time-<minute>") or a darkness from 0 to 1.
  // They are read as the closest mode until the next change rewrites them.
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
      const cookie = document.cookie.match(/(?:^|;\s*)foundry_theme=([^;]*)/)?.[1];
      const shared = parse(cookie);
      if (shared !== undefined) return shared;
    } catch {
      // Cookie access can be restricted in an embedded or private browser.
    }
    return parse(fromStorage(preferenceKey));
  }
  function persistPreference() {
    const domain = shareDomain ? "; Domain=joinfoundry.xyz" : "";
    const secure = location.protocol === "https:" ? "; Secure" : "";
    try {
      document.cookie = `${cookieName}=${preference}; Path=/; Max-Age=31536000; SameSite=Lax${domain}${secure}`;
    } catch {
      // Local storage is the fallback for the current origin.
    }
    toStorage(preferenceKey, preference);
    persisted = readPreference();
  }

  const subscribers = new Set();
  let persisted = readPreference();
  let preference = persisted ?? "system";
  let snapshot;
  let timer;
  let started = false;
  function applyPreference() {
    const dark = playActive || (preference === "system" ? !!darkQuery?.matches : preference === "dark");
    const value = dark ? 1 : 0;
    if (snapshot?.preference === preference && snapshot.value === value) return;
    if (snapshot?.value !== value) applyPalette(dark);
    snapshot = { preference, value };
    subscribers.forEach(listener => listener());
  }
  // Foundry and Alloy share the cookie across subdomains; a change in the other app has no storage event.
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
        if (event.key === preferenceKey || event.key === null) refresh();
      });
      document.addEventListener("visibilitychange", refresh);
      darkQuery?.addEventListener("change", applyPreference);
      window.cookieStore?.addEventListener("change", event => {
        if ([...event.changed, ...event.deleted].some(cookie => cookie.name === cookieName)) refresh();
      });
      refresh();
    },
    setPreference(next) {
      if (parse(next) !== next) return;
      preference = next;
      persistPreference();
      applyPreference();
    }
  };
  applyPreference();

  const alloyHost = location.hostname === "alloy.joinfoundry.xyz";
  if (alloyHost || /^\/alloy\/.+/.test(location.pathname) || (/^\/(?:sign-in(?:\/mfa)?|register|verify-email|forgot-password|reset-password|onboarding)\/?$/.test(location.pathname) && new URLSearchParams(location.search).get("app") === "alloy")) {
    document.documentElement.setAttribute("data-alloy-startup", "");
  }
  function apply(pathname, target = document, title) {
    let path = pathname;
    try { path = decodeURIComponent(pathname).toLowerCase(); } catch { path = "/"; }
    const alloy = alloyHost || /^\/alloy\/.+/.test(path);
    const play = onPlay(path);
    if (play !== playActive && target === document) {
      playActive = play;
      document.documentElement.toggleAttribute("data-play", play);
      snapshot = undefined;
      applyPreference();
    }
    const titleNode = target.querySelector("title");
    const initialTitle = titleNode?.getAttribute("data-foundry-path") === pathname ? target.title : undefined;
    target.title = alloy ? "Alloy" : title || initialTitle || (play ? "Play" : "Foundry");
    target.querySelector("title")?.setAttribute("data-foundry-path", pathname);
    const icon = target.querySelector('link[rel="icon"]') || target.head.appendChild(target.createElement("link"));
    // Rewriting an unchanged icon makes the browser fetch and repaint it again.
    const type = alloy || play ? "image/svg+xml" : "image/png", href = play ? "/play/favicon.svg" : alloy ? "/media/alloy-mark.svg?v=copper" : "/media/foundry-f.png";
    if (icon.rel !== "icon") icon.rel = "icon";
    if (icon.getAttribute("type") !== type) icon.type = type;
    if (icon.getAttribute("href") !== href) icon.href = href;
  }
  window.applyApplicationBranding = apply;
  const shared = /^\/(?:sign-in(?:\/mfa)?|register|verify-email|forgot-password|reset-password|onboarding)\/?$/.test(location.pathname.toLowerCase());
  apply(shared && new URLSearchParams(location.search).get("app") === "alloy" ? "/alloy/messages" : location.pathname);
})();
