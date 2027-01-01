/* AUTO-GENERATED BUNDLE from extension/{persistence,adapters,ui}/*.js by scripts/build_extension.py */

// === Module: persistence/profile_store.js ===
/**
 * LocalStorage Persistence Layer & Multi-Character Profile Manager.
 * Handles character profile CRUD, dirty archive sanitization, JSON backup import/export,
 * and debounced localStorage writes with unload flush.
 */
(function (global) {
  'use strict';

  const ns = (global.NIKKE_SP_MODULES = global.NIKKE_SP_MODULES || {});

  ns.cloneGearSet = function cloneGearSet(gearSet) {
    const src = gearSet || {};
    const out = {};
    const pieces = ["head", "torso", "arms", "legs"];
    for (let i = 0; i < pieces.length; i++) {
      const p = pieces[i];
      const lines = (src[p] && Array.isArray(src[p].lines)) ? src[p].lines : [];
      out[p] = {
        lines: [0, 1, 2].map((idx) => {
          const l = lines[idx] || {};
          return {
            attribute: l.attribute || null,
            tier: l.tier || 11,
            value: l.value || 0,
            lock_type: l.lock_type || "none",
            is_locked: Boolean(l.is_locked || (l.lock_type && l.lock_type !== "none"))
          };
        })
      };
    }
    return out;
  };

  ns.createProfileStore = function createProfileStore(ctx) {
    const { state, DEFAULT_CLEAN_GEAR, actions } = ctx;
    let saveTimer = null;

    const StorageManager = {
      KEY: "nikke_sidepanel_profiles_v2",

      load() {
        try {
          const raw = localStorage.getItem(this.KEY);
          if (raw) return JSON.parse(raw);
        } catch (e) {}
        return null;
      },

      flush() {
        if (saveTimer !== null) {
          clearTimeout(saveTimer);
          saveTimer = null;
        }
        try {
          const data = {
            activeCharacterId: state.activeCharacterId,
            characters: state.characters,
            strategyMode: state.strategyMode,
            lockMode: state.lockMode,
            calcScope: state.calcScope,
            rationaleOpen: state.rationaleOpen,
            protectHighTier: Boolean(state.protectHighTier),
            inventory: state.inventory
          };
          localStorage.setItem(this.KEY, JSON.stringify(data));
        } catch (e) {}
      },

      save(immediate = false) {
        if (immediate) {
          this.flush();
          return;
        }
        if (saveTimer !== null) clearTimeout(saveTimer);
        saveTimer = setTimeout(() => {
          saveTimer = null;
          this.flush();
        }, 120);
      }
    };

    if (typeof global.addEventListener === "function") {
      global.addEventListener("pagehide", () => StorageManager.flush());
      global.addEventListener("beforeunload", () => StorageManager.flush());
    }

    function renderCharacterSelect() {
      const sel = document.getElementById("character-select");
      if (!sel) return;
      sel.textContent = "";
      Object.values(state.characters).forEach((c) => {
        const opt = document.createElement("option");
        opt.value = String(c.id || "");
        opt.textContent = String(c.name || c.id || "");
        if (c.id === state.activeCharacterId) opt.selected = true;
        sel.appendChild(opt);
      });
    }

    function onCharacterSelectChange(charId) {
      if (!state.characters[charId]) return;
      saveCurrentCharacterData();
      state.activeCharacterId = charId;
      loadCharacter(charId, true);
      StorageManager.save(true);
      actions.showToast(`已切换至角色【${state.characters[charId].name}】！`);
    }

    function loadCharacter(charId, shouldOptimize = true) {
      const c = state.characters[charId];
      if (!c) return;

      state.gearSet = ns.cloneGearSet(c.gear_set || DEFAULT_CLEAN_GEAR);
      state.rollHistory = [];
      state.simStats = { rolls: 0, modules: 0, keys: 0 };
      state.activeTemplateId = c.template_id || "standard_dps";
      state.targetCounts = Object.assign({}, c.target_counts || { elemental_damage: 4, atk: 4, max_ammo: 2 });
      state.minTiers = Object.assign({}, c.min_tiers || { elemental_damage: 11, atk: 11, max_ammo: 11 });
      state.secondaryAttrs = Array.isArray(c.secondary_attrs) ? c.secondary_attrs.slice() : ["crit_damage", "crit_rate"];
      state.secondaryMinTier = c.secondary_min_tier || 11;

      const secTierSel = document.getElementById("secondary-min-tier-select");
      if (secTierSel) secTierSel.value = String(state.secondaryMinTier);

      actions.renderTemplates();
      actions.renderCustomTargetsList();
      actions.renderGearCards();
      if (shouldOptimize) actions.triggerOptimize();
    }

    function saveCurrentCharacterData() {
      const c = state.characters[state.activeCharacterId];
      if (!c) return;
      c.gear_set = ns.cloneGearSet(state.gearSet);
      c.template_id = state.activeTemplateId;
      c.target_counts = Object.assign({}, state.targetCounts);
      c.min_tiers = Object.assign({}, state.minTiers);
      c.secondary_attrs = state.secondaryAttrs.slice();
      c.secondary_min_tier = state.secondaryMinTier;
      StorageManager.save();
    }

    function saveCurrentAccountData() {
      saveCurrentCharacterData();
      StorageManager.save(true);
      actions.showToast("当前角色装备及配置已成功保存！");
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
      actions.showToast("已导出全角色配置 JSON 备份！");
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
        gear_set: ns.cloneGearSet(DEFAULT_CLEAN_GEAR)
      };

      saveCurrentCharacterData();
      state.activeCharacterId = newId;
      loadCharacter(newId, true);
      renderCharacterSelect();
      StorageManager.save(true);
      actions.showToast(`成功新建角色【${clean}】！`);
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
      StorageManager.save(true);
      actions.showToast(`已删除角色【${currentName}】！`);
    }

    function resetCurrentGear() {
      if (!confirm("确定要一键清空当前角色全部 4 件装备的词条吗？")) return;
      state.gearSet = ns.cloneGearSet(DEFAULT_CLEAN_GEAR);
      state.rollHistory = [];
      state.simStats = { rolls: 0, modules: 0, keys: 0 };
      actions.triggerOptimize();
      saveCurrentCharacterData();
      StorageManager.save(true);
      actions.showToast("装备已清空重置为初始状态");
    }

    function sanitizeSavedCharacters(saved) {
      const loadedValidChars = {};
      if (!saved || !saved.characters) return loadedValidChars;
      for (const [k, v] of Object.entries(saved.characters)) {
        if (!v || typeof v !== "object") continue;
        if (actions.isInvalidCharacterName(v.name)) {
          const allEmpty = state.pieces.every((p) => {
            const lines = (v.gear_set && v.gear_set[p] && v.gear_set[p].lines) || [];
            return lines.every((l) => !l.attribute);
          });
          if (allEmpty) continue;
          v.name = actions.cleanCharacterName(v.name, null, null);
        }
        loadedValidChars[k] = v;
      }
      return loadedValidChars;
    }

    return {
      StorageManager,
      renderCharacterSelect,
      onCharacterSelectChange,
      loadCharacter,
      saveCurrentCharacterData,
      saveCurrentAccountData,
      exportAccountBackupJson,
      promptNewCharacter,
      deleteCurrentCharacter,
      resetCurrentGear,
      sanitizeSavedCharacters
    };
  };
})(typeof window !== "undefined" ? window : globalThis);;

// === Module: adapters/blabla_sync.js ===
/**
 * BlablaLink Live Extension Messaging & Self-Healing Sync Adapter.
 */
(function (global) {
  'use strict';

  const ns = (global.NIKKE_SP_MODULES = global.NIKKE_SP_MODULES || {});

  ns.createBlaBlaSync = function createBlaBlaSync(ctx) {
    const { state, DEFAULT_CLEAN_GEAR, actions } = ctx;

    function updateSyncBanner(isLinked, text) {
      const banner = document.getElementById("live-sync-banner");
      const syncText = document.getElementById("sync-text");
      if (!banner || !syncText) return;

      state.isLinkedToPage = isLinked;
      banner.className = isLinked ? "live-sync-banner linked" : "live-sync-banner unlinked";
      syncText.innerText = text;
    }

    function checkActiveTab() {
      if (typeof chrome === "undefined" || !chrome.tabs || !chrome.tabs.query) return;

      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs && tabs[0]) {
          const url = tabs[0].url || "";
          if (url.includes("blablalink.com")) {
            updateSyncBanner(
              true,
              state.lastSyncedNikkeName ? `已连接: 【${state.lastSyncedNikkeName}】` : "已连接 BlablaLink 页面"
            );
          } else {
            updateSyncBanner(false, "等待打开 BlablaLink 角色页...");
          }
        }
      });
    }

    function setupExtensionListeners() {
      if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onMessage) {
        chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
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

      if (typeof chrome !== "undefined" && chrome.tabs) {
        if (chrome.tabs.onActivated) {
          chrome.tabs.onActivated.addListener(() => checkActiveTab());
        }
        if (chrome.tabs.onUpdated) {
          chrome.tabs.onUpdated.addListener((_tabId, changeInfo) => {
            if (changeInfo.status === "complete" || (changeInfo.url && changeInfo.url.includes("blablalink.com"))) {
              checkActiveTab();
            }
          });
        }
      }

      checkActiveTab();
    }

    function handleIncomingLiveUpdate(payload, isInitial = false) {
      if (!payload) return;

      const nikkeId = payload.nikke_id || 0;
      const nameCode = (payload.character_details && payload.character_details.name_code) || 0;

      let parsedGear = null;
      if (global.NIKKE_CORE && global.NIKKE_CORE.parse_character_details_gear) {
        parsedGear = global.NIKKE_CORE.parse_character_details_gear(payload.character_details || payload.gear_set);
      }

      if (actions.isInvalidCharacterName(payload.character_name) && !parsedGear && !nikkeId) {
        return;
      }

      const cleanName = actions.cleanCharacterName(payload.character_name, nikkeId, nameCode);
      state.lastSyncedNikkeName = cleanName;
      updateSyncBanner(true, `已实时同步: 【${cleanName}】`);

      let charId = Object.keys(state.characters).find((k) => state.characters[k].name === cleanName);
      if (!charId) {
        charId = "char_" + Date.now();
        state.characters[charId] = {
          id: charId,
          name: cleanName,
          template_id: state.activeTemplateId,
          target_counts: Object.assign({}, state.targetCounts),
          min_tiers: Object.assign({}, state.minTiers),
          secondary_attrs: state.secondaryAttrs.slice(),
          secondary_min_tier: state.secondaryMinTier,
          gear_set: parsedGear || ns.cloneGearSet(DEFAULT_CLEAN_GEAR)
        };
      } else {
        if (parsedGear) {
          const prevGearSet = state.characters[charId].gear_set || {};
          state.pieces.forEach((p) => {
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
      state.rollHistory = [];
      state.simStats = { rolls: 0, modules: 0, keys: 0 };

      const activeChar = state.characters[charId];
      if (activeChar) {
        state.secondaryMinTier = activeChar.secondary_min_tier || 11;
        const secTierSel = document.getElementById("secondary-min-tier-select");
        if (secTierSel) secTierSel.value = String(state.secondaryMinTier);
      }
      if (parsedGear) {
        state.gearSet = ns.cloneGearSet(parsedGear);
        updateSyncBanner(true, `已实时同步: 【${cleanName}】(4件超载装备)`);
        actions.showToast(`已${isInitial ? "恢复" : "自动同步"}【${cleanName}】4件超载装备！`);
      } else {
        state.gearSet = ns.cloneGearSet(state.characters[charId].gear_set || DEFAULT_CLEAN_GEAR);
        updateSyncBanner(true, `已识别角色: 【${cleanName}】(未穿戴超载装备)`);
        actions.showToast(`已连接【${cleanName}】！该角色未穿戴超载装备(裸装/图鉴)，可手动配置词条或切换至主力角色。`);
      }

      actions.renderCharacterSelect();
      actions.triggerOptimize();
      actions.StorageManager.save(true);
    }

    function runRequestPageSync(inPageExtractFn) {
      if (typeof chrome === "undefined" || !chrome.tabs || !chrome.tabs.query) {
        actions.showToast("未检测到 Chrome 扩展 API");
        return;
      }

      chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
        const activeTab = tabs && tabs[0];
        if (!activeTab || !activeTab.id) {
          actions.showToast("无法获取当前活动标签页");
          return;
        }

        const url = activeTab.url || "";
        if (!url.includes("blablalink.com")) {
          updateSyncBanner(false, "等待打开 BlablaLink 角色页...");
          actions.showToast("请先在当前标签页打开 blablalink.com 角色详情页");
          return;
        }

        updateSyncBanner(true, "正在等待页面与装备数据加载...");
        actions.showToast("正在等待页面与装备数据加载...");

        const timingCfg =
          (global.NIKKE_CONFIG &&
            global.NIKKE_CONFIG.blablalink &&
            global.NIKKE_CONFIG.blablalink.timing) ||
          {};
        const manualWaitMs = timingCfg.manual_tab_load_wait_ms || 2500;
        if (activeTab.status === "loading" && chrome.tabs.get) {
          const loadDeadline = Date.now() + manualWaitMs;
          while (Date.now() < loadDeadline) {
            await new Promise((r) => setTimeout(r, 250));
            const tabState = await new Promise((resolve) => {
              chrome.tabs.get(activeTab.id, (t) => resolve(chrome.runtime.lastError ? null : t));
            });
            if (!tabState || tabState.status === "complete") break;
          }
          await new Promise((r) => setTimeout(r, 300));
        }

        let syncSuccess = false;
        let contentAlive = false;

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

          if (response && response.success) {
            contentAlive = true;
            if (response.payload) {
              handleIncomingLiveUpdate(response.payload);
              syncSuccess = true;
              return;
            }
          }
        } catch (e) {}

        if (!contentAlive && chrome.scripting && chrome.scripting.executeScript) {
          try {
            const results = await chrome.scripting.executeScript({
              target: { tabId: activeTab.id },
              func: inPageExtractFn
            });

            if (results && results[0] && results[0].result) {
              const payload = results[0].result;
              if (payload && (payload.character_details || payload.gear_set || payload.character_name)) {
                handleIncomingLiveUpdate(payload);
                syncSuccess = true;
                try {
                  chrome.scripting.executeScript({
                    target: { tabId: activeTab.id },
                    files: ["content/overlay_drawer.js", "content.js"]
                  });
                } catch (reinjectErr) {}
                return;
              }
            }
          } catch (scriptErr) {
            console.warn("[NIKKE Optimizer] In-page script execution fallback notice:", scriptErr);
          }
        }

        if (!syncSuccess) {
          updateSyncBanner(true, "已连接 BlablaLink 页面");
          actions.showToast("未在当前页面检测到角色信息，请确认已进入角色详情页");
        }
      });
    }

    return {
      updateSyncBanner,
      checkActiveTab,
      setupExtensionListeners,
      handleIncomingLiveUpdate,
      runRequestPageSync
    };
  };
})(typeof window !== "undefined" ? window : globalThis);;

// === Module: ui/icons.js ===
/**
 * NIKKE Overload Gear Optimizer - Monochrome Inline SVG Icon Set
 * Pure stateless UI icon factory (Linear Obsidian Aesthetic, Zero System Emojis).
 */

(function (global) {
  'use strict';

  /**
   * Inline SVG icon templates keyed by semantic role.
   * Each helper accepts an optional CSS class name.
   */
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

  const NIKKE_UI_ICONS = { UI_SVGS };
  global.NIKKE_UI_ICONS = NIKKE_UI_ICONS;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = NIKKE_UI_ICONS;
  }
})(typeof window !== "undefined" ? window : globalThis);;

// === Module: ui/chart_svg.js ===
/**
 * NIKKE Overload Gear Optimizer - Stateless SVG Cost Distribution Chart Builder
 * Renders probability density (PDF) and cumulative distribution (CDF) SVG charts.
 */

(function (global) {
  'use strict';

  /**
   * Build a quadratic-smoothed SVG path string from 2D points.
   * @param {Array<{x: number, y: number}>} points
   * @returns {string}
   */
  function smoothSvgPath(points) {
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

  /**
   * Build the inline SVG markup for a piece's module cost distribution.
   * @param {Object} dist - Distribution payload with bins, quantiles, and bounds.
   * @param {number|null|undefined} inventoryModules - Current module inventory marker.
   * @param {string} [gradId="gcd-grad-default"] - Unique linearGradient ID.
   * @returns {string}
   */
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

    const linePath = smoothSvgPath(pdfPts);
    const firstX = pdfPts[0].x.toFixed(1);
    const lastX = pdfPts[pdfPts.length - 1].x.toFixed(1);
    const areaPath = `${linePath} L ${lastX} ${baseY.toFixed(1)} L ${firstX} ${baseY.toFixed(1)} Z`;
    const cdfPath = smoothSvgPath(cdfPts);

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
    if (
      inventoryModules !== null &&
      inventoryModules !== undefined &&
      Number(inventoryModules) >= xMin &&
      Number(inventoryModules) <= xMax
    ) {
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
      const existing = groupedMarkers.find((g) => Math.abs(g.x - x) < 2.5);
      if (existing) {
        existing.labels.push(m.label);
      } else {
        groupedMarkers.push({ x, color: m.color, row: m.row, labels: [m.label] });
      }
    }
    groupedMarkers.sort((a, b) => a.x - b.x);
    const lastRowX = [-999, -999];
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

  const NIKKE_CHART_SVG = { smoothSvgPath, buildCostDistributionSvg };
  global.NIKKE_CHART_SVG = NIKKE_CHART_SVG;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = NIKKE_CHART_SVG;
  }
})(typeof window !== "undefined" ? window : globalThis);;

// === Module: ui/modals.js ===
/**
 * UI Modals, Clipboard Trigger, and Transient Toast Notifications.
 */
(function (global) {
  'use strict';

  const ns = (global.NIKKE_SP_MODULES = global.NIKKE_SP_MODULES || {});

  ns.createModals = function createModals(ctx) {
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
        ctx.actions.importFromModalJson();
      } catch (e) {
        showToast("剪贴板读取失败，请手动按 Ctrl+V 粘贴");
      }
    }

    return {
      showToast,
      openImportModal,
      closeImportModal,
      openAboutModal,
      closeAboutModal,
      readFromClipboardAndImport
    };
  };
})(typeof window !== "undefined" ? window : globalThis);;

// === Module: ui/layout_shell.js ===
/**
 * Collapsible Section States, Header Summary Badges, Strategy/Lock Mode Switchers,
 * and Speed Endgame Warning Banner Controller.
 */
(function (global) {
  'use strict';

  const ns = (global.NIKKE_SP_MODULES = global.NIKKE_SP_MODULES || {});
  const COLLAPSE_STORAGE_KEY = "nikke_module_collapse_states_v1";

  ns.createLayoutShell = function createLayoutShell(ctx) {
    const { state, UI_SVGS, actions } = ctx;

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
        profileBadge.innerText = `${charName} · ${isSynced ? "已同步" : "本地"}`;
      }

      const routeBadge = document.getElementById("route-summary-badge");
      if (routeBadge) {
        const stratText = state.strategyMode === "speed" ? "速成达标" : "极限上限";
        const warnTag = (
          state.optimizationResult &&
          state.optimizationResult.speed_endgame_warning &&
          state.optimizationResult.speed_endgame_warning.active
        ) ? " · 慎用" : "";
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

    function _syncCollapseButton(btn, isCollapsed, expandTitle, collapseTitle) {
      if (!btn) return;
      const icon = btn.querySelector(".collapse-icon");
      if (icon) {
        icon.innerHTML = isCollapsed
          ? UI_SVGS.chevronDown("ui-svg-sm")
          : UI_SVGS.chevronUp("ui-svg-sm");
      }
      btn.title = isCollapsed ? expandTitle : collapseTitle;
    }

    function applyModuleCollapseStates() {
      const gearSection = document.querySelector(".gear-section");
      if (gearSection) gearSection.classList.toggle("collapsed", !!state.collapseStates.gear);
      _syncCollapseButton(
        document.getElementById("btn-collapse-gear"),
        !!state.collapseStates.gear,
        "展开装备栏",
        "折叠装备栏"
      );
      if (state.optimizationResult && state.activeGearTab && state.activeGearTab !== "all" && actions.renderGearCards) {
        actions.renderGearCards();
      }

      const targetsSection = document.querySelector(".targets-section");
      if (targetsSection) targetsSection.classList.toggle("collapsed", !!state.collapseStates.targets);
      _syncCollapseButton(
        document.getElementById("btn-collapse-targets"),
        !!state.collapseStates.targets,
        "展开目标栏",
        "折叠目标栏"
      );

      const decisionSection = document.getElementById("master-recommendation-panel");
      if (decisionSection) {
        decisionSection.classList.toggle("collapsed", !!state.collapseStates.decision);
        _syncCollapseButton(
          decisionSection.querySelector(".btn-collapse-decision"),
          !!state.collapseStates.decision,
          "展开决策栏",
          "折叠决策栏"
        );
      }

      const profileCard = document.getElementById("profile-collapse-card");
      if (profileCard) profileCard.classList.toggle("collapsed", !!state.collapseStates.profile);
      _syncCollapseButton(
        document.getElementById("btn-collapse-profile"),
        !!state.collapseStates.profile,
        "展开角色栏",
        "折叠角色栏"
      );

      const routeCard = document.getElementById("route-collapse-card");
      if (routeCard) routeCard.classList.toggle("collapsed", !!state.collapseStates.route);
      _syncCollapseButton(
        document.getElementById("btn-collapse-route"),
        !!state.collapseStates.route,
        "展开路线栏",
        "折叠路线栏"
      );

      updateHeaderSummaryBadges();
    }

    function loadModuleCollapseStates() {
      try {
        const raw = localStorage.getItem(COLLAPSE_STORAGE_KEY);
        if (raw) {
          state.collapseStates = Object.assign(state.collapseStates, JSON.parse(raw));
        }
      } catch (e) {}
      applyModuleCollapseStates();
    }

    function saveModuleCollapseStates() {
      try {
        localStorage.setItem(COLLAPSE_STORAGE_KEY, JSON.stringify(state.collapseStates));
      } catch (e) {}
    }

    function setStrategyMode(mode) {
      if (state.strategyMode === mode) return;
      state.strategyMode = mode;
      updateModeButtons();
      actions.triggerOptimize();
      actions.StorageManager.save();
      actions.showToast(mode === "speed" ? "已切换为：速成达标路线" : "已切换为：极限上限路线");
    }

    function setLockMode(mode) {
      if (state.lockMode === mode) return;
      state.lockMode = mode;
      updateModeButtons();
      actions.triggerOptimize();
      actions.StorageManager.save();
      const msgMap = {
        smart: "已切换为：EV 智能混锁（默认推荐）",
        key: "已切换为：纯钥匙临时锁模式",
        module: "已切换为：纯模块永久锁模式"
      };
      actions.showToast(msgMap[mode] || "已切换锁定模式");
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

    return {
      toggleModuleCollapse,
      updateHeaderSummaryBadges,
      renderRouteSpeedWarning,
      applyModuleCollapseStates,
      loadModuleCollapseStates,
      saveModuleCollapseStates,
      setStrategyMode,
      setLockMode,
      updateModeButtons
    };
  };
})(typeof window !== "undefined" ? window : globalThis);;

// === Module: ui/targets_panel.js ===
/**
 * Target Presets, Primary Custom Targets Builder, Secondary Pool UI, and Progress Summary.
 */
(function (global) {
  'use strict';

  const ns = (global.NIKKE_SP_MODULES = global.NIKKE_SP_MODULES || {});

  function _escapeAttr(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  ns.createTargetsPanel = function createTargetsPanel(ctx) {
    const { state, actions } = ctx;

    let _optDebounceTimer = null;
    function _debouncedOptimize() {
      if (_optDebounceTimer) clearTimeout(_optDebounceTimer);
      _optDebounceTimer = setTimeout(() => { _optDebounceTimer = null; actions.triggerOptimize(); }, 200);
    }

    function renderTemplates() {
      const container = document.getElementById("template-pills-container");
      if (!container) return;

      container.innerHTML = state.templates.map((tpl) => {
        const isSel = tpl.id === state.activeTemplateId;
        return `
          <button type="button" class="template-pill ${isSel ? "active" : ""}" data-tpl-id="${_escapeAttr(tpl.id)}" title="${_escapeAttr(tpl.desc)}">
            ${_escapeAttr(tpl.name)}
          </button>
        `;
      }).join("");
    }

    function applyTemplate(tplId) {
      const tpl = state.templates.find((t) => t.id === tplId);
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
      state.minTiers = Object.assign({}, tpl.min_tiers || {});

      renderTemplates();
      renderCustomTargetsList();
      _debouncedOptimize();
      actions.saveCurrentCharacterData();
      actions.showToast(`已应用预设目标【${tpl.name}】！`);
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
          const activeSecSet = new Set(state.secondaryAttrs.filter((a) => !(a in state.targetCounts)));
          if (activeSecSet.size > 0) {
            state.pieces.forEach((p) => {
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
        const activePool = state.secondaryAttrs.filter((a) => !(a in state.targetCounts));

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
          ? "已识别副词条:\n" + secItems.map((it) => `${it.piece_name} #${it.slot} ${it.attr_short} T${it.tier}${it.met ? " ✓达标" : ` (低于门槛 T${secTierMin}+)`}`).join("\n")
          : `主词条外共有 ${remainingSlots} 槽空余，尚未洗出已选副词条`;
      }

      const candidates = (global.NIKKE_CORE && global.NIKKE_CORE.SECONDARY_CANDIDATE_ATTRIBUTES) || [
        "crit_damage", "crit_rate", "charge_speed", "charge_damage", "hit_rate", "atk", "max_ammo", "elemental_damage"
      ];

      const filteredCandidates = candidates.filter((attr) => !(attr in state.targetCounts));
      if (filteredCandidates.length === 0) {
        pillsContainer.innerHTML = `<span style="font-size:11px; color:var(--text-muted);">所有候选副词条均已被选为主词条。</span>`;
        return;
      }

      pillsContainer.innerHTML = filteredCandidates.map((attr) => {
        const isActive = state.secondaryAttrs.includes(attr);
        const name = state.attributes[attr] || attr;
        return `
          <button type="button" class="sec-pill ${isActive ? "active" : ""}" data-attr="${attr}" title="${isActive ? "点击取消此副词条" : "点击启用此副词条"}">
            ${isActive ? "✓ " : "+ "}${_escapeAttr(name)}
          </button>
        `;
      }).join("");
    }

    function toggleSecondaryAttr(attr) {
      if (state.secondaryAttrs.includes(attr)) {
        state.secondaryAttrs = state.secondaryAttrs.filter((a) => a !== attr);
        actions.showToast(`已取消副词条【${state.attributes[attr] || attr}】`);
      } else {
        state.secondaryAttrs.push(attr);
        actions.showToast(`已启用副词条【${state.attributes[attr] || attr}】`);
      }
      renderSecondaryTargetsUI();
      _debouncedOptimize();
      actions.saveCurrentCharacterData();
    }

    function onSecondaryMinTierChange(tierVal) {
      state.secondaryMinTier = Math.max(1, Math.min(15, parseInt(tierVal, 10) || 11));
      renderSecondaryTargetsUI();
      actions.triggerOptimize();
      actions.saveCurrentCharacterData();
      actions.showToast(`副词条最低达标门槛已设为 T${state.secondaryMinTier}+`);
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
          attrOptions += `<option value="${k}" ${k === attrKey ? "selected" : ""}>${_escapeAttr(name)}</option>`;
        }

        let tierOptions = "";
        for (let t = 15; t >= 1; t--) {
          const singleVal = (state.tierValues[attrKey] && state.tierValues[attrKey][t - 1]) || 0;
          const sumVal = (singleVal * count).toFixed(2);
          let tag = `T${t}`;
          let optClass = "";
          if (t === 15) {
            tag = "T15 极值";
            optClass = "opt-tier-15";
          } else if (t >= 12) {
            tag = `T${t} 蓝字`;
            optClass = "opt-tier-blue";
          }
          const displayLabel = `${tag} | ${sumVal}%`;
          tierOptions += `<option value="${t}" class="${optClass}" ${t === minTier ? "selected" : ""} title="单条 T${t}: ${singleVal}% (总和目标: ${sumVal}%)">${displayLabel}</option>`;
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
              <option value="1" ${count === 1 ? "selected" : ""}>*1</option>
              <option value="2" ${count === 2 ? "selected" : ""}>*2</option>
              <option value="3" ${count === 3 ? "selected" : ""}>*3</option>
              <option value="4" ${count === 4 ? "selected" : ""}>*4</option>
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
      _debouncedOptimize();
      actions.saveCurrentCharacterData();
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
        actions.showToast(`主词条总数上限为 12 条，已自动调整为 *${clamped}！`);
      } else {
        state.targetCounts[attrKey] = desired;
      }

      state.activeTemplateId = "custom";
      renderTemplates();
      renderCustomTargetsList();
      _debouncedOptimize();
      actions.saveCurrentCharacterData();
    }

    function onCustomTargetTierChange(attrKey, tierVal) {
      state.minTiers[attrKey] = parseInt(tierVal, 10) || 11;
      state.activeTemplateId = "custom";
      renderTemplates();
      renderCustomTargetsList();
      _debouncedOptimize();
      actions.saveCurrentCharacterData();
    }

    function addNewCustomTargetRow() {
      const existing = Object.keys(state.targetCounts);
      const currentTotal = Object.values(state.targetCounts).reduce((a, b) => a + b, 0);
      if (currentTotal >= 12) {
        actions.showToast("主词条总数已达 12 条物理上限，无法再添加！");
        return;
      }

      const unused = Object.keys(state.attributes).find((a) => !existing.includes(a));
      if (!unused) {
        actions.showToast("所有属性均已在目标列表中！");
        return;
      }

      const addCount = Math.min(4, Math.max(1, 12 - currentTotal));
      state.targetCounts[unused] = addCount;
      state.minTiers[unused] = 11;
      state.activeTemplateId = "custom";

      renderTemplates();
      renderCustomTargetsList();
      _debouncedOptimize();
      actions.saveCurrentCharacterData();
    }

    function removeCustomTargetRow(attrKey) {
      delete state.targetCounts[attrKey];
      delete state.minTiers[attrKey];
      state.activeTemplateId = "custom";

      renderTemplates();
      renderCustomTargetsList();
      _debouncedOptimize();
      actions.saveCurrentCharacterData();
    }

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
        state.pieces.forEach((p) => {
          const gear = state.gearSet[p] || { lines: [] };
          gear.lines.forEach((line) => {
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
          <div class="target-badge ${isDone ? "badge-done" : ""}">
            <span class="badge-title">${_escapeAttr(attrName)}</span>
            <span class="badge-ratio">${totalSum.toFixed(2)}% / ${reqSum.toFixed(2)}%</span>
            <span class="badge-sum">(${currCnt}/${targetNum}条)</span>
            ${isDone ? '<span class="badge-check">✓ 达标</span>' : ""}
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
          ? secItems.map((it) => `${it.piece_name} #${it.slot} ${it.attr_short} T${it.tier}${it.met ? " ✓" : ` (<T${minSecTier})`}`).join(" / ")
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
          <div class="target-badge target-badge-sec ${clsState}" title="${_escapeAttr(secTitle)}">
            <span class="badge-title">副词条池</span>
            <span class="badge-ratio">${ratioText}</span>
            <span class="badge-sum">${sumText}</span>
            ${secDone ? '<span class="badge-check">✓ 满配</span>' : ""}
          </div>
        `;
      }

      chipsContainer.innerHTML = badgesHtml;

      if (totalGoals === 0) {
        totalBadge.className = "progress-badge in-progress";
        totalBadge.innerText = "请先添加主目标词条";
      } else {
        const isAllDone = gStats ? Boolean(gStats.is_all_satisfied) : (satisfiedGoals >= totalGoals);
        totalBadge.className = `progress-badge ${isAllDone ? "completed" : "in-progress"}`;
        totalBadge.innerText = isAllDone
          ? `总体已全部达成 (${satisfiedGoals}/${totalGoals}项)`
          : `主词条达标: ${satisfiedGoals} / ${totalGoals} 项 (综合数值)`;
      }
    }

    return {
      renderTemplates,
      applyTemplate,
      updatePrimaryTargetsQuotaBadge,
      renderSecondaryTargetsUI,
      toggleSecondaryAttr,
      onSecondaryMinTierChange,
      renderCustomTargetsList,
      onCustomTargetAttrChange,
      onCustomTargetCountChange,
      onCustomTargetTierChange,
      addNewCustomTargetRow,
      removeCustomTargetRow,
      renderTargetSummary
    };
  };
})(typeof window !== "undefined" ? window : globalThis);;

// === Module: ui/gear_cards.js ===
/**
 * Gear Cards, Single-Piece Cost Distribution Detail Panel, Slot Manipulation & Highlighting.
 */
(function (global) {
  'use strict';

  const ns = (global.NIKKE_SP_MODULES = global.NIKKE_SP_MODULES || {});

  function _escapeAttr(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  ns.createGearCards = function createGearCards(ctx) {
    const { state, UI_SVGS, buildCostDistributionSvg, actions } = ctx;

    function formatTargetChipText(td) {
      const reqPart = td.is_reduced_by_sum
        ? `≥${Number(td.min_value).toFixed(1)}%(T${td.min_tier}+)`
        : `T${td.min_tier}+`;
      if (td.is_unkept) {
        return { cls: "chip-unkept", text: `${td.attr_short} ${reqPart}` };
      }
      if (td.status === "satisfied") {
        return { cls: "chip-satisfied", text: `✓ ${td.attr_short} T${td.current_tier || td.min_tier}` };
      }
      if (td.status === "upgrade") {
        return { cls: "chip-upgrade", text: `↑ ${td.attr_short} ${reqPart}` };
      }
      return {
        cls: "chip-missing",
        text: td.is_reduced_by_sum ? `+ ${td.attr_short} ${reqPart}` : `+ ${td.attr_short}`
      };
    }

    function _renderTargetChipsHtml(targetsList, sumPrefix, pillRes) {
      return targetsList.map((td) => {
        const info = formatTargetChipText(td);
        const tip = td.is_unkept
          ? "当前位于非保留槽位，重随词条时将直接洗掉，不计入保留目标位"
          : (td.is_reduced_by_sum
            ? `${sumPrefix}，本件需 ${td.attr_short} ≥${Number(td.min_value).toFixed(2)}% (T${td.min_tier}+)`
            : `${td.attr_name}: 目标 T${td.min_tier}+`);
        const s2Pill = (pillRes && actions.s2PillForAttr) ? actions.s2PillForAttr(pillRes, td.attr) : "";
        return `<span class="rec-target-chip ${info.cls}" title="${_escapeAttr(tip)}">${info.text}${s2Pill}</span>`;
      }).join("");
    }

    function setGearTab(tab) {
      state.activeGearTab = tab;
      document.querySelectorAll("#gear-tabs .tab-btn").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.tab === tab);
      });

      const container = document.getElementById("gear-cards-container");
      if (container) container.classList.toggle("single-tab-active", tab !== "all");

      state.pieces.forEach((p) => {
        const card = document.getElementById(`gear-card-${p}`);
        if (card) card.style.display = (tab === "all" || tab === p) ? "" : "none";
      });

      if (state.optimizationResult) {
        const res = state.optimizationResult;
        state.pieces.forEach((p) => {
          const card = document.getElementById(`gear-card-${p}`);
          if (card) renderSinglePieceCostDetail(card, p, (res.piece_cost_budgets || {})[p], res);
        });
      }
    }

    function renderGearCards() {
      state.pieces.forEach((pieceKey) => renderGearCard(pieceKey));
      highlightRecommendedPiece();
    }

    function renderSinglePieceCostDetail(card, pieceKey, pieceBudget, res) {
      let detailPanel = card.querySelector(".gear-cost-detail-panel");
      const showDetail = state.activeGearTab === pieceKey && !state.collapseStates.gear;

      if (!showDetail) {
        if (detailPanel) {
          detailPanel.style.display = "none";
          detailPanel.innerHTML = "";
        }
        return;
      }

      if (!detailPanel) {
        detailPanel = document.createElement("div");
        detailPanel.className = "gear-cost-detail-panel";
        card.appendChild(detailPanel);
      }
      detailPanel.style.display = "";

      if (!res || res.status === "no_targets" || !pieceBudget || pieceBudget.status === "no_targets") {
        detailPanel.innerHTML = `
          <div class="gcd-header"><span class="gcd-title">单件花费分布与详细预算</span></div>
          <div class="gcd-empty">当前部位暂无分配到待洗主/副词条，因此预期花费为 <strong>0 石</strong>。</div>
        `;
        return;
      }

      if (res.status === "completed" || pieceBudget.status === "satisfied") {
        detailPanel.innerHTML = `
          <div class="gcd-header"><span class="gcd-title">单件花费分布与详细预算</span></div>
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
            <button type="button" class="detail-curve-tab ${!useShort ? "active" : ""}" data-curve="graduation" data-piece="${pieceKey}">${UI_SVGS.crown("ui-svg-xs")} ${gr.label || "本件毕业"}</button>
            <button type="button" class="detail-curve-tab ${useShort ? "active" : ""}" data-curve="short_term" data-piece="${pieceKey}">${UI_SVGS.bolt("ui-svg-xs")} ${st.label || "词条成型"}</button>
          </div>
        `
        : (pieceBudget.status === "stage2" && !gr.same_as_short_term
          ? `<span class="gcd-stage-tag">${UI_SVGS.crown("ui-svg-xs")} 本件毕业曲线（下1条达标均值 ~${st.expected_modules} 石 · 90% ≤ ${st.p90_modules} 石）</span>`
          : `<span class="gcd-stage-tag">仅余最后1项：短期与毕业分布重合</span>`);

      const zonesHtml = (dist.zones || []).map((z) => {
        let rangeTxt;
        if (z.max === null || z.max === undefined) rangeTxt = `> ${z.min} 石`;
        else if (z.min === 0) rangeTxt = `0~${z.max} 石`;
        else if (z.min >= z.max) rangeTxt = `${z.max} 石`;
        else rangeTxt = `${z.min + 1}~${z.max} 石`;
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
            <span>${UI_SVGS.warn("ui-svg-xs")} ${_escapeAttr(speedWarn.reason)}</span>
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
        <div class="gcd-zones-grid">${zonesHtml}</div>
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

      const recLockMap = (res && res.piece_lock_maps && res.piece_lock_maps[pieceKey])
        || (isRec ? (res.recommended_lock_map || {}) : {});
      const recLockDetailsMap = {};
      if (isRec && Array.isArray(res.recommended_lock_details)) {
        res.recommended_lock_details.forEach((ld) => {
          recLockDetailsMap[ld.slot] = ld;
        });
      }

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
            const linesTip = (pot.slots || []).map((s) => s.text).join("\n");
            const bonusTip = pot.rear_bonus > 0 ? `\n后置2+3黄金协同: +${pot.rear_bonus}分` : "";
            potEl.title = `${pot.piece_name}潜在分数拆解:\n${linesTip}${bonusTip}`;
          } else {
            potEl.className = "piece-potential-badge grade-c";
            potEl.innerText = "潜分 --";
            potEl.title = "";
          }
        }
      }

      let recStrip = card.querySelector(".gear-rec-strip");
      if (!recStrip) {
        recStrip = document.createElement("div");
        recStrip.className = "gear-rec-strip";
        card.insertBefore(recStrip, slotsContainer);
      }

      if (isRec) {
        const recTargets = res.recommended_targets || [];
        const chipsHtml = _renderTargetChipsHtml(recTargets, "全局总和垫高后", res);
        const lockDetailsList = res.recommended_lock_details || [];
        const recUnlocks = res.unlocks || [];
        let lockSummaryHtml = "推荐 0 锁直接洗 (1石/抽)";
        if (lockDetailsList.length > 0) {
          lockSummaryHtml = "推荐锁: " + lockDetailsList.map((ld) => {
            const ic = ld.lock_type === "module"
              ? `<span class="rec-lock-ico mod">${UI_SVGS.moduleLock("ui-svg-xs")}</span>`
              : `<span class="rec-lock-ico key">${UI_SVGS.key("ui-svg-xs")}</span>`;
            return `<span class="rec-lock-item">#${ld.slot + 1}${ic}</span>`;
          }).join(" ");
        }
        if (recUnlocks.length > 0) {
          lockSummaryHtml += ` · 先解 ${recUnlocks.map((i) => `#${i + 1}`).join(" ")}`;
        }
        const warnChip = isSpeedWarnActive
          ? `<span class="rec-speed-warn-tag" title="${_escapeAttr(speedWarn.reason || "")}">${UI_SVGS.warn("ui-svg-xs")} 速成慎用</span>`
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

      let allTargetsStrip = card.querySelector(".gear-all-targets-strip");
      if (!allTargetsStrip) {
        allTargetsStrip = document.createElement("div");
        allTargetsStrip.className = "gear-all-targets-strip";
        card.insertBefore(allTargetsStrip, slotsContainer);
      }
      const pieceTargetsList = (res && res.piece_targets_details && res.piece_targets_details[pieceKey]) || [];
      if (!isRec && res && res.status === "ready" && pieceTargetsList.length > 0) {
        const pChipsHtml = _renderTargetChipsHtml(pieceTargetsList, "全局总和垫高后");
        allTargetsStrip.style.display = "";
        allTargetsStrip.innerHTML = `
          <span class="all-targets-label">目标:</span>
          <div class="all-targets-chips">${pChipsHtml}</div>
        `;
      } else {
        allTargetsStrip.style.display = "none";
        allTargetsStrip.innerHTML = "";
      }

      let reallocNote = card.querySelector(".gear-realloc-note");
      if (!reallocNote) {
        reallocNote = document.createElement("div");
        reallocNote.className = "gear-realloc-note";
        card.insertBefore(reallocNote, slotsContainer);
      }
      const realloc = res && res.global_reallocation;
      if (realloc && realloc.active && Array.isArray(realloc.moves) && realloc.moves.length > 0) {
        const noteMsgs = [];
        const p90Part = realloc.p90_saving > 0 ? ` · P90 -${realloc.p90_saving} 石` : "";
        realloc.moves.forEach((m) => {
          if (m.to_piece === pieceKey) {
            noteMsgs.push(`全局改派：承接【${_escapeAttr(m.attr_short)}】（原${_escapeAttr(m.from_piece_name)}），全套省 ~${realloc.ev_saving} 石${p90Part}`);
          } else if (m.from_piece === pieceKey) {
            noteMsgs.push(`全局改派：【${_escapeAttr(m.attr_short)}】已挪至${_escapeAttr(m.to_piece_name)}，本件降为轻量洗练`);
          }
        });
        if (noteMsgs.length > 0) {
          reallocNote.style.display = "";
          reallocNote.innerHTML = noteMsgs.map((msg) => `<span class="realloc-note-line">${msg}</span>`).join("");
          reallocNote.title = realloc.summary || "";
        } else {
          reallocNote.style.display = "none";
          reallocNote.innerHTML = "";
          reallocNote.title = "";
        }
      } else {
        reallocNote.style.display = "none";
        reallocNote.innerHTML = "";
        reallocNote.title = "";
      }

      const slotChances = ["100%", "50%", "30%"];
      const pieceAct = (res && res.piece_actions && res.piece_actions[pieceKey]) || (res ? res.action_type : "");

      const _createSlotRowEl = (slotIdx) => {
        const row = document.createElement("div");
        row.className = "slot-row";
        row.dataset.piece = pieceKey;
        row.dataset.slot = String(slotIdx);

        const posCol = document.createElement("div");
        posCol.className = "slot-pos-col";

        const attrSel = document.createElement("select");
        attrSel.className = "slot-select slot-attr-select";
        const emptyOpt = document.createElement("option");
        emptyOpt.value = "";
        emptyOpt.textContent = "-- 空词条 --";
        attrSel.appendChild(emptyOpt);
        for (const [attrKey, attrName] of Object.entries(state.attributes)) {
          const opt = document.createElement("option");
          opt.value = attrKey;
          opt.dataset.baseName = attrName;
          opt.textContent = attrName;
          attrSel.appendChild(opt);
        }

        const tierSel = document.createElement("select");
        tierSel.className = "slot-select slot-tier-select";
        for (let t = 15; t >= 1; t--) {
          const opt = document.createElement("option");
          opt.value = String(t);
          let tag = `T${t}`;
          if (t === 15) {
            tag = "T15 极值";
            opt.className = "opt-tier-15";
          } else if (t >= 12) {
            tag = `T${t} 蓝字`;
            opt.className = "opt-tier-blue";
          }
          opt.dataset.baseTag = tag;
          opt.textContent = tag;
          tierSel.appendChild(opt);
        }

        const lockBtn = document.createElement("button");
        lockBtn.type = "button";
        lockBtn.className = "btn-lock unlocked";

        row.appendChild(posCol);
        row.appendChild(attrSel);
        row.appendChild(tierSel);
        row.appendChild(lockBtn);
        return row;
      };

      if (
        slotsContainer.children.length !== 3 ||
        !slotsContainer.children[0].classList.contains("slot-row")
      ) {
        slotsContainer.innerHTML = "";
        for (let s = 0; s < 3; s++) {
          slotsContainer.appendChild(_createSlotRowEl(s));
        }
      }

      for (let slotIdx = 0; slotIdx < 3; slotIdx++) {
        const row = slotsContainer.children[slotIdx];
        const line = gear.lines[slotIdx] || { attribute: null, tier: 11, value: 0, lock_type: "none" };
        const ltype = (line.lock_type === "locked" ? "key" : line.lock_type) || "none";
        const curAttr = line.attribute || "";
        const otherArr = [];
        for (let i = 0; i < 3; i++) {
          if (i !== slotIdx && gear.lines[i] && gear.lines[i].attribute) {
            otherArr.push(gear.lines[i].attribute);
          }
        }
        const otherAttrs = new Set(otherArr);
        const otherSig = otherArr.join(",");

        const isUnmetKeeperSlot = Boolean(
          curAttr && pieceTargetsList.some((td) => td.attr === curAttr && td.status === "upgrade" && !td.is_unkept)
        );

        let posColClass = "slot-pos-col";
        let posInnerHtml = `<span class="slot-index slot-${slotIdx + 1}">#${slotIdx + 1}</span><span class="slot-chance-tag">${slotChances[slotIdx]}</span>`;
        let slotRowExtraClass = "";
        let posKey = "base";
        if (res && res.status === "ready") {
          const rType = recLockMap[String(slotIdx)];
          const ld = recLockDetailsMap[slotIdx];
          const reasonTip = ld && ld.reason ? ld.reason : (pieceAct === "change_effects" ? "保留该目标词条继续洗出剩余槽位" : "已达标目标词条建议锁定");
          const slotHint = `#${slotIdx + 1} (${slotChances[slotIdx]})`;
          if (rType === "module") {
            slotRowExtraClass = "slot-rec-mod";
            posColClass = "slot-pos-col is-badge-slot";
            posInnerHtml = `<span class="slot-rec-badge rec-mod" title="${_escapeAttr(slotHint + " 系统推荐模块永久锁: " + reasonTip)}">${UI_SVGS.moduleLock("ui-svg-xs")}<span>荐·模块锁</span></span>`;
            posKey = `mod:${reasonTip}`;
          } else if (rType === "key") {
            slotRowExtraClass = "slot-rec-key";
            posColClass = "slot-pos-col is-badge-slot";
            posInnerHtml = `<span class="slot-rec-badge rec-key" title="${_escapeAttr(slotHint + " 系统推荐钥匙临时锁: " + reasonTip)}">${UI_SVGS.key("ui-svg-xs")}<span>荐·钥匙锁</span></span>`;
            posKey = `key:${reasonTip}`;
          } else if (isRec && ltype === "module" && (res.unlocks || []).includes(slotIdx)) {
            const hasKeptRecLocks = Object.keys(recLockMap).length > 0;
            const unlockTip = pieceAct === "change_effects"
              ? (hasKeptRecLocks
                ? `${slotHint} 双锁前/中槽或非目标锁会拖累出货率与花费，建议先解除此模块锁`
                : `${slotHint} 凑3词条时锁此槽会严重拖累3槽出货率，建议先解除模块锁改0锁重洗`)
              : `${slotHint} 该词条尚未达标，需先解除模块永久锁才能洗数值`;
            posColClass = "slot-pos-col is-badge-slot";
            posInnerHtml = `<span class="slot-rec-badge rec-unlock" title="${unlockTip}">${UI_SVGS.unlock("ui-svg-xs")}<span>解·模块锁</span></span>`;
            posKey = pieceAct === "change_effects" ? "unlock-mod-ce" : "unlock-mod";
          } else if (isRec && ltype === "key") {
            posColClass = "slot-pos-col is-badge-slot";
            posInnerHtml = `<span class="slot-rec-badge rec-unlock" title="${slotHint} 系统建议解锁此栏位">${UI_SVGS.unlock("ui-svg-xs")}<span>解·钥匙锁</span></span>`;
            posKey = "unlock-key";
          } else if (pieceAct === "reset_attributes" && isUnmetKeeperSlot) {
            posColClass = "slot-pos-col is-badge-slot is-upgrade-slot";
            posInnerHtml = `<span class="slot-index slot-${slotIdx + 1}">#${slotIdx + 1}</span><span class="slot-rec-badge rec-upgrade" title="${slotHint} 保留词条但数值未达标，重设数值以提阶">提值</span>`;
            posKey = "upgrade";
          }
        }

        const expectedRowClass = slotRowExtraClass ? `slot-row ${slotRowExtraClass}` : "slot-row";
        if (row.className !== expectedRowClass) row.className = expectedRowClass;

        const posCol = row.children[0];
        if (row._renderedPosKey !== posKey) {
          posCol.className = posColClass;
          posCol.innerHTML = posInnerHtml;
          row._renderedPosKey = posKey;
        }

        const attrSel = row.children[1];
        if (row._renderedOtherSig !== otherSig || row._renderedAttr !== curAttr) {
          const opts = attrSel.options;
          for (let oi = 1; oi < opts.length; oi++) {
            const opt = opts[oi];
            const k = opt.value;
            const usedElsewhere = otherAttrs.has(k) && curAttr !== k;
            const baseName = opt.dataset.baseName || opt.textContent;
            const nextLabel = usedElsewhere ? `${baseName} (本件已选)` : baseName;
            if (opt.disabled !== usedElsewhere) opt.disabled = usedElsewhere;
            if (opt.textContent !== nextLabel) opt.textContent = nextLabel;
          }
          row._renderedOtherSig = otherSig;
        }
        if (attrSel.value !== curAttr) attrSel.value = curAttr;

        const tierSel = row.children[2];
        if (row._renderedAttr !== curAttr) {
          const vals = curAttr ? state.tierValues[curAttr] : null;
          const tOpts = tierSel.options;
          for (let ti = 0; ti < tOpts.length; ti++) {
            const opt = tOpts[ti];
            const tNum = 15 - ti;
            const baseTag = opt.dataset.baseTag || `T${tNum}`;
            let valStr = "";
            if (vals) {
              const v = vals[tNum - 1];
              if (v !== undefined) valStr = ` (${v}%)`;
            }
            const nextTxt = baseTag + valStr;
            if (opt.textContent !== nextTxt) opt.textContent = nextTxt;
          }
          row._renderedAttr = curAttr;
        }

        let tierStyleClass = "";
        if (line.tier === 15) tierStyleClass = "tier-t15";
        else if (line.tier >= 12) tierStyleClass = "tier-blue";
        const expectedTierClass = tierStyleClass ? `slot-select slot-tier-select ${tierStyleClass}` : "slot-select slot-tier-select";
        if (tierSel.className !== expectedTierClass) tierSel.className = expectedTierClass;
        const shouldDisableTier = !curAttr;
        if (tierSel.disabled !== shouldDisableTier) tierSel.disabled = shouldDisableTier;
        const expectedOpacity = shouldDisableTier ? "0.4" : "";
        if (tierSel.style.opacity !== expectedOpacity) tierSel.style.opacity = expectedOpacity;
        const tierStr = String(line.tier || 11);
        if (tierSel.value !== tierStr) tierSel.value = tierStr;

        let lockBtnClass = "unlocked";
        let lockTitle = "当前未锁（点击依次切换: 未锁 → 钥匙锁 → 模块永久锁）";
        if (ltype === "key") {
          lockBtnClass = "locked-key";
          lockTitle = "当前实际锁态: 钥匙临时锁（点击切换为模块永久锁）";
        } else if (ltype === "module") {
          lockBtnClass = "locked-module";
          lockTitle = "当前实际锁态: 模块永久锁（点击解锁）";
        }
        const lockBtn = row.children[3];
        const expectedLockClass = `btn-lock ${lockBtnClass}`;
        if (lockBtn.className !== expectedLockClass) lockBtn.className = expectedLockClass;
        if (lockBtn.title !== lockTitle) lockBtn.title = lockTitle;
        if (row._renderedLockType !== ltype) {
          lockBtn.innerHTML = ltype === "key"
            ? UI_SVGS.key("ui-svg")
            : (ltype === "module" ? UI_SVGS.moduleLock("ui-svg") : UI_SVGS.unlock("ui-svg"));
          row._renderedLockType = ltype;
        }
      }

      let costStrip = card.querySelector(".gear-cost-strip");
      if (!costStrip) {
        costStrip = document.createElement("div");
        costStrip.className = "gear-cost-strip";
        slotsContainer.after(costStrip);
      } else if (costStrip.previousElementSibling !== slotsContainer) {
        slotsContainer.after(costStrip);
      }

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

      renderSinglePieceCostDetail(card, pieceKey, pieceBudget, res);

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
          collapsedPending.innerHTML = `<span class="cp-label">目标:</span><div class="cp-chips">${_renderTargetChipsHtml(collapsedTargets, "全局总和已由其他部位垫高")}</div>`;
        } else {
          collapsedPending.innerHTML = "";
        }
      } else {
        collapsedPending.innerHTML = "";
      }

      if (compactContainer) {
        compactContainer.innerHTML = [0, 1, 2].map((slotIdx) => {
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
          const tdMatch = pieceTargetsList.find((td) => td.attr === line.attribute);
          const isTarget = tdMatch ? !tdMatch.is_unkept : Boolean(state.targetCounts[line.attribute]);
          const needsUpgradeDot = Boolean(tdMatch && tdMatch.status === "upgrade" && !tdMatch.is_unkept);
          const valStr = line.value ? `${line.value.toFixed(2)}%` : `T${line.tier}`;
          let tierValClass = "";
          if (line.tier === 15) tierValClass = "val-tier-15";
          else if (line.tier >= 12) tierValClass = "val-tier-blue";
          const lockSpan = ltype === "module"
            ? `<span class="badge-lock mod">${UI_SVGS.moduleLock("ui-svg-xs")}</span>`
            : (ltype === "key" ? `<span class="badge-lock key">${UI_SVGS.key("ui-svg-xs")}</span>` : "");
          const upgradeDot = needsUpgradeDot ? '<span class="compact-upgrade-dot" title="数值待升阶"></span>' : "";
          return `
            <div class="compact-slot-badge ${isTarget ? "has-target" : ""}">
              <span class="badge-attr">#${slotIdx + 1} ${_escapeAttr(shortName)}</span>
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

      actions.triggerOptimize();
      actions.saveCurrentCharacterData();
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

      actions.triggerOptimize();
      actions.saveCurrentCharacterData();
    }

    function toggleSlotLock(pieceKey, slotIdx) {
      const gear = state.gearSet[pieceKey];
      if (!gear || !gear.lines[slotIdx]) return;

      const line = gear.lines[slotIdx];
      if (!line.attribute) {
        actions.showToast("该栏位为空，无法锁定！");
        return;
      }

      const currentLock = (line.lock_type === "locked" ? "key" : line.lock_type) || "none";
      if (currentLock === "none") {
        const lockedCount = gear.lines.filter((l) => l.lock_type && l.lock_type !== "none").length;
        if (lockedCount >= 2) {
          actions.showToast("单件装备最多只能锁定 2 个栏位！");
          return;
        }
        line.lock_type = "key";
        line.is_locked = true;
        actions.showToast(`第 #${slotIdx + 1} 栏标为：钥匙临时锁`);
      } else if (currentLock === "key") {
        line.lock_type = "module";
        line.is_locked = true;
        actions.showToast(`第 #${slotIdx + 1} 栏标为：模块永久锁`);
      } else {
        line.lock_type = "none";
        line.is_locked = false;
        actions.showToast(`已解锁第 #${slotIdx + 1} 栏`);
      }

      actions.triggerOptimize();
      actions.saveCurrentCharacterData();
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

      actions.triggerOptimize();
      actions.saveCurrentCharacterData();
      actions.showToast(`已将【${state.pieceNames[piece]}】锁态同步对齐系统推荐方案！`);
    }

    function highlightRecommendedPiece() {
      const res = state.optimizationResult;
      const recPiece = res && res.status === "ready" ? res.recommended_piece : null;
      const recAction = res && res.status === "ready" ? res.action_type : null;
      const isResetRec = recAction === "reset_attributes";

      document.querySelectorAll("#gear-tabs .tab-btn[data-tab]").forEach((btn) => {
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

      state.pieces.forEach((p) => {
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

    return {
      formatTargetChipText,
      setGearTab,
      renderGearCards,
      renderSinglePieceCostDetail,
      renderGearCard,
      onSlotAttributeChange,
      onSlotTierChange,
      toggleSlotLock,
      applyRecommendedLocks,
      highlightRecommendedPiece
    };
  };
})(typeof window !== "undefined" ? window : globalThis);;

// === Module: ui/guidance.js ===
/**
 * Next-Step Guidance (v2.1): step guide, next-step card & mobile dock, Stage-2 downgrade hints,
 * Keep/Apply verdict judge, high-tier discard notice, touch picker sheets & keyboard entry.
 */
(function (global) {
  'use strict';

  const ns = (global.NIKKE_SP_MODULES = global.NIKKE_SP_MODULES || {});

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  const S2_PILL = {
    hold_low: { cls: "s2-hold", text: "低档卡位中" },
    seek_downgrade: { cls: "s2-seek", text: "可降阶提率" },
    delayed_unlock: { cls: "s2-delay", text: "暂缓锁槽" }
  };

  const REASON_TEXT = {
    done: "全部达标，应用后就毕业了",
    hit: "洗到达标档，应用并按提示上锁",
    downgrade: "降到 T1~T5 低档，下一抽更容易中",
    improve: "新结果离目标更近，值得应用",
    keep: "新结果不如现在，保留原数值继续洗"
  };

  function tierClassOf(tier, req) {
    if (tier >= req) return "S";
    if (tier <= 5) return "L";
    if (tier <= 10) return "M";
    return "H";
  }

  ns.createGuidance = function createGuidance(ctx) {
    const { state, UI_SVGS, actions } = ctx;
    const core = () => global.NIKKE_CORE || {};

    if (!state.judge) state.judge = { sig: "", picks: [] };

    /* ------------------------------------------------------------------ */
    /* Step guide (top of main)                                            */
    /* ------------------------------------------------------------------ */
    function renderStepGuide(res) {
      const el = document.getElementById("step-guide");
      if (!el) return;
      const hasGear = state.pieces.some((p) => {
        const g = state.gearSet[p];
        return g && g.lines && g.lines.some((l) => l && l.attribute);
      });
      const hasTargets = Boolean(res && res.status !== "no_targets");
      const ready = Boolean(res && res.status === "ready");
      const done = Boolean(res && res.status === "completed");
      const isReset = ready && res.action_type === "reset_attributes";
      const steps = [
        { key: "gear", label: "录入装备", done: hasGear },
        { key: "targets", label: "选目标", done: hasTargets },
        { key: "roll", label: "按推荐洗", done: done || isReset },
        { key: "judge", label: "判定结果", done: done }
      ];
      let current = steps.findIndex((s) => !s.done);
      if (current === -1) current = steps.length;
      if (ready && current >= 2) current = isReset ? 3 : 2;
      let hint = "";
      if (!hasGear) hint = "先录入装备：点「读取当前页」自动导入，或在下方逐条选择词条和档位。";
      else if (!hasTargets) hint = "再选目标：在「洗练目标组合」里点一个预设，或自己添加属性。";
      else if (done) hint = "全部目标已达成，可以换下一个角色了。";
      else if (isReset) hint = "重设数值后，用「判定器」点出新档位，它会告诉你点【应用】还是【保留】。";
      else if (ready) hint = "照着「下一步」在游戏里操作，洗完把新词条改到装备里，推荐会自动刷新。";
      el.innerHTML = `
        <ol class="step-list">
          ${steps.map((s, i) => {
            const st = s.done && i < current ? "is-done" : (i === current ? "is-current" : "is-todo");
            return `<li class="step-item ${st}" data-step="${s.key}"><span class="step-dot">${s.done && i < current ? "✓" : i + 1}</span><span class="step-label">${s.label}</span></li>`;
          }).join("")}
        </ol>
        ${hint ? `<div class="step-hint">${esc(hint)}</div>` : ""}
      `;
    }

    function onStepGuideClick(e) {
      const item = e.target.closest(".step-item");
      if (!item) return;
      const map = {
        gear: ".gear-section",
        targets: ".targets-section",
        roll: "#master-recommendation-panel",
        judge: "#s2-judge-box, #master-recommendation-panel"
      };
      const target = document.querySelector(map[item.dataset.step] || "");
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    /* ------------------------------------------------------------------ */
    /* Next-step sentence, dock & notices                                 */
    /* ------------------------------------------------------------------ */
    function describeNextStep(res) {
      if (!res || res.status !== "ready") return null;
      const isReset = res.action_type === "reset_attributes";
      const locks = res.locks || [];
      const unlocks = res.unlocks || [];
      const lockTxt = locks.length ? `锁 ${locks.map((i) => "#" + (i + 1)).join(" ")}` : "不锁";
      const unlockTxt = unlocks.length ? `先解 ${unlocks.map((i) => "#" + (i + 1)).join(" ")}` : "";
      const keyTxt = res.key_cost_per_roll > 0 ? ` + ${res.key_cost_per_roll} 钥匙` : "";
      return {
        piece: res.recommended_piece_name || "",
        verb: isReset ? "重设数值" : "变更效果",
        lockTxt,
        unlockTxt,
        costTxt: `${res.cost_per_roll || 1} 石/抽${keyTxt}`,
        after: isReset
          ? "洗完用下方判定器点出新档位，照它点【应用】或【保留】。"
          : "洗完把新词条改到装备里（或点模拟），推荐会自动刷新。"
      };
    }

    function buildNextStepHtml(res) {
      const d = describeNextStep(res);
      if (!d) return "";
      const meta = [d.lockTxt, d.unlockTxt, d.costTxt].filter(Boolean).join(" · ");
      return `
        <div class="next-step-card">
          <div class="ns-kicker">下一步 · 在游戏里</div>
          <div class="ns-main"><span class="ns-piece">${esc(d.piece)}</span> 点「<span class="ns-verb">${d.verb}</span>」</div>
          <div class="ns-meta">${esc(meta)}</div>
          <div class="ns-after">${esc(d.after)}</div>
        </div>
      `;
    }

    function buildHighTierHtml(res) {
      const htd = res && res.high_tier_discard;
      if (!htd || !htd.active) return "";
      const names = (htd.slots || []).map((s) => `#${s.slot + 1} T${s.tier} ${esc(s.attr_short)}`).join("、");
      const saving = Number(htd.saving_modules || 0).toFixed(1);
      if (htd.protected) {
        return `
          <div class="high-tier-alert is-protected">
            <span class="hta-text">已按你的选择保留 ${names}，比省石方案多花 ~${saving} 石。</span>
            <button type="button" class="btn-high-tier-toggle" data-protect="0">改回省石方案</button>
          </div>
        `;
      }
      return `
        <div class="high-tier-alert">
          <span class="hta-text">${UI_SVGS.warn("ui-svg-xs")} 这个推荐会<strong>丢掉 ${names}</strong>，比保留它省 ~${saving} 石。<span class="hta-why">锁住它会让每抽更贵，不如之后再洗回来。</span></span>
          <button type="button" class="btn-high-tier-toggle" data-protect="1">保留它</button>
        </div>
      `;
    }

    function setProtectHighTier(flag) {
      state.protectHighTier = Boolean(flag);
      if (actions.StorageManager) actions.StorageManager.save();
      actions.triggerOptimize();
      actions.showToast(flag ? "已改为保留高档词条" : "已改回省石方案");
    }

    function buildS2BannerHtml(res) {
      const h = res && res.s2_policy_hints;
      if (!h || !h.active || !h.banner_text) return "";
      return `
        <div class="cost-s2-hint-alert" title="公式见「算法推演依据」">
          <span class="s2-hint-text">${esc(h.banner_text)}</span>
        </div>
      `;
    }

    function s2PillForAttr(res, attr) {
      const h = res && res.s2_policy_hints;
      if (!h || !h.active) return "";
      const s = (h.slots || []).find((x) => x.attr === attr);
      if (!s || !S2_PILL[s.status]) return "";
      const p = S2_PILL[s.status];
      return `<span class="s2-chip-pill ${p.cls}" title="${esc(s.tip)}">${p.text}</span>`;
    }

    /* ------------------------------------------------------------------ */
    /* Keep / Apply judge                                                  */
    /* ------------------------------------------------------------------ */
    function _judgeModel(res) {
      const h = res && res.s2_policy_hints;
      if (!h || !h.model || !h.model.req_tiers || h.model.req_tiers.length === 0) return null;
      return h.model;
    }

    function _judgeSig(res, model) {
      return `${res.recommended_piece}|${model.slot_indices.join(",")}|${model.cur_tiers.join(",")}|${model.req_tiers.join(",")}`;
    }

    function _syncJudgeState(res) {
      const model = _judgeModel(res);
      if (!model) return null;
      const sig = _judgeSig(res, model);
      if (state.judge.sig !== sig) state.judge = { sig, picks: model.slot_indices.map(() => null) };
      return model;
    }

    function _verdict(model) {
      const picks = state.judge.picks;
      if (!picks.length || picks.some((p) => p == null)) return null;
      const C = core();
      if (!C.s2_decide_keep_or_apply) return null;
      return C.s2_decide_keep_or_apply(model.req_tiers, model.base_locks, model.cur_tiers, picks);
    }

    function buildJudgeHtml(res) {
      if (!res || res.status !== "ready" || res.action_type !== "reset_attributes") return "";
      const model = _syncJudgeState(res);
      if (!model) return "";
      const gear = state.gearSet[res.recommended_piece] || { lines: [] };
      const rows = model.slot_indices.map((slotIdx, i) => {
        const line = gear.lines[slotIdx] || {};
        const attrShort = state.attributeShort[line.attribute] || line.attribute || "";
        const req = model.req_tiers[i];
        const cur = model.cur_tiers[i];
        const pick = state.judge.picks[i];
        const vals = line.attribute ? state.tierValues[line.attribute] : null;
        let opts = `<option value=""${pick == null ? " selected" : ""}>洗出几档？</option>`;
        for (let t = 15; t >= 1; t--) {
          const v = vals && vals[t - 1] !== undefined ? ` (${vals[t - 1]}%)` : "";
          const mark = t === cur ? " · 当前" : (t >= req ? " ✓" : "");
          const dis = t === cur ? " disabled" : "";
          const sel = t === pick ? " selected" : "";
          opts += `<option value="${t}" class="jt-${tierClassOf(t, req)}"${dis}${sel}>T${t}${v}${mark}</option>`;
        }
        const pickCls = pick != null ? ` jt-${tierClassOf(pick, req)}` : "";
        return `
          <div class="judge-row${pick != null ? " has-pick" : ""}">
            <span class="jr-slot">#${slotIdx + 1} ${esc(attrShort)}</span>
            <span class="jr-meta">T${cur} → T${req}+</span>
            <select class="judge-tier-select${pickCls}" data-judge-row="${i}" aria-label="#${slotIdx + 1} ${esc(attrShort)} 洗出的新档位">${opts}</select>
          </div>
        `;
      }).join("");

      const v = _verdict(model);
      let verdictHtml = `<div class="judge-verdict is-empty">${model.slot_indices.length > 1 ? "每个槽都选上洗出的新档位，" : "选上游戏里洗出的新档位，"}这里会告诉你点哪个按钮。</div>`;
      if (v) {
        const lockTxt = v.lock_slots.length
          ? `，然后锁 ${v.lock_slots.map((i) => "#" + (model.slot_indices[i] + 1)).join(" ")}`
          : (v.hold_unlocked.length ? `，${v.hold_unlocked.map((i) => "#" + (model.slot_indices[i] + 1)).join(" ")} 先别锁` : "");
        verdictHtml = `
          <div class="judge-verdict ${v.apply ? "is-apply" : "is-keep"}">
            <div class="jv-main">点【${v.apply ? "应用" : "保留"}】${esc(lockTxt)}</div>
            <div class="jv-sub">${esc(REASON_TEXT[v.reason] || "")}${v.apply && v.saving >= 0.1 ? `（剩余期望少 ~${v.saving.toFixed(1)} 石）` : ""}</div>
            <div class="jv-actions">
              <button type="button" class="btn-judge-commit">已照做，更新装备</button>
              <button type="button" class="btn-judge-clear">重选</button>
            </div>
          </div>
        `;
      }
      return `
        <div class="s2-judge-box" id="s2-judge-box">
          <div class="judge-title">洗出结果判定器 <small>选游戏里洗出的新档位；电脑可直接敲数字，如 1 3 = T13</small></div>
          ${rows}
          ${verdictHtml}
        </div>
      `;
    }

    function pickJudgeTier(rowIdx, tier) {
      const res = state.optimizationResult;
      const model = _syncJudgeState(res);
      if (!model || rowIdx < 0 || rowIdx >= model.slot_indices.length) return;
      if (tier === model.cur_tiers[rowIdx]) return;
      state.judge.picks[rowIdx] = tier;
      actions.renderRecommendation(res);
    }

    function commitJudge() {
      const res = state.optimizationResult;
      const model = _syncJudgeState(res);
      const v = model && _verdict(model);
      if (!v) return;
      const piece = res.recommended_piece;
      const gear = state.gearSet[piece];
      if (!gear) return;
      const snapshot = JSON.parse(JSON.stringify(gear));
      const locked = gear.lines.filter((l) => l.lock_type && l.lock_type !== "none").length;
      const C = core();
      const modSpent = (C.REROLL_MODULE_COST && C.REROLL_MODULE_COST[Math.min(2, locked)]) || (1 + Math.min(2, locked));
      state.rollHistory.push({ pieceKey: piece, gearSnapshot: snapshot, costDelta: { rolls: 1, modules: modSpent, keys: 0 } });
      if (state.rollHistory.length > 30) state.rollHistory.shift();
      state.simStats.rolls += 1;
      state.simStats.modules += modSpent;
      if (v.apply) {
        model.slot_indices.forEach((slotIdx, i) => {
          const line = gear.lines[slotIdx];
          if (!line) return;
          line.tier = state.judge.picks[i];
          if (line.attribute && state.tierValues[line.attribute]) {
            line.value = state.tierValues[line.attribute][line.tier - 1] || 0;
          }
        });
      }
      state.judge = { sig: "", picks: [] };
      actions.triggerOptimize();
      actions.saveCurrentCharacterData();
      actions.showToast(v.apply ? "已应用新数值，推荐已刷新" : "已保留原数值，继续洗");
    }

    function clearJudge() {
      state.judge.picks = state.judge.picks.map(() => null);
      actions.renderRecommendation(state.optimizationResult);
    }

    /** Whole-roll Keep/Apply for the simulator (returns null when no model applies). */
    function simulatorVerdict(piece, oldGear, newGear) {
      const res = state.optimizationResult;
      if (!res || res.recommended_piece !== piece || res.action_type !== "reset_attributes") return null;
      const model = _judgeModel(res);
      const C = core();
      if (!model || !C.s2_decide_keep_or_apply) return null;
      const oldT = model.slot_indices.map((i) => (oldGear.lines[i] || {}).tier);
      const newT = model.slot_indices.map((i) => (newGear.lines[i] || {}).tier);
      if (oldT.some((t) => !t) || newT.some((t) => !t)) return null;
      const v = C.s2_decide_keep_or_apply(model.req_tiers, model.base_locks, oldT, newT);
      const changes = model.slot_indices.map((slotIdx, i) => `#${slotIdx + 1} T${oldT[i]}→T${newT[i]}`).join("，");
      const label = { done: "达标", hit: "达标", downgrade: "降阶提率", improve: "更接近目标", keep: "" }[v.reason] || "";
      const rolled = model.slot_indices.map((slotIdx, i) => `#${slotIdx + 1} T${newT[i]}`).join("，");
      v.message = v.apply ? `应用：${changes}${label ? `（${label}）` : ""}` : `保留：洗出 ${rolled} 不划算，维持原档`;
      return v;
    }

    /* ------------------------------------------------------------------ */
    /* Mobile dock                                                         */
    /* ------------------------------------------------------------------ */
    let dockObserver = null;
    let decisionVisible = false;

    function renderDock(res) {
      const dock = document.getElementById("next-step-dock");
      if (!dock) return;
      const d = describeNextStep(res);
      if (!d) {
        dock.classList.remove("is-ready");
        dock.innerHTML = "";
        return;
      }
      const isReset = res.action_type === "reset_attributes";
      dock.innerHTML = `
        <div class="dock-text">
          <span class="dock-kicker">下一步</span>
          <span class="dock-main">${esc(d.piece)} · ${d.verb} · ${esc(d.lockTxt)}${d.unlockTxt ? " · " + esc(d.unlockTxt) : ""} · ${esc(d.costTxt)}</span>
        </div>
        <button type="button" class="btn-dock-go">${isReset ? "去判定" : "看详情"}</button>
      `;
      dock.classList.add("is-ready");
      _updateDockVisibility();
      _ensureObserver();
    }

    function _updateDockVisibility() {
      const dock = document.getElementById("next-step-dock");
      if (!dock) return;
      dock.classList.toggle("is-hidden", decisionVisible);
    }

    function _ensureObserver() {
      if (dockObserver || typeof IntersectionObserver === "undefined") return;
      const panel = document.getElementById("master-recommendation-panel");
      if (!panel) return;
      dockObserver = new IntersectionObserver((entries) => {
        entries.forEach((en) => { decisionVisible = en.isIntersecting && en.intersectionRatio > 0.15; });
        _updateDockVisibility();
      }, { threshold: [0, 0.15, 0.5] });
      dockObserver.observe(panel);
    }

    function onDockClick(e) {
      if (!e.target.closest(".btn-dock-go, .dock-text")) return;
      if (state.collapseStates && state.collapseStates.decision && actions.toggleModuleCollapse) {
        actions.toggleModuleCollapse("decision");
      }
      const target = document.getElementById("s2-judge-box") || document.getElementById("master-recommendation-panel");
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    /* ------------------------------------------------------------------ */
    /* Touch picker sheet (coarse pointers) & keyboard entry              */
    /* ------------------------------------------------------------------ */
    const isCoarse = () => Boolean(global.matchMedia && global.matchMedia("(pointer: coarse)").matches);

    function _sheetEl() {
      let sheet = document.getElementById("picker-sheet");
      if (!sheet) {
        sheet = document.createElement("div");
        sheet.id = "picker-sheet";
        sheet.className = "picker-sheet-backdrop";
        sheet.style.display = "none";
        document.body.appendChild(sheet);
        sheet.addEventListener("click", (e) => {
          if (e.target === sheet || e.target.closest(".btn-sheet-close")) closeSheet();
          const opt = e.target.closest(".sheet-opt");
          if (opt && !opt.disabled && sheet._onPick) {
            const cb = sheet._onPick;
            closeSheet();
            cb(opt.dataset.value);
          }
        });
      }
      return sheet;
    }

    function closeSheet() {
      const sheet = document.getElementById("picker-sheet");
      if (sheet) {
        sheet.style.display = "none";
        sheet.innerHTML = "";
        sheet._onPick = null;
      }
    }

    function openSheetForSelect(sel) {
      const row = sel.closest(".slot-row");
      const isTier = sel.classList.contains("slot-tier-select");
      const sheet = _sheetEl();
      const slotLabel = row ? `${state.pieceNames[row.dataset.piece] || ""} #${parseInt(row.dataset.slot, 10) + 1}` : "";
      let body = "";
      if (isTier) {
        const attr = row ? ((state.gearSet[row.dataset.piece] || { lines: [] }).lines[parseInt(row.dataset.slot, 10)] || {}).attribute : null;
        const vals = attr ? state.tierValues[attr] : null;
        let cells = "";
        for (let t = 15; t >= 1; t--) {
          const tone = t === 15 ? "t15" : (t >= 12 ? "blue" : (t >= 6 ? "mid" : "low"));
          const v = vals && vals[t - 1] !== undefined ? `<small>${vals[t - 1]}%</small>` : "";
          cells += `<button type="button" class="sheet-opt tier-cell tone-${tone}${String(t) === sel.value ? " is-selected" : ""}" data-value="${t}">T${t}${v}</button>`;
        }
        body = `<div class="sheet-grid tier-grid">${cells}</div>`;
      } else {
        const targets = Object.keys(state.targetCounts || {});
        const opts = Array.from(sel.options).map((o) => ({ value: o.value, text: o.dataset.baseName || o.textContent, disabled: o.disabled }));
        const sorted = opts.slice(1).sort((a, b) => (targets.includes(b.value) ? 1 : 0) - (targets.includes(a.value) ? 1 : 0));
        const chip = (o) => `<button type="button" class="sheet-opt attr-cell${targets.includes(o.value) ? " is-target" : ""}${o.value === sel.value ? " is-selected" : ""}" data-value="${esc(o.value)}"${o.disabled ? " disabled" : ""}>${esc(o.text)}</button>`;
        body = `<div class="sheet-grid attr-grid">${sorted.map(chip).join("")}<button type="button" class="sheet-opt attr-cell is-empty" data-value="">清空此槽</button></div>`;
      }
      sheet.innerHTML = `
        <div class="picker-sheet" role="dialog" aria-label="${isTier ? "选择档位" : "选择词条"}">
          <div class="sheet-head"><span>${esc(slotLabel)} · ${isTier ? "选择档位" : "选择词条"}</span><button type="button" class="btn-sheet-close">完成</button></div>
          ${body}
        </div>
      `;
      sheet._onPick = (value) => {
        sel.value = value;
        sel.dispatchEvent(new Event("change", { bubbles: true }));
      };
      sheet.style.display = "flex";
    }

    function setupInputEnhancements() {
      const container = document.getElementById("gear-cards-container");
      if (container) {
        let touchStart = null;
        container.addEventListener("touchstart", (e) => {
          const sel = e.target.closest("select.slot-select");
          touchStart = sel && e.touches[0] ? { sel, x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
        }, { passive: true });
        container.addEventListener("touchend", (e) => {
          const sel = e.target.closest("select.slot-select");
          if (!sel || sel.disabled || !touchStart || touchStart.sel !== sel || !isCoarse()) return;
          const t = e.changedTouches[0];
          if (t && (Math.abs(t.clientX - touchStart.x) > 10 || Math.abs(t.clientY - touchStart.y) > 10)) return;
          e.preventDefault();
          openSheetForSelect(sel);
        });

        // Desktop keyboard: digits type a tier (1 3 = T13), L toggles the row lock
        let buf = "";
        let bufTimer = null;
        container.addEventListener("keydown", (e) => {
          const sel = e.target.closest && e.target.closest("select.slot-select");
          if (!sel) return;
          const row = sel.closest(".slot-row");
          if (e.key === "l" || e.key === "L") {
            e.preventDefault();
            if (row) actions.toggleSlotLock(row.dataset.piece, parseInt(row.dataset.slot, 10));
            return;
          }
          if (!sel.classList.contains("slot-tier-select") || !/^[0-9]$/.test(e.key)) return;
          e.preventDefault();
          buf += e.key;
          if (bufTimer) clearTimeout(bufTimer);
          let n = parseInt(buf, 10);
          if (n > 15 || buf.length > 2) { buf = e.key; n = parseInt(buf, 10); }
          const commit = () => {
            const val = parseInt(buf, 10);
            buf = "";
            if (val >= 1 && val <= 15) {
              sel.value = String(val);
              sel.dispatchEvent(new Event("change", { bubbles: true }));
            }
          };
          if (n >= 2 || buf.length === 2) commit();
          else bufTimer = setTimeout(commit, 550);
        });
      }

      // Judge keyboard entry: digits pick a tier for the next unpicked slot
      let jbuf = "";
      let jTimer = null;
      global.addEventListener("keydown", (e) => {
        const tag = document.activeElement ? document.activeElement.tagName.toLowerCase() : "";
        if (tag === "input" || tag === "textarea" || tag === "select") return;
        if (!/^[0-9]$/.test(e.key) || e.ctrlKey || e.metaKey || e.altKey) return;
        const res = state.optimizationResult;
        const model = _judgeModel(res);
        if (!model || !document.getElementById("s2-judge-box")) return;
        e.preventDefault();
        jbuf += e.key;
        if (jTimer) clearTimeout(jTimer);
        const commit = () => {
          const val = parseInt(jbuf, 10);
          jbuf = "";
          _syncJudgeState(res);
          let row = state.judge.picks.findIndex((p) => p == null);
          if (row === -1) row = state.judge.picks.length - 1;
          if (val >= 1 && val <= 15) pickJudgeTier(row, val);
        };
        const n = parseInt(jbuf, 10);
        if (n >= 2 || jbuf.length === 2) commit();
        else jTimer = setTimeout(commit, 550);
      });
    }

    function onPanelChange(e) {
      const sel = e.target.closest && e.target.closest(".judge-tier-select");
      if (!sel) return false;
      const row = parseInt(sel.dataset.judgeRow, 10);
      const t = parseInt(sel.value, 10);
      if (Number.isFinite(t)) pickJudgeTier(row, t);
      else { _syncJudgeState(state.optimizationResult); state.judge.picks[row] = null; actions.renderRecommendation(state.optimizationResult); }
      return true;
    }

    function onPanelClick(e) {
      if (e.target.closest(".btn-judge-commit")) { commitJudge(); return true; }
      if (e.target.closest(".btn-judge-clear")) { clearJudge(); return true; }
      const ht = e.target.closest(".btn-high-tier-toggle");
      if (ht) { setProtectHighTier(ht.dataset.protect === "1"); return true; }
      return false;
    }

    function markCompactCards() {
      state.pieces.forEach((p) => {
        const card = document.getElementById(`gear-card-${p}`);
        if (!card) return;
        const g = state.gearSet[p];
        const filled = Boolean(g && g.lines && g.lines.some((l) => l && l.attribute));
        card.classList.toggle("auto-compact", filled);
        const head = card.querySelector(".gear-card-head .gear-name-badge");
        if (head && !head.querySelector(".gear-compact-toggle")) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "gear-compact-toggle";
          btn.dataset.piece = p;
          head.appendChild(btn);
        }
        const btn = head && head.querySelector(".gear-compact-toggle");
        if (btn) btn.textContent = card.classList.contains("user-expanded") ? "收起" : "编辑";
      });
    }

    function toggleCardExpanded(piece) {
      const card = document.getElementById(`gear-card-${piece}`);
      if (!card) return;
      card.classList.toggle("user-expanded");
      markCompactCards();
    }

    function renderGuidance(res) {
      renderStepGuide(res);
      renderDock(res);
      markCompactCards();
    }

    return {
      renderGuidance,
      renderStepGuide,
      onStepGuideClick,
      buildNextStepHtml,
      buildHighTierHtml,
      buildS2BannerHtml,
      buildJudgeHtml,
      s2PillForAttr,
      simulatorVerdict,
      onDockClick,
      toggleCardExpanded,
      onGuidancePanelClick: onPanelClick,
      onGuidancePanelChange: onPanelChange,
      setupInputEnhancements,
      setProtectHighTier,
      closeSheet
    };
  };
})(typeof window !== "undefined" ? window : globalThis);;

// === Module: ui/decision_panel.js ===
/**
 * Optimization Decision Panel, Backpack Confidence Calculator & Decision Tree Renderer.
 */
(function (global) {
  'use strict';

  const ns = (global.NIKKE_SP_MODULES = global.NIKKE_SP_MODULES || {});

  ns.createDecisionPanel = function createDecisionPanel(ctx) {
    const { state, UI_SVGS, actions } = ctx;

    function triggerOptimize() {
      if (!global.NIKKE_CORE || !global.NIKKE_CORE.OverloadOptimizer) {
        actions.renderTargetSummary(null);
        actions.renderSecondaryTargetsUI(null);
        return;
      }

      try {
        const optimizer = new global.NIKKE_CORE.OverloadOptimizer(state.gearSet, {
          target_counts: state.targetCounts,
          min_tiers: state.minTiers,
          lock_mode: state.lockMode,
          strategy_mode: state.strategyMode,
          secondary_attrs: state.secondaryAttrs,
          secondary_min_tier: state.secondaryMinTier,
          inventory: state.inventory,
          protect_high_tier: Boolean(state.protectHighTier)
        });

        const res = optimizer.compute_next_best_action();
        state.optimizationResult = res;

        actions.renderTargetSummary(res);
        actions.renderSecondaryTargetsUI(res);
        actions.renderRouteSpeedWarning(res);
        actions.renderGearCards();
        renderRecommendation(res);
        if (actions.renderGuidance) actions.renderGuidance(res);
      } catch (e) {
        console.error("Optimization failed:", e);
        actions.renderTargetSummary(null);
        actions.renderSecondaryTargetsUI(null);
        actions.renderRouteSpeedWarning(null);
      }
    }

    function _areLocksSyncedWithRec(res) {
      if (!res || !res.recommended_piece || !state.gearSet[res.recommended_piece]) return true;
      const gear = state.gearSet[res.recommended_piece];
      const recMap = res.recommended_lock_map || {};
      for (let idx = 0; idx < 3; idx++) {
        const line = gear.lines[idx];
        const curLock = (line && line.lock_type === "locked" ? "key" : (line && line.lock_type)) || "none";
        const recLock = recMap[String(idx)] || "none";
        if (curLock !== recLock) return false;
      }
      return true;
    }

    function _buildCompletedActionsHtml() {
      const undoCount = state.rollHistory.length;
      const hasSimStats = state.simStats && state.simStats.rolls > 0;
      if (!hasSimStats && undoCount === 0) return "";
      const simPillText = `${state.simStats.rolls}抽 · ${state.simStats.modules}石/${state.simStats.keys}钥 ↺`;
      const undoLabel = undoCount > 0 ? `撤回(${undoCount})` : "撤回";
      return `
        <div class="decision-actions">
          ${hasSimStats ? `<button type="button" class="sim-counter-pill" title="点击清零本次模拟统计">${simPillText}</button>` : ""}
          ${undoCount > 0 ? `<button type="button" class="btn-undo-roll" title="撤回上一抽 (Ctrl+Z)">${undoLabel}</button>` : ""}
        </div>
      `;
    }

    function renderRecommendation(res) {
      const panel = document.getElementById("master-recommendation-panel");
      if (!panel || !res) return;

      panel.classList.toggle("collapsed", !!state.collapseStates.decision);

      const activeEl = document.activeElement;
      let restoreFocusSelector = null;
      if (activeEl && panel.contains(activeEl)) {
        if (activeEl.classList.contains("calc-input-modules")) restoreFocusSelector = ".calc-input-modules";
        else if (activeEl.classList.contains("calc-input-keys")) restoreFocusSelector = ".calc-input-keys";
      }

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
        const completedActionsHtml = _buildCompletedActionsHtml();
        panel.innerHTML = `
          <div class="decision-card">
            <div class="decision-header-row">
              <div class="decision-heading">
                <div class="decision-heading-left">
                  <span class="icon" style="color: var(--accent-green);">✓</span>
                  <span class="title">目标组合已全部达成！</span>
                </div>
              </div>
              ${completedActionsHtml}
            </div>
            <div class="rationale-box" style="border-color: rgba(142, 192, 164, 0.35); background: rgba(142, 192, 164, 0.08);">
              <p style="color: var(--accent-green); font-weight: 600;">${res.rationale || "4件装备已完全满足您设定的目标词条与阶级要求，无需继续消耗资源！"}</p>
            </div>
          </div>
        `;
        return;
      }

      const pieceName = res.recommended_piece_name || "头部";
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

      const unlockChips = unlocks.map((u) => `<span class="slot-rec-badge rec-unlock" title="该栏位尚未达标，需先解除锁定">解#${u + 1}</span>`).join(" ");
      let locksBadge = "0 锁直接洗 (1石/抽)";
      if (lockDetails.length > 0) {
        const lockChips = lockDetails.map((ld) => {
          const isMod = ld.lock_type === "module";
          const cls = isMod ? "hl-lock-mod" : "hl-lock-key";
          const icon = isMod ? UI_SVGS.moduleLock("ui-svg-xs") : UI_SVGS.key("ui-svg-xs");
          return `<span class="${cls}" title="${ld.reason || ""}">#${ld.slot + 1}${icon}</span>`;
        }).join(" ");
        locksBadge = `${lockChips}${unlockChips ? ` ${unlockChips}` : ""} <button type="button" class="btn-apply-rec-locks" title="将右侧手标锁态对齐推荐方案">${UI_SVGS.sync("ui-svg-xs")} 同步</button>`;
      } else if (locks.length > 0) {
        locksBadge = `锁 #${locks.map((i) => i + 1).join(", ")}${unlockChips ? ` ${unlockChips}` : ""} <button type="button" class="btn-apply-rec-locks" title="将右侧手标锁态对齐推荐方案">${UI_SVGS.sync("ui-svg-xs")} 同步</button>`;
      } else if (unlocks.length > 0) {
        locksBadge = `${unlockChips} <button type="button" class="btn-apply-rec-locks" title="将右侧手标锁态对齐推荐方案">${UI_SVGS.sync("ui-svg-xs")} 同步</button>`;
      }

      const recTargets = res.recommended_targets || [];
      const targetChipsHtml = recTargets.map((td) => {
        const info = actions.formatTargetChipText(td);
        const tip = td.is_unkept
          ? "当前位于非保留槽位，重随词条时将直接洗掉，不计入保留目标位"
          : (td.is_reduced_by_sum
            ? `全局总和已由其他部位垫高，本件仅需 ${td.attr_short} ≥${td.min_value.toFixed(2)}% (T${td.min_tier}+) 即可达标`
            : `${td.attr_name}: 目标 T${td.min_tier}+ (${td.min_value.toFixed(2)}%)`);
        const s2Pill = actions.s2PillForAttr ? actions.s2PillForAttr(res, td.attr) : "";
        return `<span class="rec-target-chip ${info.cls}" title="${tip}">${info.text}${s2Pill}</span>`;
      }).join("");
      const lockSynced = _areLocksSyncedWithRec(res);

      const treeHtml = (res.decision_tree || []).map((node) => {
        let typeClass = "tree-pivot";
        if (node.type === "success") typeClass = "tree-success";
        else if (node.type === "retry") typeClass = "tree-retry";
        else if (node.type === "downgrade") typeClass = "tree-downgrade";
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
        .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
        .split("\n\n")
        .map((p) => `<p class="rationale-para">${p}</p>`)
        .join("");

      const currentMods = state.inventory.modules !== undefined ? state.inventory.modules : 50;
      const currentKeys = state.inventory.keys !== undefined ? state.inventory.keys : 200;
      const isGlobalScope = state.calcScope === "global";
      const scopeMods = isGlobalScope ? totalRemMods : expectedMods;
      const scopeKeys = isGlobalScope ? totalRemKeys : expectedKeys;
      const gStats = res.global_stats || {};
      const shapeK = isGlobalScope
        ? Math.max(2, Object.values(gStats.deficits || {}).reduce((a, b) => a + b, 0) || 2)
        : Math.max(1, recTargets.filter((t) => t.status !== "satisfied").length || 1);

      const hasExactPieceCdf = !isGlobalScope && typeof res.piece_exact_cdf_prob === "number";
      const hasExactGlobalCdf = isGlobalScope && typeof res.global_exact_cdf_prob === "number";
      let probMod = 1.0;
      let overallProb = 1.0;
      if (hasExactPieceCdf) {
        probMod = res.piece_exact_cdf_prob;
        overallProb = probMod;
        if (scopeKeys > 0 && global.NIKKE_CORE && global.NIKKE_CORE.compute_erlang_cdf) {
          const probKey = global.NIKKE_CORE.compute_erlang_cdf(currentKeys, scopeKeys, shapeK);
          overallProb = Math.min(probMod, probKey);
        }
      } else if (hasExactGlobalCdf) {
        probMod = res.global_exact_cdf_prob;
        overallProb = probMod;
        if (scopeKeys > 0 && global.NIKKE_CORE && global.NIKKE_CORE.compute_erlang_cdf) {
          const probKey = global.NIKKE_CORE.compute_erlang_cdf(currentKeys, scopeKeys, shapeK);
          overallProb = Math.min(probMod, probKey);
        }
      } else if (global.NIKKE_CORE && global.NIKKE_CORE.compute_erlang_cdf) {
        probMod = global.NIKKE_CORE.compute_erlang_cdf(currentMods, scopeMods, shapeK);
        overallProb = probMod;
        if (scopeKeys > 0) {
          const probKey = global.NIKKE_CORE.compute_erlang_cdf(currentKeys, scopeKeys, shapeK);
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
      const cdfMethodLabel = (hasExactPieceCdf || hasExactGlobalCdf) ? "精确分布" : "Erlang";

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
                <span class="subtitle">${state.strategyMode === "speed" ? `${UI_SVGS.bolt("ui-svg-xs")} 速成` : `${UI_SVGS.crown("ui-svg-xs")} 极限`}</span>
              </div>
              <button type="button" class="btn-collapse-toggle btn-collapse-decision" title="${state.collapseStates.decision ? "展开决策栏" : "折叠决策栏"}">
                <span class="collapse-icon">${state.collapseStates.decision ? UI_SVGS.chevronDown("ui-svg-sm") : UI_SVGS.chevronUp("ui-svg-sm")}</span>
              </button>
            </div>
            <div class="decision-actions">
              <button type="button" class="btn-simulate-roll" title="按推荐最优操作模拟一次 (空格键)">${recSimLabel}</button>
              <button type="button" class="btn-simulate-alt" title="手动改洗另一项操作">${altSimLabel}</button>
              ${hasSimStats ? `<button type="button" class="sim-counter-pill" title="点击清零本次模拟统计">${simPillText}</button>` : ""}
              <button type="button" class="btn-undo-roll" title="撤回上一抽 (Ctrl+Z)">${undoLabel}</button>
            </div>
          </div>

          ${actions.buildNextStepHtml ? actions.buildNextStepHtml(res) : ""}
          ${actions.buildHighTierHtml ? actions.buildHighTierHtml(res) : ""}
          ${actions.buildS2BannerHtml ? actions.buildS2BannerHtml(res) : ""}

          <div class="action-highlight-grid">
            <div class="highlight-card">
              <span class="highlight-label">推荐部位</span>
              <span class="highlight-value piece">${pieceName}</span>
            </div>
            <div class="highlight-card">
              <span class="highlight-label">推荐操作</span>
              <span class="highlight-value action">${isReset ? "重设数值" : "变更效果"}</span>
            </div>
            <div class="highlight-card">
              <span class="highlight-label">锁定建议</span>
              <span class="highlight-value locks-cell">${locksBadge}</span>
            </div>
          </div>

          <div class="decision-targets-bar">
            <span class="dt-label">目标词条:</span>
            <div class="dt-chips">${targetChipsHtml || '<span class="rec-target-chip chip-missing">暂无分配目标</span>'}</div>
            ${!lockSynced ? `<span class="dt-unsynced-warn" title="当前用户实际锁态与推荐方案不一致，可点击同步对齐">${UI_SVGS.warn("ui-svg-xs")} 锁未对齐</span>` : ""}
          </div>

          ${actions.buildJudgeHtml ? actions.buildJudgeHtml(res) : ""}

          <div class="cost-card ${isSpeedWarn ? "speed-warn-highlight" : ""}">
            <div class="cost-row">
              <span class="cost-label">单次洗练消耗:</span>
              <span class="cost-val">${costPerRoll} 模块${keyCostPerRoll > 0 ? ` + ${keyCostPerRoll} 钥匙` : ""}${permFee > 0 ? ` <em class="perm-fee-tag">(新${UI_SVGS.moduleLock("ui-svg-xs")}首付${permFee}石)</em>` : ""}</span>
            </div>
            <div class="cost-row" title="短期目标(${shortKindLabel}): 中位P50=${stBudget ? stBudget.p50_modules : 0}石 · 90%≤${shortP90Val}石 · 95%≤${shortP95Val}石">
              <span class="cost-label">${UI_SVGS.bolt("ui-svg-xs")} 短期(${shortKindLabel}):</span>
              <span class="cost-val">~${shortModsVal} 石 <small class="cost-p90-pill">(90% ≤${shortP90Val}石)</small></span>
            </div>
            <div class="cost-row" title="毕业目标(全达标): 中位P50=${grBudget ? grBudget.p50_modules : 0}石 · 90%≤${gradP90Val}石 · 95%≤${gradP95Val}石">
              <span class="cost-label">${UI_SVGS.crown("ui-svg-xs")} 当前件毕业 <small>(${res.stage1_modules}+${res.stage2_modules})</small>:</span>
              <span class="cost-val gold">~${expectedMods} 石${expectedKeys > 0 ? ` + ${expectedKeys} 钥` : ""} <small class="cost-p90-pill">(90% ≤${gradP90Val}石)</small></span>
            </div>
            <div class="cost-row">
              <span class="cost-label">全身 4 件剩余总期望:</span>
              <span class="cost-val cyan">~${totalRemMods} 石${totalRemKeys > 0 ? ` + ${totalRemKeys} 钥` : ""}</span>
            </div>
            ${isSpeedWarn ? `
              <div class="cost-speed-warn-alert">
                <span class="csw-text">${UI_SVGS.warn("ui-svg-xs")} <strong>高配后期风险</strong>：${speedWarn.total_primary_lines}条/均阶T${Number(speedWarn.avg_target_tier).toFixed(1)} 用【速成】易锁1槽或次优后槽，后续提阶可能更费石。</span>
                <button type="button" class="btn-switch-ceiling">${UI_SVGS.crown("ui-svg-xs")} 切极限</button>
              </div>
            ` : ""}
          </div>

          <div class="calc-box">
            <div class="calc-head-row">
              <div class="calc-title">${UI_SVGS.gem("ui-svg-xs")} 背包达成率 (${lockModeLabel} · ${cdfMethodLabel}):</div>
              <div class="calc-scope-group">
                <button type="button" class="btn-calc-scope ${!isGlobalScope ? "active" : ""}" data-scope="piece">当前件</button>
                <button type="button" class="btn-calc-scope ${isGlobalScope ? "active" : ""}" data-scope="global">全身4件</button>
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
              <span>石差: <strong style="color:${modDiff >= 0 ? "var(--accent-green)" : "var(--accent-gold)"};">${modDiff >= 0 ? `+${modDiff.toFixed(0)}` : modDiff.toFixed(0)}</strong></span>
              <span>钥差: <strong style="color:${keyDiff >= 0 ? "var(--accent-green)" : "var(--accent-gold)"};">${keyDiff >= 0 ? `+${keyDiff}` : keyDiff}</strong></span>
            </div>
          </div>

          <div class="decision-tree-box">
            <div class="tree-title"><span>If-Then 现场应对速查:</span></div>
            <div class="tree-list">${treeHtml}</div>
          </div>

          <div class="rationale-box rationale-accordion ${state.rationaleOpen ? "open" : ""}">
            <button type="button" class="btn-toggle-rationale" title="展开/收起详细数学推演依据">
              <span class="rationale-title">算法推演依据</span>
              <span class="accordion-arrow">${state.rationaleOpen ? `${UI_SVGS.chevronUp("ui-svg-xs")} 收起` : `${UI_SVGS.chevronDown("ui-svg-xs")} 展开明细`}</span>
            </button>
            <div class="rationale-body" style="${state.rationaleOpen ? "" : "display:none;"}">
              ${rationaleFormatted}
            </div>
          </div>
        </div>
      `;

      if (restoreFocusSelector) {
        const nextInput = panel.querySelector(restoreFocusSelector);
        if (nextInput) nextInput.focus();
      }
    }

    let _optDebounceTimer = null;
    function triggerOptimizeDebounced() {
      if (_optDebounceTimer) clearTimeout(_optDebounceTimer);
      _optDebounceTimer = setTimeout(() => { _optDebounceTimer = null; triggerOptimize(); }, 200);
    }

    function onInventoryInputChange(type, val) {
      state.inventory[type] = Math.max(0, parseInt(val, 10) || 0);
      actions.StorageManager.save();
      triggerOptimizeDebounced();
    }

    return {
      triggerOptimize,
      triggerOptimizeDebounced,
      renderRecommendation,
      onInventoryInputChange
    };
  };
})(typeof window !== "undefined" ? window : globalThis);;

// === Module: ui/simulator.js ===
/**
 * Roll Simulator, Bounded Undo Stack (30 steps) & Keyboard Shortcuts (Space / Ctrl+Z).
 */
(function (global) {
  'use strict';

  const ns = (global.NIKKE_SP_MODULES = global.NIKKE_SP_MODULES || {});

  ns.createSimulator = function createSimulator(ctx) {
    const { state, actions } = ctx;
    let lastSpaceRepeatTs = 0;

    function _cloneSingleGear(gear) {
      return {
        lines: [0, 1, 2].map((idx) => {
          const l = (gear && gear.lines && gear.lines[idx]) || {};
          return {
            attribute: l.attribute || null,
            tier: l.tier || 11,
            value: l.value || 0,
            lock_type: l.lock_type || "none",
            is_locked: Boolean(l.is_locked || (l.lock_type && l.lock_type !== "none"))
          };
        })
      };
    }

    function simulateRoll(actionType = "auto") {
      if (!state.optimizationResult) return;
      const res = state.optimizationResult;
      let piece = res.recommended_piece;
      if (state.activeGearTab && state.activeGearTab !== "all" && state.gearSet[state.activeGearTab]) {
        piece = state.activeGearTab;
      }
      if (!piece || !state.gearSet[piece]) return;

      const gear = state.gearSet[piece];

      let targetAction = actionType;
      if (targetAction === "auto") {
        targetAction = (piece === res.recommended_piece && res.action_type === "reset_attributes")
          ? "reset_attributes"
          : "change_effects";
      }

      if (targetAction === "reset_attributes") {
        const hasAttributes = gear.lines.some((l) => l.attribute);
        if (!hasAttributes) {
          actions.showToast("当前部位暂无任何词条，无法重设数值，请先【洗词条】！");
          return;
        }
        const unlockedAttrs = gear.lines.filter((l) => l.attribute && (!l.lock_type || l.lock_type === "none"));
        if (unlockedAttrs.length === 0) {
          actions.showToast("所有词条均已被锁定，无法重新设置数值！");
          return;
        }
      }

      const activeLocks = gear.lines.filter((l) => l.lock_type && l.lock_type !== "none");
      const lockedCount = Math.min(2, activeLocks.length);
      const modLocksCount = activeLocks.filter((l) => l.lock_type === "module").length;
      const modSpent = (global.NIKKE_CORE && global.NIKKE_CORE.REROLL_MODULE_COST && global.NIKKE_CORE.REROLL_MODULE_COST[lockedCount]) || (1 + lockedCount);
      const keyTable = (global.NIKKE_CORE && global.NIKKE_CORE.CUSTOM_LOCK_KEY_COST) || [0, 20, 30, 40];
      let keySpent = 0;
      for (let kIdx = modLocksCount + 1; kIdx <= lockedCount; kIdx++) {
        keySpent += keyTable[kIdx] || 0;
      }

      state.rollHistory.push({
        pieceKey: piece,
        gearSnapshot: _cloneSingleGear(gear),
        costDelta: { rolls: 1, modules: modSpent, keys: keySpent }
      });
      if (state.rollHistory.length > 30) state.rollHistory.shift();

      state.simStats.rolls += 1;
      state.simStats.modules += modSpent;
      state.simStats.keys += keySpent;

      let rolledState = null;
      if (targetAction === "reset_attributes") {
        if (global.NIKKE_CORE && global.NIKKE_CORE.roll_reset_attributes) {
          rolledState = global.NIKKE_CORE.roll_reset_attributes(gear);
        }
      } else {
        if (global.NIKKE_CORE && global.NIKKE_CORE.roll_change_effects) {
          rolledState = global.NIKKE_CORE.roll_change_effects(gear);
        }
      }

      let verdict = null;
      if (rolledState) {
        const rolledDict = (typeof rolledState.to_dict === "function") ? rolledState.to_dict() : rolledState;
        rolledDict.lines.forEach((l) => {
          l.is_locked = Boolean(l.lock_type && l.lock_type !== "none");
          if (l.attribute && state.tierValues[l.attribute] && l.tier) {
            l.value = state.tierValues[l.attribute][l.tier - 1] || 0;
          }
        });
        // v2.1: the in-game Keep/Apply choice covers the whole roll; follow the optimal verdict
        if (targetAction === "reset_attributes" && actions.simulatorVerdict) {
          verdict = actions.simulatorVerdict(piece, gear, rolledDict);
        }
        if (!verdict || verdict.apply) state.gearSet[piece] = rolledDict;
      }

      actions.triggerOptimize();
      actions.saveCurrentCharacterData();

      if (verdict) {
        actions.showToast(`${verdict.message} (-${modSpent}石${keySpent > 0 ? ` -${keySpent}钥` : ""})`);
      } else if (targetAction === "reset_attributes") {
        actions.showToast(`已模拟重设数值【${state.pieceNames[piece]}】(-${modSpent}石${keySpent > 0 ? ` -${keySpent}钥` : ""})`);
      } else {
        actions.showToast(`已模拟变更效果【${state.pieceNames[piece]}】(-${modSpent}石${keySpent > 0 ? ` -${keySpent}钥` : ""})`);
      }
    }

    function undoSimulateRoll() {
      if (state.rollHistory.length === 0) {
        actions.showToast("无可撤回的模拟记录");
        return;
      }

      const last = state.rollHistory.pop();
      state.gearSet[last.pieceKey] = last.gearSnapshot;
      if (last.costDelta) {
        state.simStats.rolls = Math.max(0, state.simStats.rolls - (last.costDelta.rolls || 1));
        state.simStats.modules = Math.max(0, state.simStats.modules - (last.costDelta.modules || 0));
        state.simStats.keys = Math.max(0, state.simStats.keys - (last.costDelta.keys || 0));
      }

      actions.triggerOptimize();
      actions.saveCurrentCharacterData();
      actions.showToast("已撤回上一步模拟洗练！");
    }

    function setupKeyboardShortcuts() {
      window.addEventListener("keydown", (e) => {
        const activeTag = document.activeElement ? document.activeElement.tagName.toLowerCase() : "";
        if (activeTag === "input" || activeTag === "textarea" || activeTag === "select") return;

        if (e.code === "Space") {
          e.preventDefault();
          if (e.repeat) {
            const now = Date.now();
            if (now - lastSpaceRepeatTs < 60) return;
            lastSpaceRepeatTs = now;
          }
          simulateRoll();
        } else if (e.ctrlKey && e.code === "KeyZ") {
          e.preventDefault();
          undoSimulateRoll();
        }
      });
    }

    return {
      simulateRoll,
      undoSimulateRoll,
      setupKeyboardShortcuts
    };
  };
})(typeof window !== "undefined" ? window : globalThis);;
