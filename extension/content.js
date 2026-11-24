/**
 * NIKKE Overload Gear Optimizer - Content Script for blablalink.com
 * Automatically captures 4-piece overload equipment in real time and syncs to SidePanel.
 */

(function (global) {
  'use strict';

  if (global.__NIKKE_OPTIMIZER_CONTENT_ACTIVE__) return;
  global.__NIKKE_OPTIMIZER_CONTENT_ACTIVE__ = true;

  let lastSyncedUrl = "";
  let lastSyncedNikkeId = null;
  let lastSyncedHasGear = false;
  let emptyGearRetries = 0;
  let seenRouteUrl = window.location.href;
  let seenNikkeId = parseInt(new URLSearchParams(window.location.search).get("nikke") || "0", 10);
  let routeChangedAt = Date.now();
  let isExtracting = false;

  // BEGIN AUTO-GENERATED BLABLA_RULES
  const OFFICIAL_TIER_VALUES = {"elemental_damage": [9.54, 10.94, 12.34, 13.75, 15.15, 16.55, 17.95, 19.35, 20.75, 22.15, 23.56, 24.96, 26.36, 27.76, 29.16], "hit_rate": [4.77, 5.47, 6.18, 6.88, 7.59, 8.29, 9.0, 9.7, 10.4, 11.11, 11.81, 12.52, 13.22, 13.93, 14.63], "max_ammo": [27.84, 31.95, 36.06, 40.17, 44.28, 48.39, 52.5, 56.6, 60.71, 64.82, 68.93, 73.04, 77.15, 81.26, 85.37], "atk": [4.77, 5.47, 6.18, 6.88, 7.59, 8.29, 9.0, 9.7, 10.4, 11.11, 11.81, 12.52, 13.22, 13.93, 14.63], "charge_damage": [4.77, 5.47, 6.18, 6.88, 7.59, 8.29, 9.0, 9.7, 10.4, 11.11, 11.81, 12.52, 13.22, 13.93, 14.63], "charge_speed": [1.98, 2.28, 2.57, 2.86, 3.16, 3.45, 3.75, 4.04, 4.33, 4.63, 4.92, 5.21, 5.51, 5.8, 6.09], "crit_rate": [2.3, 2.64, 2.98, 3.32, 3.66, 4.0, 4.35, 4.69, 5.03, 5.37, 5.7, 6.05, 6.39, 6.73, 7.07], "crit_damage": [6.64, 7.62, 8.6, 9.58, 10.56, 11.54, 12.52, 13.5, 14.48, 15.46, 16.44, 17.42, 18.4, 19.38, 20.36], "def": [4.77, 5.47, 6.18, 6.88, 7.59, 8.29, 9.0, 9.7, 10.4, 11.11, 11.81, 12.52, 13.22, 13.93, 14.63]};
  const ATTR_DEFINITIONS = [{"key": "charge_damage", "name": "蓄力伤害", "kws": ["蓄力伤害", "蓄力傷害", "charge damage", "차댐"]}, {"key": "charge_speed", "name": "蓄力速度", "kws": ["蓄力速度", "charge speed", "차속"]}, {"key": "elemental_damage", "name": "优越代码伤害", "kws": ["优越", "優越", "elemental", "우월", "우코"]}, {"key": "max_ammo", "name": "最大装弹数", "kws": ["装弹", "裝彈", "ammo", "ammunition", "装填", "장탄"]}, {"key": "crit_damage", "name": "暴击伤害", "kws": ["暴击伤害", "暴擊傷害", "crit damage", "크뎀"]}, {"key": "crit_rate", "name": "暴击率", "kws": ["暴击率", "暴擊率", "crit rate", "크확"]}, {"key": "hit_rate", "name": "命中率", "kws": ["命中", "hit rate", "명중"]}, {"key": "def", "name": "防御力", "kws": ["防御", "防禦", "def", "방어"]}, {"key": "atk", "name": "攻击力", "kws": ["攻击", "攻擊", "atk", "공격", "공증"]}];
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
    5101: "小紅帽",
    5105: "紅蓮：暗影",
    5124: "灰姑娘",
    5145: "桃樂絲：機緣巧遇",
    5148: "貝斯蒂"
  };
  const BLABLA_API_URL = "https://api.blablalink.com/api/game/proxy/Game/GetUserCharacterDetails";
  const BLABLA_PROBE_AREAS = [81, 82, 83, 84, 85];
  const INVALID_NAME_EXACT_LIST = ["伺服器選擇", "服务器选择", "選擇伺服器", "选择服务器", "伺服器", "服务器", "篩選", "筛选", "篩選條件", "筛选条件", "篩選器", "筛选器", "排序", "搜尋", "搜索", "重置", "確認", "确认", "取消", "確定", "确定", "關閉", "关闭", "角色詳情", "角色详情", "妮姬圖鑑", "妮姬图鉴", "圖鑑", "图鉴", "改造裝備效果", "改造装备效果", "裝備能力值", "装备能力值", "進入戰鬥時生效", "进入战斗时生效", "登入", "登录", "設定", "设置", "系統設定", "系统设置", "通知", "公告", "首頁", "首页", "blablalink", "shifty", "shiftypad", "serverselect", "selectserver", "filter", "filters", "当前妮姬"];
  const INVALID_NAME_SUBS = ["伺服器", "服务器", "篩選", "筛选", "blablalink", "shifty", "釘宮", "釘宫", "改造裝備", "改造装备", "選擇器", "选择器", "server select"];
  const BLABLA_TIMING = {"initial_delay_ms": 1800, "route_settle_delay_ms": 1200, "dom_wait_timeout_ms": 3500, "dom_poll_interval_ms": 350, "toggle_expand_delay_ms": 350, "empty_gear_retry_max": 4, "poll_interval_ms": 1500, "manual_tab_load_wait_ms": 2500};
  // END AUTO-GENERATED BLABLA_RULES
  const INVALID_NAME_EXACT = new Set(INVALID_NAME_EXACT_LIST);

  function getOverlay() {
    return (global && global.NIKKE_OVERLAY) || null;
  }

  function toggleOverlayDrawer(forceState) {
    const overlay = getOverlay();
    return overlay && overlay.toggleOverlayDrawer ? overlay.toggleOverlayDrawer(forceState) : false;
  }

  function ensureFloatingLauncher() {
    const overlay = getOverlay();
    if (overlay && overlay.ensureFloatingLauncher) {
      overlay.ensureFloatingLauncher();
    }
  }

  function showTransientNotification(statusText, charName, durationMs) {
    const overlay = getOverlay();
    if (overlay && overlay.showTransientNotification) {
      overlay.showTransientNotification(statusText, charName, durationMs);
    }
  }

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

  function decodeOpenIdUid(op) {
    if (!op) return "";
    try {
      const pad = op + "=".repeat((4 - op.length % 4) % 4);
      const dec = atob(decodeURIComponent(pad));
      return dec.includes("-") ? dec.split("-").pop() : dec;
    } catch (e) {
      return op;
    }
  }

  function isInvalidDomName(raw) {
    const clean = (raw || "").trim();
    if (!clean || clean.length <= 1 || clean.length >= 35 || clean.includes("\n")) return true;
    const compact = clean.replace(/\s+/g, "").toLowerCase();
    if (INVALID_NAME_EXACT.has(compact)) return true;
    const lower = clean.toLowerCase();
    if (lower.includes("cv:") || lower.includes("cv：") || /(?:^|[\s:：(\[])cv(?:$|[\s:：)\]])/i.test(clean)) return true;
    return INVALID_NAME_SUBS.some((sub) => lower.includes(sub));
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

  function resolveCharacterName(rawNikkeId) {
    const tier1Candidates = Array.from(document.querySelectorAll(".charinfo-name, .nikke-detail-name, [class*='char-name'], [class*='character-name'], [class*='nikke-name']"));
    const tier2Candidates = Array.from(document.querySelectorAll("h1, h2, [class*='title']"));
    for (const el of [...tier1Candidates, ...tier2Candidates]) {
      if (!isVisibleNonModalEl(el)) continue;
      const t = (el.innerText || "").trim();
      if (!isInvalidDomName(t)) return t;
    }
    if (document.title) {
      const cleanDoc = document.title.split(/[-_|]/)[0].trim();
      if (!isInvalidDomName(cleanDoc)) return cleanDoc;
    }
    if (rawNikkeId) {
      return CHAR_NAME_MAP[rawNikkeId] || `妮姬 #${rawNikkeId}`;
    }
    return "";
  }

  function matchAttrKey(text) {
    const lower = text.toLowerCase();
    for (const def of ATTR_DEFINITIONS) {
      if (def.kws.some((kw) => lower.includes(kw))) return def.key;
    }
    return null;
  }

  async function fetchApiCharacterDetails(uid, rawNikkeId) {
    if (!uid) return null;
    for (const area of BLABLA_PROBE_AREAS) {
      try {
        const res = await fetch(BLABLA_API_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json;charset=UTF-8" },
          body: JSON.stringify({ intl_open_id: uid, nikke_area_id: area, name_codes: [rawNikkeId] }),
          credentials: "include"
        });
        const text = await res.text();
        let json = null;
        try { json = JSON.parse(text); } catch (je) {}
        if (json && json.code === 0 && json.data && json.data.character_details && json.data.character_details.length > 0) {
          return json.data.character_details[0];
        }
      } catch (apiErr) {}
    }
    return null;
  }

  async function extractDomGears(maxWaitMs = 0) {
    try {
      const deadline = Date.now() + Math.max(0, maxWaitMs || 0);
      let headings = [];
      while (true) {
        const toggleBtn = document.querySelector(".btn-toggle, [class*='btn-toggle']");
        if (toggleBtn && !toggleBtn.classList.contains("expanded")) {
          toggleBtn.click();
          await new Promise((r) => setTimeout(r, BLABLA_TIMING.toggle_expand_delay_ms));
        }

        headings = Array.from(document.querySelectorAll("*")).filter((el) => {
          const t = (el.innerText || "").trim();
          return (t === "改造裝備效果" || t === "改造装备效果") && el.children.length === 0;
        });
        if (headings.length >= 4 || Date.now() >= deadline) {
          break;
        }
        await new Promise((r) => setTimeout(r, BLABLA_TIMING.dom_poll_interval_ms));
      }
      if (headings.length < 4) return null;

      const pieces = ["head", "torso", "arms", "legs"];
      const domGears = {};

      for (let i = 0; i < 4; i++) {
        const h = headings[i];
        const card = h.parentElement.parentElement || h.parentElement;
        const slots = [];

        let rows = Array.from(card.querySelectorAll('[data-cname="equip-effect"]'));
        if (rows.length !== 3) {
          rows = Array.from(card.querySelectorAll("div, p, tr, li")).filter((el) => {
            const t = (el.innerText || "").trim();
            const hasKw = Boolean(matchAttrKey(t));
            const hasVal = t.includes("%") || t.includes("未獲得效果") || t.includes("未获得效果");
            if (!hasVal) return false;
            if (t.includes("未獲得效果") || t.includes("未获得效果")) return true;
            return hasKw;
          }).filter((el) => !Array.from(el.children).some((c) => {
            const ct = (c.innerText || "").trim();
            const cKw = Boolean(matchAttrKey(ct));
            const cVal = ct.includes("%") || ct.includes("未獲得效果") || ct.includes("未获得效果");
            return (cKw && cVal) || ct.includes("未獲得效果") || ct.includes("未获得效果");
          }));
        }

        if (rows.length >= 3) {
          for (let sIdx = 0; sIdx < 3; sIdx++) {
            const txt = (rows[sIdx].innerText || "").trim();
            if (txt.includes("未獲得效果") || txt.includes("未获得效果") || txt.includes("未生效")) {
              slots.push({ attribute: null, tier: 11, value: 0, lock_type: "none", is_locked: false });
              continue;
            }
            const foundKey = matchAttrKey(txt);
            const m = txt.match(/(\d+(?:\.\d+)?)\s*%/);
            const val = m ? parseFloat(m[1]) : 0;
            // BlablaLink does not expose in-game lock state; default to 'none' cleanly
            slots.push({ attribute: foundKey, value: val, tier: getClosestTierFromVal(foundKey, val), lock_type: "none", is_locked: false });
          }
        } else {
          const lines = (card.innerText || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
          for (let lIdx = 0; lIdx < lines.length && slots.length < 3; lIdx++) {
            const line = lines[lIdx];
            if (line.includes("改造裝備效果") || line.includes("改造装备效果") || line.includes("進入戰鬥時生效") || line.includes("进入战斗时生效") || line.includes("裝備能力值")) continue;
            if (line.includes("未獲得效果") || line.includes("未获得效果") || line.includes("未生效")) {
              slots.push({ attribute: null, tier: 11, value: 0, lock_type: "none", is_locked: false });
              continue;
            }
            const fKey = matchAttrKey(line);
            if (fKey) {
              const m = line.match(/(\d+(?:\.\d+)?)\s*%/);
              const val = m ? parseFloat(m[1]) : 0;
              slots.push({ attribute: fKey, value: val, tier: getClosestTierFromVal(fKey, val), lock_type: "none", is_locked: false });
            }
          }
        }

        while (slots.length < 3) {
          slots.push({ attribute: null, tier: 11, value: 0, lock_type: "none", is_locked: false });
        }
        domGears[pieces[i]] = { lines: slots.slice(0, 3) };
      }
      return domGears;
    } catch (domErr) {
      console.warn("[NIKKE Optimizer] DOM equip scan error:", domErr);
      return null;
    }
  }

  async function runAutoExtraction(force = false) {
    if (isExtracting) return null;
    const currentUrl = window.location.href;
    const p = new URLSearchParams(window.location.search);
    const rawNikkeId = parseInt(p.get("nikke") || "0", 10);
    const op = p.get("openid") || p.get("uid") || "";

    if (!rawNikkeId && !currentUrl.includes("/nikke")) return null;
    if (!force) {
      if (currentUrl !== seenRouteUrl || rawNikkeId !== seenNikkeId) {
        seenRouteUrl = currentUrl;
        seenNikkeId = rawNikkeId;
        routeChangedAt = Date.now();
        emptyGearRetries = 0;
        lastSyncedHasGear = false;
        return null;
      }
      if (Date.now() - routeChangedAt < BLABLA_TIMING.route_settle_delay_ms) {
        return null;
      }
      if (currentUrl === lastSyncedUrl && rawNikkeId === lastSyncedNikkeId) {
        if (lastSyncedHasGear || emptyGearRetries >= BLABLA_TIMING.empty_gear_retry_max) {
          return null;
        }
      }
    }

    isExtracting = true;
    try {
      const uid = decodeOpenIdUid(op);
      const initialName = resolveCharacterName(rawNikkeId);
      const queryData = await fetchApiCharacterDetails(uid, rawNikkeId);
      const shouldWaitDom = !queryData && (rawNikkeId > 0 || (initialName && !isInvalidDomName(initialName)));
      const domGears = await extractDomGears(shouldWaitDom ? BLABLA_TIMING.dom_wait_timeout_ms : 0);
      const resolvedName = resolveCharacterName(rawNikkeId) || initialName;

      if (!rawNikkeId && !domGears && !queryData) return null;

      // Avoid permanently locking SPA route while equipment cards are still hydrating
      if (!force && !queryData && !domGears && emptyGearRetries + 1 < BLABLA_TIMING.empty_gear_retry_max) {
        emptyGearRetries += 1;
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

        try {
          chrome.runtime.sendMessage({ type: "NIKKE_GEAR_UPDATE", payload }, () => {
            if (chrome.runtime.lastError) {
              // Benign: Sidepanel or background not currently awaiting, cached or handled
            }
          });
        } catch (e) {}

        lastSyncedUrl = currentUrl;
        lastSyncedNikkeId = rawNikkeId;
        lastSyncedHasGear = Boolean(queryData || domGears);
        if (!lastSyncedHasGear) emptyGearRetries += 1;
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

  if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      if (request.type === "TOGGLE_OVERLAY_DRAWER") {
        const isOpen = toggleOverlayDrawer();
        sendResponse({ success: true, isOpen });
        return true;
      }
      if (request.type === "FORCE_EXTRACT") {
        runAutoExtraction(true).then((payload) => {
          sendResponse({ success: true, payload });
        }).catch((err) => {
          sendResponse({ success: false, error: err.message });
        });
        return true;
      }
      return false;
    });
  }

  window.addEventListener("message", (event) => {
    if (!event.data || event.data.type !== "NIKKE_CLOSE_DRAWER") return;
    if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.getURL) {
      const extOrigin = chrome.runtime.getURL("").slice(0, -1);
      if (event.origin && event.origin !== extOrigin) return;
    }
    toggleOverlayDrawer(false);
  });

  setInterval(() => {
    if (window.location.pathname.includes("/nikke") || window.location.search.includes("nikke=")) {
      runAutoExtraction(false);
      ensureFloatingLauncher();
    }
  }, BLABLA_TIMING.poll_interval_ms);

  function initialSetup() {
    setTimeout(() => {
      runAutoExtraction(false);
      if (window.location.pathname.includes("/nikke") || window.location.search.includes("nikke=")) {
        ensureFloatingLauncher();
      }
    }, BLABLA_TIMING.initial_delay_ms);
  }

  if (document.readyState === "complete" || document.readyState === "interactive") {
    initialSetup();
  } else {
    window.addEventListener("DOMContentLoaded", initialSetup);
  }
})(typeof window !== "undefined" ? window : globalThis);
