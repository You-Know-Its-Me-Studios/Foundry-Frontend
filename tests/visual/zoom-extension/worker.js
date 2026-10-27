// Uses real tab zoom; never touches the person's browser profile or extensions.
globalThis.setFoundryZoom = async (factor) => {
  const tabs = await chrome.tabs.query({ url: "http://localhost:5191/*" });
  await chrome.tabs.setZoomSettings(tabs[0].id, { mode: "automatic", scope: "per-tab" });
  await chrome.tabs.setZoom(tabs[0].id, factor);
  return chrome.tabs.getZoom(tabs[0].id);
};
