console.log("[LinkCanvas] background.js service worker started");

chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: false })
    .catch((err) => console.error("[LinkCanvas] setPanelBehavior error:", err));
});

chrome.action.onClicked.addListener(async (tab) => {
  console.log("[LinkCanvas] action clicked on tab:", tab.id, tab.url);
  if (!tab.id || !tab.url) return;

  const isRestricted =
    tab.url.startsWith("chrome://") ||
    tab.url.startsWith("brave://") ||
    tab.url.startsWith("edge://") ||
    tab.url.startsWith("about:");

  if (isRestricted) {
    console.log("[LinkCanvas] restricted page, opening side panel");
    chrome.sidePanel.open({ windowId: tab.windowId }).catch((err) => {
      console.error("[LinkCanvas] sidePanel.open error:", err);
    });
    return;
  }

  try {
    await chrome.tabs.sendMessage(tab.id, { type: "TOGGLE_LINK_CANVAS" });
    console.log("[LinkCanvas] sent TOGGLE_LINK_CANVAS message");
  } catch (err) {
    console.log("[LinkCanvas] injecting content.css and content.js:", err?.message || err);
    try {
      await chrome.scripting.insertCSS({
        target: { tabId: tab.id },
        files: ["content.css"]
      });
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["content.js"]
      });
      console.log("[LinkCanvas] injection succeeded");
    } catch (injectErr) {
      console.error("[LinkCanvas] injection failed:", injectErr);
    }
  }
});