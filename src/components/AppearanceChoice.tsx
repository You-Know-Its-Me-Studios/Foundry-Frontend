import { useEffect, useState } from "react";
const key = "foundry:appearance:v1";
function read() { try { const value = localStorage.getItem(key); return value && ["dark", "light", "system"].includes(value) ? value : "dark"; } catch { return "dark"; } }
export function AppearanceChoice() {
  const [choice, setChoice] = useState("dark"), [error, setError] = useState("");
  useEffect(() => { const sync = () => setChoice(read()); sync(); window.addEventListener("storage", sync); window.addEventListener("foundry-appearance", sync); return () => { window.removeEventListener("storage", sync); window.removeEventListener("foundry-appearance", sync); }; }, []);
  return <div className="appearance-choice"><label>Appearance on this browser<select value={choice} onChange={event => { const value = event.target.value; setChoice(value); document.documentElement.dataset.theme = value === "system" ? matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark" : value; try { localStorage.setItem(key, value); setError(""); window.dispatchEvent(new Event("foundry-appearance")); } catch { setError("Appearance changed for this page; this browser could not save it."); } }}><option value="dark">Dark</option><option value="light">Light</option><option value="system">Use device setting</option></select></label>{error && <p role="status">{error}</p>}</div>;
}
