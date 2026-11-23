/**
 * NIKKE Overload Gear Optimizer - Content Script for blablalink.com
 * Automatically captures 4-piece overload equipment in real time and syncs to SidePanel.
 */

(function () {
  'use strict';

  let lastSyncedUrl = "";
  let lastSyncedNikkeId = null;
  let isExtracting = false;

  // Official NIKKE Overload Gear exact tier values table
  const OFFICIAL_TIER_VALUES = {
    elemental_damage: [9.54, 10.94, 12.34, 13.75, 15.15, 16.55, 17.95, 19.35, 20.75, 22.15, 23.56, 24.96, 26.36, 27.76, 29.16],
    hit_rate: [4.77, 5.47, 6.18, 6.88, 7.59, 8.29, 9.00, 9.70, 10.40, 11.11, 11.81, 12.52, 13.22, 13.93, 14.63],
    max_ammo: [27.84, 31.95, 36.06, 40.17, 44.28, 48.39, 52.50, 56.60, 60.71, 64.82, 68.93, 73.04, 77.15, 81.26, 85.37],
    atk: [4.77, 5.47, 6.18, 6.88, 7.59, 8.29, 9.00, 9.70, 10.40, 11.11, 11.81, 12.52, 13.22, 13.93, 14.63],
    charge_damage: [4.77, 5.47, 6.18, 6.88, 7.59, 8.29, 9.00, 9.70, 10.40, 11.11, 11.81, 12.52, 13.22, 13.93, 14.63],
    charge_speed: [1.98, 2.28, 2.57, 2.86, 3.16, 3.45, 3.75, 4.04, 4.33, 4.63, 4.92, 5.21, 5.51, 5.80, 6.09],
    crit_rate: [2.30, 2.64, 2.98, 3.32, 3.66, 4.00, 4.35, 4.69, 5.03, 5.37, 5.70, 6.05, 6.39, 6.73, 7.07],
    crit_damage: [6.64, 7.62, 8.60, 9.58, 10.56, 11.54, 12.52, 13.50, 14.48, 15.46, 16.44, 17.42, 18.40, 19.38, 20.36],
    def: [4.77, 5.47, 6.18, 6.88, 7.59, 8.29, 9.00, 9.70, 10.40, 11.11, 11.81, 12.52, 13.22, 13.93, 14.63]
  };

  const ATTR_DEFINITIONS = [
    { key: "charge_damage", name: "蓄力伤害", kws: ["蓄力伤害", "蓄力傷害", "charge damage", "차댐"] },
    { key: "charge_speed", name: "蓄力速度", kws: ["蓄力速度", "charge speed", "차속"] },
    { key: "elemental_damage", name: "优越代码伤害", kws: ["优越", "優越", "elemental", "우월", "우코"] },
    { key: "max_ammo", name: "最大装弹数", kws: ["装弹", "裝彈", "ammo", "ammunition", "装填", "장탄"] },
    { key: "crit_rate", name: "暴击率", kws: ["暴击率", "暴擊率", "crit rate", "크확"] },
    { key: "crit_damage", name: "暴击伤害", kws: ["暴击伤害", "暴擊傷害", "crit damage", "크뎀"] },
    { key: "hit_rate", name: "命中率", kws: ["命中", "hit rate", "명중"] },
    { key: "def", name: "防御力", kws: ["防御", "防禦", "def", "방어"] },
    { key: "atk", name: "攻击力", kws: ["攻击", "攻擊", "atk", "공격", "공증"] }
  ];

  function getClosestTierFromVal(attr, val) {
    if (!attr || !OFFICIAL_TIER_VALUES[attr] || val == null) return 11;
    const tiers = OFFICIAL_TIER_VALUES[attr];
    const absVal = Math.abs(val);
    let bestTier = 1;
    let minDiff = Math.abs(absVal - tiers[0]);
    for (let i = 0; i < tiers.length; i++) {
      const diff = Math.abs(absVal - tiers[i]);
      if (diff < minDiff) {
        minDiff = diff;
        bestTier = i + 1;
      }
    }
    return bestTier;
  }

  // Fallback base names without English suffixes
  const CHAR_NAME_MAP = {
    15: "阿妮斯：閃耀夏日",
    94: "貝斯蒂",
    95: "銀華",
    100: "拉普拉斯",
    191: "愛麗絲",
    194: "魯德米拉",
    195: "愛麗絲：仙境兔女郎",
    200: "露菲",
    233: "桃樂絲",
    234: "桃樂絲：機緣巧遇",
    5004: "愛麗絲",
    5041: "紅蓮",
    5044: "神罰",
    5061: "桃樂絲",
    5065: "皇冠",
    5097: "阿妮斯：閃耀夏日",
    5101: "紅蓮：暗影",
    5105: "小紅帽",
    5124: "灰姑娘",
    5145: "桃樂絲：機緣巧遇",
    5148: "貝斯蒂"
  };

  let badgeDismissTimeout = null;

  // =========================================================================
  // Mobile & In-Page Overlay Drawer Architecture
  // =========================================================================
  let isDrawerOpen = false;
  let drawerBackdropEl = null;
  let drawerPanelEl = null;
  let drawerIframeEl = null;
  let floatingFabEl = null;

  function toggleOverlayDrawer(forceState) {
    const shouldOpen = typeof forceState === "boolean" ? forceState : !isDrawerOpen;
    isDrawerOpen = shouldOpen;

    ensureDrawerElements();

    if (isDrawerOpen) {
      drawerBackdropEl.style.display = "block";
      drawerPanelEl.style.display = "flex";
      
      // Lazy load iframe URL
      if (!drawerIframeEl.src || drawerIframeEl.src === "about:blank" || drawerIframeEl.src.endsWith("/blank")) {
        if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.getURL) {
          drawerIframeEl.src = chrome.runtime.getURL("sidepanel.html?embed=drawer");
        }
      }
      
      requestAnimationFrame(() => {
        drawerBackdropEl.style.opacity = "1";
        const isMobile = window.innerWidth <= 768;
        drawerPanelEl.style.transform = isMobile ? "translateY(0)" : "translateX(0)";
      });
    } else {
      drawerBackdropEl.style.opacity = "0";
      const isMobile = window.innerWidth <= 768;
      drawerPanelEl.style.transform = isMobile ? "translateY(100%)" : "translateX(100%)";
      setTimeout(() => {
        if (!isDrawerOpen && drawerBackdropEl && drawerPanelEl) {
          drawerBackdropEl.style.display = "none";
          drawerPanelEl.style.display = "none";
        }
      }, 320);
    }
  }

  function ensureDrawerElements() {
    if (drawerBackdropEl && drawerPanelEl) return;

    // 1. Semi-transparent backdrop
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

    // 2. Drawer Panel
    drawerPanelEl = document.createElement("div");
    drawerPanelEl.id = "nikke-optimizer-drawer-panel";

    function updatePanelStyles() {
      const isMobile = window.innerWidth <= 768;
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
    updatePanelStyles();
    window.addEventListener("resize", () => {
      if (!isDrawerOpen) updatePanelStyles();
    });

    // 3. Header Bar with Actions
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
          <span style="font-size: 16px; color: #00e5ff;">⚡</span>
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

    // 4. Embedded Iframe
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

    // Event Listeners for Header Actions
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

  function ensureFloatingLauncher() {
    if (floatingFabEl) return;
    floatingFabEl = document.getElementById("nikke-optimizer-floating-fab");
    if (floatingFabEl) return;

    floatingFabEl = document.createElement("div");
    floatingFabEl.id = "nikke-optimizer-floating-fab";
    floatingFabEl.title = "打开 NIKKE 洗练优化工作台";
    floatingFabEl.innerHTML = `
      <div style="display:flex; align-items:center; gap:6px;">
        <span style="font-size:15px; filter:drop-shadow(0 0 4px #00e5ff);">⚡</span>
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

    // Touch & Drag Support for Mobile Users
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
      badge.style.position = "fixed";
      badge.style.bottom = "24px";
      badge.style.right = "24px";
      badge.style.zIndex = "999999";
      badge.style.padding = "8px 16px";
      badge.style.background = "rgba(10, 20, 36, 0.94)";
      badge.style.backdropFilter = "blur(10px)";
      badge.style.webkitBackdropFilter = "blur(10px)";
      badge.style.color = "#00e5ff";
      badge.style.border = "1px solid rgba(0, 229, 255, 0.5)";
      badge.style.borderRadius = "20px";
      badge.style.boxShadow = "0 6px 20px rgba(0, 0, 0, 0.45), 0 0 10px rgba(0, 229, 255, 0.2)";
      badge.style.fontSize = "12px";
      badge.style.fontWeight = "bold";
      badge.style.display = "flex";
      badge.style.alignItems = "center";
      badge.style.gap = "8px";
      badge.style.cursor = "pointer";
      badge.style.pointerEvents = "auto";
      badge.style.transition = "opacity 0.35s ease, transform 0.35s ease";
      badge.style.opacity = "0";
      badge.style.transform = "translateY(10px)";
      badge.title = "点击直接打开洗练优化工作台";

      // Tapping notification directly opens the drawer!
      badge.addEventListener("click", () => {
        toggleOverlayDrawer(true);
      });

      document.body.appendChild(badge);
    }

    if (badgeDismissTimeout) {
      clearTimeout(badgeDismissTimeout);
      badgeDismissTimeout = null;
    }

    const dotColor = statusText.includes("同步") ? "#00e676" : "#00b4d8";
    badge.innerHTML = `<span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:${dotColor}; box-shadow:0 0 6px ${dotColor};"></span> 洗练助手: 【${charName || "角色"}】${statusText} <span style="margin-left:4px; font-size:11px; color:#fbbf24; text-decoration:underline; font-weight:normal;">[点击打开]</span>`;
    badge.style.display = "flex";

    // Trigger smooth fade-in
    requestAnimationFrame(() => {
      badge.style.opacity = "1";
      badge.style.transform = "translateY(0)";
    });

    // Automatically fade-out and hide after durationMs
    badgeDismissTimeout = setTimeout(() => {
      badge.style.opacity = "0";
      badge.style.transform = "translateY(10px)";
      setTimeout(() => {
        if (badge && badge.style.opacity === "0") {
          badge.style.display = "none";
        }
      }, 350);
    }, durationMs);

    // Ensure floating launcher is also available for persistent access
    ensureFloatingLauncher();
  }

  async function runAutoExtraction(force = false) {
    if (isExtracting) return;
    const currentUrl = window.location.href;
    const p = new URLSearchParams(window.location.search);
    const rawNikkeId = parseInt(p.get("nikke") || "0", 10);
    const op = p.get("openid") || p.get("uid") || "";

    if (!rawNikkeId && !currentUrl.includes("/nikke")) return;
    if (!force && currentUrl === lastSyncedUrl && rawNikkeId === lastSyncedNikkeId) return;

    isExtracting = true;
    try {
      let uid = "";
      if (op) {
        try {
          const pad = op + "=".repeat((4 - op.length % 4) % 4);
          const dec = atob(decodeURIComponent(pad));
          uid = dec.includes("-") ? dec.split("-").pop() : dec;
        } catch (e) {
          uid = op;
        }
      }

      // Priority 1: Extract ACTUAL captured name from DOM (e.g. "貝斯蒂：戰術升級"), strictly filtering UI dialog/filter titles
      const INVALID_NAME_EXACT = new Set([
        "伺服器選擇", "服务器选择", "選擇伺服器", "选择服务器", "伺服器", "服务器",
        "篩選", "筛选", "篩選條件", "筛选条件", "篩選器", "筛选器",
        "排序", "搜尋", "搜索", "重置", "確認", "确认", "取消", "確定", "确定", "關閉", "关闭",
        "角色詳情", "角色详情", "妮姬圖鑑", "妮姬图鉴", "圖鑑", "图鉴",
        "改造裝備效果", "改造装备效果", "裝備能力值", "装备能力值",
        "進入戰鬥時生效", "进入战斗时生效", "登入", "登录", "設定", "设置",
        "系統設定", "系统设置", "通知", "公告", "首頁", "首页",
        "blablalink", "shifty", "shiftypad", "serverselect", "selectserver", "filter", "filters", "当前妮姬"
      ]);
      const INVALID_NAME_SUBS = [
        "伺服器", "服务器", "篩選", "筛选", "blablalink", "shifty",
        "釘宮", "釘宫", "改造裝備", "改造装备", "選擇器", "选择器", "server select"
      ];
      function isInvalidDomName(raw) {
        const clean = (raw || "").trim();
        if (!clean || clean.length <= 1 || clean.length >= 35 || clean.includes("\n")) return true;
        const compact = clean.replace(/\s+/g, "").toLowerCase();
        if (INVALID_NAME_EXACT.has(compact)) return true;
        const lower = clean.toLowerCase();
        if (lower.includes("cv:") || lower.includes("cv：") || /(?:^|[\s:：(\[])cv(?:$|[\s:：)\]])/i.test(clean)) return true;
        return INVALID_NAME_SUBS.some(sub => lower.includes(sub));
      }
      function isVisibleNonModalEl(el) {
        if (!el) return false;
        if (el.closest("[role='dialog'], .modal, [class*='modal'], [class*='dialog'], [class*='popup'], [class*='filter'], [class*='server'], [class*='select-server'], header, nav")) {
          return false;
        }
        try {
          const cs = window.getComputedStyle(el);
          if (cs.display === "none" || cs.visibility === "hidden" || cs.opacity === "0") return false;
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 && rect.height === 0) return false;
        } catch (e) {}
        return true;
      }

      let resolvedName = "";
      const tier1Candidates = Array.from(document.querySelectorAll(".charinfo-name, .nikke-detail-name, [class*='char-name'], [class*='character-name'], [class*='nikke-name']"));
      const tier2Candidates = Array.from(document.querySelectorAll("h1, h2, [class*='title']"));
      for (const el of [...tier1Candidates, ...tier2Candidates]) {
        if (!isVisibleNonModalEl(el)) continue;
        const t = (el.innerText || "").trim();
        if (!isInvalidDomName(t)) {
          resolvedName = t;
          break;
        }
      }
      if (!resolvedName && document.title) {
        const cleanDoc = document.title.split(/[-_|]/)[0].trim();
        if (!isInvalidDomName(cleanDoc)) {
          resolvedName = cleanDoc;
        }
      }
      if (!resolvedName && rawNikkeId) {
        resolvedName = CHAR_NAME_MAP[rawNikkeId] || `妮姬 #${rawNikkeId}`;
      }

      // 1. Official Game API Detection
      let queryData = null;
      if (uid) {
        const areas = [81, 82, 83, 84, 85];
        for (const area of areas) {
          try {
            const res = await fetch("https://api.blablalink.com/api/game/proxy/Game/GetUserCharacterDetails", {
              method: "POST",
              headers: { "Content-Type": "application/json;charset=UTF-8" },
              body: JSON.stringify({ intl_open_id: uid, nikke_area_id: area, name_codes: [rawNikkeId] }),
              credentials: "include"
            });
            const text = await res.text();
            let json = null;
            try { json = JSON.parse(text); } catch (je) {}
            if (json && json.code === 0 && json.data && json.data.character_details && json.data.character_details.length > 0) {
              queryData = json.data.character_details[0];
              break;
            }
          } catch (apiErr) {}
        }
      }

      // 2. DOM Fallback
      let domGears = null;
      try {
        const toggleBtn = document.querySelector(".btn-toggle, [class*='btn-toggle']");
        if (toggleBtn && !toggleBtn.classList.contains("expanded")) {
          toggleBtn.click();
          await new Promise((r) => setTimeout(r, 150));
        }

        // 1. Locate the 4 '改造裝備效果' heading nodes
        const headings = Array.from(document.querySelectorAll('*')).filter(el => {
          const t = (el.innerText || '').trim();
          return (t === '改造裝備效果' || t === '改造装备效果') && el.children.length === 0;
        });

        if (headings.length >= 4) {
          const pieces = ['head', 'torso', 'arms', 'legs'];
          domGears = {};

          for (let i = 0; i < 4; i++) {
            const h = headings[i];
            const card = h.parentElement.parentElement || h.parentElement;
            const slots = [];

            // Primary: rows with data-cname='equip-effect'
            let rows = Array.from(card.querySelectorAll('[data-cname="equip-effect"]'));
            if (rows.length !== 3) {
              rows = Array.from(card.querySelectorAll('div, p, tr, li')).filter(el => {
                const t = (el.innerText || '').trim();
                const hasKw = ATTR_DEFINITIONS.some(d => d.kws.some(kw => t.toLowerCase().includes(kw)));
                const hasVal = t.includes('%') || t.includes('未獲得效果') || t.includes('未获得效果');
                if (!hasVal) return false;
                if (t.includes('未獲得效果') || t.includes('未获得效果')) return true;
                return hasKw;
              }).filter(el => {
                return !Array.from(el.children).some(c => {
                  const ct = (c.innerText || '').trim();
                  const cKw = ATTR_DEFINITIONS.some(d => d.kws.some(kw => ct.toLowerCase().includes(kw)));
                  const cVal = ct.includes('%') || ct.includes('未獲得效果') || ct.includes('未获得效果');
                  return (cKw && cVal) || ct.includes('未獲得效果') || ct.includes('未获得效果');
                });
              });
            }

            if (rows.length >= 3) {
              for (let sIdx = 0; sIdx < 3; sIdx++) {
                const row = rows[sIdx];
                const txt = (row.innerText || '').trim();
                if (txt.includes('未獲得效果') || txt.includes('未获得效果') || txt.includes('未生效')) {
                  slots.push({ attribute: null, tier: 11, value: 0, lock_type: 'none', is_locked: false });
                  continue;
                }

                let foundKey = null;
                for (const def of ATTR_DEFINITIONS) {
                  if (def.kws.some(kw => txt.toLowerCase().includes(kw))) {
                    foundKey = def.key;
                    break;
                  }
                }

                const m = txt.match(/(\d+(?:\.\d+)?)\s*%/);
                const val = m ? parseFloat(m[1]) : 0;
                const tier = getClosestTierFromVal(foundKey, val);
                // BlablaLink does not expose in-game lock state; default to 'none' cleanly
                slots.push({ attribute: foundKey, value: val, tier: tier, lock_type: 'none', is_locked: false });
              }
            } else {
              // Line text fallback
              const lines = (card.innerText || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
              for (let lIdx = 0; lIdx < lines.length && slots.length < 3; lIdx++) {
                const line = lines[lIdx];
                if (line.includes('改造裝備效果') || line.includes('改造装备效果') || line.includes('進入戰鬥時生效') || line.includes('进入战斗时生效') || line.includes('裝備能力值')) continue;
                if (line.includes('未獲得效果') || line.includes('未获得效果') || line.includes('未生效')) {
                  slots.push({ attribute: null, tier: 11, value: 0, lock_type: 'none', is_locked: false });
                  continue;
                }
                let fKey = null;
                for (const def of ATTR_DEFINITIONS) {
                  if (def.kws.some(kw => line.toLowerCase().includes(kw))) { fKey = def.key; break; }
                }
                if (fKey) {
                  const m = line.match(/(\d+(?:\.\d+)?)\s*%/);
                  const val = m ? parseFloat(m[1]) : 0;
                  slots.push({ attribute: fKey, value: val, tier: getClosestTierFromVal(fKey, val), lock_type: 'none', is_locked: false });
                }
              }
            }

            while (slots.length < 3) {
              slots.push({ attribute: null, tier: 11, value: 0, lock_type: 'none', is_locked: false });
            }

            domGears[pieces[i]] = { lines: slots.slice(0, 3) };
          }
        }
      } catch (domErr) {
        console.warn("[NIKKE Optimizer] DOM equip scan error:", domErr);
      }

      if (!rawNikkeId && !domGears && !queryData) {
        return null;
      }

      if (queryData || domGears || (resolvedName && !isInvalidDomName(resolvedName))) {
        const payload = {
          source: "chrome_extension_live",
          url: currentUrl,
          nikke_id: rawNikkeId,
          character_name: resolvedName,
          character_details: queryData || null,
          gear_set: domGears || null,
          timestamp: Date.now()
        };

        // Broadcast to Extension SidePanel & Background safely without unhandled error
        try {
          chrome.runtime.sendMessage({
            type: "NIKKE_GEAR_UPDATE",
            payload: payload
          }, () => {
            if (chrome.runtime.lastError) {
              // Benign: Sidepanel or background not currently awaiting, cached or handled
            }
          });
        } catch (e) {}

        lastSyncedUrl = currentUrl;
        lastSyncedNikkeId = rawNikkeId;
        if (domGears || force) {
          showTransientNotification(domGears ? "已同步装备" : "未穿戴装备", resolvedName, 2800);
        }
        return payload;
      }
      return null;
    } finally {
      isExtracting = false;
    }
  }

  // Listen to manual sync request from sidepanel
  // Listen to manual sync request from sidepanel & mobile drawer toggling
  if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      if (request.type === "TOGGLE_OVERLAY_DRAWER") {
        toggleOverlayDrawer();
        sendResponse({ success: true, isOpen: isDrawerOpen });
        return true;
      }
      if (request.type === "FORCE_EXTRACT") {
        runAutoExtraction(true).then((payload) => {
          sendResponse({ success: true, payload: payload });
        }).catch(err => {
          sendResponse({ success: false, error: err.message });
        });
        return true;
      }
      return false;
    });
  }

  // Cross-frame messaging from embedded sidepanel.html iframe
  window.addEventListener("message", (event) => {
    if (event.data && event.data.type === "NIKKE_CLOSE_DRAWER") {
      toggleOverlayDrawer(false);
    }
  });

  // Periodic URL / page state detector for SPA navigation
  setInterval(() => {
    if (window.location.pathname.includes("/nikke") || window.location.search.includes("nikke=")) {
      runAutoExtraction(false);
      ensureFloatingLauncher();
    }
  }, 1200);

  // Initial trigger & floating launcher setup
  function initialSetup() {
    setTimeout(() => {
      runAutoExtraction(false);
      if (window.location.pathname.includes("/nikke") || window.location.search.includes("nikke=")) {
        ensureFloatingLauncher();
      }
    }, 800);
  }

  if (document.readyState === "complete" || document.readyState === "interactive") {
    initialSetup();
  } else {
    window.addEventListener("DOMContentLoaded", initialSetup);
  }
})();
