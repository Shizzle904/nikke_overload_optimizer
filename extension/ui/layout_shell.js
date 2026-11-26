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
})(typeof window !== "undefined" ? window : globalThis);
