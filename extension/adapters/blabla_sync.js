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
})(typeof window !== "undefined" ? window : globalThis);
