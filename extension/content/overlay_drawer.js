/**
 * NIKKE Overload Gear Optimizer - In-Page Overlay Drawer & Launcher UI
 * Manages the floating FAB launcher, responsive drawer panel, header actions,
 * and transient sync notifications on blablalink.com.
 */

(function (global) {
  'use strict';

  const MOBILE_BREAKPOINT = 768;

  /**
   * Create an isolated overlay UI controller managing drawer DOM and toast state.
   */
  function createOverlayController() {
    let isDrawerOpen = false;
    let drawerBackdropEl = null;
    let drawerPanelEl = null;
    let drawerIframeEl = null;
    let floatingFabEl = null;
    let badgeDismissTimeout = null;

    function updatePanelStyles() {
      if (!drawerPanelEl) return;
      const isMobile = window.innerWidth <= MOBILE_BREAKPOINT;
      if (isMobile) {
        drawerPanelEl.style.cssText = `
          position: fixed;
          left: 0;
          right: 0;
          bottom: 0;
          width: 100%;
          height: 92vh;
          max-height: 92vh;
          background: #0b111e;
          border-top: 1px solid rgba(0, 229, 255, 0.45);
          border-radius: 16px 16px 0 0;
          box-shadow: 0 -8px 32px rgba(0, 0, 0, 0.75), 0 0 16px rgba(0, 229, 255, 0.15);
          display: none;
          flex-direction: column;
          z-index: 10000001;
          transform: translateY(100%);
          transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1);
          overflow: hidden;
        `;
      } else {
        drawerPanelEl.style.cssText = `
          position: fixed;
          top: 0;
          right: 0;
          bottom: 0;
          width: 480px;
          max-width: 90vw;
          height: 100vh;
          background: #0b111e;
          border-left: 1px solid rgba(0, 229, 255, 0.45);
          box-shadow: -8px 0 32px rgba(0, 0, 0, 0.75), 0 0 16px rgba(0, 229, 255, 0.15);
          display: none;
          flex-direction: column;
          z-index: 10000001;
          transform: translateX(100%);
          transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1);
          overflow: hidden;
        `;
      }
    }

    function ensureDrawerElements() {
      if (drawerBackdropEl && drawerPanelEl) return;

      drawerBackdropEl = document.createElement("div");
      drawerBackdropEl.id = "nikke-optimizer-drawer-backdrop";
      drawerBackdropEl.style.cssText = `
        position: fixed;
        inset: 0;
        background: rgba(0, 0, 0, 0.65);
        backdrop-filter: blur(4px);
        -webkit-backdrop-filter: blur(4px);
        z-index: 10000000;
        opacity: 0;
        display: none;
        transition: opacity 0.3s ease;
      `;
      drawerBackdropEl.addEventListener("click", () => toggleOverlayDrawer(false));
      document.body.appendChild(drawerBackdropEl);

      drawerPanelEl = document.createElement("div");
      drawerPanelEl.id = "nikke-optimizer-drawer-panel";
      updatePanelStyles();
      window.addEventListener("resize", () => {
        if (!isDrawerOpen) updatePanelStyles();
      });

      const headerEl = document.createElement("div");
      headerEl.id = "nikke-optimizer-drawer-header";
      headerEl.style.cssText = `
        display: flex;
        flex-direction: column;
        background: rgba(11, 17, 30, 0.98);
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        user-select: none;
      `;
      headerEl.innerHTML = `
        <div style="width: 38px; height: 4px; border-radius: 2px; background: rgba(255, 255, 255, 0.25); margin: 6px auto 4px auto;"></div>
        <div style="display: flex; align-items: center; justify-content: space-between; padding: 4px 14px 8px 14px;">
          <div style="display: flex; align-items: center; gap: 7px;">
            <svg viewBox="0 0 16 16" fill="none" style="width:15px;height:15px;color:#00e5ff;flex-shrink:0;" aria-hidden="true"><polygon points="8,1.8 13.2,6.2 8,14.2 2.8,6.2" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>
            <span style="font-weight: 700; font-size: 13px; color: #fff;">NIKKE 洗练优化工作台</span>
            <span style="font-size: 10px; color: #00e5ff; background: rgba(0, 229, 255, 0.12); padding: 1px 5px; border-radius: 3px; border: 1px solid rgba(0, 229, 255, 0.25);">移动版</span>
          </div>
          <div style="display: flex; align-items: center; gap: 8px;">
            <button id="nikke-btn-open-tab" type="button" style="background: rgba(255, 255, 255, 0.06); border: 1px solid rgba(255, 255, 255, 0.16); color: #94a3b8; font-size: 11px; padding: 4px 8px; border-radius: 4px; cursor: pointer; display: flex; align-items: center; gap: 4px;" title="在浏览器独立标签页打开">
              <span>↗</span> 独立标签
            </button>
            <button id="nikke-btn-close-drawer" type="button" style="background: transparent; border: none; color: #f1f5f9; font-size: 18px; padding: 2px 6px; cursor: pointer; line-height: 1;" title="关闭工作台">✕</button>
          </div>
        </div>
      `;

      drawerIframeEl = document.createElement("iframe");
      drawerIframeEl.id = "nikke-optimizer-iframe";
      drawerIframeEl.style.cssText = `
        flex: 1;
        width: 100%;
        height: 100%;
        border: none;
        background: #0b111e;
      `;

      drawerPanelEl.appendChild(headerEl);
      drawerPanelEl.appendChild(drawerIframeEl);
      document.body.appendChild(drawerPanelEl);

      const btnClose = headerEl.querySelector("#nikke-btn-close-drawer");
      if (btnClose) btnClose.addEventListener("click", () => toggleOverlayDrawer(false));

      const btnOpenTab = headerEl.querySelector("#nikke-btn-open-tab");
      if (btnOpenTab) {
        btnOpenTab.addEventListener("click", () => {
          if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.sendMessage) {
            chrome.runtime.sendMessage({ type: "OPEN_SIDEPANEL_TAB" });
          } else if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.getURL) {
            window.open(chrome.runtime.getURL("sidepanel.html"), "_blank");
          }
        });
      }
    }

    function toggleOverlayDrawer(forceState) {
      const shouldOpen = typeof forceState === "boolean" ? forceState : !isDrawerOpen;
      isDrawerOpen = shouldOpen;
      ensureDrawerElements();

      if (isDrawerOpen) {
        drawerBackdropEl.style.display = "block";
        drawerPanelEl.style.display = "flex";

        if (!drawerIframeEl.src || drawerIframeEl.src === "about:blank" || drawerIframeEl.src.endsWith("/blank")) {
          if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.getURL) {
            drawerIframeEl.src = chrome.runtime.getURL("sidepanel.html?embed=drawer");
          }
        }

        requestAnimationFrame(() => {
          drawerBackdropEl.style.opacity = "1";
          const isMobile = window.innerWidth <= MOBILE_BREAKPOINT;
          drawerPanelEl.style.transform = isMobile ? "translateY(0)" : "translateX(0)";
        });
      } else {
        drawerBackdropEl.style.opacity = "0";
        const isMobile = window.innerWidth <= MOBILE_BREAKPOINT;
        drawerPanelEl.style.transform = isMobile ? "translateY(100%)" : "translateX(100%)";
        setTimeout(() => {
          if (!isDrawerOpen && drawerBackdropEl && drawerPanelEl) {
            drawerBackdropEl.style.display = "none";
            drawerPanelEl.style.display = "none";
          }
        }, 320);
      }
      return isDrawerOpen;
    }

    function ensureFloatingLauncher() {
      if (floatingFabEl) return;
      floatingFabEl = document.getElementById("nikke-optimizer-floating-fab");
      if (floatingFabEl) return;

      floatingFabEl = document.createElement("div");
      floatingFabEl.id = "nikke-optimizer-floating-fab";
      floatingFabEl.title = "打开 NIKKE 洗练优化工作台";
      floatingFabEl.innerHTML = `
        <div style="display:flex; align-items:center; gap:6px;">
          <svg viewBox="0 0 16 16" fill="none" style="width:14px;height:14px;color:#00e5ff;flex-shrink:0;filter:drop-shadow(0 0 4px #00e5ff);" aria-hidden="true"><polygon points="8,1.8 13.2,6.2 8,14.2 2.8,6.2" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>
          <span style="font-size:12px; font-weight:700; color:#fff; letter-spacing:0.5px;">洗练助手</span>
        </div>
      `;
      floatingFabEl.style.cssText = `
        position: fixed;
        bottom: 75px;
        right: 16px;
        z-index: 999990;
        padding: 7px 12px;
        background: rgba(11, 17, 30, 0.92);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        border: 1px solid rgba(0, 229, 255, 0.45);
        border-radius: 20px;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.5), 0 0 10px rgba(0, 229, 255, 0.25);
        cursor: pointer;
        user-select: none;
        touch-action: none;
        display: flex;
        align-items: center;
        transition: transform 0.2s ease, box-shadow 0.2s ease, opacity 0.3s ease;
      `;

      let startX = 0, startY = 0, isDragging = false, moved = false;

      floatingFabEl.addEventListener("touchstart", (e) => {
        const touch = e.touches[0];
        startX = touch.clientX;
        startY = touch.clientY;
        moved = false;
        isDragging = true;
        floatingFabEl.style.transition = "none";
      }, { passive: true });

      window.addEventListener("touchmove", (e) => {
        if (!isDragging) return;
        const touch = e.touches[0];
        const deltaX = touch.clientX - startX;
        const deltaY = touch.clientY - startY;
        if (Math.hypot(deltaX, deltaY) > 6) {
          moved = true;
        }
        floatingFabEl.style.transform = `translate(${deltaX}px, ${deltaY}px)`;
      }, { passive: true });

      window.addEventListener("touchend", () => {
        if (!isDragging) return;
        isDragging = false;
        floatingFabEl.style.transition = "transform 0.2s ease, box-shadow 0.2s ease";
        if (!moved) {
          toggleOverlayDrawer();
        }
      });

      floatingFabEl.addEventListener("click", () => {
        if (!moved) {
          toggleOverlayDrawer();
        }
      });

      document.body.appendChild(floatingFabEl);
    }

    function showTransientNotification(statusText = "已同步装备", charName = "", durationMs = 3500) {
      let badge = document.getElementById("nikke-optimizer-live-badge");
      if (!badge) {
        badge = document.createElement("div");
        badge.id = "nikke-optimizer-live-badge";
        badge.style.cssText = `
          position: fixed;
          bottom: 24px;
          right: 24px;
          z-index: 999999;
          padding: 8px 16px;
          background: rgba(10, 20, 36, 0.94);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          color: #00e5ff;
          border: 1px solid rgba(0, 229, 255, 0.5);
          border-radius: 20px;
          box-shadow: 0 6px 20px rgba(0, 0, 0, 0.45), 0 0 10px rgba(0, 229, 255, 0.2);
          font-size: 12px;
          font-weight: bold;
          display: flex;
          align-items: center;
          gap: 8px;
          cursor: pointer;
          pointer-events: auto;
          transition: opacity 0.35s ease, transform 0.35s ease;
          opacity: 0;
          transform: translateY(10px);
        `;
        badge.title = "点击直接打开洗练优化工作台";
        badge.addEventListener("click", () => {
          toggleOverlayDrawer(true);
        });
        document.body.appendChild(badge);
      }

      if (badgeDismissTimeout) {
        clearTimeout(badgeDismissTimeout);
        badgeDismissTimeout = null;
      }

      const safeStatus = String(statusText || "已同步装备");
      const safeCharName = String(charName || "角色");
      const dotColor = safeStatus.includes("同步") ? "#00e676" : "#00b4d8";

      badge.textContent = "";
      const dotEl = document.createElement("span");
      dotEl.style.cssText = `display:inline-block; width:8px; height:8px; border-radius:50%; background:${dotColor}; box-shadow:0 0 6px ${dotColor};`;
      const textNode = document.createTextNode(` 洗练助手: 【${safeCharName}】${safeStatus} `);
      const actionSpan = document.createElement("span");
      actionSpan.style.cssText = "margin-left:4px; font-size:11px; color:#fbbf24; text-decoration:underline; font-weight:normal;";
      actionSpan.textContent = "[点击打开]";

      badge.appendChild(dotEl);
      badge.appendChild(textNode);
      badge.appendChild(actionSpan);
      badge.style.display = "flex";

      requestAnimationFrame(() => {
        badge.style.opacity = "1";
        badge.style.transform = "translateY(0)";
      });

      badgeDismissTimeout = setTimeout(() => {
        badge.style.opacity = "0";
        badge.style.transform = "translateY(10px)";
        setTimeout(() => {
          if (badge && badge.style.opacity === "0") {
            badge.style.display = "none";
          }
        }, 350);
      }, durationMs);

      ensureFloatingLauncher();
    }

    return {
      toggleOverlayDrawer,
      ensureDrawerElements,
      ensureFloatingLauncher,
      showTransientNotification,
      isOpen: () => isDrawerOpen
    };
  }

  const defaultController = createOverlayController();
  const NIKKE_OVERLAY = {
    createOverlayController,
    toggleOverlayDrawer: (forceState) => defaultController.toggleOverlayDrawer(forceState),
    ensureDrawerElements: () => defaultController.ensureDrawerElements(),
    ensureFloatingLauncher: () => defaultController.ensureFloatingLauncher(),
    showTransientNotification: (statusText, charName, durationMs) =>
      defaultController.showTransientNotification(statusText, charName, durationMs),
    isDrawerOpen: () => defaultController.isOpen()
  };

  global.NIKKE_OVERLAY = NIKKE_OVERLAY;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = NIKKE_OVERLAY;
  }
})(typeof window !== "undefined" ? window : globalThis);
