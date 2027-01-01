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
})(typeof window !== "undefined" ? window : globalThis);
