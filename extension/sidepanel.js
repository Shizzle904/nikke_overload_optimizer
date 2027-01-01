/**
 * NIKKE Overload Gear Optimizer - Chrome SidePanel Controller Hub (sidepanel.js)
 * 100% Manifest V3 CSP Compliant: No inline event handlers, pure modular orchestration & event delegation.
 */

(function () {
  'use strict';

  // BEGIN AUTO-GENERATED BASE_NAMES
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
    5101: "小紅帽",
    5105: "紅蓮：暗影",
    5124: "灰姑娘",
    5145: "桃樂絲：機緣巧遇",
    5148: "貝斯蒂"
  };
  const INVALID_CHARACTER_NAMES_EXACT = new Set(["伺服器選擇", "服务器选择", "選擇伺服器", "选择服务器", "伺服器", "服务器", "篩選", "筛选", "篩選條件", "筛选条件", "篩選器", "筛选器", "排序", "搜尋", "搜索", "重置", "確認", "确认", "取消", "確定", "确定", "關閉", "关闭", "角色詳情", "角色详情", "妮姬圖鑑", "妮姬图鉴", "圖鑑", "图鉴", "改造裝備效果", "改造装备效果", "裝備能力值", "装备能力值", "進入戰鬥時生效", "进入战斗时生效", "登入", "登录", "設定", "设置", "系統設定", "系统设置", "通知", "公告", "首頁", "首页", "blablalink", "shifty", "shiftypad", "serverselect", "selectserver", "filter", "filters", "当前妮姬"]);
  const INVALID_CHARACTER_NAME_SUBSTRINGS = ["伺服器", "服务器", "篩選", "筛选", "blablalink", "shifty", "釘宮", "釘宫", "改造裝備", "改造装备", "選擇器", "选择器", "server select"];
  // END AUTO-GENERATED BASE_NAMES

  const DEFAULT_CLEAN_GEAR = {
    head: { lines: [{ attribute: null, tier: 11, value: 0, lock_type: "none" }, { attribute: null, tier: 11, value: 0, lock_type: "none" }, { attribute: null, tier: 11, value: 0, lock_type: "none" }] },
    torso: { lines: [{ attribute: null, tier: 11, value: 0, lock_type: "none" }, { attribute: null, tier: 11, value: 0, lock_type: "none" }, { attribute: null, tier: 11, value: 0, lock_type: "none" }] },
    arms: { lines: [{ attribute: null, tier: 11, value: 0, lock_type: "none" }, { attribute: null, tier: 11, value: 0, lock_type: "none" }, { attribute: null, tier: 11, value: 0, lock_type: "none" }] },
    legs: { lines: [{ attribute: null, tier: 11, value: 0, lock_type: "none" }, { attribute: null, tier: 11, value: 0, lock_type: "none" }, { attribute: null, tier: 11, value: 0, lock_type: "none" }] }
  };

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
    strategyMode: "speed",
    lockMode: "smart",
    calcScope: "piece",
    rationaleOpen: false,
    protectHighTier: false,
    simStats: { rolls: 0, modules: 0, keys: 0 },
    activeGearTab: "all",
    detailCurveScope: "graduation",
    activeCharacterId: "char_1",
    characters: {},
    gearSet: (window.NIKKE_SP_MODULES && window.NIKKE_SP_MODULES.cloneGearSet)
      ? window.NIKKE_SP_MODULES.cloneGearSet(DEFAULT_CLEAN_GEAR)
      : JSON.parse(JSON.stringify(DEFAULT_CLEAN_GEAR)),
    targetCounts: { elemental_damage: 4, atk: 4, max_ammo: 2 },
    minTiers: { elemental_damage: 11, atk: 11, max_ammo: 11 },
    secondaryAttrs: ["crit_damage", "crit_rate"],
    secondaryMinTier: 11,
    collapseStates: { gear: false, targets: false, decision: false, profile: false, route: false },
    inventory: { modules: 50, keys: 200 },
    rollHistory: [],
    optimizationResult: null,
    isLinkedToPage: false,
    lastSyncedNikkeName: ""
  };
  window.sidepanelState = state;

  function isInvalidCharacterName(rawName) {
    const clean = (rawName || "").trim();
    if (!clean || clean.length < 2 || clean.length >= 35 || clean.includes("\n")) return true;
    const compact = clean.replace(/\s+/g, "").toLowerCase();
    if (INVALID_CHARACTER_NAMES_EXACT.has(compact)) return true;
    const lower = clean.toLowerCase();
    if (lower.includes("cv:") || lower.includes("cv：") || /(?:^|[\s:：(\[])cv(?:$|[\s:：)\]])/i.test(clean)) return true;
    return INVALID_CHARACTER_NAME_SUBSTRINGS.some((sub) => lower.includes(sub));
  }

  function cleanCharacterName(rawName, nikkeId = null, nameCode = null) {
    let name = (rawName || "").trim();
    if (name.includes("CV") || name.includes("cv") || name.includes("釘宮")) {
      name = name.replace(/CV[：:].*$/i, "").replace(/.*CV[：:]/i, "").trim();
    }
    if (!isInvalidCharacterName(name)) {
      return name;
    }
    if (nikkeId && BASE_NIKKE_NAMES[nikkeId]) return BASE_NIKKE_NAMES[nikkeId];
    if (nameCode && BASE_NIKKE_NAMES[nameCode]) return BASE_NIKKE_NAMES[nameCode];
    if (nikkeId) return `妮姬 #${nikkeId}`;
    return "当前妮姬";
  }

  // Shared context wiring sub-modules cleanly
  const sp = window.NIKKE_SP_MODULES || {};
  const ctx = {
    state,
    DEFAULT_CLEAN_GEAR,
    BASE_NIKKE_NAMES,
    UI_SVGS: (window.NIKKE_UI_ICONS && window.NIKKE_UI_ICONS.UI_SVGS) || {},
    buildCostDistributionSvg: (window.NIKKE_CHART_SVG && window.NIKKE_CHART_SVG.buildCostDistributionSvg) || (() => ""),
    actions: { isInvalidCharacterName, cleanCharacterName, importFromModalJson }
  };

  const modalsMod = sp.createModals ? sp.createModals(ctx) : {};
  Object.assign(ctx.actions, modalsMod);
  const layoutMod = sp.createLayoutShell ? sp.createLayoutShell(ctx) : {};
  Object.assign(ctx.actions, layoutMod);
  const storeMod = sp.createProfileStore ? sp.createProfileStore(ctx) : {};
  Object.assign(ctx.actions, storeMod);
  const targetsMod = sp.createTargetsPanel ? sp.createTargetsPanel(ctx) : {};
  Object.assign(ctx.actions, targetsMod);
  const gearMod = sp.createGearCards ? sp.createGearCards(ctx) : {};
  Object.assign(ctx.actions, gearMod);
  const guidanceMod = sp.createGuidance ? sp.createGuidance(ctx) : {};
  Object.assign(ctx.actions, guidanceMod);
  const decisionMod = sp.createDecisionPanel ? sp.createDecisionPanel(ctx) : {};
  Object.assign(ctx.actions, decisionMod);
  const simMod = sp.createSimulator ? sp.createSimulator(ctx) : {};
  Object.assign(ctx.actions, simMod);
  const syncMod = sp.createBlaBlaSync ? sp.createBlaBlaSync(ctx) : {};
  Object.assign(ctx.actions, syncMod);

  const A = ctx.actions;
  const StorageManager = A.StorageManager;
  window.NIKKE_SP_ACTIONS = A;

  // Initialize UI & Event Listeners
  function init() {
    const saved = StorageManager.load();
    const loadedValidChars = A.sanitizeSavedCharacters(saved);

    if (saved && Object.keys(loadedValidChars).length > 0) {
      state.characters = loadedValidChars;
      state.activeCharacterId = loadedValidChars[saved.activeCharacterId]
        ? saved.activeCharacterId
        : Object.keys(loadedValidChars)[0];
      state.strategyMode = saved.strategyMode || "speed";
      state.lockMode = saved.lockMode || "smart";
      state.calcScope = saved.calcScope === "global" ? "global" : "piece";
      state.rationaleOpen = Boolean(saved.rationaleOpen);
      state.protectHighTier = Boolean(saved.protectHighTier);
      if (saved.inventory) state.inventory = saved.inventory;
      A.loadCharacter(state.activeCharacterId, false);
    } else {
      state.characters = {
        char_1: {
          id: "char_1",
          name: "貝斯蒂：戰術升級",
          template_id: "standard_dps",
          target_counts: { elemental_damage: 4, atk: 4, max_ammo: 2 },
          min_tiers: { elemental_damage: 11, atk: 11, max_ammo: 11 },
          secondary_attrs: ["crit_damage", "crit_rate"],
          secondary_min_tier: 11,
          gear_set: sp.cloneGearSet ? sp.cloneGearSet(DEFAULT_CLEAN_GEAR) : JSON.parse(JSON.stringify(DEFAULT_CLEAN_GEAR))
        }
      };
      state.activeCharacterId = "char_1";
      A.loadCharacter("char_1", false);
    }

    A.updateModeButtons();
    A.loadModuleCollapseStates();
    const secTierSel = document.getElementById("secondary-min-tier-select");
    if (secTierSel) secTierSel.value = String(state.secondaryMinTier || 11);

    A.renderCharacterSelect();
    A.renderTemplates();
    A.renderCustomTargetsList();
    A.renderGearCards();
    A.triggerOptimize();

    bindStaticEventListeners();
    bindDelegatedEventListeners();

    A.setupExtensionListeners();
    A.setupKeyboardShortcuts();
    if (A.setupInputEnhancements) A.setupInputEnhancements();
    try {
      const verEl = document.getElementById("app-version");
      const mf = (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.getManifest) ? chrome.runtime.getManifest() : null;
      if (verEl && mf && mf.version) verEl.textContent = `v${mf.version}`;
    } catch (e) { /* keep the static fallback */ }
  }

  function bindStaticEventListeners() {
    const btnReloadPanel = document.getElementById("btn-reload-panel");
    if (btnReloadPanel) {
      btnReloadPanel.addEventListener("click", () => {
        A.showToast("正在重新加载侧边栏...");
        setTimeout(() => window.location.reload(), 200);
      });
    }

    const btnAbout = document.getElementById("btn-about");
    if (btnAbout) btnAbout.addEventListener("click", A.openAboutModal);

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
    if (btnClipboardSync) btnClipboardSync.addEventListener("click", A.openImportModal);

    const charSelect = document.getElementById("character-select");
    if (charSelect) {
      charSelect.addEventListener("change", (e) => A.onCharacterSelectChange(e.target.value));
    }

    const btnNewChar = document.getElementById("btn-new-character");
    if (btnNewChar) btnNewChar.addEventListener("click", A.promptNewCharacter);

    const btnDelChar = document.getElementById("btn-delete-character");
    if (btnDelChar) btnDelChar.addEventListener("click", A.deleteCurrentCharacter);

    const btnSaveGear = document.getElementById("btn-save-gear");
    if (btnSaveGear) btnSaveGear.addEventListener("click", A.saveCurrentAccountData);

    const btnExportBackup = document.getElementById("btn-export-backup");
    if (btnExportBackup) btnExportBackup.addEventListener("click", A.exportAccountBackupJson);

    const btnResetGear = document.getElementById("btn-reset-gear");
    if (btnResetGear) btnResetGear.addEventListener("click", A.resetCurrentGear);

    const btnStratSpeed = document.getElementById("btn-strat-speed");
    if (btnStratSpeed) btnStratSpeed.addEventListener("click", () => A.setStrategyMode("speed"));

    const btnStratCeiling = document.getElementById("btn-strat-ceiling");
    if (btnStratCeiling) btnStratCeiling.addEventListener("click", () => A.setStrategyMode("ceiling"));

    const btnSwitchCeilingRoute = document.getElementById("btn-switch-ceiling-from-route");
    if (btnSwitchCeilingRoute) btnSwitchCeilingRoute.addEventListener("click", () => A.setStrategyMode("ceiling"));

    const btnModeSmart = document.getElementById("btn-mode-smart");
    if (btnModeSmart) btnModeSmart.addEventListener("click", () => A.setLockMode("smart"));

    const btnModeKey = document.getElementById("btn-mode-key");
    if (btnModeKey) btnModeKey.addEventListener("click", () => A.setLockMode("key"));

    const btnModeMod = document.getElementById("btn-mode-module");
    if (btnModeMod) btnModeMod.addEventListener("click", () => A.setLockMode("module"));

    const secMinTierSel = document.getElementById("secondary-min-tier-select");
    if (secMinTierSel) {
      secMinTierSel.addEventListener("change", (e) => A.onSecondaryMinTierChange(e.target.value));
    }

    const gearTabs = document.getElementById("gear-tabs");
    if (gearTabs) {
      gearTabs.addEventListener("click", (e) => {
        const btn = e.target.closest(".tab-btn");
        if (btn && btn.dataset.tab) A.setGearTab(btn.dataset.tab);
      });
    }

    const btnAddAttr = document.getElementById("btn-add-attr");
    if (btnAddAttr) btnAddAttr.addEventListener("click", A.addNewCustomTargetRow);

    const bindCollapseHeader = (btnId, headerEl, moduleKey, extraIgnoreSelector = "") => {
      const btn = document.getElementById(btnId);
      if (btn) {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          A.toggleModuleCollapse(moduleKey);
        });
      }
      if (headerEl) {
        headerEl.addEventListener("click", (e) => {
          if (extraIgnoreSelector && e.target.closest(extraIgnoreSelector)) return;
          if (e.target.closest("button:not(.btn-collapse-toggle), select, input, a")) return;
          A.toggleModuleCollapse(moduleKey);
        });
      }
    };

    bindCollapseHeader("btn-collapse-gear", document.querySelector(".gear-section .section-title-bar"), "gear");
    bindCollapseHeader("btn-collapse-targets", document.querySelector(".targets-section .section-title-bar"), "targets", "#btn-add-attr");
    bindCollapseHeader("btn-collapse-profile", document.getElementById("profile-card-top"), "profile");
    bindCollapseHeader("btn-collapse-route", document.getElementById("route-card-top"), "route");

    const btnCloseImportX = document.getElementById("btn-close-import-x");
    if (btnCloseImportX) btnCloseImportX.addEventListener("click", A.closeImportModal);

    const btnCloseImport = document.getElementById("btn-close-import");
    if (btnCloseImport) btnCloseImport.addEventListener("click", A.closeImportModal);

    const btnModalPaste = document.getElementById("btn-modal-paste");
    if (btnModalPaste) btnModalPaste.addEventListener("click", A.readFromClipboardAndImport);

    const btnConfirmImport = document.getElementById("btn-confirm-import");
    if (btnConfirmImport) btnConfirmImport.addEventListener("click", importFromModalJson);

    const btnCloseAboutX = document.getElementById("btn-close-about-x");
    if (btnCloseAboutX) btnCloseAboutX.addEventListener("click", A.closeAboutModal);

    const btnCloseAbout = document.getElementById("btn-close-about");
    if (btnCloseAbout) btnCloseAbout.addEventListener("click", A.closeAboutModal);
  }

  function bindDelegatedEventListeners() {
    const gearCardsContainer = document.getElementById("gear-cards-container");
    if (gearCardsContainer) {
      gearCardsContainer.addEventListener("click", (e) => {
        const curveTab = e.target.closest(".detail-curve-tab");
        if (curveTab) {
          const nextCurve = curveTab.dataset.curve === "short_term" ? "short_term" : "graduation";
          const targetPiece = curveTab.dataset.piece || state.activeGearTab;
          if (state.detailCurveScope !== nextCurve) state.detailCurveScope = nextCurve;
          if (targetPiece && targetPiece !== "all") A.renderGearCard(targetPiece);
          return;
        }
        if (e.target.closest(".btn-switch-ceiling")) {
          A.setStrategyMode("ceiling");
          return;
        }
        const compactBtn = e.target.closest(".gear-compact-toggle");
        if (compactBtn && A.toggleCardExpanded) {
          A.toggleCardExpanded(compactBtn.dataset.piece);
          return;
        }
        const syncBtn = e.target.closest(".btn-sync-rec-locks");
        if (syncBtn) {
          A.applyRecommendedLocks(syncBtn.dataset.piece);
          return;
        }
        const lockBtn = e.target.closest(".btn-lock");
        if (lockBtn) {
          const row = lockBtn.closest(".slot-row");
          if (row && row.dataset.piece && row.dataset.slot !== undefined) {
            A.toggleSlotLock(row.dataset.piece, parseInt(row.dataset.slot, 10));
          }
        }
      });

      gearCardsContainer.addEventListener("change", (e) => {
        const row = e.target.closest(".slot-row");
        if (!row) return;
        const pieceKey = row.dataset.piece;
        const slotIdx = parseInt(row.dataset.slot, 10);
        if (e.target.classList.contains("slot-attr-select")) {
          A.onSlotAttributeChange(pieceKey, slotIdx, e.target.value);
        } else if (e.target.classList.contains("slot-tier-select")) {
          A.onSlotTierChange(pieceKey, slotIdx, e.target.value);
        }
      });
    }

    const tplContainer = document.getElementById("template-pills-container");
    if (tplContainer) {
      tplContainer.addEventListener("click", (e) => {
        const pill = e.target.closest(".template-pill");
        if (pill && pill.dataset.tplId) A.applyTemplate(pill.dataset.tplId);
      });
    }

    const targetsContainer = document.getElementById("custom-targets-container");
    if (targetsContainer) {
      targetsContainer.addEventListener("click", (e) => {
        const delBtn = e.target.closest(".btn-del-target");
        if (delBtn) {
          const row = delBtn.closest(".custom-target-row");
          if (row && row.dataset.attr) A.removeCustomTargetRow(row.dataset.attr);
        }
      });

      targetsContainer.addEventListener("change", (e) => {
        const row = e.target.closest(".custom-target-row");
        if (!row) return;
        const attrKey = row.dataset.attr;
        if (e.target.classList.contains("target-attr-select")) {
          A.onCustomTargetAttrChange(attrKey, e.target.value);
        } else if (e.target.classList.contains("target-count-select")) {
          A.onCustomTargetCountChange(attrKey, e.target.value);
        } else if (e.target.classList.contains("target-tier-select")) {
          A.onCustomTargetTierChange(attrKey, e.target.value);
        }
      });
    }

    const secPillsContainer = document.getElementById("secondary-pills-container");
    if (secPillsContainer) {
      secPillsContainer.addEventListener("click", (e) => {
        const pill = e.target.closest(".sec-pill");
        if (pill && pill.dataset.attr) A.toggleSecondaryAttr(pill.dataset.attr);
      });
    }

    const stepGuide = document.getElementById("step-guide");
    if (stepGuide && A.onStepGuideClick) stepGuide.addEventListener("click", A.onStepGuideClick);
    const dock = document.getElementById("next-step-dock");
    if (dock && A.onDockClick) dock.addEventListener("click", A.onDockClick);

    const recPanel = document.getElementById("master-recommendation-panel");
    if (recPanel) {
      recPanel.addEventListener("click", (e) => {
        if (A.onGuidancePanelClick && A.onGuidancePanelClick(e)) return;
        if (e.target.closest(".btn-simulate-roll")) {
          A.simulateRoll("auto");
        } else if (e.target.closest(".btn-simulate-alt")) {
          const altType = (state.optimizationResult && state.optimizationResult.action_type === "reset_attributes")
            ? "change_effects"
            : "reset_attributes";
          A.simulateRoll(altType);
        } else if (e.target.closest(".btn-undo-roll")) {
          A.undoSimulateRoll();
        } else if (e.target.closest(".sim-counter-pill")) {
          state.simStats = { rolls: 0, modules: 0, keys: 0 };
          A.renderRecommendation(state.optimizationResult);
          A.showToast("已清零本次模拟统计");
        } else if (e.target.closest(".btn-apply-rec-locks")) {
          A.applyRecommendedLocks();
        } else if (e.target.closest(".btn-switch-ceiling")) {
          A.setStrategyMode("ceiling");
        } else if (e.target.closest(".btn-calc-scope")) {
          const btnScope = e.target.closest(".btn-calc-scope");
          const newScope = btnScope.dataset.scope;
          if (newScope && newScope !== state.calcScope) {
            state.calcScope = newScope;
            StorageManager.save();
            A.renderRecommendation(state.optimizationResult);
          }
        } else if (e.target.closest(".btn-toggle-rationale")) {
          state.rationaleOpen = !state.rationaleOpen;
          StorageManager.save();
          A.renderRecommendation(state.optimizationResult);
        } else if (e.target.closest(".btn-collapse-decision") || (e.target.closest(".decision-header-row") && !e.target.closest(".decision-actions, button, input, select"))) {
          A.toggleModuleCollapse("decision");
        }
      });

      recPanel.addEventListener("change", (e) => {
        if (A.onGuidancePanelChange && A.onGuidancePanelChange(e)) return;
        if (e.target.classList.contains("calc-input-modules")) {
          A.onInventoryInputChange("modules", e.target.value);
        } else if (e.target.classList.contains("calc-input-keys")) {
          A.onInventoryInputChange("keys", e.target.value);
        }
      });
    }
  }

  // Self-contained in-page extractor function for chrome.scripting.executeScript fallback
  async function inPageSelfHealingExtract() {
    // BEGIN AUTO-GENERATED INPAGE_RULES
    const BASE_NAMES = {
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
    const INVALID_EXACT = new Set(["伺服器選擇", "服务器选择", "選擇伺服器", "选择服务器", "伺服器", "服务器", "篩選", "筛选", "篩選條件", "筛选条件", "篩選器", "筛选器", "排序", "搜尋", "搜索", "重置", "確認", "确认", "取消", "確定", "确定", "關閉", "关闭", "角色詳情", "角色详情", "妮姬圖鑑", "妮姬图鉴", "圖鑑", "图鉴", "改造裝備效果", "改造装备效果", "裝備能力值", "装备能力值", "進入戰鬥時生效", "进入战斗时生效", "登入", "登录", "設定", "设置", "系統設定", "系统设置", "通知", "公告", "首頁", "首页", "blablalink", "shifty", "shiftypad", "serverselect", "selectserver", "filter", "filters", "当前妮姬"]);
    const INVALID_SUBS = ["伺服器", "服务器", "篩選", "筛选", "blablalink", "shifty", "釘宮", "釘宫", "改造裝備", "改造装备", "選擇器", "选择器", "server select"];
    const BLABLA_API_URL = "https://api.blablalink.com/api/game/proxy/Game/GetUserCharacterDetails";
    const BLABLA_PROBE_AREAS = [81, 82, 83, 84, 85];
    const OFFICIAL_TIER_VALUES = {"elemental_damage": [9.54, 10.94, 12.34, 13.75, 15.15, 16.55, 17.95, 19.35, 20.75, 22.15, 23.56, 24.96, 26.36, 27.76, 29.16], "hit_rate": [4.77, 5.47, 6.18, 6.88, 7.59, 8.29, 9.0, 9.7, 10.4, 11.11, 11.81, 12.52, 13.22, 13.93, 14.63], "max_ammo": [27.84, 31.95, 36.06, 40.17, 44.28, 48.39, 52.5, 56.6, 60.71, 64.82, 68.93, 73.04, 77.15, 81.26, 85.37], "atk": [4.77, 5.47, 6.18, 6.88, 7.59, 8.29, 9.0, 9.7, 10.4, 11.11, 11.81, 12.52, 13.22, 13.93, 14.63], "charge_damage": [4.77, 5.47, 6.18, 6.88, 7.59, 8.29, 9.0, 9.7, 10.4, 11.11, 11.81, 12.52, 13.22, 13.93, 14.63], "charge_speed": [1.98, 2.28, 2.57, 2.86, 3.16, 3.45, 3.75, 4.04, 4.33, 4.63, 4.92, 5.21, 5.51, 5.8, 6.09], "crit_rate": [2.3, 2.64, 2.98, 3.32, 3.66, 4.0, 4.35, 4.69, 5.03, 5.37, 5.7, 6.05, 6.39, 6.73, 7.07], "crit_damage": [6.64, 7.62, 8.6, 9.58, 10.56, 11.54, 12.52, 13.5, 14.48, 15.46, 16.44, 17.42, 18.4, 19.38, 20.36], "def": [4.77, 5.47, 6.18, 6.88, 7.59, 8.29, 9.0, 9.7, 10.4, 11.11, 11.81, 12.52, 13.22, 13.93, 14.63]};
    const ATTR_DEFINITIONS = [{"key": "charge_damage", "name": "蓄力伤害", "kws": ["蓄力伤害", "蓄力傷害", "charge damage", "차댐"]}, {"key": "charge_speed", "name": "蓄力速度", "kws": ["蓄力速度", "charge speed", "차속"]}, {"key": "elemental_damage", "name": "优越代码伤害", "kws": ["优越", "優越", "elemental", "우월", "우코"]}, {"key": "max_ammo", "name": "最大装弹数", "kws": ["装弹", "裝彈", "ammo", "ammunition", "装填", "장탄"]}, {"key": "crit_damage", "name": "暴击伤害", "kws": ["暴击伤害", "暴擊傷害", "crit damage", "크뎀"]}, {"key": "crit_rate", "name": "暴击率", "kws": ["暴击率", "暴擊率", "crit rate", "크확"]}, {"key": "hit_rate", "name": "命中率", "kws": ["命中", "hit rate", "명중"]}, {"key": "def", "name": "防御力", "kws": ["防御", "防禦", "def", "방어"]}, {"key": "atk", "name": "攻击力", "kws": ["攻击", "攻擊", "atk", "공격", "공증"]}];
    const BLABLA_TIMING = {"initial_delay_ms": 1800, "route_settle_delay_ms": 1200, "dom_wait_timeout_ms": 3500, "dom_poll_interval_ms": 350, "toggle_expand_delay_ms": 350, "empty_gear_retry_max": 4, "poll_interval_ms": 1500, "manual_tab_load_wait_ms": 2500};
    // END AUTO-GENERATED INPAGE_RULES

    const currentUrl = window.location.href;
    const p = new URLSearchParams(window.location.search);
    const rawNikkeId = parseInt(p.get("nikke") || "0", 10);
    const op = p.get("openid") || p.get("uid") || "";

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

    function resolveNameFromDom() {
      let picked = "";
      const tier1Els = Array.from(document.querySelectorAll(".charinfo-name, .nikke-detail-name, [class*='char-name'], [class*='character-name'], [class*='nikke-name']"));
      const tier2Els = Array.from(document.querySelectorAll("h1, h2, [class*='title']"));
      for (const el of [...tier1Els, ...tier2Els]) {
        if (!isValidNameNode(el)) continue;
        const t = (el.innerText || "").trim();
        if (!isBadExtractName(t)) {
          picked = t;
          break;
        }
      }
      if (!picked && document.title) {
        const cleanDoc = document.title.split(/[-_|]/)[0].trim();
        if (!isBadExtractName(cleanDoc)) {
          picked = cleanDoc;
        }
      }
      if (!picked && rawNikkeId) {
        picked = BASE_NAMES[rawNikkeId] || `妮姬 #${rawNikkeId}`;
      }
      return picked;
    }

    let resolvedName = resolveNameFromDom();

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
            queryData = json.data.character_details[0];
            break;
          }
        } catch (apiErr) {}
      }
    }

    let domGears = null;
    try {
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

      const maxWaitMs = (!queryData && (rawNikkeId > 0 || window.location.hostname.includes("blablalink.com")))
        ? BLABLA_TIMING.dom_wait_timeout_ms
        : 0;
      const waitDeadline = Date.now() + maxWaitMs;
      let headings = [];
      while (true) {
        const toggleBtn = document.querySelector(".btn-toggle, [class*='btn-toggle']");
        if (toggleBtn && !toggleBtn.classList.contains("expanded")) {
          toggleBtn.click();
          await new Promise((r) => setTimeout(r, BLABLA_TIMING.toggle_expand_delay_ms));
        }

        headings = Array.from(document.querySelectorAll('*')).filter(el => {
          const t = (el.innerText || '').trim();
          return (t === '改造裝備效果' || t === '改造装备效果') && el.children.length === 0;
        });
        if (headings.length >= 4 || Date.now() >= waitDeadline) {
          break;
        }
        await new Promise((r) => setTimeout(r, BLABLA_TIMING.dom_poll_interval_ms));
      }
      if (!resolvedName) resolvedName = resolveNameFromDom();

      if (headings.length >= 4) {
        const pieces = ['head', 'torso', 'arms', 'legs'];
        domGears = {};

        for (let i = 0; i < 4; i++) {
          const h = headings[i];
          const card = h.parentElement.parentElement || h.parentElement;
          const slots = [];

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
              slots.push({ attribute: foundKey, value: val, tier: tier, lock_type: 'none', is_locked: false });
            }
          } else {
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
    A.runRequestPageSync(inPageSelfHealingExtract);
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

    if (
      json &&
      typeof json === "object" &&
      !Array.isArray(json) &&
      json.characters &&
      typeof json.characters === "object" &&
      !Array.isArray(json.characters)
    ) {
      const charKeys = Object.keys(json.characters).filter(
        (k) => json.characters[k] && typeof json.characters[k] === "object"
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
        A.updateModeButtons();
        A.loadCharacter(state.activeCharacterId, true);
        A.renderCharacterSelect();
        StorageManager.save(true);
        A.closeImportModal();
        input.value = "";
        A.showToast(`已成功恢复全角色备份（共 ${charKeys.length} 名角色）！`);
        return;
      }
    }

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
      A.handleIncomingLiveUpdate(payload);
      A.closeImportModal();
      input.value = "";
    } else {
      alert("未能识别出包含角色超载装备的数据结构，请确认复制的是包含 4 件装备的 JSON 数据！");
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
