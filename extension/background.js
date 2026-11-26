/**
 * NIKKE Overload Gear Optimizer - Background Service Worker (Manifest V3)
 * Manages SidePanel behavior and caches live character updates from blablalink.com.
 */

// Safely enable openPanelOnActionClick on desktop environments supporting sidePanel
if (typeof chrome !== "undefined" && chrome.sidePanel && typeof chrome.sidePanel.setPanelBehavior === "function") {
  chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch((error) => console.warn("[NIKKE Optimizer SW] SidePanel behavior notice:", error));
}

// Fallback for mobile environments (e.g. Android Edge Canary) or browsers without native SidePanel
if (typeof chrome !== "undefined" && chrome.action && chrome.action.onClicked) {
  chrome.action.onClicked.addListener(async (tab) => {
    // 1. Try desktop sidePanel if available
    if (chrome.sidePanel && typeof chrome.sidePanel.open === "function" && tab && tab.id) {
      try {
        await chrome.sidePanel.open({ tabId: tab.id });
        return;
      } catch (e) {
        // Ignore and fallback to drawer/tab
      }
    }

    // 2. If active tab is blablalink.com, trigger in-page drawer overlay
    if (tab && tab.id && tab.url && tab.url.includes("blablalink.com")) {
      chrome.tabs.sendMessage(tab.id, { type: "TOGGLE_OVERLAY_DRAWER" }, (response) => {
        if (chrome.runtime.lastError || !response || !response.success) {
          chrome.tabs.create({ url: chrome.runtime.getURL("sidepanel.html") });
        }
      });
      return;
    }

    // 3. Fallback: Open sidepanel.html in a new tab
    chrome.tabs.create({ url: chrome.runtime.getURL("sidepanel.html") });
  });
}

// Cache and broadcast live gear synchronization messages
if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onMessage) {
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message && message.type === "NIKKE_GEAR_UPDATE" && message.payload) {
      if (chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({
          latest_nikke_gear: message.payload,
          last_sync_time: Date.now()
        }).catch((e) => console.warn("[NIKKE Optimizer SW] Cache error:", e));
      }
      sendResponse({ status: "ok" });
      return false;
    }
    if (message && message.type === "OPEN_SIDEPANEL_TAB") {
      if (chrome.tabs) {
        chrome.tabs.create({ url: chrome.runtime.getURL("sidepanel.html") });
      }
      sendResponse({ status: "ok" });
      return false;
    }
    return false;
  });
}
