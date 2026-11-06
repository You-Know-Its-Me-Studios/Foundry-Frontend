/* Applied before first paint. Dark is the deliberate default; explicit choices persist. */
(() => {
  const media = window.matchMedia("(prefers-color-scheme: light)");
  function apply() {
    let choice = "dark";
    try { const saved = localStorage.getItem("foundry:appearance:v1"); if (["dark", "light", "system"].includes(saved)) choice = saved; } catch {}
    document.documentElement.dataset.theme = choice === "system" ? media.matches ? "light" : "dark" : choice;
  }
  apply();
  media.addEventListener("change", apply);
  window.addEventListener("storage", apply);
  window.addEventListener("foundry-appearance", apply);
})();
