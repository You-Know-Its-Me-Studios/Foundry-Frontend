// Microsoft Clarity for Foundry's public pages. Loaded in <head>; the site's CSP allows no inline scripts.
// Never loads on Alloy, member domains or private areas, and stops when the app enters one.
(function () {
  var PRIVATE = /^\/(?:workspace|manage|admin|alloy|messages|inbox|billing|checkout|test-checkout|identity|account|security|settings|sign-in|sign-up|register|onboarding|commercial-onboarding|verify-email|forgot-password|reset-password|card|creators\/invitation)(?:\/|$)|^\/marketplace\/cart(?:\/|$)|^\/projects\/new$|\/edit$/;
  var KEY = "foundry.analyticsConsent", MAX_AGE = 274 * 24 * 60 * 60 * 1000;
  var loaded = false, stopped = false;
  function allowed(path) { return location.hostname === "joinfoundry.xyz" && !PRIVATE.test(path); }
  function choice() {
    try {
      var stored = JSON.parse(localStorage.getItem(KEY) || "null");
      if (stored && (stored.choice === "granted" || stored.choice === "denied") && Date.now() - stored.at < MAX_AGE) return stored.choice;
    } catch (error) { /* No stored choice is the same as declining. */ }
    return null;
  }
  function consent() {
    if (window.clarity) window.clarity("consentv2", { ad_Storage: "denied", analytics_Storage: choice() === "granted" ? "granted" : "denied" });
  }
  function load() {
    if (loaded) return;
    loaded = true;
    (function(c,l,a,r,i,t,y){
        c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
        t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i+"?ref=bwt";
        y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
    })(window, document, "clarity", "script", "zhawxclv8y");
    consent();
  }
  window.foundryAnalytics = {
    choice: choice,
    /** Records the visitor's choice for nine months and tells Clarity at once, so a withdrawal removes its cookies. */
    setChoice: function (value) {
      try { localStorage.setItem(KEY, JSON.stringify({ choice: value, at: Date.now() })); } catch (error) { /* The choice applies to this page only. */ }
      consent();
    },
    /** Called on every client-side route change. */
    route: function (path) {
      if (!allowed(path)) {
        if (loaded && !stopped && window.clarity) { window.clarity("stop"); stopped = true; }
        return;
      }
      if (!loaded) return load();
      if (stopped && window.clarity) { window.clarity("start"); stopped = false; consent(); }
    }
  };
  if (allowed(location.pathname)) load();
})();
