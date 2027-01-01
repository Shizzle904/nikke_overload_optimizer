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
})(typeof window !== "undefined" ? window : globalThis);
