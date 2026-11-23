/**
 * NIKKE Overload Gear Optimizer - Chrome SidePanel Controller (sidepanel.js)
 * 100% Manifest V3 CSP Compliant: No inline event handlers, pure dynamic listeners & event delegation.
 * Real-time synchronization with blablalink.com, multi-character profiles, and exact DP calculations.
 */

(function () {
  'use strict';

  // Base fallback names (without redundant English suffixes)
  const BASE_NIKKE_NAMES = {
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

  const DEFAULT_CLEAN_GEAR = {
    head: { lines: [{ attribute: null, tier: 11, value: 0, lock_type: "none" }, { attribute: null, tier: 11, value: 0, lock_type: "none" }, { attribute: null, tier: 11, value: 0, lock_type: "none" }] },
    torso: { lines: [{ attribute: null, tier: 11, value: 0, lock_type: "none" }, { attribute: null, tier: 11, value: 0, lock_type: "none" }, { attribute: null, tier: 11, value: 0, lock_type: "none" }] },
    arms: { lines: [{ attribute: null, tier: 11, value: 0, lock_type: "none" }, { attribute: null, tier: 11, value: 0, lock_type: "none" }, { attribute: null, tier: 11, value: 0, lock_type: "none" }] },
    legs: { lines: [{ attribute: null, tier: 11, value: 0, lock_type: "none" }, { attribute: null, tier: 11, value: 0, lock_type: "none" }, { attribute: null, tier: 11, value: 0, lock_type: "none" }] }
  };

  // Monochrome Inline SVG Icon Set (Linear Obsidian Aesthetic, Zero System Emojis)
  const UI_SVGS = {
    unlock: (cls = "ui-svg") =>
      `<svg viewBox="0 0 16 16" fill="none" class="${cls}" aria-hidden="true"><rect x="3.2" y="7.2" width="9.6" height="6.6" rx="1.6" stroke="currentColor" stroke-width="1.4"/><path d="M5.4 7.2V5.1a2.6 2.6 0 0 1 4.8-1.35" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>`,
    key: (cls = "ui-svg") =>
      `<svg viewBox="0 0 16 16" fill="none" class="${cls}" aria-hidden="true"><circle cx="5.4" cy="8.2" r="2.6" stroke="currentColor" stroke-width="1.5"/><path d="M7.9 8.2h5.3M11.1 8.2v2.1M13.1 8.2v1.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    moduleLock: (cls = "ui-svg") =>
      `<svg viewBox="0 0 16 16" fill="none" class="${cls}" aria-hidden="true"><polygon points="8,1.6 13.4,5.4 11.4,13.6 4.6,13.6 2.6,5.4" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><polygon points="8,4.6 10.6,6.8 9.6,11 6.4,11 5.4,6.8" fill="currentColor"/></svg>`,
    gem: (cls = "ui-svg-xs") =>
      `<svg viewBox="0 0 16 16" fill="none" class="${cls}" aria-hidden="true"><polygon points="8,1.8 13.2,6.2 8,14.2 2.8,6.2" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>`,
    bolt: (cls = "ui-svg-xs") =>
      `<svg viewBox="0 0 16 16" fill="none" class="${cls}" aria-hidden="true"><path d="M9.2 1.8 3.6 9.1h4.1l-0.9 5.1 5.6-7.3H8.3l0.9-5.1Z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/></svg>`,
    crown: (cls = "ui-svg-xs") =>
      `<svg viewBox="0 0 16 16" fill="none" class="${cls}" aria-hidden="true"><path d="M2.2 12.2h11.6L14.4 5l-3.4 2.8L8 3.6 5 7.8 1.6 5l0.6 7.2Z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/></svg>`,
    warn: (cls = "ui-svg-xs") =>
      `<svg viewBox="0 0 16 16" fill="none" class="${cls}" aria-hidden="true"><path d="M8 2.2 14.2 13H1.8L8 2.2Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M8 6.3v3.3M8 11.3v.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    sync: (cls = "ui-svg-xs") =>
      `<svg viewBox="0 0 16 16" fill="none" class="${cls}" aria-hidden="true"><path d="M13 5.2A5.3 5.3 0 0 0 3.7 4.4M3 10.8a5.3 5.3 0 0 0 9.3.8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M11.2 5.4h2.2V3.2M4.8 10.6H2.6v2.2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    chevronUp: (cls = "ui-svg-sm") =>
      `<svg viewBox="0 0 16 16" fill="none" class="${cls}" aria-hidden="true"><path d="M4 10l4-4 4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    chevronDown: (cls = "ui-svg-sm") =>
      `<svg viewBox="0 0 16 16" fill="none" class="${cls}" aria-hidden="true"><path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  };

  // State Management
  const state = {
    pieces: ["head", "torso", "arms", "legs"],
    pieceNames: (window.NIKKE_CORE && window.NIKKE_CORE.PIECE_NAMES_CN) || {
      head: "头部",
      torso: "躯干",
      arms: "手部",
      legs: "脚部"
    },
    attributes: (window.NIKKE_CORE && window.NIKKE_CORE.ATTRIBUTE_NAMES_CN) || {},
    attributeShort: (window.NIKKE_CORE && window.NIKKE_CORE.ATTRIBUTE_SHORT_CN) || {},
    tierValues: (window.NIKKE_CORE && window.NIKKE_CORE.TIER_VALUES) || {},
    templates: (window.NIKKE_CORE && window.NIKKE_CORE.TARGET_TEMPLATES) || [],
    activeTemplateId: "standard_dps",
    strategyMode: "speed", // 'speed' or 'ceiling'
    lockMode: "smart",     // 'smart' (EV智能混锁), 'key' (纯钥匙), or 'module' (纯模块)
    calcScope: "piece",    // 'piece' (当前件) or 'global' (全身4件)
    rationaleOpen: false,
    simStats: {
      rolls: 0,
      modules: 0,
      keys: 0
    },
    activeGearTab: "all",  // 'all', 'head', 'torso', 'arms', 'legs'
    detailCurveScope: "graduation", // 'graduation' or 'short_term'

    // Multi-character profiles
    activeCharacterId: "char_1",
    characters: {},

    // Active Gear
    gearSet: JSON.parse(JSON.stringify(DEFAULT_CLEAN_GEAR)),

    // Active Targets
    targetCounts: {
      elemental_damage: 4,
      atk: 4,
      max_ammo: 2
    },
    minTiers: {
      elemental_damage: 11,
      atk: 11,
      max_ammo: 11
    },

    // Secondary Attributes (Extra beneficial fillers when primary < 12)
    secondaryAttrs: ["crit_damage", "crit_rate"],
    secondaryMinTier: 11,

    // Collapsible / Simplified module display states
    collapseStates: {
      gear: false,
      targets: false,
      decision: false,
      profile: false,
      route: false
    },

    inventory: {
      modules: 50,
      keys: 200
    },

    rollHistory: [],
    optimizationResult: null,
    isLinkedToPage: false,
    lastSyncedNikkeName: ""
  };
  window.sidepanelState = state;

  // LocalStorage Profile Manager
  const StorageManager = {
    KEY: "nikke_sidepanel_profiles_v2",

    load() {
      try {
        const raw = localStorage.getItem(this.KEY);
        if (raw) return JSON.parse(raw);
      } catch (e) {}
      return null;
    },

    save() {
      try {
        const data = {
          activeCharacterId: state.activeCharacterId,
          characters: state.characters,
          strategyMode: state.strategyMode,
          lockMode: state.lockMode,
          calcScope: state.calcScope,
          rationaleOpen: state.rationaleOpen,
          inventory: state.inventory
        };
        localStorage.setItem(this.KEY, JSON.stringify(data));
      } catch (e) {}
    }
  };

  // Module Collapse & Simplification Manager
  function toggleModuleCollapse(moduleName) {
    state.collapseStates[moduleName] = !state.collapseStates[moduleName];
    applyModuleCollapseStates();
    saveModuleCollapseStates();
  }

  function updateHeaderSummaryBadges() {
    const profileBadge = document.getElementById("profile-summary-badge");
    if (profileBadge) {
      const char = state.characters[state.activeCharacterId];
      const charName = char ? char.name : (state.lastSyncedNikkeName || "阿尼斯：超級巨星");
      const syncEl = document.getElementById("sync-text");
      const isSynced = syncEl && syncEl.innerText.includes("已实时同步");
      profileBadge.innerText = `${charName} · ${isSynced ? '已同步' : '本地'}`;
    }

    const routeBadge = document.getElementById("route-summary-badge");
    if (routeBadge) {
      const stratText = state.strategyMode === "speed" ? "速成达标" : "极限上限";
      const warnTag = (state.optimizationResult && state.optimizationResult.speed_endgame_warning && state.optimizationResult.speed_endgame_warning.active)
        ? " · 慎用"
        : "";
      const lockText = state.lockMode === "smart"
        ? "智能混锁"
        : (state.lockMode === "module" ? "纯模块" : "纯钥匙");
      routeBadge.innerText = `${stratText}${warnTag} · ${lockText}`;
    }
  }

  function renderRouteSpeedWarning(res) {
    const warn = res && res.speed_endgame_warning;
    const isWarn = Boolean(warn && warn.active);
    const routeCard = document.getElementById("route-collapse-card");
    const btnSpeed = document.getElementById("btn-strat-speed");
    const warnBanner = document.getElementById("route-speed-warn-banner");
    const warnText = document.getElementById("route-speed-warn-text");

    if (routeCard) routeCard.classList.toggle("speed-warn-active", isWarn);
    if (btnSpeed) btnSpeed.classList.toggle("speed-warn-active", isWarn);
    if (warnBanner) {
      warnBanner.style.display = isWarn ? "flex" : "none";
      if (isWarn && warnText && warn.reason) {
        warnText.innerHTML = `${UI_SVGS.warn("ui-svg-xs")}<span>${warn.total_primary_lines}条/均阶T${Number(warn.avg_target_tier).toFixed(1)}：【速成】易锁1槽或次优后槽，不利后期提阶</span>`;
      }
    }
    updateHeaderSummaryBadges();
  }

  function applyModuleCollapseStates() {
    // 1. Gear Section
    const gearSection = document.querySelector(".gear-section");
    const btnCollapseGear = document.getElementById("btn-collapse-gear");
    if (gearSection) {
      gearSection.classList.toggle("collapsed", !!state.collapseStates.gear);
    }
    if (btnCollapseGear) {
      const icon = btnCollapseGear.querySelector(".collapse-icon");
      if (icon) icon.innerHTML = state.collapseStates.gear ? UI_SVGS.chevronDown("ui-svg-sm") : UI_SVGS.chevronUp("ui-svg-sm");
      btnCollapseGear.title = state.collapseStates.gear ? "展开装备栏" : "折叠装备栏";
    }
    if (state.optimizationResult && state.activeGearTab && state.activeGearTab !== "all") {
      renderGearCards();
    }

    // 2. Targets Section
    const targetsSection = document.querySelector(".targets-section");
    const btnCollapseTargets = document.getElementById("btn-collapse-targets");
    if (targetsSection) {
      targetsSection.classList.toggle("collapsed", !!state.collapseStates.targets);
    }
    if (btnCollapseTargets) {
      const icon = btnCollapseTargets.querySelector(".collapse-icon");
      if (icon) icon.innerHTML = state.collapseStates.targets ? UI_SVGS.chevronDown("ui-svg-sm") : UI_SVGS.chevronUp("ui-svg-sm");
      btnCollapseTargets.title = state.collapseStates.targets ? "展开目标栏" : "折叠目标栏";
    }

    // 3. Decision Section
    const decisionSection = document.getElementById("master-recommendation-panel");
    if (decisionSection) {
      decisionSection.classList.toggle("collapsed", !!state.collapseStates.decision);
      const btnCollapseDecision = decisionSection.querySelector(".btn-collapse-decision");
      if (btnCollapseDecision) {
        const icon = btnCollapseDecision.querySelector(".collapse-icon");
        if (icon) icon.innerHTML = state.collapseStates.decision ? UI_SVGS.chevronDown("ui-svg-sm") : UI_SVGS.chevronUp("ui-svg-sm");
        btnCollapseDecision.title = state.collapseStates.decision ? "展开决策栏" : "折叠决策栏";
      }
    }

    // 4. Profile Section
    const profileCard = document.getElementById("profile-collapse-card");
    const btnCollapseProfile = document.getElementById("btn-collapse-profile");
    if (profileCard) {
      profileCard.classList.toggle("collapsed", !!state.collapseStates.profile);
    }
    if (btnCollapseProfile) {
      const icon = btnCollapseProfile.querySelector(".collapse-icon");
      if (icon) icon.innerHTML = state.collapseStates.profile ? UI_SVGS.chevronDown("ui-svg-sm") : UI_SVGS.chevronUp("ui-svg-sm");
      btnCollapseProfile.title = state.collapseStates.profile ? "展开角色栏" : "折叠角色栏";
    }

    // 5. Route Section
    const routeCard = document.getElementById("route-collapse-card");
    const btnCollapseRoute = document.getElementById("btn-collapse-route");
    if (routeCard) {
      routeCard.classList.toggle("collapsed", !!state.collapseStates.route);
    }
    if (btnCollapseRoute) {
      const icon = btnCollapseRoute.querySelector(".collapse-icon");
      if (icon) icon.innerHTML = state.collapseStates.route ? UI_SVGS.chevronDown("ui-svg-sm") : UI_SVGS.chevronUp("ui-svg-sm");
      btnCollapseRoute.title = state.collapseStates.route ? "展开路线栏" : "折叠路线栏";
    }

    updateHeaderSummaryBadges();
  }

  function loadModuleCollapseStates() {
    try {
      const raw = localStorage.getItem("nikke_module_collapse_states_v1");
      if (raw) {
        state.collapseStates = Object.assign(state.collapseStates, JSON.parse(raw));
      }
    } catch (e) {}
    applyModuleCollapseStates();
  }

  function saveModuleCollapseStates() {
    try {
      localStorage.setItem("nikke_module_collapse_states_v1", JSON.stringify(state.collapseStates));
    } catch (e) {}
  }

  const INVALID_CHARACTER_NAMES_EXACT = new Set([
    "伺服器選擇", "服务器选择", "選擇伺服器", "选择服务器", "伺服器", "服务器",
    "篩選", "筛选", "篩選條件", "筛选条件", "篩選器", "筛选器",
    "排序", "搜尋", "搜索", "重置", "確認", "确认", "取消", "確定", "确定", "關閉", "关闭",
    "角色詳情", "角色详情", "妮姬圖鑑", "妮姬图鉴", "圖鑑", "图鉴",
    "改造裝備效果", "改造装备效果", "裝備能力值", "装备能力值",
    "進入戰鬥時生效", "进入战斗时生效", "登入", "登录", "設定", "设置",
    "系統設定", "系统设置", "通知", "公告", "首頁", "首页",
    "blablalink", "shifty", "shiftypad", "serverselect", "selectserver", "filter", "filters", "当前妮姬"
  ]);

  const INVALID_CHARACTER_NAME_SUBSTRINGS = [
    "伺服器", "服务器", "篩選", "筛选", "blablalink", "shifty",
    "釘宮", "釘宫", "改造裝備", "改造装备", "選擇器", "选择器", "server select"
  ];

  function isInvalidCharacterName(rawName) {
    const clean = (rawName || "").trim();
    if (!clean || clean.length < 2 || clean.length >= 35 || clean.includes("\n")) return true;
    const compact = clean.replace(/\s+/g, "").toLowerCase();
    if (INVALID_CHARACTER_NAMES_EXACT.has(compact)) return true;
    const lower = clean.toLowerCase();
    if (lower.includes("cv:") || lower.includes("cv：") || /(?:^|[\s:：(\[])cv(?:$|[\s:：)\]])/i.test(clean)) return true;
    return INVALID_CHARACTER_NAME_SUBSTRINGS.some(sub => lower.includes(sub));
  }

  // Clean CV from character name and preserve actual captured name (e.g. 貝斯蒂：戰術升級)
  function cleanCharacterName(rawName, nikkeId = null, nameCode = null) {
    let name = (rawName || "").trim();
    if (name.includes("CV") || name.includes("cv") || name.includes("釘宮")) {
      name = name.replace(/CV[：:].*$/i, "").replace(/.*CV[：:]/i, "").trim();
    }
    if (!isInvalidCharacterName(name)) {
      return name; // Keep the actual captured valid name directly!
    }
    if (nikkeId && BASE_NIKKE_NAMES[nikkeId]) return BASE_NIKKE_NAMES[nikkeId];
    if (nameCode && BASE_NIKKE_NAMES[nameCode]) return BASE_NIKKE_NAMES[nameCode];
    if (nikkeId) return `妮姬 #${nikkeId}`;
    return "当前妮姬";
  }

  // =========================================================================
  // Initialization & Event Binding (CSP Compliant)
  // =========================================================================
  function init() {
    // 1. Load saved profiles from storage (auto-pruning any legacy UI-title misreads like 伺服器選擇 / 篩選)
    const saved = StorageManager.load();
    let loadedValidChars = {};
    if (saved && saved.characters) {
      for (const [cid, cdata] of Object.entries(saved.characters)) {
        if (cdata && typeof cdata === "object" && !isInvalidCharacterName(cdata.name)) {
          loadedValidChars[cid] = cdata;
        }
      }
    }
    if (saved && Object.keys(loadedValidChars).length > 0) {
      state.characters = loadedValidChars;
      state.activeCharacterId = loadedValidChars[saved.activeCharacterId]
        ? saved.activeCharacterId
        : Object.keys(loadedValidChars)[0];
      state.strategyMode = saved.strategyMode || "speed";
      state.lockMode = saved.lockMode || "smart";
      state.calcScope = saved.calcScope === "global" ? "global" : "piece";
      state.rationaleOpen = Boolean(saved.rationaleOpen);
      if (saved.inventory) state.inventory = saved.inventory;
      loadCharacter(state.activeCharacterId, false);
    } else {
      // Create initial character
      state.characters = {
        char_1: {
          id: "char_1",
          name: "貝斯蒂：戰術升級",
          template_id: "standard_dps",
          target_counts: { elemental_damage: 4, atk: 4, max_ammo: 2 },
          min_tiers: { elemental_damage: 11, atk: 11, max_ammo: 11 },
          secondary_attrs: ["crit_damage", "crit_rate"],
          secondary_min_tier: 11,
          gear_set: JSON.parse(JSON.stringify(DEFAULT_CLEAN_GEAR))
        }
      };
      state.activeCharacterId = "char_1";
      loadCharacter("char_1", false);
    }

    // 2. Setup Mode UI states
    updateModeButtons();
    loadModuleCollapseStates();
    const secTierSel = document.getElementById("secondary-min-tier-select");
    if (secTierSel) secTierSel.value = String(state.secondaryMinTier || 11);

    // 3. Render initial views
    renderCharacterSelect();
    renderTemplates();
    renderCustomTargetsList();
    renderGearCards();
    triggerOptimize();

    // 4. Attach ALL Event Listeners (Zero Inline Handlers)
    bindStaticEventListeners();
    bindDelegatedEventListeners();

    // 5. Setup Extension Messaging & Sync
    setupExtensionListeners();

    // 6. Setup Keyboard Shortcuts
    setupKeyboardShortcuts();
  }

  // =========================================================================
  // Static & Delegated Event Listeners (Manifest V3 Compliant)
  // =========================================================================
  function bindStaticEventListeners() {
    // Header actions
    const btnReloadPanel = document.getElementById("btn-reload-panel");
    if (btnReloadPanel) btnReloadPanel.addEventListener("click", () => {
      showToast("🔄 正在重新加载侧边栏...");
      setTimeout(() => window.location.reload(), 200);
    });

    const btnAbout = document.getElementById("btn-about");
    if (btnAbout) btnAbout.addEventListener("click", openAboutModal);

    const btnClosePanel = document.getElementById("btn-close-panel");
    if (btnClosePanel) {
      if (window.self !== window.top || window.location.search.includes("embed=drawer")) {
        btnClosePanel.style.display = "inline-flex";
      }
      btnClosePanel.addEventListener("click", () => {
        window.parent.postMessage({ type: "NIKKE_CLOSE_DRAWER" }, "*");
      });
    }

    const btnManualSync = document.getElementById("btn-manual-sync");
    if (btnManualSync) btnManualSync.addEventListener("click", requestPageSync);

    const btnClipboardSync = document.getElementById("btn-clipboard-sync");
    if (btnClipboardSync) btnClipboardSync.addEventListener("click", openImportModal);

    // Profile & Character management
    const charSelect = document.getElementById("character-select");
    if (charSelect) {
      charSelect.addEventListener("change", (e) => {
        onCharacterSelectChange(e.target.value);
      });
    }

    const btnNewChar = document.getElementById("btn-new-character");
    if (btnNewChar) btnNewChar.addEventListener("click", promptNewCharacter);

    const btnDelChar = document.getElementById("btn-delete-character");
    if (btnDelChar) btnDelChar.addEventListener("click", deleteCurrentCharacter);

    const btnSaveGear = document.getElementById("btn-save-gear");
    if (btnSaveGear) btnSaveGear.addEventListener("click", saveCurrentAccountData);

    const btnExportBackup = document.getElementById("btn-export-backup");
    if (btnExportBackup) btnExportBackup.addEventListener("click", exportAccountBackupJson);

    const btnResetGear = document.getElementById("btn-reset-gear");
    if (btnResetGear) btnResetGear.addEventListener("click", resetCurrentGear);

    // Strategy Mode Switchers
    const btnStratSpeed = document.getElementById("btn-strat-speed");
    if (btnStratSpeed) btnStratSpeed.addEventListener("click", () => setStrategyMode("speed"));

    const btnStratCeiling = document.getElementById("btn-strat-ceiling");
    if (btnStratCeiling) btnStratCeiling.addEventListener("click", () => setStrategyMode("ceiling"));

    const btnSwitchCeilingRoute = document.getElementById("btn-switch-ceiling-from-route");
    if (btnSwitchCeilingRoute) btnSwitchCeilingRoute.addEventListener("click", () => setStrategyMode("ceiling"));

    // Lock Mode Switchers (EV智能混锁 / 纯钥匙 / 纯模块)
    const btnModeSmart = document.getElementById("btn-mode-smart");
    if (btnModeSmart) btnModeSmart.addEventListener("click", () => setLockMode("smart"));

    const btnModeKey = document.getElementById("btn-mode-key");
    if (btnModeKey) btnModeKey.addEventListener("click", () => setLockMode("key"));

    const btnModeMod = document.getElementById("btn-mode-module");
    if (btnModeMod) btnModeMod.addEventListener("click", () => setLockMode("module"));

    // Secondary min tier selector
    const secMinTierSel = document.getElementById("secondary-min-tier-select");
    if (secMinTierSel) {
      secMinTierSel.addEventListener("change", (e) => {
        onSecondaryMinTierChange(e.target.value);
      });
    }

    // Gear Tabs
    const gearTabs = document.getElementById("gear-tabs");
    if (gearTabs) {
      gearTabs.addEventListener("click", (e) => {
        const btn = e.target.closest(".tab-btn");
        if (btn && btn.dataset.tab) {
          setGearTab(btn.dataset.tab);
        }
      });
    }

    // Add target attribute button
    const btnAddAttr = document.getElementById("btn-add-attr");
    if (btnAddAttr) btnAddAttr.addEventListener("click", addNewCustomTargetRow);

    // Module Collapse Toggles & Top Bar Clicks
    const btnCollapseGear = document.getElementById("btn-collapse-gear");
    if (btnCollapseGear) {
      btnCollapseGear.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleModuleCollapse("gear");
      });
    }
    const gearTitleBar = document.querySelector(".gear-section .section-title-bar");
    if (gearTitleBar) {
      gearTitleBar.addEventListener("click", (e) => {
        if (e.target.closest("button:not(.btn-collapse-toggle), select, input, a")) return;
        toggleModuleCollapse("gear");
      });
    }

    const btnCollapseTargets = document.getElementById("btn-collapse-targets");
    if (btnCollapseTargets) {
      btnCollapseTargets.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleModuleCollapse("targets");
      });
    }
    const targetsTitleBar = document.querySelector(".targets-section .section-title-bar");
    if (targetsTitleBar) {
      targetsTitleBar.addEventListener("click", (e) => {
        if (e.target.closest("#btn-add-attr")) return;
        if (e.target.closest("button:not(.btn-collapse-toggle), select, input, a")) return;
        toggleModuleCollapse("targets");
      });
    }

    const btnCollapseProfile = document.getElementById("btn-collapse-profile");
    if (btnCollapseProfile) {
      btnCollapseProfile.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleModuleCollapse("profile");
      });
    }
    const profileCardTop = document.getElementById("profile-card-top");
    if (profileCardTop) {
      profileCardTop.addEventListener("click", (e) => {
        if (e.target.closest("button:not(.btn-collapse-toggle), select, input, a")) return;
        toggleModuleCollapse("profile");
      });
    }

    const btnCollapseRoute = document.getElementById("btn-collapse-route");
    if (btnCollapseRoute) {
      btnCollapseRoute.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleModuleCollapse("route");
      });
    }
    const routeCardTop = document.getElementById("route-card-top");
    if (routeCardTop) {
      routeCardTop.addEventListener("click", (e) => {
        if (e.target.closest("button:not(.btn-collapse-toggle), select, input, a")) return;
        toggleModuleCollapse("route");
      });
    }

    // Modals buttons
    const btnCloseImportX = document.getElementById("btn-close-import-x");
    if (btnCloseImportX) btnCloseImportX.addEventListener("click", closeImportModal);

    const btnCloseImport = document.getElementById("btn-close-import");
    if (btnCloseImport) btnCloseImport.addEventListener("click", closeImportModal);

    const btnModalPaste = document.getElementById("btn-modal-paste");
    if (btnModalPaste) btnModalPaste.addEventListener("click", readFromClipboardAndImport);

    const btnConfirmImport = document.getElementById("btn-confirm-import");
    if (btnConfirmImport) btnConfirmImport.addEventListener("click", importFromModalJson);

    const btnCloseAboutX = document.getElementById("btn-close-about-x");
    if (btnCloseAboutX) btnCloseAboutX.addEventListener("click", closeAboutModal);

    const btnCloseAbout = document.getElementById("btn-close-about");
    if (btnCloseAbout) btnCloseAbout.addEventListener("click", closeAboutModal);
  }

  function bindDelegatedEventListeners() {
    // 1. Gear Slots Container: Lock toggle & Dropdown changes
    const gearCardsContainer = document.getElementById("gear-cards-container");
    if (gearCardsContainer) {
      // Slot Lock toggle & One-click Sync Recommended Locks & Single-Piece Curve Switch
      gearCardsContainer.addEventListener("click", (e) => {
        const curveTab = e.target.closest(".detail-curve-tab");
        if (curveTab) {
          const nextCurve = curveTab.dataset.curve === "short_term" ? "short_term" : "graduation";
          const targetPiece = curveTab.dataset.piece || state.activeGearTab;
          if (state.detailCurveScope !== nextCurve) {
            state.detailCurveScope = nextCurve;
          }
          if (targetPiece && targetPiece !== "all") {
            renderGearCard(targetPiece);
          }
          return;
        }
        const switchCeilingBtn = e.target.closest(".btn-switch-ceiling");
        if (switchCeilingBtn) {
          setStrategyMode("ceiling");
          return;
        }
        const syncBtn = e.target.closest(".btn-sync-rec-locks");
        if (syncBtn) {
          applyRecommendedLocks(syncBtn.dataset.piece);
          return;
        }
        const lockBtn = e.target.closest(".btn-lock");
        if (lockBtn) {
          const row = lockBtn.closest(".slot-row");
          if (row && row.dataset.piece && row.dataset.slot !== undefined) {
            toggleSlotLock(row.dataset.piece, parseInt(row.dataset.slot, 10));
          }
        }
      });

      // Slot attribute & tier change
      gearCardsContainer.addEventListener("change", (e) => {
        const row = e.target.closest(".slot-row");
        if (!row) return;
        const pieceKey = row.dataset.piece;
        const slotIdx = parseInt(row.dataset.slot, 10);

        if (e.target.classList.contains("slot-attr-select")) {
          onSlotAttributeChange(pieceKey, slotIdx, e.target.value);
        } else if (e.target.classList.contains("slot-tier-select")) {
          onSlotTierChange(pieceKey, slotIdx, e.target.value);
        }
      });
    }

    // 2. Template Pills Container
    const tplContainer = document.getElementById("template-pills-container");
    if (tplContainer) {
      tplContainer.addEventListener("click", (e) => {
        const pill = e.target.closest(".template-pill");
        if (pill && pill.dataset.tplId) {
          applyTemplate(pill.dataset.tplId);
        }
      });
    }

    // 3. Custom Targets Container
    const targetsContainer = document.getElementById("custom-targets-container");
    if (targetsContainer) {
      targetsContainer.addEventListener("click", (e) => {
        const delBtn = e.target.closest(".btn-del-target");
        if (delBtn) {
          const row = delBtn.closest(".custom-target-row");
          if (row && row.dataset.attr) {
            removeCustomTargetRow(row.dataset.attr);
          }
        }
      });

      targetsContainer.addEventListener("change", (e) => {
        const row = e.target.closest(".custom-target-row");
        if (!row) return;
        const attrKey = row.dataset.attr;

        if (e.target.classList.contains("target-attr-select")) {
          onCustomTargetAttrChange(attrKey, e.target.value);
        } else if (e.target.classList.contains("target-count-select")) {
          onCustomTargetCountChange(attrKey, e.target.value);
        } else if (e.target.classList.contains("target-tier-select")) {
          onCustomTargetTierChange(attrKey, e.target.value);
        }
      });
    }

    // 3.5. Secondary Targets Pills Container
    const secPillsContainer = document.getElementById("secondary-pills-container");
    if (secPillsContainer) {
      secPillsContainer.addEventListener("click", (e) => {
        const pill = e.target.closest(".sec-pill");
        if (pill && pill.dataset.attr) {
          toggleSecondaryAttr(pill.dataset.attr);
        }
      });
    }

    // 4. Recommendation Panel: Simulation Roll & Undo & Scope & Rationale & Inventory inputs
    const recPanel = document.getElementById("master-recommendation-panel");
    if (recPanel) {
      recPanel.addEventListener("click", (e) => {
        if (e.target.closest(".btn-simulate-roll")) {
          simulateRoll("auto");
        } else if (e.target.closest(".btn-simulate-alt")) {
          const altType = (state.optimizationResult && state.optimizationResult.action_type === "reset_attributes")
            ? "change_effects"
            : "reset_attributes";
          simulateRoll(altType);
        } else if (e.target.closest(".btn-simulate-effects")) {
          simulateRoll("change_effects");
        } else if (e.target.closest(".btn-simulate-values")) {
          simulateRoll("reset_attributes");
        } else if (e.target.closest(".btn-undo-roll")) {
          undoSimulateRoll();
        } else if (e.target.closest(".sim-counter-pill")) {
          state.simStats = { rolls: 0, modules: 0, keys: 0 };
          renderRecommendation(state.optimizationResult);
          showToast("🧹 已清零本次模拟统计");
        } else if (e.target.closest(".btn-apply-rec-locks")) {
          applyRecommendedLocks();
        } else if (e.target.closest(".btn-switch-ceiling")) {
          setStrategyMode("ceiling");
        } else if (e.target.closest(".btn-calc-scope")) {
          const btnScope = e.target.closest(".btn-calc-scope");
          const newScope = btnScope.dataset.scope;
          if (newScope && newScope !== state.calcScope) {
            state.calcScope = newScope;
            StorageManager.save();
            renderRecommendation(state.optimizationResult);
          }
        } else if (e.target.closest(".btn-toggle-rationale")) {
          state.rationaleOpen = !state.rationaleOpen;
          StorageManager.save();
          renderRecommendation(state.optimizationResult);
        } else if (e.target.closest(".btn-collapse-decision") || (e.target.closest(".decision-header-row") && !e.target.closest(".decision-actions, button, input, select"))) {
          toggleModuleCollapse("decision");
        }
      });

      recPanel.addEventListener("change", (e) => {
        if (e.target.classList.contains("calc-input-modules")) {
          onInventoryInputChange("modules", e.target.value);
        } else if (e.target.classList.contains("calc-input-keys")) {
          onInventoryInputChange("keys", e.target.value);
        }
      });
    }
  }

  // =========================================================================
  // Chrome Extension Messaging & Auto-Sync
  // =========================================================================
  function setupExtensionListeners() {
    if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onMessage) {
      chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (message.type === "NIKKE_GEAR_UPDATE" && message.payload) {
          handleIncomingLiveUpdate(message.payload);
          sendResponse({ received: true });
        }
      });
    }

    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get(["latest_nikke_gear", "last_sync_time"], (res) => {
        if (res && res.latest_nikke_gear) {
          const diff = Date.now() - (res.last_sync_time || 0);
          if (diff < 3600000) {
            handleIncomingLiveUpdate(res.latest_nikke_gear, true);
          }
        }
      });
    }

    // Auto-detect tab switching and page navigation
    if (typeof chrome !== "undefined" && chrome.tabs) {
      if (chrome.tabs.onActivated) {
        chrome.tabs.onActivated.addListener(() => {
          checkActiveTab();
        });
      }
      if (chrome.tabs.onUpdated) {
        chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
          if (changeInfo.status === "complete" || (changeInfo.url && changeInfo.url.includes("blablalink.com"))) {
            checkActiveTab();
          }
        });
      }
    }

    checkActiveTab();
  }

  function checkActiveTab() {
    if (typeof chrome === "undefined" || !chrome.tabs || !chrome.tabs.query) return;

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs && tabs[0]) {
        const url = tabs[0].url || "";
        if (url.includes("blablalink.com")) {
          updateSyncBanner(true, state.lastSyncedNikkeName ? `已连接: 【${state.lastSyncedNikkeName}】` : "已连接 BlablaLink 页面");
        } else {
          updateSyncBanner(false, "等待打开 BlablaLink 角色页...");
        }
      }
    });
  }

  function updateSyncBanner(isLinked, text) {
    const banner = document.getElementById("live-sync-banner");
    const syncText = document.getElementById("sync-text");
    if (!banner || !syncText) return;

    state.isLinkedToPage = isLinked;
    banner.className = isLinked ? "live-sync-banner linked" : "live-sync-banner unlinked";
    syncText.innerText = text;
  }

  function handleIncomingLiveUpdate(payload, isInitial = false) {
    if (!payload) return;

    const nikkeId = payload.nikke_id || 0;
    const nameCode = (payload.character_details && payload.character_details.name_code) || 0;

    let parsedGear = null;
    if (window.NIKKE_CORE && window.NIKKE_CORE.parse_character_details_gear) {
      parsedGear = window.NIKKE_CORE.parse_character_details_gear(payload.character_details || payload.gear_set);
    }

    if (isInvalidCharacterName(payload.character_name) && !parsedGear && !nikkeId) {
      return;
    }

    const cleanName = cleanCharacterName(payload.character_name, nikkeId, nameCode);

    state.lastSyncedNikkeName = cleanName;
    updateSyncBanner(true, `已实时同步: 【${cleanName}】`);

    let charId = Object.keys(state.characters).find(k => state.characters[k].name === cleanName);
    if (!charId) {
      charId = "char_" + Date.now();
      state.characters[charId] = {
        id: charId,
        name: cleanName,
        template_id: state.activeTemplateId,
        target_counts: JSON.parse(JSON.stringify(state.targetCounts)),
        min_tiers: JSON.parse(JSON.stringify(state.minTiers)),
        secondary_attrs: JSON.parse(JSON.stringify(state.secondaryAttrs)),
        secondary_min_tier: state.secondaryMinTier,
        gear_set: parsedGear || JSON.parse(JSON.stringify(DEFAULT_CLEAN_GEAR))
      };
    } else {
      if (parsedGear) {
        // Preserve user manual lock_type ('key'/'module') on same-character re-sync when slot attr+tier match
        const prevGearSet = state.characters[charId].gear_set || {};
        state.pieces.forEach(p => {
          const prevLines = (prevGearSet[p] && prevGearSet[p].lines) || [];
          const newLines = (parsedGear[p] && parsedGear[p].lines) || [];
          newLines.forEach((nl, sIdx) => {
            const pl = prevLines[sIdx];
            if (
              pl &&
              (pl.lock_type === "key" || pl.lock_type === "module") &&
              pl.attribute &&
              nl.attribute === pl.attribute &&
              nl.tier === pl.tier
            ) {
              nl.lock_type = pl.lock_type;
              nl.is_locked = true;
            } else {
              nl.lock_type = "none";
              nl.is_locked = false;
            }
          });
        });
        state.characters[charId].gear_set = parsedGear;
      }
      state.characters[charId].name = cleanName;
    }

    state.activeCharacterId = charId;
    const activeChar = state.characters[charId];
    if (activeChar) {
      state.secondaryMinTier = activeChar.secondary_min_tier || 11;
      const secTierSel = document.getElementById("secondary-min-tier-select");
      if (secTierSel) secTierSel.value = String(state.secondaryMinTier);
    }
    if (parsedGear) {
      state.gearSet = JSON.parse(JSON.stringify(parsedGear));
      updateSyncBanner(true, `已实时同步: 【${cleanName}】(4件超载装备)`);
      showToast(`已${isInitial ? '恢复' : '自动同步'}【${cleanName}】4件超载装备！`);
    } else {
      state.gearSet = JSON.parse(JSON.stringify(state.characters[charId].gear_set || DEFAULT_CLEAN_GEAR));
      updateSyncBanner(true, `已识别角色: 【${cleanName}】(未穿戴超载装备)`);
      showToast(`已连接【${cleanName}】！该角色未穿戴超载装备(裸装/图鉴)，可手动配置词条或切换至主力角色。`);
    }

    renderCharacterSelect();
    renderGearCards();
    triggerOptimize();
    StorageManager.save();
  }

  // Self-contained in-page extractor function for chrome.scripting.executeScript fallback
  async function inPageSelfHealingExtract() {
    const currentUrl = window.location.href;
    const p = new URLSearchParams(window.location.search);
    const rawNikkeId = parseInt(p.get("nikke") || "0", 10);
    const op = p.get("openid") || p.get("uid") || "";

    // 1. Resolve character name from DOM (clean, no CV, no English suffix, filtering UI/filter/server dialogs)
    const INVALID_EXACT = new Set([
      "伺服器選擇", "服务器选择", "選擇伺服器", "选择服务器", "伺服器", "服务器",
      "篩選", "筛选", "篩選條件", "筛选条件", "篩選器", "筛选器",
      "排序", "搜尋", "搜索", "重置", "確認", "确认", "取消", "確定", "确定", "關閉", "关闭",
      "角色詳情", "角色详情", "妮姬圖鑑", "妮姬图鉴", "圖鑑", "图鉴",
      "改造裝備效果", "改造装备效果", "裝備能力值", "装备能力值",
      "進入戰鬥時生效", "进入战斗时生效", "登入", "登录", "設定", "设置",
      "系統設定", "系统设置", "通知", "公告", "首頁", "首页",
      "blablalink", "shifty", "shiftypad", "serverselect", "selectserver", "filter", "filters"
    ]);
    const INVALID_SUBS = [
      "伺服器", "服务器", "篩選", "筛选", "blablalink", "shifty",
      "釘宮", "釘宫", "改造裝備", "改造装备", "選擇器", "选择器", "server select"
    ];
    function isBadExtractName(raw) {
      const s = (raw || "").trim();
      if (!s || s.length <= 1 || s.length >= 35 || s.includes("\n")) return true;
      const compact = s.replace(/\s+/g, "").toLowerCase();
      if (INVALID_EXACT.has(compact)) return true;
      const lower = s.toLowerCase();
      if (lower.includes("cv:") || lower.includes("cv：") || /(?:^|[\s:：(\[])cv(?:$|[\s:：)\]])/i.test(s)) return true;
      return INVALID_SUBS.some(sub => lower.includes(sub));
    }
    function isValidNameNode(el) {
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
    const tier1Els = Array.from(document.querySelectorAll(".charinfo-name, .nikke-detail-name, [class*='char-name'], [class*='character-name'], [class*='nikke-name']"));
    const tier2Els = Array.from(document.querySelectorAll("h1, h2, [class*='title']"));
    for (const el of [...tier1Els, ...tier2Els]) {
      if (!isValidNameNode(el)) continue;
      const t = (el.innerText || "").trim();
      if (!isBadExtractName(t)) {
        resolvedName = t;
        break;
      }
    }
    if (!resolvedName && document.title) {
      const cleanDoc = document.title.split(/[-_|]/)[0].trim();
      if (!isBadExtractName(cleanDoc)) {
        resolvedName = cleanDoc;
      }
    }
    const BASE_NAMES = {
      15: "阿妮斯：閃耀夏日", 94: "貝斯蒂", 95: "銀華", 100: "拉普拉斯", 191: "愛麗絲", 194: "魯德米拉",
      195: "愛麗絲：仙境兔女郎", 200: "露菲", 233: "桃樂絲", 234: "桃樂絲：機緣巧遇",
      5004: "愛麗絲", 5041: "紅蓮", 5044: "神罰", 5061: "桃樂絲", 5065: "皇冠",
      5097: "阿妮斯：閃耀夏日", 5101: "紅蓮：暗影", 5105: "小紅帽", 5124: "灰姑娘",
      5145: "桃樂絲：機緣巧遇", 5148: "貝斯蒂"
    };
    if (!resolvedName && rawNikkeId) {
      resolvedName = BASE_NAMES[rawNikkeId] || `妮姬 #${rawNikkeId}`;
    }

    // 2. Try Official Game API Detection
    let queryData = null;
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

    if (uid && rawNikkeId) {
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

    // 3. Fallback: Robust DOM Scan (accurately identifying 4 pieces and 3 slots per piece)
    let domGears = null;
    try {
      const toggleBtn = document.querySelector(".btn-toggle, [class*='btn-toggle']");
      if (toggleBtn && !toggleBtn.classList.contains("expanded")) {
        toggleBtn.click();
        await new Promise((r) => setTimeout(r, 150));
      }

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

      function calcClosestTier(attr, val) {
        if (!attr || !OFFICIAL_TIER_VALUES[attr] || val == null) return 11;
        const list = OFFICIAL_TIER_VALUES[attr];
        const absV = Math.abs(val);
        let bestT = 1;
        let minDiff = Math.abs(absV - list[0]);
        for (let idx = 0; idx < list.length; idx++) {
          const diff = Math.abs(absV - list[idx]);
          if (diff < minDiff) {
            minDiff = diff;
            bestT = idx + 1;
          }
        }
        return bestT;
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
              const tier = calcClosestTier(foundKey, val);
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
                slots.push({ attribute: fKey, value: val, tier: calcClosestTier(fKey, val), lock_type: 'none', is_locked: false });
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
      console.warn("[NIKKE Optimizer] In-page DOM equip scan error:", domErr);
    }

    return {
      source: "chrome_direct_injected",
      url: currentUrl,
      nikke_id: rawNikkeId,
      character_name: resolvedName,
      character_details: queryData || null,
      gear_set: domGears || null,
      timestamp: Date.now()
    };
  }

  function requestPageSync() {
    if (typeof chrome === "undefined" || !chrome.tabs || !chrome.tabs.query) {
      showToast("未检测到 Chrome 扩展 API");
      return;
    }

    chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
      const activeTab = tabs && tabs[0];
      if (!activeTab || !activeTab.id) {
        showToast("无法获取当前活动标签页");
        return;
      }

      const url = activeTab.url || "";
      if (!url.includes("blablalink.com")) {
        updateSyncBanner(false, "等待打开 BlablaLink 角色页...");
        showToast("请先在当前标签页打开 blablalink.com 角色详情页");
        return;
      }

      // Keep connected status, NEVER falsely show unlinked!
      updateSyncBanner(true, "正在读取当前页装备数据...");
      showToast("正在读取当前页装备数据...");

      let syncSuccess = false;

      // Pathway 1: Message communication with content script
      try {
        const response = await new Promise((resolve) => {
          chrome.tabs.sendMessage(activeTab.id, { type: "FORCE_EXTRACT" }, (res) => {
            if (chrome.runtime.lastError || !res) {
              resolve(null);
            } else {
              resolve(res);
            }
          });
        });

        if (response && response.success && response.payload) {
          handleIncomingLiveUpdate(response.payload);
          syncSuccess = true;
          return;
        }
      } catch (e) {}

      // Pathway 2: Self-healing direct injection via chrome.scripting.executeScript
      // Resilient against orphaned ports after extension reload/update
      if (chrome.scripting && chrome.scripting.executeScript) {
        try {
          const results = await chrome.scripting.executeScript({
            target: { tabId: activeTab.id },
            func: inPageSelfHealingExtract
          });

          if (results && results[0] && results[0].result) {
            const payload = results[0].result;
            if (payload && (payload.character_details || payload.gear_set || payload.character_name)) {
              handleIncomingLiveUpdate(payload);
              syncSuccess = true;

              // Restore content.js in background for ongoing SPA navigation
              try {
                chrome.scripting.executeScript({
                  target: { tabId: activeTab.id },
                  files: ["content.js"]
                });
              } catch (reinjectErr) {}

              return;
            }
          }
        } catch (scriptErr) {
          console.warn("[NIKKE Optimizer] In-page script execution fallback notice:", scriptErr);
        }
      }

      // If user is on blablalink.com but not yet in character card
      if (!syncSuccess) {
        updateSyncBanner(true, "已连接 BlablaLink 页面");
        showToast("⚠️ 未在当前页面检测到角色信息，请确认已进入角色详情页");
      }
    });
  }

  // =========================================================================
  // Character & Profile Management
  // =========================================================================
  function renderCharacterSelect() {
    const sel = document.getElementById("character-select");
    if (!sel) return;

    sel.innerHTML = Object.values(state.characters).map(c => {
      const isSel = c.id === state.activeCharacterId;
      return `<option value="${c.id}" ${isSel ? 'selected' : ''}>${c.name}</option>`;
    }).join("");
  }

  function onCharacterSelectChange(charId) {
    if (!state.characters[charId]) return;
    saveCurrentCharacterData();
    state.activeCharacterId = charId;
    loadCharacter(charId, true);
    StorageManager.save();
    showToast(`👤 已切换至角色【${state.characters[charId].name}】！`);
  }

  function loadCharacter(charId, shouldOptimize = true) {
    const c = state.characters[charId];
    if (!c) return;

    state.gearSet = JSON.parse(JSON.stringify(c.gear_set || DEFAULT_CLEAN_GEAR));
    state.rollHistory = [];
    state.simStats = { rolls: 0, modules: 0, keys: 0 };
    state.activeTemplateId = c.template_id || "standard_dps";
    state.targetCounts = JSON.parse(JSON.stringify(c.target_counts || { elemental_damage: 4, atk: 4, max_ammo: 2 }));
    state.minTiers = JSON.parse(JSON.stringify(c.min_tiers || { elemental_damage: 11, atk: 11, max_ammo: 11 }));
    state.secondaryAttrs = JSON.parse(JSON.stringify(c.secondary_attrs || ["crit_damage", "crit_rate"]));
    state.secondaryMinTier = c.secondary_min_tier || 11;
    const secTierSel = document.getElementById("secondary-min-tier-select");
    if (secTierSel) secTierSel.value = String(state.secondaryMinTier);

    renderTemplates();
    renderCustomTargetsList();
    renderGearCards();
    if (shouldOptimize) triggerOptimize();
  }

  function saveCurrentCharacterData() {
    const c = state.characters[state.activeCharacterId];
    if (!c) return;
    c.gear_set = JSON.parse(JSON.stringify(state.gearSet));
    c.template_id = state.activeTemplateId;
    c.target_counts = JSON.parse(JSON.stringify(state.targetCounts));
    c.min_tiers = JSON.parse(JSON.stringify(state.minTiers));
    c.secondary_attrs = JSON.parse(JSON.stringify(state.secondaryAttrs));
    c.secondary_min_tier = state.secondaryMinTier;
  }

  function saveCurrentAccountData() {
    saveCurrentCharacterData();
    StorageManager.save();
    showToast("💾 当前角色装备及配置已成功保存！");
  }

  function exportAccountBackupJson() {
    saveCurrentCharacterData();
    const payload = {
      exported_at: new Date().toISOString(),
      version: "1.2.0",
      activeCharacterId: state.activeCharacterId,
      strategyMode: state.strategyMode,
      lockMode: state.lockMode,
      inventory: state.inventory,
      characters: state.characters
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nikke_overload_backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("📤 已导出全角色配置 JSON 备份！");
  }

  function promptNewCharacter() {
    const name = prompt("请输入新妮姬角色名称 (如：貝斯蒂：戰術升級、愛麗絲)：");
    if (!name || !name.trim()) return;

    const clean = name.trim();
    const newId = "char_" + Date.now();
    state.characters[newId] = {
      id: newId,
      name: clean,
      template_id: "standard_dps",
      target_counts: { elemental_damage: 4, atk: 4, max_ammo: 2 },
      min_tiers: { elemental_damage: 11, atk: 11, max_ammo: 11 },
      secondary_attrs: ["crit_damage", "crit_rate"],
      secondary_min_tier: 11,
      gear_set: JSON.parse(JSON.stringify(DEFAULT_CLEAN_GEAR))
    };

    saveCurrentCharacterData();
    state.activeCharacterId = newId;
    loadCharacter(newId, true);
    renderCharacterSelect();
    StorageManager.save();
    showToast(`➕ 成功新建角色【${clean}】！`);
  }

  function deleteCurrentCharacter() {
    const keys = Object.keys(state.characters);
    if (keys.length <= 1) {
      alert("当前仅剩 1 个角色，不可删除。如需清空装备请点击【清空】。");
      return;
    }

    const currentName = state.characters[state.activeCharacterId]?.name || "当前角色";
    if (!confirm(`确定要彻底删除角色【${currentName}】的全部装备与目标配置吗？`)) return;

    delete state.characters[state.activeCharacterId];
    const nextId = Object.keys(state.characters)[0];
    state.activeCharacterId = nextId;
    loadCharacter(nextId, true);
    renderCharacterSelect();
    StorageManager.save();
    showToast(`🗑️ 已删除角色【${currentName}】！`);
  }

  function resetCurrentGear() {
    if (!confirm("确定要一键清空当前角色全部 4 件装备的词条吗？")) return;
    state.gearSet = JSON.parse(JSON.stringify(DEFAULT_CLEAN_GEAR));
    state.rollHistory = [];
    state.simStats = { rolls: 0, modules: 0, keys: 0 };
    renderGearCards();
    triggerOptimize();
    saveCurrentCharacterData();
    StorageManager.save();
    showToast("🔄 装备已清空重置为初始状态");
  }

  // =========================================================================
  // Strategy & Lock Mode Toggles
  // =========================================================================
  function setStrategyMode(mode) {
    if (state.strategyMode === mode) return;
    state.strategyMode = mode;
    updateModeButtons();
    triggerOptimize();
    StorageManager.save();
    showToast(mode === 'speed' ? "🚀 已切换为：速成达标路线" : "👑 已切换为：极限上限路线");
  }

  function setLockMode(mode) {
    if (state.lockMode === mode) return;
    state.lockMode = mode;
    updateModeButtons();
    triggerOptimize();
    StorageManager.save();
    const msgMap = {
      smart: "⚡ 已切换为：EV 智能混锁（默认推荐）",
      key: "🔑 已切换为：纯钥匙临时锁模式",
      module: "🔷 已切换为：纯模块永久锁模式"
    };
    showToast(msgMap[mode] || "已切换锁定模式");
  }

  function updateModeButtons() {
    const btnSpeed = document.getElementById("btn-strat-speed");
    const btnCeiling = document.getElementById("btn-strat-ceiling");
    if (btnSpeed && btnCeiling) {
      btnSpeed.classList.toggle("active", state.strategyMode === "speed");
      btnCeiling.classList.toggle("active", state.strategyMode === "ceiling");
    }

    const btnSmart = document.getElementById("btn-mode-smart");
    const btnKey = document.getElementById("btn-mode-key");
    const btnMod = document.getElementById("btn-mode-module");
    if (btnSmart) btnSmart.classList.toggle("active", state.lockMode === "smart");
    if (btnKey) btnKey.classList.toggle("active", state.lockMode === "key");
    if (btnMod) btnMod.classList.toggle("active", state.lockMode === "module");
    updateHeaderSummaryBadges();
  }

  // =========================================================================
  // Gear Cards & Tabs Rendering
  // =========================================================================
  function setGearTab(tab) {
    state.activeGearTab = tab;
    const tabBtns = document.querySelectorAll("#gear-tabs .tab-btn");
    tabBtns.forEach(btn => {
      btn.classList.toggle("active", btn.dataset.tab === tab);
    });

    const container = document.getElementById("gear-cards-container");
    if (container) {
      container.classList.toggle("single-tab-active", tab !== "all");
    }

    state.pieces.forEach(p => {
      const card = document.getElementById(`gear-card-${p}`);
      if (!card) return;
      card.style.display = (tab === "all" || tab === p) ? "" : "none";
    });

    if (state.optimizationResult) {
      renderGearCards();
    }
  }

  function renderGearCards() {
    state.pieces.forEach(pieceKey => {
      renderGearCard(pieceKey);
    });
    highlightRecommendedPiece();
  }

  function _formatTargetChipText(td) {
    const reqPart = td.is_reduced_by_sum
      ? `≥${Number(td.min_value).toFixed(1)}%(T${td.min_tier}+)`
      : `T${td.min_tier}+`;
    if (td.is_unkept) {
      return {
        cls: "chip-unkept",
        text: `${td.attr_short} ${reqPart}`
      };
    }
    if (td.status === "satisfied") {
      return {
        cls: "chip-satisfied",
        text: `✓ ${td.attr_short} T${td.current_tier || td.min_tier}`
      };
    }
    if (td.status === "upgrade") {
      return {
        cls: "chip-upgrade",
        text: `↑ ${td.attr_short} ${reqPart}`
      };
    }
    return {
      cls: "chip-missing",
      text: td.is_reduced_by_sum ? `+ ${td.attr_short} ${reqPart}` : `+ ${td.attr_short}`
    };
  }

  function _smoothSvgPath(points) {
    if (!points || points.length === 0) return "";
    if (points.length === 1) {
      const p = points[0];
      return `M ${p.x.toFixed(1)} ${p.y.toFixed(1)} L ${(p.x + 1).toFixed(1)} ${p.y.toFixed(1)}`;
    }
    if (points.length === 2) {
      return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)} L ${points[1].x.toFixed(1)} ${points[1].y.toFixed(1)}`;
    }
    let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
    for (let i = 1; i < points.length - 1; i++) {
      const xc = ((points[i].x + points[i + 1].x) / 2).toFixed(1);
      const yc = ((points[i].y + points[i + 1].y) / 2).toFixed(1);
      d += ` Q ${points[i].x.toFixed(1)} ${points[i].y.toFixed(1)} ${xc} ${yc}`;
    }
    const last = points[points.length - 1];
    d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
    return d;
  }

  function buildCostDistributionSvg(dist, inventoryModules, gradId = "gcd-grad-default") {
    if (!dist || !Array.isArray(dist.bins) || dist.bins.length === 0) {
      return "";
    }
    const W = 340;
    const H = 128;
    const padL = 12;
    const padR = 12;
    const padT = 24;
    const padB = 22;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const baseY = H - padB;

    const xMin = Number(dist.x_min || 0);
    const xMax = Math.max(4, Number(dist.x_max || 4));
    const xSpan = Math.max(1, xMax - xMin);
    const maxDens = Math.max(1e-6, Number(dist.max_density || 0.01));

    const mapX = (v) => padL + (Math.max(0, Math.min(xSpan, Number(v) - xMin)) / xSpan) * plotW;
    const mapPdfY = (d) => baseY - (Math.max(0, Math.min(1, Number(d) / maxDens)) * plotH);
    const mapCdfY = (c) => baseY - (Math.max(0, Math.min(1, Number(c))) * plotH);

    const pdfPts = [];
    const cdfPts = [];
    const bins = dist.bins;
    if (bins[0].mid > xMin) {
      pdfPts.push({ x: padL, y: baseY });
      cdfPts.push({ x: padL, y: baseY });
    }
    for (const b of bins) {
      const bx = mapX(b.mid);
      pdfPts.push({ x: bx, y: mapPdfY(b.density) });
      cdfPts.push({ x: bx, y: mapCdfY(b.cdf) });
    }
    if (bins[bins.length - 1].mid < xMax) {
      const lastBin = bins[bins.length - 1];
      pdfPts.push({ x: padL + plotW, y: mapPdfY(lastBin.density * 0.65) });
      cdfPts.push({ x: padL + plotW, y: mapCdfY(lastBin.cdf) });
    }

    const linePath = _smoothSvgPath(pdfPts);
    const firstX = pdfPts[0].x.toFixed(1);
    const lastX = pdfPts[pdfPts.length - 1].x.toFixed(1);
    const areaPath = `${linePath} L ${lastX} ${baseY.toFixed(1)} L ${firstX} ${baseY.toFixed(1)} Z`;
    const cdfPath = _smoothSvgPath(cdfPts);

    const p50 = Number(dist.p50 || 0);
    const p90 = Number(dist.p90 || p50);
    const p95 = Number(dist.p95 || p90);
    const expM = Number(dist.expected_modules || p50);

    const pct50 = Math.max(0, Math.min(100, ((p50 - xMin) / xSpan) * 100));
    const pct90 = Math.max(pct50, Math.min(100, ((p90 - xMin) / xSpan) * 100));
    const pct95 = Math.max(pct90, Math.min(100, ((p95 - xMin) / xSpan) * 100));

    // Reference vertical lines & non-overlapping top labels
    const rawMarkers = [
      { key: "p50", val: p50, label: `P50:${p50}`, color: "#8ec0a4", row: 0 },
      { key: "ev", val: expM, label: `均:${expM}`, color: "#f59e0b", row: 1 },
      { key: "p90", val: p90, label: `P90:${p90}`, color: "#38bdf8", row: 0 },
      { key: "p95", val: p95, label: `P95:${p95}`, color: "#8a909e", row: 1 }
    ];
    if (inventoryModules !== null && inventoryModules !== undefined && Number(inventoryModules) >= xMin && Number(inventoryModules) <= xMax) {
      rawMarkers.push({
        key: "inv",
        val: Number(inventoryModules),
        label: `库存:${Number(inventoryModules)}`,
        color: "#a78bfa",
        row: 0
      });
    }

    // Group markers that land at the exact same x pixel
    const groupedMarkers = [];
    for (const m of rawMarkers) {
      const x = mapX(m.val);
      const existing = groupedMarkers.find(g => Math.abs(g.x - x) < 2.5);
      if (existing) {
        existing.labels.push(m.label);
      } else {
        groupedMarkers.push({ x, color: m.color, row: m.row, labels: [m.label] });
      }
    }
    groupedMarkers.sort((a, b) => a.x - b.x);
    let lastRowX = [-999, -999];
    const markersSvg = groupedMarkers.map((g) => {
      const rowIdx = Math.abs(g.x - lastRowX[g.row]) < 52 ? (1 - g.row) : g.row;
      let tx = Math.max(24, Math.min(W - 24, g.x));
      if (Math.abs(tx - lastRowX[rowIdx]) < 44) {
        tx = Math.min(W - 24, lastRowX[rowIdx] + 44);
      }
      lastRowX[rowIdx] = tx;
      const ly = rowIdx === 0 ? 10 : 19;
      const textLabel = g.labels.join("/");
      return `
        <line x1="${g.x.toFixed(1)}" y1="${padT - 2}" x2="${g.x.toFixed(1)}" y2="${baseY}" stroke="${g.color}" stroke-width="1" stroke-dasharray="2.5,2.5" opacity="0.82" />
        <text x="${tx.toFixed(1)}" y="${ly}" fill="${g.color}" font-size="8.5" font-weight="700" text-anchor="middle">${textLabel}</text>
      `;
    }).join("");

    // X-axis 5 ticks
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((r, idx) => {
      const val = Math.round(xMin + r * xSpan);
      const tx = mapX(val);
      const anchor = idx === 0 ? "start" : (idx === 4 ? "end" : "middle");
      const suffix = idx === 4 ? "石" : "";
      return `<text x="${tx.toFixed(1)}" y="${H - 6}" fill="#8a909e" font-size="8.5" text-anchor="${anchor}">${val}${suffix}</text>`;
    }).join("");

    return `
      <svg class="cost-dist-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="单件模组消耗概率分布与累计曲线">
        <defs>
          <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#8ec0a4" stop-opacity="0.32" />
            <stop offset="${pct50.toFixed(2)}%" stop-color="#38bdf8" stop-opacity="0.28" />
            <stop offset="${pct90.toFixed(2)}%" stop-color="#f59e0b" stop-opacity="0.24" />
            <stop offset="${pct95.toFixed(2)}%" stop-color="#f43f5e" stop-opacity="0.20" />
            <stop offset="100%" stop-color="#f43f5e" stop-opacity="0.14" />
          </linearGradient>
        </defs>
        <line x1="${padL}" y1="${padT + plotH * 0.5}" x2="${W - padR}" y2="${padT + plotH * 0.5}" stroke="rgba(138,144,158,0.14)" stroke-width="0.8" stroke-dasharray="2,3" />
        <line x1="${padL}" y1="${baseY}" x2="${W - padR}" y2="${baseY}" stroke="rgba(138,144,158,0.32)" stroke-width="1" />
        <path d="${areaPath}" fill="url(#${gradId})" />
        <path d="${linePath}" fill="none" stroke="#e5e7eb" stroke-width="1.5" stroke-linejoin="round" />
        <path d="${cdfPath}" fill="none" stroke="rgba(56, 189, 248, 0.72)" stroke-width="1.2" stroke-dasharray="3,2.5" />
        ${markersSvg}
        ${ticks}
      </svg>
    `;
  }

  function renderSinglePieceCostDetail(card, pieceKey, pieceBudget, res) {
    let detailPanel = card.querySelector(".gear-cost-detail-panel");
    if (!detailPanel) {
      detailPanel = document.createElement("div");
      detailPanel.className = "gear-cost-detail-panel";
      const compactEl = card.querySelector(".gear-slots-compact");
      card.insertBefore(detailPanel, compactEl || null);
    }

    if (state.activeGearTab !== pieceKey || state.collapseStates.gear) {
      detailPanel.style.display = "none";
      detailPanel.innerHTML = "";
      return;
    }

    detailPanel.style.display = "";

    if (!res || res.status === "no_targets" || !pieceBudget || pieceBudget.status === "no_targets") {
      detailPanel.innerHTML = `
        <div class="gcd-header">
          <span class="gcd-title">单件花费分布与详细预算</span>
        </div>
        <div class="gcd-empty">本件当前暂无分配到的主目标词条，因此预期模组花费为 <strong>0 石</strong>；请在下方目标设置中添加词条或启用预设。</div>
      `;
      return;
    }

    if (res.status === "completed" || pieceBudget.status === "satisfied") {
      detailPanel.innerHTML = `
        <div class="gcd-header">
          <span class="gcd-title">单件花费分布与详细预算</span>
        </div>
        <div class="gcd-satisfied">本件分配目标已全部达标（预期花费 <strong>0 石</strong> · 90% ≤ <strong>0 石</strong>），无需继续消耗模组或解锁重洗。</div>
      `;
      return;
    }

    const st = pieceBudget.short_term || {};
    const gr = pieceBudget.graduation || {};
    const meta = pieceBudget.meta || {};
    const hasShortDist = Boolean(st.distribution && Array.isArray(st.distribution.bins) && st.distribution.bins.length > 0);
    const hasGradDist = Boolean(gr.distribution && Array.isArray(gr.distribution.bins) && gr.distribution.bins.length > 0);
    const canToggleCurve = hasShortDist && hasGradDist && !gr.same_as_short_term;
    const useShort = canToggleCurve && state.detailCurveScope === "short_term";
    const activeScopeObj = useShort ? st : (hasGradDist ? gr : st);
    const dist = activeScopeObj.distribution;

    if (!dist) {
      detailPanel.innerHTML = `
        <div class="gcd-header"><span class="gcd-title">单件花费分布与详细预算</span></div>
        <div class="gcd-empty">短期 (${st.label || "词条成型"}): 期望 ${st.expected_modules ?? 0} 石 / 90% ≤ ${st.p90_modules ?? 0} 石；本件毕业: 期望 ${gr.expected_modules ?? 0} 石 / 90% ≤ ${gr.p90_modules ?? 0} 石。</div>
      `;
      return;
    }

    const activeExpMods = activeScopeObj.expected_modules !== undefined ? activeScopeObj.expected_modules : dist.expected_modules;
    const invMods = (state.inventory && state.inventory.modules !== undefined) ? state.inventory.modules : 50;
    const tabsHtml = canToggleCurve
      ? `
        <div class="gcd-tabs">
          <button type="button" class="detail-curve-tab ${!useShort ? 'active' : ''}" data-curve="graduation" data-piece="${pieceKey}">${UI_SVGS.crown("ui-svg-xs")} ${gr.label || '本件毕业'}</button>
          <button type="button" class="detail-curve-tab ${useShort ? 'active' : ''}" data-curve="short_term" data-piece="${pieceKey}">${UI_SVGS.bolt("ui-svg-xs")} ${st.label || '词条成型'}</button>
        </div>
      `
      : (pieceBudget.status === "stage2" && !gr.same_as_short_term
        ? `<span class="gcd-stage-tag">${UI_SVGS.crown("ui-svg-xs")} 本件毕业曲线（下1条达标均值 ~${st.expected_modules} 石 · 90% ≤ ${st.p90_modules} 石）</span>`
        : `<span class="gcd-stage-tag">仅余最后1项：短期与毕业分布重合</span>`);

    const zonesHtml = (dist.zones || []).map(z => {
      let rangeTxt;
      if (z.max === null || z.max === undefined) {
        rangeTxt = `> ${z.min} 石`;
      } else if (z.min === 0) {
        rangeTxt = `0~${z.max} 石`;
      } else if (z.min >= z.max) {
        rangeTxt = `${z.max} 石`;
      } else {
        rangeTxt = `${z.min + 1}~${z.max} 石`;
      }
      const probPct = (Number(z.prob || 0) * 100).toFixed(1);
      const cumPct = (Number(z.cum || 0) * 100).toFixed(1);
      return `
        <div class="gcd-zone-row">
          <div class="gcd-zone-left">
            <span class="gcd-zone-dot zone-${z.id}"></span>
            <div class="gcd-zone-text">
              <span class="gcd-zone-label">${z.label}</span>
              <span class="gcd-zone-range">${rangeTxt}</span>
            </div>
          </div>
          <div class="gcd-zone-right">
            <span class="gcd-zone-prob">${probPct}%</span>
            <span class="gcd-zone-cum">累计 ${cumPct}%</span>
          </div>
        </div>
      `;
    }).join("");

    const s1Mod = Number(meta.stage1_modules || 0);
    const s2Mod = Number(meta.stage2_modules || 0);
    const cpr = Number(meta.cost_per_roll || 1);
    const kpr = Number(meta.key_cost_per_roll || 0);
    const permFee = Number(meta.perm_fee || 0);
    const rollFeeTxt = `${cpr} 石${kpr > 0 ? ` + ${kpr} 钥` : ""}/抽${permFee > 0 ? `（含新永久锁首付 ${permFee} 石）` : ""}`;

    let stageExplain;
    if (s1Mod > 0 && s2Mod > 0) {
      stageExplain = `拆解构成：先通过「变更效果」洗出全部目标词条（Stage 1 期望 <strong>${s1Mod} 石</strong>${st.expected_keys > 0 ? ` / 约 ${st.expected_keys} 钥` : ""}），成型后再对未达标槽「重设数值」提阶（Stage 2 期望 <strong>${s2Mod} 石</strong>${gr.expected_keys > (st.expected_keys || 0) ? ` / 约 ${gr.expected_keys - (st.expected_keys || 0)} 钥` : ""}）；当前单次重随 <strong>${rollFeeTxt}</strong>。`;
    } else if (s1Mod > 0) {
      stageExplain = `当前阶段：仅需「变更效果」洗出目标词条即可满足（期望 <strong>${s1Mod} 石</strong>${st.expected_keys > 0 ? ` / 约 ${st.expected_keys} 钥` : ""}），当前单次重随 <strong>${rollFeeTxt}</strong>。`;
    } else {
      stageExplain = `当前阶段：本件目标词条已全部到位，仅需「重设数值」升阶（毕业期望 <strong>${s2Mod} 石</strong>${gr.expected_keys > 0 ? ` / 约 ${gr.expected_keys} 钥` : ""}），当前单次重随 <strong>${rollFeeTxt}</strong>。`;
    }

    const invBannerHtml = (dist.inventory_cdf !== null && dist.inventory_cdf !== undefined)
      ? `<div class="gcd-inv-banner">${UI_SVGS.gem("ui-svg-xs")} 按当前背包 <strong>${invMods} 石</strong> 估算，达成【${activeScopeObj.label || "当前阶段"}】精确概率约为 <strong>${(dist.inventory_cdf * 100).toFixed(1)}%</strong></div>`
      : "";

    const speedWarn = res.speed_endgame_warning;
    const warnHtml = (speedWarn && speedWarn.active)
      ? `
        <div class="gcd-warn-box">
          <span>${UI_SVGS.warn("ui-svg-xs")} ${speedWarn.reason}</span>
          <button type="button" class="btn-switch-ceiling">${UI_SVGS.crown("ui-svg-xs")} 改用极限</button>
        </div>
      `
      : "";

    detailPanel.innerHTML = `
      <div class="gcd-header">
        <span class="gcd-title">单件花费分布与详细预算</span>
        ${tabsHtml}
      </div>
      <div class="gcd-kpi-grid">
        <div class="gcd-kpi-cell" title="25% 欧皇线"><span class="gcd-kpi-label">P25 欧皇</span><span class="gcd-kpi-val">${dist.p25}石</span></div>
        <div class="gcd-kpi-cell" title="50% 中位数：半数人在此以内搞定"><span class="gcd-kpi-label">P50 中位</span><span class="gcd-kpi-val">${dist.p50}石</span></div>
        <div class="gcd-kpi-cell is-highlight" title="数学期望均值"><span class="gcd-kpi-label">期望均值</span><span class="gcd-kpi-val">${activeExpMods}石</span></div>
        <div class="gcd-kpi-cell is-p90" title="90% 概率在此以内搞定（日常备货首选）"><span class="gcd-kpi-label">P90 稳妥</span><span class="gcd-kpi-val">${dist.p90}石</span></div>
        <div class="gcd-kpi-cell" title="95% 防极非兜底"><span class="gcd-kpi-label">P95 防非</span><span class="gcd-kpi-val">${dist.p95}石</span></div>
      </div>
      ${invBannerHtml}
      <div class="gcd-chart-wrap">
        <div class="gcd-chart-legend">
          <span><i class="leg-solid"></i>概率密度</span>
          <span><i class="leg-dash"></i>累计达成率 (0→100%)</span>
        </div>
        ${buildCostDistributionSvg(dist, invMods, `gcd-grad-${pieceKey}`)}
      </div>
      <div class="gcd-zones-grid">
        ${zonesHtml}
      </div>
      <div class="gcd-explain-box">
        <p>• ${stageExplain}</p>
        <p>• 曲线呈<strong>右偏长尾分布</strong>：约半数局在 <strong>P50（${dist.p50} 石）</strong>内完成，少数卡单槽长尾会把平均值拉高到 <strong>${activeExpMods} 石</strong>；屯够 <strong>P90（${dist.p90} 石）</strong>即可满足约 90% 场景，<strong>P95（${dist.p95} 石）</strong>为防极非上限。</p>
      </div>
      ${warnHtml}
    `;
  }

  function renderGearCard(pieceKey) {
    const card = document.getElementById(`gear-card-${pieceKey}`);
    if (!card) return;

    const slotsContainer = card.querySelector(".gear-slots-container");
    if (!slotsContainer) return;

    const gear = state.gearSet[pieceKey] || { lines: [] };
    const res = state.optimizationResult;
    const isRec = Boolean(res && res.status === "ready" && res.recommended_piece === pieceKey);
    const speedWarn = res && res.speed_endgame_warning;
    const isSpeedWarnActive = Boolean(speedWarn && speedWarn.active);
    const pieceBudget = res && res.piece_cost_budgets && res.piece_cost_budgets[pieceKey];
    card.classList.remove("speed-warn-highlight");

    const recLockMap = (res && res.piece_lock_maps && res.piece_lock_maps[pieceKey])
      || (isRec ? (res.recommended_lock_map || {}) : {});
    const recLockDetailsMap = {};
    if (isRec && Array.isArray(res.recommended_lock_details)) {
      res.recommended_lock_details.forEach(ld => {
        recLockDetailsMap[ld.slot] = ld;
      });
    }

    // 1. Update Card Header: Per-Piece Potential Score Badge (expanded only) + Rec Focus Pill
    const cardHead = card.querySelector(".gear-card-head");
    if (cardHead) {
      let headRight = cardHead.querySelector(".gear-head-right");
      if (!headRight) {
        const existingPill = cardHead.querySelector(".rec-focus-pill");
        headRight = document.createElement("div");
        headRight.className = "gear-head-right";
        const potSpan = document.createElement("span");
        potSpan.className = "piece-potential-badge grade-c";
        potSpan.innerText = "潜分 --";
        headRight.appendChild(potSpan);
        if (existingPill) headRight.appendChild(existingPill);
        cardHead.appendChild(headRight);
      }

      const pot = res && res.piece_potentials && res.piece_potentials[pieceKey];
      const potEl = headRight.querySelector(".piece-potential-badge");
      if (potEl) {
        if (pot) {
          potEl.className = `piece-potential-badge grade-${pot.grade_class}`;
          potEl.innerText = `潜分 ${pot.score} · ${pot.grade}`;
          const linesTip = (pot.slots || []).map(s => s.text).join("\n");
          const bonusTip = pot.rear_bonus > 0 ? `\n后置2+3黄金协同: +${pot.rear_bonus}分` : "";
          potEl.title = `${pot.piece_name}潜在分数拆解:\n${linesTip}${bonusTip}`;
        } else {
          potEl.className = "piece-potential-badge grade-c";
          potEl.innerText = "潜分 --";
          potEl.title = "";
        }
      }
    }

    // 2. Recommended Piece Info Strip (Targets + EV Lock Summary + One-Click Sync)
    let recStrip = card.querySelector(".gear-rec-strip");
    if (!recStrip) {
      recStrip = document.createElement("div");
      recStrip.className = "gear-rec-strip";
      card.insertBefore(recStrip, slotsContainer);
    }

    if (isRec) {
      const recTargets = res.recommended_targets || [];
      const chipsHtml = recTargets.map(td => {
        const info = _formatTargetChipText(td);
        const tip = td.is_unkept
          ? "当前位于非保留槽位，重随词条时将直接洗掉，不计入保留目标位"
          : (td.is_reduced_by_sum
            ? `全局总和垫高后，本件需 ${td.attr_short} ≥${Number(td.min_value).toFixed(2)}% (T${td.min_tier}+)`
            : `${td.attr_name}: 目标 T${td.min_tier}+`);
        return `<span class="rec-target-chip ${info.cls}" title="${tip}">${info.text}</span>`;
      }).join("");

      const lockDetailsList = res.recommended_lock_details || [];
      const recUnlocks = res.unlocks || [];
      let lockSummaryHtml = "推荐 0 锁直接洗 (1石/抽)";
      if (lockDetailsList.length > 0) {
        lockSummaryHtml = "推荐锁: " + lockDetailsList.map(ld => {
          const ic = ld.lock_type === "module"
            ? `<span class="rec-lock-ico mod">${UI_SVGS.moduleLock("ui-svg-xs")}</span>`
            : `<span class="rec-lock-ico key">${UI_SVGS.key("ui-svg-xs")}</span>`;
          return `<span class="rec-lock-item">#${ld.slot + 1}${ic}</span>`;
        }).join(" ");
      }
      if (recUnlocks.length > 0) {
        lockSummaryHtml += ` · 先解 ${recUnlocks.map(i => `#${i + 1}`).join(" ")}`;
      }
      const warnChip = isSpeedWarnActive
        ? `<span class="rec-speed-warn-tag" title="${speedWarn.reason || ''}">${UI_SVGS.warn("ui-svg-xs")} 速成慎用</span>`
        : "";

      recStrip.style.display = "";
      recStrip.innerHTML = `
        <div class="rec-strip-targets">
          <span class="rec-strip-label">目标:</span>
          ${chipsHtml || '<span class="rec-target-chip chip-missing">待配置目标</span>'}
          ${warnChip}
        </div>
        <div class="rec-strip-actions">
          <span class="rec-strip-lock-summary">${lockSummaryHtml}</span>
          <button type="button" class="btn-sync-rec-locks" data-piece="${pieceKey}" title="将右侧当前用户锁态一键同步对齐系统推荐方案（已达标的模块永久锁保留，需洗数值的未达标锁自动解除）">${UI_SVGS.sync("ui-svg-xs")} 同步至当前态</button>
        </div>
      `;
    } else {
      recStrip.style.display = "none";
      recStrip.innerHTML = "";
    }

    // 2.2 Non-recommended pieces target strip (visible in expanded all-view, hidden when collapsed)
    let allTargetsStrip = card.querySelector(".gear-all-targets-strip");
    if (!allTargetsStrip) {
      allTargetsStrip = document.createElement("div");
      allTargetsStrip.className = "gear-all-targets-strip";
      card.insertBefore(allTargetsStrip, slotsContainer);
    }
    const pieceTargetsList = (res && res.piece_targets_details && res.piece_targets_details[pieceKey]) || [];
    if (!isRec && res && res.status === "ready" && pieceTargetsList.length > 0) {
      const pChipsHtml = pieceTargetsList.map(td => {
        const info = _formatTargetChipText(td);
        const tip = td.is_unkept
          ? "当前位于非保留槽位，重随词条时将直接洗掉，不计入保留目标位"
          : (td.is_reduced_by_sum
            ? `全局总和垫高后，本件需 ${td.attr_short} ≥${Number(td.min_value).toFixed(2)}% (T${td.min_tier}+)`
            : `${td.attr_name}: 目标 T${td.min_tier}+`);
        return `<span class="rec-target-chip ${info.cls}" title="${tip}">${info.text}</span>`;
      }).join("");
      allTargetsStrip.style.display = "";
      allTargetsStrip.innerHTML = `
        <span class="all-targets-label">目标:</span>
        <div class="all-targets-chips">${pChipsHtml}</div>
      `;
    } else {
      allTargetsStrip.style.display = "none";
      allTargetsStrip.innerHTML = "";
    }

    // 3. Render Expanded Slots (with Drop Chances, Left Rec Badges, Right 3-State User Lock Button, & Deduped Selects)
    const slotChances = ["100%", "50%", "30%"];
    const pieceAct = (res && res.piece_actions && res.piece_actions[pieceKey]) || (res ? res.action_type : "");
    slotsContainer.innerHTML = [0, 1, 2].map(slotIdx => {
      const line = gear.lines[slotIdx] || { attribute: null, tier: 11, value: 0, lock_type: "none" };
      const ltype = (line.lock_type === "locked" ? "key" : line.lock_type) || "none";
      const otherAttrs = new Set(
        [0, 1, 2]
          .filter(i => i !== slotIdx && gear.lines[i] && gear.lines[i].attribute)
          .map(i => gear.lines[i].attribute)
      );

      let attrOptions = `<option value="">-- 空词条 --</option>`;
      for (const [attrKey, attrName] of Object.entries(state.attributes)) {
        const usedElsewhere = otherAttrs.has(attrKey) && line.attribute !== attrKey;
        const label = usedElsewhere ? `${attrName} (本件已选)` : attrName;
        attrOptions += `<option value="${attrKey}" ${line.attribute === attrKey ? 'selected' : ''} ${usedElsewhere ? 'disabled' : ''}>${label}</option>`;
      }

      let tierOptions = "";
      for (let t = 15; t >= 1; t--) {
        let valStr = "";
        if (line.attribute && state.tierValues[line.attribute]) {
          const v = state.tierValues[line.attribute][t - 1];
          if (v !== undefined) valStr = ` (${v}%)`;
        }
        let tag = `T${t}`;
        let optClass = "";
        if (t === 15) {
          tag = `T15 极值`;
          optClass = "opt-tier-15";
        } else if (t >= 12) {
          tag = `T${t} 蓝字`;
          optClass = "opt-tier-blue";
        }
        tierOptions += `<option value="${t}" class="${optClass}" ${line.tier === t ? 'selected' : ''}>${tag}${valStr}</option>`;
      }

      let tierStyleClass = "";
      if (line.tier === 15) tierStyleClass = "tier-t15";
      else if (line.tier >= 12) tierStyleClass = "tier-blue";

      const isUnmetKeeperSlot = Boolean(
        line.attribute && pieceTargetsList.some(td => td.attr === line.attribute && td.status === "upgrade" && !td.is_unkept)
      );

      const defaultPosColHtml = `<div class="slot-pos-col"><span class="slot-index slot-${slotIdx + 1}">#${slotIdx + 1}</span><span class="slot-chance-tag">${slotChances[slotIdx]}</span></div>`;
      let posColHtml = defaultPosColHtml;
      let slotRowExtraClass = "";
      if (res && res.status === "ready") {
        const rType = recLockMap[String(slotIdx)];
        const ld = recLockDetailsMap[slotIdx];
        const reasonTip = ld && ld.reason ? ld.reason : (pieceAct === "change_effects" ? "保留该目标词条继续洗出剩余槽位" : "已达标目标词条建议锁定");
        const slotHint = `#${slotIdx + 1} (${slotChances[slotIdx]})`;
        if (rType === "module") {
          slotRowExtraClass = "slot-rec-mod";
          posColHtml = `<div class="slot-pos-col is-badge-slot"><span class="slot-rec-badge rec-mod" title="${slotHint} 系统推荐模块永久锁: ${reasonTip}">${UI_SVGS.moduleLock("ui-svg-xs")}<span>荐·模块锁</span></span></div>`;
        } else if (rType === "key") {
          slotRowExtraClass = "slot-rec-key";
          posColHtml = `<div class="slot-pos-col is-badge-slot"><span class="slot-rec-badge rec-key" title="${slotHint} 系统推荐钥匙临时锁: ${reasonTip}">${UI_SVGS.key("ui-svg-xs")}<span>荐·钥匙锁</span></span></div>`;
        } else if (isRec && ltype === "module" && (res.unlocks || []).includes(slotIdx)) {
          posColHtml = `<div class="slot-pos-col is-badge-slot"><span class="slot-rec-badge rec-unlock" title="${slotHint} 该词条尚未达标，需先解除模块永久锁才能洗数值">${UI_SVGS.unlock("ui-svg-xs")}<span>解·模块锁</span></span></div>`;
        } else if (isRec && ltype === "key") {
          posColHtml = `<div class="slot-pos-col is-badge-slot"><span class="slot-rec-badge rec-unlock" title="${slotHint} 系统建议解锁此栏位">${UI_SVGS.unlock("ui-svg-xs")}<span>解·钥匙锁</span></span></div>`;
        } else if (pieceAct === "reset_attributes" && isUnmetKeeperSlot) {
          posColHtml = `<div class="slot-pos-col is-badge-slot is-upgrade-slot"><span class="slot-index slot-${slotIdx + 1}">#${slotIdx + 1}</span><span class="slot-rec-badge rec-upgrade" title="${slotHint} 保留词条但数值未达标，重设数值以提阶">提值</span></div>`;
        }
      }

      let lockBtnClass = "unlocked";
      let lockIcon = UI_SVGS.unlock("ui-svg");
      let lockTitle = "当前未锁（点击依次切换: 未锁 → 钥匙锁 → 模块永久锁）";
      if (ltype === "key") {
        lockBtnClass = "locked-key";
        lockIcon = UI_SVGS.key("ui-svg");
        lockTitle = "当前实际锁态: 钥匙临时锁（点击切换为模块永久锁）";
      } else if (ltype === "module") {
        lockBtnClass = "locked-module";
        lockIcon = UI_SVGS.moduleLock("ui-svg");
        lockTitle = "当前实际锁态: 模块永久锁（点击解锁）";
      }

      return `
        <div class="slot-row ${slotRowExtraClass}" data-piece="${pieceKey}" data-slot="${slotIdx}">
          ${posColHtml}
          <select class="slot-select slot-attr-select">
            ${attrOptions}
          </select>
          <select class="slot-select slot-tier-select ${tierStyleClass}" ${!line.attribute ? 'disabled style="opacity:0.4;"' : ''}>
            ${tierOptions}
          </select>
          <button type="button" class="btn-lock ${lockBtnClass}" title="${lockTitle}">
            ${lockIcon}
          </button>
        </div>
      `;
    }).join("");

    // 3.2 Compact 1-Line Card Budget Footer (placed BELOW slotsContainer; hidden in single-tab mode & collapsed mode)
    let costStrip = card.querySelector(".gear-cost-strip");
    if (!costStrip) {
      costStrip = document.createElement("div");
      costStrip.className = "gear-cost-strip";
      slotsContainer.after(costStrip);
    } else if (costStrip.previousElementSibling !== slotsContainer) {
      slotsContainer.after(costStrip);
    }
    costStrip.classList.remove("speed-warn-tint");

    if (!res || res.status === "no_targets" || !pieceBudget || pieceBudget.status === "no_targets") {
      costStrip.classList.remove("is-satisfied");
      costStrip.classList.add("is-muted");
      costStrip.title = "本件暂无分配到的待洗目标词条";
      costStrip.innerHTML = `<div class="cost-strip-single-line is-muted">${UI_SVGS.gem("ui-svg-xs")}<span class="cs-text">本件暂无待洗目标</span></div>`;
    } else if (res.status === "completed" || pieceBudget.status === "satisfied") {
      costStrip.classList.remove("is-muted");
      costStrip.classList.add("is-satisfied");
      costStrip.title = "该件分配目标已全部达标，无需继续消耗模组";
      costStrip.innerHTML = `<div class="cost-strip-single-line is-done"><span class="cs-text">✓ 已毕业 · 期望 0 石</span></div>`;
    } else {
      costStrip.classList.remove("is-muted", "is-satisfied");
      const st = pieceBudget.short_term || {};
      const gr = pieceBudget.graduation || {};
      const ns = pieceBudget.next_step || {};
      const gradHtml = gr.same_as_short_term
        ? `<span class="cs-same">仅余最后1项</span>`
        : `<span>毕业 <strong>~${gr.expected_modules}</strong><small>(P90 ≤${gr.p90_modules})</small></span>`;

      costStrip.title = [
        `短期 (${st.label}): P50中位 ${st.p50_modules}石 | 期望 ${st.expected_modules}石 | 90% ≤${st.p90_modules}石 | 95% ≤${st.p95_modules}石` + (st.expected_keys > 0 ? ` (钥匙≈${st.expected_keys})` : ""),
        `毕业 (${gr.label}): P50中位 ${gr.p50_modules}石 | 期望 ${gr.expected_modules}石 | 90% ≤${gr.p90_modules}石 | 95% ≤${gr.p95_modules}石` + (gr.expected_keys > 0 ? ` (钥匙≈${gr.expected_keys})` : ""),
        `单步下1命中: 期望 ${ns.expected_modules ?? 0}石 (90% ≤${ns.p90_modules ?? 0}石)`
      ].join("\n");

      costStrip.innerHTML = `
        <div class="cost-strip-single-line">
          ${UI_SVGS.gem("ui-svg-xs")}
          <span class="cs-item">短期 <strong>~${st.expected_modules}</strong><small>(P90 ≤${st.p90_modules})</small></span>
          <span class="cs-sep">·</span>
          <span class="cs-item">${gradHtml}</span>
          <span class="cs-unit">石</span>
        </div>
      `;
    }

    // 3.5. Single-Piece Expanded Distribution Curve & Detailed Budget Panel (Single-Tab Only)
    renderSinglePieceCostDetail(card, pieceKey, pieceBudget, res);

    // 3.8. Collapsed Highlighted Pending Strip (shown ONLY on .recommended-focus when collapsed)
    const compactContainer = card.querySelector(".gear-slots-compact");
    let collapsedPending = card.querySelector(".gear-collapsed-pending");
    if (!collapsedPending) {
      collapsedPending = document.createElement("div");
      collapsedPending.className = "gear-collapsed-pending";
      card.insertBefore(collapsedPending, compactContainer || null);
    }
    if (isRec && res && res.status === "ready") {
      const collapsedTargets = res.recommended_targets || [];
      if (collapsedTargets.length > 0) {
        const collapsedChipsHtml = collapsedTargets.map(td => {
          const info = _formatTargetChipText(td);
          const tip = td.is_unkept
            ? "当前位于非保留槽位，重随词条时将直接洗掉，不计入保留目标位"
            : (td.is_reduced_by_sum
              ? `全局总和已由其他部位垫高，本件需 ${td.attr_short} ≥${Number(td.min_value).toFixed(2)}% (T${td.min_tier}+)`
              : `${td.attr_name}: 目标 T${td.min_tier}+`);
          return `<span class="rec-target-chip ${info.cls}" title="${tip}">${info.text}</span>`;
        }).join("");
        collapsedPending.innerHTML = `<span class="cp-label">目标:</span><div class="cp-chips">${collapsedChipsHtml}</div>`;
      } else {
        collapsedPending.innerHTML = "";
      }
    } else {
      collapsedPending.innerHTML = "";
    }

    // 4. Compact Collapsed View (strictly NO drop chances or potential score)
    if (compactContainer) {
      compactContainer.innerHTML = [0, 1, 2].map(slotIdx => {
        const line = gear.lines[slotIdx] || { attribute: null, tier: 11, value: 0, lock_type: "none" };
        const ltype = (line.lock_type === "locked" ? "key" : line.lock_type) || "none";
        if (!line.attribute) {
          return `
            <div class="compact-slot-badge">
              <span class="badge-attr" style="color:var(--text-muted); opacity:0.5;">#${slotIdx + 1} — 空 —</span>
            </div>
          `;
        }
        const shortName = state.attributeShort[line.attribute] || state.attributes[line.attribute] || line.attribute;
        const tdMatch = pieceTargetsList.find(td => td.attr === line.attribute);
        const isTarget = tdMatch ? !tdMatch.is_unkept : Boolean(state.targetCounts[line.attribute]);
        const needsUpgradeDot = Boolean(tdMatch && tdMatch.status === "upgrade" && !tdMatch.is_unkept);
        const valStr = line.value ? `${line.value.toFixed(2)}%` : `T${line.tier}`;
        let tierValClass = "";
        if (line.tier === 15) tierValClass = "val-tier-15";
        else if (line.tier >= 12) tierValClass = "val-tier-blue";
        const lockSpan = ltype === "module"
          ? `<span class="badge-lock mod">${UI_SVGS.moduleLock("ui-svg-xs")}</span>`
          : (ltype === "key" ? `<span class="badge-lock key">${UI_SVGS.key("ui-svg-xs")}</span>` : "");
        const upgradeDot = needsUpgradeDot ? '<span class="compact-upgrade-dot" title="数值待升阶"></span>' : '';
        return `
          <div class="compact-slot-badge ${isTarget ? 'has-target' : ''}">
            <span class="badge-attr">#${slotIdx + 1} ${shortName}</span>
            <span class="badge-val ${tierValClass}">${valStr} (T${line.tier})</span>
            ${upgradeDot}
            ${lockSpan}
          </div>
        `;
      }).join("");
    }
  }

  function onSlotAttributeChange(pieceKey, slotIdx, newAttr) {
    const gear = state.gearSet[pieceKey];
    if (!gear || !gear.lines[slotIdx]) return;

    gear.lines[slotIdx].attribute = newAttr ? newAttr : null;
    if (!newAttr) {
      gear.lines[slotIdx].lock_type = "none";
      gear.lines[slotIdx].is_locked = false;
      gear.lines[slotIdx].value = 0;
    } else {
      const curT = gear.lines[slotIdx].tier || 11;
      if (state.tierValues[newAttr]) {
        gear.lines[slotIdx].value = state.tierValues[newAttr][curT - 1] || 0;
      }
    }

    renderGearCard(pieceKey);
    triggerOptimize();
    saveCurrentCharacterData();
  }

  function onSlotTierChange(pieceKey, slotIdx, tierVal) {
    const gear = state.gearSet[pieceKey];
    if (!gear || !gear.lines[slotIdx]) return;

    const t = parseInt(tierVal, 10) || 11;
    gear.lines[slotIdx].tier = t;
    const attr = gear.lines[slotIdx].attribute;
    if (attr && state.tierValues[attr]) {
      gear.lines[slotIdx].value = state.tierValues[attr][t - 1] || 0;
    }

    renderGearCard(pieceKey);
    triggerOptimize();
    saveCurrentCharacterData();
  }

  function toggleSlotLock(pieceKey, slotIdx) {
    const gear = state.gearSet[pieceKey];
    if (!gear || !gear.lines[slotIdx]) return;

    const line = gear.lines[slotIdx];
    if (!line.attribute) {
      showToast("⚠️ 该栏位为空，无法锁定！");
      return;
    }

    const currentLock = (line.lock_type === "locked" ? "key" : line.lock_type) || "none";
    if (currentLock === "none") {
      const lockedCount = gear.lines.filter(l => l.lock_type && l.lock_type !== "none").length;
      if (lockedCount >= 2) {
        showToast("⚠️ 单件装备最多只能锁定 2 个栏位！");
        return;
      }
      line.lock_type = "key";
      line.is_locked = true;
      showToast(`🔑 第 #${slotIdx + 1} 栏标为：钥匙临时锁`);
    } else if (currentLock === "key") {
      line.lock_type = "module";
      line.is_locked = true;
      showToast(`🔷 第 #${slotIdx + 1} 栏标为：模块永久锁`);
    } else {
      line.lock_type = "none";
      line.is_locked = false;
      showToast(`🔓 已解锁第 #${slotIdx + 1} 栏`);
    }

    renderGearCard(pieceKey);
    triggerOptimize();
    saveCurrentCharacterData();
  }

  function applyRecommendedLocks(targetPieceOpt = null) {
    if (!state.optimizationResult) return;
    const res = state.optimizationResult;
    const piece = targetPieceOpt || res.recommended_piece;
    if (!piece || !state.gearSet[piece]) return;

    const gear = state.gearSet[piece];
    const recMap = res.recommended_lock_map || {};
    const recLocks = res.locks || [];
    const recUnlockSet = new Set(res.unlocks || []);

    gear.lines.forEach((line, idx) => {
      // Preserve existing permanent module lock UNLESS explicitly marked for unlock (e.g. unmet line in reset_attributes)
      if (line.lock_type === "module" && !recUnlockSet.has(idx)) {
        line.is_locked = true;
        return;
      }
      const targetLock = recMap[String(idx)] || (recLocks.includes(idx) ? (state.lockMode === "module" ? "module" : "key") : null);
      if (targetLock && line.attribute) {
        line.lock_type = targetLock;
        line.is_locked = true;
      } else {
        line.lock_type = "none";
        line.is_locked = false;
      }
    });

    renderGearCard(piece);
    triggerOptimize();
    saveCurrentCharacterData();
    showToast(`⚡ 已将【${state.pieceNames[piece]}】锁态同步对齐系统推荐方案！`);
  }

  function highlightRecommendedPiece() {
    const res = state.optimizationResult;
    const recPiece = res && res.status === "ready"
      ? res.recommended_piece
      : null;
    const recAction = res && res.status === "ready"
      ? res.action_type
      : null;
    const isResetRec = recAction === "reset_attributes";

    // Update #gear-tabs cyan glowing indicator dot
    const tabBtns = document.querySelectorAll("#gear-tabs .tab-btn[data-tab]");
    tabBtns.forEach(btn => {
      const tabKey = btn.dataset.tab;
      const existingDot = btn.querySelector(".tab-rec-dot");
      if (existingDot) existingDot.remove();
      btn.classList.toggle("is-rec-tab", tabKey === recPiece);
      if (tabKey && tabKey !== "all" && tabKey === recPiece) {
        const dot = document.createElement("span");
        dot.className = "tab-rec-dot";
        dot.title = isResetRec ? "当前算法推荐优先洗数值该部位" : "当前算法推荐优先洗词条该部位";
        btn.appendChild(dot);
      }
    });

    state.pieces.forEach(p => {
      const card = document.getElementById(`gear-card-${p}`);
      if (!card) return;

      const isRec = recPiece === p;
      card.classList.toggle("recommended-focus", !!isRec);

      const pill = card.querySelector(".rec-focus-pill");
      if (pill) {
        if (isRec) {
          pill.style.display = "inline-flex";
          pill.classList.toggle("is-reset-values", isResetRec);
          pill.innerHTML = `<span class="rec-dot-inline"></span> ${isResetRec ? "推荐洗数值" : "推荐洗词条"}`;
        } else {
          pill.style.display = "none";
          pill.classList.remove("is-reset-values");
        }
      }
    });
  }

  // =========================================================================
  // Target Presets & Custom Builder
  // =========================================================================
  function renderTemplates() {
    const container = document.getElementById("template-pills-container");
    if (!container) return;

    container.innerHTML = state.templates.map(tpl => {
      const isSel = tpl.id === state.activeTemplateId;
      return `
        <button type="button" class="template-pill ${isSel ? 'active' : ''}" data-tpl-id="${tpl.id}" title="${tpl.desc}">
          ${tpl.name}
        </button>
      `;
    }).join("");
  }

  function applyTemplate(tplId) {
    const tpl = state.templates.find(t => t.id === tplId);
    if (!tpl) return;

    state.activeTemplateId = tplId;
    state.targetCounts = {};
    let sumT = 0;
    for (const [k, v] of Object.entries(tpl.targets)) {
      const allow = Math.min(v, Math.max(0, 12 - sumT));
      if (allow > 0) {
        state.targetCounts[k] = allow;
        sumT += allow;
      }
    }
    state.minTiers = JSON.parse(JSON.stringify(tpl.min_tiers || {}));

    renderTemplates();
    renderCustomTargetsList();
    triggerOptimize();
    saveCurrentCharacterData();
    showToast(`🎯 已应用预设目标【${tpl.name}】！`);
  }

  function updatePrimaryTargetsQuotaBadge() {
    const badge = document.getElementById("primary-targets-quota-badge");
    if (!badge) return;
    const totalPrimary = Object.values(state.targetCounts).reduce((a, b) => a + b, 0);
    badge.innerText = `主词条: ${totalPrimary}/12`;
    if (totalPrimary >= 12) {
      badge.className = "badge-quota quota-full";
      badge.title = "已达到4件装备12槽位物理上限";
    } else {
      badge.className = "badge-quota quota-normal";
      badge.title = `还可以配置 ${12 - totalPrimary} 条主词条或启用副词条补足`;
    }
  }

  function renderSecondaryTargetsUI(optRes = null) {
    const container = document.getElementById("secondary-targets-container");
    const pillsContainer = document.getElementById("secondary-pills-container");
    const quotaBadge = document.getElementById("secondary-quota-badge");
    if (!container || !pillsContainer) return;

    const totalPrimary = Object.values(state.targetCounts).reduce((a, b) => a + b, 0);
    const remainingSlots = Math.max(0, 12 - totalPrimary);

    if (totalPrimary >= 12) {
      if (quotaBadge) {
        quotaBadge.innerText = "已满 12 主词条 (无需副词条)";
        quotaBadge.style.color = "var(--text-muted)";
        quotaBadge.title = "";
      }
      pillsContainer.innerHTML = `<span style="font-size:11px; color:var(--text-muted); line-height:1.5;">主词条已达 12 槽物理上限，算法将全力冲刺主词条。</span>`;
      return;
    }

    if (quotaBadge) {
      const gStats = optRes && optRes.global_stats;
      const secTierMin = (gStats && gStats.secondary_min_tier) || state.secondaryMinTier || 11;
      let present = 0;
      let met = 0;
      let secItems = [];

      if (gStats && typeof gStats.present_secondary_count === "number") {
        present = gStats.present_secondary_count;
        met = gStats.total_secondary_count || 0;
        secItems = gStats.secondary_items || [];
      } else {
        const activeSecSet = new Set(state.secondaryAttrs.filter(a => !(a in state.targetCounts)));
        if (activeSecSet.size > 0) {
          state.pieces.forEach(p => {
            const lines = (state.gearSet[p] && state.gearSet[p].lines) || [];
            lines.forEach((line, sIdx) => {
              if (line.attribute && activeSecSet.has(line.attribute)) {
                present += 1;
                const isMet = (line.tier || 1) >= secTierMin;
                if (isMet) met += 1;
                secItems.push({
                  piece: p,
                  piece_name: state.pieceNames[p] || p,
                  slot: sIdx + 1,
                  attr_short: state.attributeShort[line.attribute] || state.attributes[line.attribute] || line.attribute,
                  tier: line.tier || 1,
                  met: isMet
                });
              }
            });
          });
        }
      }

      const unfilled = Math.max(0, remainingSlots - present);
      const activePool = state.secondaryAttrs.filter(a => !(a in state.targetCounts));

      if (activePool.length === 0) {
        quotaBadge.innerText = `可配 ${remainingSlots} 槽 (未选副词条)`;
        quotaBadge.style.color = "var(--text-muted)";
      } else if (met >= remainingSlots) {
        quotaBadge.innerText = `✓ 已补满 ${remainingSlots}/${remainingSlots} 槽 (≥T${secTierMin})`;
        quotaBadge.style.color = "var(--accent-green)";
      } else if (unfilled === 0) {
        quotaBadge.innerText = `已有 ${Math.min(present, remainingSlots)}/${remainingSlots} 槽 (待升至 T${secTierMin}+)`;
        quotaBadge.style.color = "var(--accent-gold)";
      } else if (present > 0) {
        quotaBadge.innerText = `已有 ${present}/${remainingSlots} 槽 (${met}达标) · 尚缺 ${unfilled} 槽`;
        quotaBadge.style.color = "var(--accent-cyan)";
      } else {
        quotaBadge.innerText = `尚缺 ${unfilled}/${remainingSlots} 槽待洗`;
        quotaBadge.style.color = "var(--accent-primary)";
      }

      quotaBadge.title = secItems.length > 0
        ? "已识别副词条:\n" + secItems.map(it => `${it.piece_name} #${it.slot} ${it.attr_short} T${it.tier}${it.met ? ' ✓达标' : ` (低于门槛 T${secTierMin}+)`}`).join("\n")
        : `主词条外共有 ${remainingSlots} 槽空余，尚未洗出已选副词条`;
    }

    const candidates = (window.NIKKE_CORE && window.NIKKE_CORE.SECONDARY_CANDIDATE_ATTRIBUTES) || [
      "crit_damage", "crit_rate", "charge_damage", "charge_speed", "hit_rate", "def"
    ];

    const filteredCandidates = candidates.filter(attr => !(attr in state.targetCounts));
    if (filteredCandidates.length === 0) {
      pillsContainer.innerHTML = `<span style="font-size:11px; color:var(--text-muted);">所有候选副词条均已被选为主词条。</span>`;
      return;
    }

    pillsContainer.innerHTML = filteredCandidates.map(attr => {
      const isActive = state.secondaryAttrs.includes(attr);
      const name = state.attributes[attr] || attr;
      return `
        <button type="button" class="sec-pill ${isActive ? 'active' : ''}" data-attr="${attr}" title="${isActive ? '点击取消此副词条' : '点击启用此副词条'}">
          ${isActive ? '✓ ' : '+ '}${name}
        </button>
      `;
    }).join("");
  }

  function toggleSecondaryAttr(attr) {
    if (state.secondaryAttrs.includes(attr)) {
      state.secondaryAttrs = state.secondaryAttrs.filter(a => a !== attr);
      showToast(`已取消副词条【${state.attributes[attr] || attr}】`);
    } else {
      state.secondaryAttrs.push(attr);
      showToast(`已启用副词条【${state.attributes[attr] || attr}】`);
    }
    renderSecondaryTargetsUI();
    triggerOptimize();
    saveCurrentCharacterData();
    StorageManager.save();
  }

  function onSecondaryMinTierChange(tierVal) {
    state.secondaryMinTier = Math.max(1, Math.min(15, parseInt(tierVal, 10) || 11));
    renderSecondaryTargetsUI();
    triggerOptimize();
    saveCurrentCharacterData();
    StorageManager.save();
    showToast(`✨ 副词条最低达标门槛已设为 T${state.secondaryMinTier}+`);
  }

  function renderCustomTargetsList() {
    updatePrimaryTargetsQuotaBadge();
    renderSecondaryTargetsUI();

    const container = document.getElementById("custom-targets-container");
    if (!container) return;

    const entries = Object.entries(state.targetCounts);
    if (entries.length === 0) {
      container.innerHTML = `<div style="font-size:11px; color:var(--text-muted); text-align:center; padding:8px 0;">当前未设置目标，请选择上方预设或点击添加属性。</div>`;
      return;
    }

    container.innerHTML = entries.map(([attrKey, count]) => {
      const minTier = state.minTiers[attrKey] || 11;

      let attrOptions = "";
      for (const [k, name] of Object.entries(state.attributes)) {
        attrOptions += `<option value="${k}" ${k === attrKey ? 'selected' : ''}>${name}</option>`;
      }

      let tierOptions = "";
      for (let t = 15; t >= 1; t--) {
        const singleVal = (state.tierValues[attrKey] && state.tierValues[attrKey][t - 1]) || 0;
        const sumVal = (singleVal * count).toFixed(2);
        let tag = `T${t}`;
        let optClass = "";
        if (t === 15) {
          tag = `T15 极值`;
          optClass = "opt-tier-15";
        } else if (t >= 12) {
          tag = `T${t} 蓝字`;
          optClass = "opt-tier-blue";
        }
        const displayLabel = `${tag} | ${sumVal}%`;
        tierOptions += `<option value="${t}" class="${optClass}" ${t === minTier ? 'selected' : ''} title="单条 T${t}: ${singleVal}% (总和目标: ${sumVal}%)">${displayLabel}</option>`;
      }

      let curTierClass = "";
      if (minTier === 15) curTierClass = "tier-t15";
      else if (minTier >= 12) curTierClass = "tier-blue";

      return `
        <div class="custom-target-row" data-attr="${attrKey}">
          <select class="target-select target-attr-select">
            ${attrOptions}
          </select>
          <select class="target-select target-count-select">
            <option value="1" ${count === 1 ? 'selected' : ''}>*1</option>
            <option value="2" ${count === 2 ? 'selected' : ''}>*2</option>
            <option value="3" ${count === 3 ? 'selected' : ''}>*3</option>
            <option value="4" ${count === 4 ? 'selected' : ''}>*4</option>
          </select>
          <span class="target-gte-symbol">≥</span>
          <select class="target-select target-tier-select ${curTierClass}">
            ${tierOptions}
          </select>
          <button type="button" class="btn-del-target" title="移除此属性目标">✕</button>
        </div>
      `;
    }).join("");
  }

  function onCustomTargetAttrChange(oldAttr, newAttr) {
    if (oldAttr === newAttr) return;
    const cnt = state.targetCounts[oldAttr] || 4;
    const tier = state.minTiers[oldAttr] || 11;

    delete state.targetCounts[oldAttr];
    delete state.minTiers[oldAttr];

    state.targetCounts[newAttr] = cnt;
    state.minTiers[newAttr] = tier;
    state.activeTemplateId = "custom";

    renderTemplates();
    renderCustomTargetsList();
    triggerOptimize();
    saveCurrentCharacterData();
  }

  function onCustomTargetCountChange(attrKey, countVal) {
    const desired = parseInt(countVal, 10) || 1;
    let otherTotal = 0;
    for (const [k, v] of Object.entries(state.targetCounts)) {
      if (k !== attrKey) otherTotal += v;
    }

    if (otherTotal + desired > 12) {
      const clamped = Math.max(1, 12 - otherTotal);
      state.targetCounts[attrKey] = clamped;
      showToast(`⚠️ 主词条总数上限为 12 条，已自动调整为 *${clamped}！`);
    } else {
      state.targetCounts[attrKey] = desired;
    }

    state.activeTemplateId = "custom";
    renderTemplates();
    renderCustomTargetsList();
    triggerOptimize();
    saveCurrentCharacterData();
  }

  function onCustomTargetTierChange(attrKey, tierVal) {
    state.minTiers[attrKey] = parseInt(tierVal, 10) || 11;
    state.activeTemplateId = "custom";
    renderTemplates();
    renderCustomTargetsList();
    triggerOptimize();
    saveCurrentCharacterData();
  }

  function addNewCustomTargetRow() {
    const existing = Object.keys(state.targetCounts);
    const currentTotal = Object.values(state.targetCounts).reduce((a, b) => a + b, 0);
    if (currentTotal >= 12) {
      showToast("⚠️ 主词条总数已达 12 条物理上限，无法再添加！");
      return;
    }

    const unused = Object.keys(state.attributes).find(a => !existing.includes(a));
    if (!unused) {
      showToast("所有属性均已在目标列表中！");
      return;
    }

    const addCount = Math.min(4, Math.max(1, 12 - currentTotal));
    state.targetCounts[unused] = addCount;
    state.minTiers[unused] = 11;
    state.activeTemplateId = "custom";

    renderTemplates();
    renderCustomTargetsList();
    triggerOptimize();
    saveCurrentCharacterData();
  }

  function removeCustomTargetRow(attrKey) {
    delete state.targetCounts[attrKey];
    delete state.minTiers[attrKey];
    state.activeTemplateId = "custom";

    renderTemplates();
    renderCustomTargetsList();
    triggerOptimize();
    saveCurrentCharacterData();
  }

  // =========================================================================
  // Target Progress Summary (Unified from global_stats)
  // =========================================================================
  function renderTargetSummary(optRes = null) {
    const totalBadge = document.getElementById("progress-total-badge");
    const chipsContainer = document.getElementById("target-badges-container");
    if (!totalBadge || !chipsContainer) return;

    const gStats = optRes && optRes.global_stats;
    const targetSums = (gStats && gStats.target_sums) || {};
    const totalSums = (gStats && gStats.total_sums) || {};
    const currentCounts = (gStats && gStats.current_counts) || {};
    const satisfiedBySum = (gStats && gStats.satisfied_by_sum) || {};

    if (!gStats) {
      for (const [attr, cnt] of Object.entries(state.targetCounts)) {
        const minT = state.minTiers[attr] || 11;
        const tVal = (state.tierValues[attr] || [])[minT - 1] || 0.0;
        targetSums[attr] = Math.round(cnt * tVal * 100) / 100;
        totalSums[attr] = 0;
        currentCounts[attr] = 0;
      }
      state.pieces.forEach(p => {
        const gear = state.gearSet[p] || { lines: [] };
        gear.lines.forEach(line => {
          if (!line.attribute || !(line.attribute in state.targetCounts)) return;
          totalSums[line.attribute] = (totalSums[line.attribute] || 0) + (line.value || 0);
          const minT = state.minTiers[line.attribute] || 11;
          if (line.tier >= minT) {
            currentCounts[line.attribute] = (currentCounts[line.attribute] || 0) + 1;
          }
        });
      });
    }

    let satisfiedGoals = 0;
    const entries = Object.entries(state.targetCounts).filter(([, cnt]) => cnt > 0);
    const totalGoals = entries.length;

    let badgesHtml = entries.map(([attrKey, targetNum]) => {
      const currCnt = currentCounts[attrKey] || 0;
      const totalSum = totalSums[attrKey] || 0;
      const reqSum = targetSums[attrKey] || 0;
      const isDone = (attrKey in satisfiedBySum)
        ? Boolean(satisfiedBySum[attrKey])
        : (totalSum >= reqSum - 0.001);
      if (isDone) satisfiedGoals++;

      const attrName = state.attributes[attrKey] || attrKey;
      return `
        <div class="target-badge ${isDone ? 'badge-done' : ''}">
          <span class="badge-title">${attrName}</span>
          <span class="badge-ratio">${totalSum.toFixed(2)}% / ${reqSum.toFixed(2)}%</span>
          <span class="badge-sum">(${currCnt}/${targetNum}条)</span>
          ${isDone ? '<span class="badge-check">✓ 达标</span>' : ''}
        </div>
      `;
    }).join("");

    if (gStats && gStats.is_secondary_enabled) {
      const secCur = gStats.total_secondary_count || 0;
      const secCap = gStats.secondary_capacity || 0;
      const secPresent = typeof gStats.present_secondary_count === "number" ? gStats.present_secondary_count : secCur;
      const secDone = Boolean(gStats.secondary_satisfied);
      const minSecTier = gStats.secondary_min_tier || state.secondaryMinTier;
      const secItems = gStats.secondary_items || [];
      const secTitle = secItems.length > 0
        ? secItems.map(it => `${it.piece_name} #${it.slot} ${it.attr_short} T${it.tier}${it.met ? ' ✓' : ` (<T${minSecTier})`}`).join(" / ")
        : "尚未洗出已选副词条";

      let ratioText = `${secCur}/${secCap}条`;
      let sumText = `(≥T${minSecTier})`;
      let clsState = "";
      if (secDone) {
        clsState = "badge-done";
      } else if (secPresent > secCur) {
        clsState = "badge-partial";
        ratioText = `${secCur}/${secCap}达标`;
        sumText = `(已有${secPresent}条·待升T${minSecTier}+)`;
      }

      badgesHtml += `
        <div class="target-badge target-badge-sec ${clsState}" title="${secTitle}">
          <span class="badge-title">副词条池</span>
          <span class="badge-ratio">${ratioText}</span>
          <span class="badge-sum">${sumText}</span>
          ${secDone ? '<span class="badge-check">✓ 满配</span>' : ''}
        </div>
      `;
    }

    chipsContainer.innerHTML = badgesHtml;

    if (totalGoals === 0) {
      totalBadge.className = "progress-badge in-progress";
      totalBadge.innerText = "请先添加主目标词条";
    } else {
      const isAllDone = gStats ? Boolean(gStats.is_all_satisfied) : (satisfiedGoals >= totalGoals);
      totalBadge.className = `progress-badge ${isAllDone ? 'completed' : 'in-progress'}`;
      totalBadge.innerText = isAllDone
        ? `总体已全部达成 (${satisfiedGoals}/${totalGoals}项)`
        : `主词条达标: ${satisfiedGoals} / ${totalGoals} 项 (综合数值)`;
    }
  }

  // =========================================================================
  // Optimization Algorithm & Decision Rendering
  // =========================================================================
  function triggerOptimize() {
    if (!window.NIKKE_CORE || !window.NIKKE_CORE.OverloadOptimizer) {
      renderTargetSummary(null);
      renderSecondaryTargetsUI(null);
      console.warn("NIKKE_CORE not available yet");
      return;
    }

    try {
      const optimizer = new window.NIKKE_CORE.OverloadOptimizer(state.gearSet, {
        target_counts: state.targetCounts,
        min_tiers: state.minTiers,
        lock_mode: state.lockMode,
        strategy_mode: state.strategyMode,
        secondary_attrs: state.secondaryAttrs,
        secondary_min_tier: state.secondaryMinTier,
        inventory: state.inventory
      });

      const res = optimizer.compute_next_best_action();
      state.optimizationResult = res;

      renderTargetSummary(res);
      renderSecondaryTargetsUI(res);
      renderRouteSpeedWarning(res);
      renderGearCards();
      renderRecommendation(res);
    } catch (e) {
      console.error("Optimization failed:", e);
      renderTargetSummary(null);
      renderSecondaryTargetsUI(null);
      renderRouteSpeedWarning(null);
    }
  }

  function _areLocksSyncedWithRec(res) {
    if (!res || !res.recommended_piece || !state.gearSet[res.recommended_piece]) return true;
    const gear = state.gearSet[res.recommended_piece];
    const recMap = res.recommended_lock_map || {};
    for (let idx = 0; idx < 3; idx++) {
      const curLock = (gear.lines[idx] && gear.lines[idx].lock_type === "locked" ? "key" : (gear.lines[idx] && gear.lines[idx].lock_type)) || "none";
      const recLock = recMap[String(idx)] || "none";
      if (curLock !== recLock) return false;
    }
    return true;
  }

  function renderRecommendation(res) {
    const panel = document.getElementById("master-recommendation-panel");
    if (!panel || !res) return;

    panel.classList.toggle("collapsed", !!state.collapseStates.decision);

    if (res.status === "no_targets") {
      panel.innerHTML = `
        <div class="decision-card">
          <div class="decision-header-row">
            <div class="decision-heading">
              <div class="decision-heading-left">
                <span class="icon">${UI_SVGS.gem("ui-svg-sm")}</span>
                <span class="title">等待设定洗练目标</span>
              </div>
            </div>
          </div>
          <div class="rationale-box" style="border-color: rgba(56, 189, 248, 0.28); background: rgba(56, 189, 248, 0.06);">
            <p style="color: #7dd3fc;">${res.rationale}</p>
          </div>
        </div>
      `;
      return;
    }

    if (res.status === "completed") {
      panel.innerHTML = `
        <div class="decision-card">
          <div class="decision-header-row">
            <div class="decision-heading">
              <div class="decision-heading-left">
                <span class="icon" style="color: var(--accent-green);">✓</span>
                <span class="title">目标组合已全部达成！</span>
              </div>
            </div>
          </div>
          <div class="rationale-box" style="border-color: rgba(142, 192, 164, 0.35); background: rgba(142, 192, 164, 0.08);">
            <p style="color: var(--accent-green); font-weight: 600;">${res.rationale || "4件装备已完全满足您设定的目标词条与阶级要求，无需继续消耗资源！"}</p>
          </div>
        </div>
      `;
      return;
    }

    const pieceName = res.recommended_piece_name || "头部";
    const actionName = res.action_name || "变更效果";
    const locks = res.locks || [];
    const unlocks = res.unlocks || [];
    const lockDetails = res.recommended_lock_details || [];
    const costPerRoll = res.cost_per_roll || 1;
    const keyCostPerRoll = res.key_cost_per_roll || 0;
    const permFee = res.perm_module_lock_cost || 0;
    const expectedMods = res.expected_modules || 0;
    const expectedKeys = res.expected_keys || 0;
    const totalRemMods = res.total_remaining_modules !== undefined ? res.total_remaining_modules : expectedMods;
    const totalRemKeys = res.total_remaining_keys !== undefined ? res.total_remaining_keys : expectedKeys;

    const unlockChips = unlocks.map(u => `<span class="slot-rec-badge rec-unlock" title="该栏位尚未达标，需先解除锁定">解#${u + 1}</span>`).join(" ");
    let locksBadge = "0 锁直接洗 (1石/抽)";
    if (lockDetails.length > 0) {
      const lockChips = lockDetails.map(ld => {
        const isMod = ld.lock_type === "module";
        const cls = isMod ? "hl-lock-mod" : "hl-lock-key";
        const icon = isMod ? UI_SVGS.moduleLock("ui-svg-xs") : UI_SVGS.key("ui-svg-xs");
        return `<span class="${cls}" title="${ld.reason || ''}">#${ld.slot + 1}${icon}</span>`;
      }).join(" ");
      locksBadge = `${lockChips}${unlockChips ? ` ${unlockChips}` : ''} <button type="button" class="btn-apply-rec-locks" title="将右侧手标锁态对齐推荐方案">${UI_SVGS.sync("ui-svg-xs")} 同步</button>`;
    } else if (locks.length > 0) {
      locksBadge = `锁 #${locks.map(i => i + 1).join(", ")}${unlockChips ? ` ${unlockChips}` : ''} <button type="button" class="btn-apply-rec-locks" title="将右侧手标锁态对齐推荐方案">${UI_SVGS.sync("ui-svg-xs")} 同步</button>`;
    } else if (unlocks.length > 0) {
      locksBadge = `${unlockChips} <button type="button" class="btn-apply-rec-locks" title="将右侧手标锁态对齐推荐方案">${UI_SVGS.sync("ui-svg-xs")} 同步</button>`;
    }

    const recTargets = res.recommended_targets || [];
    const targetChipsHtml = recTargets.map(td => {
      const info = _formatTargetChipText(td);
      const tip = td.is_unkept
        ? "当前位于非保留槽位，重随词条时将直接洗掉，不计入保留目标位"
        : (td.is_reduced_by_sum
          ? `全局总和已由其他部位垫高，本件仅需 ${td.attr_short} ≥${td.min_value.toFixed(2)}% (T${td.min_tier}+) 即可达标`
          : `${td.attr_name}: 目标 T${td.min_tier}+ (${td.min_value.toFixed(2)}%)`);
      return `<span class="rec-target-chip ${info.cls}" title="${tip}">${info.text}</span>`;
    }).join("");
    const lockSynced = _areLocksSyncedWithRec(res);

    const treeHtml = (res.decision_tree || []).map(node => {
      let typeClass = "tree-pivot";
      if (node.type === "success") typeClass = "tree-success";
      else if (node.type === "retry") typeClass = "tree-retry";
      const tag = node.tag || (node.type === "success" ? "命中" : (node.type === "retry" ? "未中" : "分支"));

      return `
        <div class="tree-item ${typeClass}">
          <span class="tree-tag">${tag}</span>
          <span class="tree-cond">${node.condition}</span>
          <span class="tree-arrow">→</span>
          <span class="tree-action">${node.action}</span>
        </div>
      `;
    }).join("");

    const rationaleFormatted = (res.rationale || "")
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .split("\n\n")
      .map(p => `<p class="rationale-para">${p}</p>`)
      .join("");

    const currentMods = state.inventory.modules !== undefined ? state.inventory.modules : 50;
    const currentKeys = state.inventory.keys !== undefined ? state.inventory.keys : 200;
    const isGlobalScope = state.calcScope === "global";
    const scopeMods = isGlobalScope ? totalRemMods : expectedMods;
    const scopeKeys = isGlobalScope ? totalRemKeys : expectedKeys;
    const gStats = res.global_stats || {};
    const shapeK = isGlobalScope
      ? Math.max(2, Object.values(gStats.deficits || {}).reduce((a, b) => a + b, 0) || 2)
      : Math.max(1, recTargets.filter(t => t.status !== "satisfied").length || 1);

    const hasExactPieceCdf = !isGlobalScope && typeof res.piece_exact_cdf_prob === "number";
    let probMod = 1.0;
    let overallProb = 1.0;
    if (hasExactPieceCdf) {
      probMod = res.piece_exact_cdf_prob;
      overallProb = probMod;
      if (scopeKeys > 0 && window.NIKKE_CORE && window.NIKKE_CORE.compute_erlang_cdf) {
        const probKey = window.NIKKE_CORE.compute_erlang_cdf(currentKeys, scopeKeys, shapeK);
        overallProb = Math.min(probMod, probKey);
      }
    } else if (window.NIKKE_CORE && window.NIKKE_CORE.compute_erlang_cdf) {
      probMod = window.NIKKE_CORE.compute_erlang_cdf(currentMods, scopeMods, shapeK);
      overallProb = probMod;
      if (scopeKeys > 0) {
        const probKey = window.NIKKE_CORE.compute_erlang_cdf(currentKeys, scopeKeys, shapeK);
        overallProb = Math.min(probMod, probKey);
      }
    } else {
      const modRatio = scopeMods > 0 ? (currentMods / scopeMods) : 10.0;
      probMod = Math.max(0.01, Math.min(0.999, 1.0 - Math.exp(-modRatio * 1.15)));
      overallProb = probMod;
      if (scopeKeys > 0) {
        const keyRatio = currentKeys / scopeKeys;
        overallProb = Math.min(probMod, Math.max(0.01, Math.min(0.999, 1.0 - Math.exp(-keyRatio * 1.15))));
      }
    }
    const probPercent = (overallProb * 100).toFixed(1);
    const modDiff = currentMods - scopeMods;
    const keyDiff = currentKeys - scopeKeys;
    const cdfMethodLabel = hasExactPieceCdf ? "精确分布" : "Erlang";

    const isReset = res.action_type === "reset_attributes";
    const recSimLabel = isReset ? "按推荐洗数值" : "按推荐洗词条";
    const altSimLabel = isReset ? "改洗词条" : "改洗数值";
    const undoCount = state.rollHistory.length;
    const undoLabel = undoCount > 0 ? `撤回(${undoCount})` : "撤回";
    const hasSimStats = state.simStats && state.simStats.rolls > 0;
    const simPillText = hasSimStats
      ? `${state.simStats.rolls}抽 · ${state.simStats.modules}石/${state.simStats.keys}钥 ↺`
      : "";
    const lockModeLabel = state.lockMode === "smart"
      ? "EV智能混锁"
      : (state.lockMode === "module" ? "纯模块锁" : "纯钥匙锁");

    const recBudget = (res.piece_cost_budgets && res.recommended_piece && res.piece_cost_budgets[res.recommended_piece]) || null;
    const stBudget = recBudget && recBudget.short_term ? recBudget.short_term : null;
    const grBudget = recBudget && recBudget.graduation ? recBudget.graduation : null;
    const shortModsVal = stBudget ? stBudget.expected_modules : (res.short_term_modules || 0);
    const shortP90Val = stBudget ? stBudget.p90_modules : (res.short_term_p90_modules || 0);
    const shortP95Val = stBudget ? stBudget.p95_modules : (res.short_term_p95_modules || 0);
    const gradP90Val = grBudget ? grBudget.p90_modules : (res.graduation_p90_modules || 0);
    const gradP95Val = grBudget ? grBudget.p95_modules : (res.graduation_p95_modules || 0);
    const shortKindLabel = stBudget ? stBudget.label : (isReset ? "下1条达标" : "词条成型");
    const speedWarn = res.speed_endgame_warning;
    const isSpeedWarn = Boolean(speedWarn && speedWarn.active);

    panel.innerHTML = `
      <div class="decision-card">
        <div class="decision-header-row" title="点击折叠/展开决策详情">
          <div class="decision-heading">
            <div class="decision-heading-left">
              <span class="icon">${UI_SVGS.gem("ui-svg-sm")}</span>
              <span class="title">下一步最优洗练决策</span>
              <span class="subtitle">${state.strategyMode === 'speed' ? `${UI_SVGS.bolt("ui-svg-xs")} 速成` : `${UI_SVGS.crown("ui-svg-xs")} 极限`}</span>
            </div>
            <button type="button" class="btn-collapse-toggle btn-collapse-decision" title="${state.collapseStates.decision ? '展开决策栏' : '折叠决策栏'}">
              <span class="collapse-icon">${state.collapseStates.decision ? UI_SVGS.chevronDown("ui-svg-sm") : UI_SVGS.chevronUp("ui-svg-sm")}</span>
            </button>
          </div>
          <div class="decision-actions">
            <button type="button" class="btn-simulate-roll" title="按推荐最优操作模拟一次 (空格键)">${recSimLabel}</button>
            <button type="button" class="btn-simulate-alt" title="手动改洗另一项操作">${altSimLabel}</button>
            ${hasSimStats ? `<button type="button" class="sim-counter-pill" title="点击清零本次模拟统计">${simPillText}</button>` : ''}
            <button type="button" class="btn-undo-roll" title="撤回上一抽 (Ctrl+Z)">${undoLabel}</button>
          </div>
        </div>

        <div class="action-highlight-grid">
          <div class="highlight-card">
            <span class="highlight-label">推荐部位</span>
            <span class="highlight-value piece">${pieceName}</span>
          </div>
          <div class="highlight-card">
            <span class="highlight-label">推荐操作</span>
            <span class="highlight-value action">${isReset ? '重设数值' : '变更效果'}</span>
          </div>
          <div class="highlight-card">
            <span class="highlight-label">锁定建议</span>
            <span class="highlight-value locks-cell">${locksBadge}</span>
          </div>
        </div>

        <div class="decision-targets-bar">
          <span class="dt-label">目标词条:</span>
          <div class="dt-chips">${targetChipsHtml || '<span class="rec-target-chip chip-missing">暂无分配目标</span>'}</div>
          ${!lockSynced ? `<span class="dt-unsynced-warn" title="当前用户实际锁态与推荐方案不一致，可点击同步对齐">${UI_SVGS.warn("ui-svg-xs")} 锁未对齐</span>` : ''}
        </div>

        <div class="cost-card ${isSpeedWarn ? 'speed-warn-highlight' : ''}">
          <div class="cost-row">
            <span class="cost-label">单次洗练消耗:</span>
            <span class="cost-val">${costPerRoll} 模块${keyCostPerRoll > 0 ? ` + ${keyCostPerRoll} 钥匙` : ''}${permFee > 0 ? ` <em class="perm-fee-tag">(新${UI_SVGS.moduleLock("ui-svg-xs")}首付${permFee}石)</em>` : ''}</span>
          </div>
          <div class="cost-row" title="短期目标(${shortKindLabel}): 中位P50=${stBudget ? stBudget.p50_modules : 0}石 · 90%≤${shortP90Val}石 · 95%≤${shortP95Val}石">
            <span class="cost-label">${UI_SVGS.bolt("ui-svg-xs")} 短期(${shortKindLabel}):</span>
            <span class="cost-val">~${shortModsVal} 石 <small class="cost-p90-pill">(90% ≤${shortP90Val}石)</small></span>
          </div>
          <div class="cost-row" title="毕业目标(全达标): 中位P50=${grBudget ? grBudget.p50_modules : 0}石 · 90%≤${gradP90Val}石 · 95%≤${gradP95Val}石">
            <span class="cost-label">${UI_SVGS.crown("ui-svg-xs")} 当前件毕业 <small>(${res.stage1_modules}+${res.stage2_modules})</small>:</span>
            <span class="cost-val gold">~${expectedMods} 石${expectedKeys > 0 ? ` + ${expectedKeys} 钥` : ''} <small class="cost-p90-pill">(90% ≤${gradP90Val}石)</small></span>
          </div>
          <div class="cost-row">
            <span class="cost-label">全身 4 件剩余总期望:</span>
            <span class="cost-val cyan">~${totalRemMods} 石${totalRemKeys > 0 ? ` + ${totalRemKeys} 钥` : ''}</span>
          </div>
          ${isSpeedWarn ? `
            <div class="cost-speed-warn-alert">
              <span class="csw-text">${UI_SVGS.warn("ui-svg-xs")} <strong>高配后期风险</strong>：${speedWarn.total_primary_lines}条/均阶T${Number(speedWarn.avg_target_tier).toFixed(1)} 用【速成】易锁1槽或次优后槽，后续提阶可能更费石。</span>
              <button type="button" class="btn-switch-ceiling">${UI_SVGS.crown("ui-svg-xs")} 切极限</button>
            </div>
          ` : ''}
        </div>

        <div class="calc-box">
          <div class="calc-head-row">
            <div class="calc-title">${UI_SVGS.gem("ui-svg-xs")} 背包达成率 (${lockModeLabel} · ${cdfMethodLabel}):</div>
            <div class="calc-scope-group">
              <button type="button" class="btn-calc-scope ${!isGlobalScope ? 'active' : ''}" data-scope="piece">当前件</button>
              <button type="button" class="btn-calc-scope ${isGlobalScope ? 'active' : ''}" data-scope="global">全身4件</button>
            </div>
          </div>
          <div class="calc-inputs-row">
            <div class="calc-input-group">
              <span style="font-size:10px; color:var(--text-muted);">石头:</span>
              <input type="number" class="calc-input calc-input-modules" min="0" value="${currentMods}" />
            </div>
            <div class="calc-input-group">
              <span style="font-size:10px; color:var(--text-muted);">钥匙:</span>
              <input type="number" class="calc-input calc-input-keys" min="0" value="${currentKeys}" />
            </div>
          </div>
          <div class="calc-chance-bar">
            <div class="calc-chance-fill" style="width: ${probPercent}%;"></div>
          </div>
          <div class="calc-results-text">
            <span>达成概率: <strong style="color:var(--accent-cyan);">${probPercent}%</strong></span>
            <span>石差: <strong style="color:${modDiff >= 0 ? 'var(--accent-green)' : 'var(--accent-gold)'};">${modDiff >= 0 ? `+${modDiff.toFixed(0)}` : modDiff.toFixed(0)}</strong></span>
            <span>钥差: <strong style="color:${keyDiff >= 0 ? 'var(--accent-green)' : 'var(--accent-gold)'};">${keyDiff >= 0 ? `+${keyDiff}` : keyDiff}</strong></span>
          </div>
        </div>

        <div class="decision-tree-box">
          <div class="tree-title">
            <span>If-Then 现场应对速查:</span>
          </div>
          <div class="tree-list">
            ${treeHtml}
          </div>
        </div>

        <div class="rationale-box rationale-accordion ${state.rationaleOpen ? 'open' : ''}">
          <button type="button" class="btn-toggle-rationale" title="展开/收起详细数学推演依据">
            <span class="rationale-title">算法推演依据</span>
            <span class="accordion-arrow">${state.rationaleOpen ? `${UI_SVGS.chevronUp("ui-svg-xs")} 收起` : `${UI_SVGS.chevronDown("ui-svg-xs")} 展开明细`}</span>
          </button>
          <div class="rationale-body" style="${state.rationaleOpen ? '' : 'display:none;'}">
            ${rationaleFormatted}
          </div>
        </div>
      </div>
    `;
  }

  function onInventoryInputChange(type, val) {
    state.inventory[type] = Math.max(0, parseInt(val, 10) || 0);
    StorageManager.save();
    triggerOptimize();
  }

  // =========================================================================
  // Roll Simulation & Undo
  // =========================================================================
  function simulateRoll(actionType = "auto") {
    if (!state.optimizationResult) return;
    const res = state.optimizationResult;
    let piece = res.recommended_piece;
    if (state.activeGearTab && state.activeGearTab !== "all" && state.gearSet[state.activeGearTab]) {
      piece = state.activeGearTab;
    }
    if (!piece || !state.gearSet[piece]) return;

    const gear = state.gearSet[piece];

    // Determine target action: 'change_effects' or 'reset_attributes'
    let targetAction = actionType;
    if (targetAction === "auto") {
      targetAction = (piece === res.recommended_piece && res.action_type === "reset_attributes")
        ? "reset_attributes"
        : "change_effects";
    }

    if (targetAction === "reset_attributes") {
      const hasAttributes = gear.lines.some(l => l.attribute);
      if (!hasAttributes) {
        showToast("⚠️ 当前部位暂无任何词条，无法重设数值，请先【洗词条】！");
        return;
      }
      const unlockedAttrs = gear.lines.filter(l => l.attribute && (!l.lock_type || l.lock_type === "none"));
      if (unlockedAttrs.length === 0) {
        showToast("⚠️ 所有词条均已被锁定，无法重新设置数值！");
        return;
      }
    }

    const activeLocks = gear.lines.filter(l => l.lock_type && l.lock_type !== "none");
    const lockedCount = Math.min(2, activeLocks.length);
    const modLocksCount = activeLocks.filter(l => l.lock_type === "module").length;
    const modSpent = (window.NIKKE_CORE && window.NIKKE_CORE.REROLL_MODULE_COST && window.NIKKE_CORE.REROLL_MODULE_COST[lockedCount]) || (1 + lockedCount);
    const keyTable = (window.NIKKE_CORE && window.NIKKE_CORE.CUSTOM_LOCK_KEY_COST) || [0, 20, 30, 40];
    let keySpent = 0;
    for (let kIdx = modLocksCount + 1; kIdx <= lockedCount; kIdx++) {
      keySpent += keyTable[kIdx] || 0;
    }

    state.rollHistory.push({
      pieceKey: piece,
      gearSnapshot: JSON.parse(JSON.stringify(gear)),
      costDelta: { rolls: 1, modules: modSpent, keys: keySpent }
    });
    if (state.rollHistory.length > 30) state.rollHistory.shift();

    state.simStats.rolls += 1;
    state.simStats.modules += modSpent;
    state.simStats.keys += keySpent;

    let rolledState = null;
    if (targetAction === "reset_attributes") {
      if (window.NIKKE_CORE && window.NIKKE_CORE.roll_reset_attributes) {
        rolledState = window.NIKKE_CORE.roll_reset_attributes(gear);
      }
    } else {
      if (window.NIKKE_CORE && window.NIKKE_CORE.roll_change_effects) {
        rolledState = window.NIKKE_CORE.roll_change_effects(gear);
      }
    }

    if (rolledState) {
      const rolledDict = (typeof rolledState.to_dict === "function") ? rolledState.to_dict() : rolledState;
      rolledDict.lines.forEach(l => {
        l.is_locked = Boolean(l.lock_type && l.lock_type !== "none");
        if (l.attribute && state.tierValues[l.attribute] && l.tier) {
          l.value = state.tierValues[l.attribute][l.tier - 1] || 0;
        }
      });
      state.gearSet[piece] = rolledDict;
    }

    renderGearCard(piece);
    triggerOptimize();
    saveCurrentCharacterData();

    if (targetAction === "reset_attributes") {
      showToast(`🎯 已模拟重设数值【${state.pieceNames[piece]}】(-${modSpent}石${keySpent > 0 ? ` -${keySpent}钥` : ''})`);
    } else {
      showToast(`🎲 已模拟变更效果【${state.pieceNames[piece]}】(-${modSpent}石${keySpent > 0 ? ` -${keySpent}钥` : ''})`);
    }
  }

  function undoSimulateRoll() {
    if (state.rollHistory.length === 0) {
      showToast("无可撤回的模拟记录");
      return;
    }

    const last = state.rollHistory.pop();
    state.gearSet[last.pieceKey] = last.gearSnapshot;
    if (last.costDelta) {
      state.simStats.rolls = Math.max(0, state.simStats.rolls - (last.costDelta.rolls || 1));
      state.simStats.modules = Math.max(0, state.simStats.modules - (last.costDelta.modules || 0));
      state.simStats.keys = Math.max(0, state.simStats.keys - (last.costDelta.keys || 0));
    }

    renderGearCard(last.pieceKey);
    triggerOptimize();
    saveCurrentCharacterData();
    showToast("↩️ 已撤回上一步模拟洗练！");
  }

  function setupKeyboardShortcuts() {
    window.addEventListener("keydown", (e) => {
      const activeTag = document.activeElement ? document.activeElement.tagName.toLowerCase() : "";
      if (activeTag === "input" || activeTag === "textarea" || activeTag === "select") return;

      if (e.code === "Space") {
        e.preventDefault();
        simulateRoll();
      } else if (e.ctrlKey && e.code === "KeyZ") {
        e.preventDefault();
        undoSimulateRoll();
      }
    });
  }

  // =========================================================================
  // Modals & Toast
  // =========================================================================
  function showToast(msg) {
    const toast = document.getElementById("toast-message");
    if (!toast) return;

    toast.innerText = msg;
    toast.style.display = "block";
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => {
      toast.style.display = "none";
    }, 2400);
  }

  function openImportModal() {
    const modal = document.getElementById("import-modal");
    if (modal) modal.style.display = "flex";
  }

  function closeImportModal() {
    const modal = document.getElementById("import-modal");
    if (modal) modal.style.display = "none";
  }

  function openAboutModal() {
    const modal = document.getElementById("about-modal");
    if (modal) modal.style.display = "flex";
  }

  function closeAboutModal() {
    const modal = document.getElementById("about-modal");
    if (modal) modal.style.display = "none";
  }

  async function readFromClipboardAndImport() {
    try {
      const text = await navigator.clipboard.readText();
      if (!text || !text.trim()) {
        showToast("剪贴板内容为空");
        return;
      }
      const input = document.getElementById("modal-json-input");
      if (input) input.value = text;
      importFromModalJson();
    } catch (e) {
      showToast("剪贴板读取失败，请手动按 Ctrl+V 粘贴");
    }
  }

  function importFromModalJson() {
    const input = document.getElementById("modal-json-input");
    if (!input || !input.value.trim()) return;

    const raw = input.value.trim();
    let json = null;
    try {
      json = JSON.parse(raw);
    } catch (e) {
      alert("JSON 格式错误，请确认粘贴的是合法的 JSON 数据！");
      return;
    }

    // Support full multi-character account backup restore (exported via exportAccountBackupJson)
    if (
      json &&
      typeof json === "object" &&
      !Array.isArray(json) &&
      json.characters &&
      typeof json.characters === "object" &&
      !Array.isArray(json.characters)
    ) {
      const charKeys = Object.keys(json.characters).filter(
        k => json.characters[k] && typeof json.characters[k] === "object"
      );
      if (charKeys.length > 0) {
        state.characters = JSON.parse(JSON.stringify(json.characters));
        state.activeCharacterId =
          json.activeCharacterId && state.characters[json.activeCharacterId]
            ? json.activeCharacterId
            : charKeys[0];
        if (json.strategyMode === "speed" || json.strategyMode === "ceiling") {
          state.strategyMode = json.strategyMode;
        }
        if (["smart", "key", "module"].includes(json.lockMode)) {
          state.lockMode = json.lockMode;
        }
        if (json.calcScope === "global" || json.calcScope === "piece") {
          state.calcScope = json.calcScope;
        }
        if (typeof json.rationaleOpen === "boolean") {
          state.rationaleOpen = json.rationaleOpen;
        }
        if (json.inventory && typeof json.inventory === "object") {
          state.inventory = json.inventory;
        }
        updateModeButtons();
        loadCharacter(state.activeCharacterId, true);
        renderCharacterSelect();
        StorageManager.save();
        closeImportModal();
        input.value = "";
        showToast(`✅ 已成功恢复全角色备份（共 ${charKeys.length} 名角色）！`);
        return;
      }
    }

    // Auto-normalize various formats
    let payload = json;
    if (Array.isArray(json)) {
      payload = { equips: json };
    } else if (json.data && json.data.character_details && json.data.character_details.length > 0) {
      payload = { character_details: json.data.character_details[0] };
    } else if (json.data && (json.data.equips || json.data.head_equip_option1_id)) {
      payload = { character_details: json.data };
    } else if (json.head_equip_option1_id || json.head_equip_option1) {
      payload = { character_details: json };
    }

    if (payload.source || payload.character_details || payload.gear_set || payload.equips || payload.head) {
      handleIncomingLiveUpdate(payload);
      closeImportModal();
      input.value = "";
    } else {
      alert("未能识别出包含角色超载装备的数据结构，请确认复制的是包含 4 件装备的 JSON 数据！");
    }
  }

  // Run initial setup
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
