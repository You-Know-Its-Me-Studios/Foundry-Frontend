(function () {
  // Theme state lives here so startup and React use the same palette and preference.
  const cookieName = "foundry_theme";
  const preferenceKey = "foundry-theme";
  const timezoneKey = "foundry-theme-timezone";
  const shareDomain = /(?:^|\.)joinfoundry\.xyz$/i.test(location.hostname);
  const normalize = value => Math.round(Math.max(0, Math.min(1, value)) * 1000) / 1000;
  const lastMinute = 24 * 60 - 1;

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

  // At L=.18, black and white both meet 4.5:1. Surfaces meet there without a
  // brightness jump, while ink changes polarity. Keep each surface's own hue.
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
    "success-bg": ["e8f1e8", "1b2e22"],
    "warning-bg": ["fff3d6", "33290f"],
    "error-bg": ["fdeae7", "3a1d19"],
    "info-bg": ["eaf1f5", "1a2a33"],
    "alloy-hover": ["f0ede5", "2a302c"],
    "alloy-input": ["ffffff", "1a1e1c"]
  }).map(([token, pair]) => {
    const [day, night] = pair.map(rgb);
    const middle = withLuminance(mix(day, night, 0.5), 0.18);
    return { token, day, middle, night };
  });

  const textColors = Object.entries({
    "foundry-text": ["1f2623", "ece8df"],
    "foundry-muted": ["60665f", "a9afa6"],
    "foundry-accent": ["b5472e", "e07b5f"],
    "foundry-accent-hover": ["9d3a25", "ea8f75"],
    "foundry-accent-pressed": ["85311f", "f2a38c"],
    "foundry-selected-text": ["6d2d1d", "f4bba8"],
    outline: ["231c17", "d9d1c2"],
    graphite: ["4b423b", "c9c2b6"],
    "wood-dark": ["97542c", "e0a378"],
    success: ["2f6b45", "7cc496"],
    error: ["b42318", "f28b7d"],
    warning: ["855900", "e3b341"],
    info: ["315f76", "8ec1db"]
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

  function applyPalette(value) {
    const root = document.documentElement;
    const dark = value >= 0.5;
    const half = dark ? (value - 0.5) * 2 : value * 2;
    const palette = new Map();
    let leastContrast = dark ? 0 : 1;
    for (const { token, day, middle, night } of surfaces) {
      const color = dark ? mix(middle, night, half) : mix(day, middle, half);
      palette.set(token, color);
      // The swash only carries outline-colored heading text.
      if (token !== "highlight-fill") {
        leastContrast = dark
          ? Math.max(leastContrast, luminance(color))
          : Math.min(leastContrast, luminance(color));
      }
    }
    for (const [token, day, night] of textColors) {
      const backgroundY = token === "outline"
        ? (dark ? Math.max : Math.min)(leastContrast, luminance(palette.get("highlight-fill")))
        : leastContrast;
      palette.set(token, contrasting(mix(day, night, value), backgroundY, dark, 4.51));
    }
    for (const [token, day, night] of boundaryColors)
      palette.set(token, contrasting(mix(day, night, value), leastContrast, dark, 3.01));

    const accentNames = ["foundry-accent", "foundry-accent-hover", "foundry-accent-pressed", "error"];
    const accentY = (dark ? Math.min : Math.max)(...accentNames.map(token => luminance(palette.get(token))));
    palette.set("foundry-ink", contrasting(dark ? rgb("1a1210") : white, accentY, !dark, 4.51));
    for (const [token, color] of palette) root.style.setProperty(`--${token}`, cssColor(color));

    const line = palette.get("outline");
    const bg = palette.get("foundry-bg");
    root.style.setProperty("--foundry-line", cssColor(mix(bg, line, 0.15)));
    root.style.setProperty("--grid-line", cssColor(line, 0.06));
    root.style.setProperty("--rail-dots", cssColor(mix(palette.get("foundry-nav"), line, 0.13)));
    root.style.setProperty("--theme-shadow", cssColor(mix(dayShadow, nightShadow, value), 0.15 + value * 0.25));
    root.style.setProperty("--theme-backdrop", cssColor(mix(dayShadow, nightBackdrop, value), 0.4 + value * 0.3));
    root.dataset.theme = dark ? "dark" : "light";
    root.style.colorScheme = root.dataset.theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", cssColor(bg));
  }

  function fromStorage(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function toStorage(key, value) {
    try {
      if (value == null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
      // The current document can still use the preference when storage is blocked.
    }
  }
  function parse(value) {
    if (value === "auto") return value;
    const time = /^time-(\d{1,4})$/.exec(value ?? "");
    if (time && Number(time[1]) <= lastMinute) return `time-${Number(time[1])}`;
    if (value === "light") return 0;
    if (value === "dark") return 1;
    if (/^(?:0(?:\.\d{1,3})?|1)$/.test(value || "")) return Number(value);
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
    previewing = false;
  }

  let formatter;
  let timezone;
  function useTimezone(zone) {
    timezone = undefined;
    formatter = undefined;
    if (!zone) return;
    try {
      formatter = new Intl.DateTimeFormat("en", {
        timeZone: zone, hour: "numeric", minute: "numeric", hourCycle: "h23"
      });
      timezone = formatter.resolvedOptions().timeZone;
    } catch {
      // Invalid or unavailable profile zones fall back to the browser clock.
    }
  }
  function currentMinute() {
    const now = new Date();
    if (formatter) {
      const parts = Object.fromEntries(formatter.formatToParts(now).map(part => [part.type, part.value]));
      return Number(parts.hour) * 60 + Number(parts.minute);
    }
    return now.getHours() * 60 + now.getMinutes();
  }
  function smooth(progress) {
    const t = Math.max(0, Math.min(1, progress));
    return t * t * (3 - 2 * t);
  }
  function darknessAt(minute) {
    const hour = minute / 60;
    // Smooth local dawn and dusk ramps with light and dark plateaus.
    return normalize(hour < 12 ? 1 - smooth((hour - 5) / 6) : smooth((hour - 13) / 8));
  }
  function minuteForLegacyDarkness(value) {
    if (value === 0) return 12 * 60;
    if (value === 1) return lastMinute;
    // Old preferences stored only darkness. Show the equivalent time on the dusk ramp.
    let first = 13 * 60;
    let last = 21 * 60;
    while (first < last) {
      const middle = Math.floor((first + last) / 2);
      if (darknessAt(middle) < value) first = middle + 1;
      else last = middle;
    }
    return first;
  }

  const subscribers = new Set();
  let persisted = readPreference();
  let preference = persisted ?? "auto";
  let snapshot;
  let previewing = false;
  let timer;
  let started = false;
  useTimezone(fromStorage(timezoneKey));
  function applyPreference() {
    const auto = preference === "auto";
    const minute = auto
      ? currentMinute()
      : typeof preference === "number"
        ? minuteForLegacyDarkness(preference)
        : Number(preference.slice("time-".length));
    const value = typeof preference === "number" ? preference : darknessAt(minute);
    if (snapshot?.auto === auto && snapshot.value === value && snapshot.minute === minute) return;
    if (snapshot?.value !== value) applyPalette(value);
    snapshot = { auto, value, minute };
    subscribers.forEach(listener => listener());
  }
  function schedule() {
    if (!started) return;
    const needed = document.visibilityState !== "hidden" && (preference === "auto" || shareDomain);
    if (needed && timer === undefined) timer = window.setInterval(refresh, 20000);
    else if (!needed && timer !== undefined) {
      window.clearInterval(timer);
      timer = undefined;
    }
  }
  function refresh() {
    if (document.visibilityState !== "hidden" && !previewing) {
      const next = readPreference();
      if (next !== persisted) {
        preference = next ?? "auto";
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
      window.cookieStore?.addEventListener("change", event => {
        if ([...event.changed, ...event.deleted].some(cookie => cookie.name === cookieName)) refresh();
      });
      refresh();
    },
    setAuto(auto) {
      preference = auto ? "auto" : `time-${snapshot.minute}`;
      persistPreference();
      applyPreference();
      schedule();
    },
    setManualTime(minute, persist = true) {
      if (!Number.isFinite(minute)) return;
      preference = `time-${Math.max(0, Math.min(lastMinute, Math.round(minute)))}`;
      previewing = !persist;
      if (persist) persistPreference();
      applyPreference();
      schedule();
    },
    setProfileTimezone(zone) {
      useTimezone(zone);
      if (fromStorage(timezoneKey) !== (timezone ?? null)) toStorage(timezoneKey, timezone);
      if (preference === "auto") applyPreference();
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
    const titleNode = target.querySelector("title");
    const initialTitle = titleNode?.getAttribute("data-foundry-path") === pathname ? target.title : undefined;
    target.title = alloy ? "Alloy" : title || initialTitle || "Foundry";
    target.querySelector("title")?.setAttribute("data-foundry-path", pathname);
    const icon = target.querySelector('link[rel="icon"]') || target.head.appendChild(target.createElement("link"));
    // Rewriting an unchanged icon makes the browser fetch and repaint it again.
    const type = alloy ? "image/svg+xml" : "image/png", href = alloy ? "/media/alloy-mark.svg?v=copper" : "/media/foundry-f.png";
    if (icon.rel !== "icon") icon.rel = "icon";
    if (icon.getAttribute("type") !== type) icon.type = type;
    if (icon.getAttribute("href") !== href) icon.href = href;
  }
  window.applyApplicationBranding = apply;
  const shared = /^\/(?:sign-in(?:\/mfa)?|register|verify-email|forgot-password|reset-password|onboarding)\/?$/.test(location.pathname.toLowerCase());
  apply(shared && new URLSearchParams(location.search).get("app") === "alloy" ? "/alloy/messages" : location.pathname);
})();
