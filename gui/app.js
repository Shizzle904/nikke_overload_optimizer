/**
 * NIKKE Overload Gear Optimizer - Pure Vanilla ES6 Reactive Controller (v4.0 Single-HTML)
 * Zero external backend server dependencies, 100% offline, ultra-fast, modern flat UI.
 * Powered by client-side NIKKE_CORE algorithm engine and LocalStorage persistence.
 * Author: Shizzle
 */

// Global App State
const state = {
  pieces: ["head", "torso", "arms", "legs"],
  pieceNames: {
    head: "头部",
    torso: "躯干",
    arms: "手部",
    legs: "脚部"
  },
  attributes: {},
  attributeNames: {},
  attributeShort: {},
  tierValues: {},
  templates: [],
  activeTemplateId: "standard_dps",
  lockMode: "key", // 'key' (一次性钥匙锁) or 'module' (模块永久锁)
  strategyMode: "speed", // 'speed' (🚀 速成达标) or 'ceiling' (👑 极限上限)
  activeMobileGearTab: "all", // 'all', 'head', 'torso', 'arms', 'legs'

  // Account & Character Hierarchical State
  accounts: [],
  account: null,
  activeCharacterId: "char_1",

  // Current 4-piece gear set (Clean starter)
  gearSet: {
    head: { lines: [{ attribute: null, tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] },
    torso: { lines: [{ attribute: null, tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] },
    arms: { lines: [{ attribute: null, tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] },
    legs: { lines: [{ attribute: null, tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] }
  },

  // Target specifications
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

  // Backpack Inventory for Probability Calculator
  inventory: {
    modules: 50,
    keys: 200
  },

  // Simulation Roll Undo History
  rollHistory: [],

  optimizationResult: null,
  isLoading: false
};
window.appState = state;

const DEFAULT_CLEAN_GEAR = {
  head: { lines: [{ attribute: null, tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] },
  torso: { lines: [{ attribute: null, tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] },
  arms: { lines: [{ attribute: null, tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] },
  legs: { lines: [{ attribute: null, tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] }
};

// LocalStorage Account & Character Storage Management
// =========================================================================

const LocalStorageAccountManager = {
  APP_STATE_KEY: "nikke_app_state",
  ACCOUNTS_KEY: "nikke_accounts",
  ACTIVE_ACCOUNT_KEY: "nikke_active_account_id",

  getAppState() {
    try {
      const raw = localStorage.getItem(this.APP_STATE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return {
      last_active_account_id: "account_default",
      last_active_character_id: "char_1",
      lock_mode: "key",
      strategy_mode: "speed"
    };
  },

  saveAppState(appState) {
    try {
      localStorage.setItem(this.APP_STATE_KEY, JSON.stringify(appState));
    } catch (e) {}
  },

  loadAllAccountsMap() {
    try {
      const raw = localStorage.getItem(this.ACCOUNTS_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return {};
  },

  listAccounts() {
    try {
      const accountsMap = this.loadAllAccountsMap();
      return Object.values(accountsMap).map(a => ({
        account_id: a.account_id,
        commander_name: a.commander_name || "指挥官",
        uid: a.uid || "",
        character_count: Object.keys(a.characters || {}).length,
        updated_at: a.updated_at || ""
      }));
    } catch (e) {}
    return [];
  },

  loadAccount(accountId) {
    if (!accountId) return null;
    const map = this.loadAllAccountsMap();
    return map[accountId] || null;
  },

  saveAccount(acc) {
    if (!acc || !acc.account_id) return "account_default";
    const map = this.loadAllAccountsMap();
    acc.updated_at = new Date().toISOString();
    map[acc.account_id] = acc;
    try {
      localStorage.setItem(this.ACCOUNTS_KEY, JSON.stringify(map));
      localStorage.setItem(this.ACTIVE_ACCOUNT_KEY, acc.account_id);
    } catch (e) {
      console.error("Save account failed:", e);
    }
    return acc.account_id;
  },

  getOrCreateActiveAccount() {
    const activeId = localStorage.getItem(this.ACTIVE_ACCOUNT_KEY) || "account_default";
    let acc = this.loadAccount(activeId);
    if (!acc) {
      const map = this.loadAllAccountsMap();
      const firstId = Object.keys(map)[0];
      if (firstId) {
        acc = map[firstId];
      } else {
        acc = {
          account_id: "account_default",
          commander_name: "指挥官",
          uid: "",
          cookie: "",
          active_character_id: "char_1",
          characters: {
            char_1: {
              id: "char_1",
              name: "角色 1",
              share_url: "",
              template_id: "standard_dps",
              target_counts: { elemental_damage: 4, atk: 4, max_ammo: 2 },
              min_tiers: { elemental_damage: 11, atk: 11, max_ammo: 11 },
              gear_set: JSON.parse(JSON.stringify(DEFAULT_CLEAN_GEAR)),
              updated_at: new Date().toISOString()
            }
          },
          updated_at: new Date().toISOString()
        };
        this.saveAccount(acc);
      }
    }
    return acc;
  },

  deleteAccount(accountId) {
    const map = this.loadAllAccountsMap();
    delete map[accountId];
    try {
      localStorage.setItem(this.ACCOUNTS_KEY, JSON.stringify(map));
      const remainingIds = Object.keys(map);
      if (remainingIds.length > 0) {
        localStorage.setItem(this.ACTIVE_ACCOUNT_KEY, remainingIds[0]);
      } else {
        localStorage.removeItem(this.ACTIVE_ACCOUNT_KEY);
      }
    } catch (e) {}
  },

  importAccountJson(rawJson, overwrite = false) {
    try {
      const data = typeof rawJson === "string" ? JSON.parse(rawJson) : rawJson;
      if (data.characters || data.account_id) {
        const accId = data.account_id || ("acc_" + Date.now());
        const existing = this.loadAccount(accId);
        if (existing && !overwrite) {
          return {
            conflict: true,
            account_id: accId,
            message: `已存在同名或同ID账号【${existing.commander_name || accId}】，是否覆盖该账号数据？`
          };
        }
        data.account_id = accId;
        this.saveAccount(data);
        return { success: true, account: data, message: `成功导入账号【${data.commander_name || '指挥官'}】！` };
      }
      return { success: false, message: "未能识别有效账号结构" };
    } catch (e) {
      return { success: false, message: "JSON解析错误: " + e.message };
    }
  }
};

// =========================================================================
// Account & Character UI Integration
// =========================================================================

function initAccountSystem() {
  state.accounts = LocalStorageAccountManager.listAccounts();
  state.account = LocalStorageAccountManager.getOrCreateActiveAccount();

  const chars = state.account.characters || {};
  if (Object.keys(chars).length === 0) {
    chars["char_1"] = {
      id: "char_1",
      name: "角色 1",
      share_url: "",
      template_id: "standard_dps",
      target_counts: { elemental_damage: 4, atk: 4, max_ammo: 2 },
      min_tiers: { elemental_damage: 11, atk: 11, max_ammo: 11 },
      gear_set: JSON.parse(JSON.stringify(DEFAULT_CLEAN_GEAR))
    };
    state.account.characters = chars;
  }

  state.activeCharacterId = state.account.active_character_id;
  if (!state.activeCharacterId || !chars[state.activeCharacterId]) {
    state.activeCharacterId = Object.keys(chars)[0] || "char_1";
    state.account.active_character_id = state.activeCharacterId;
  }

  renderAccountAndCharacterSelect();
  loadCharacterData(state.activeCharacterId, false);
}

function updateCookieHealthBadge() {
  const badge = document.getElementById("cookie-health-badge");
  const text = document.getElementById("cookie-health-text");
  if (!badge) return;
  const hasCookie = !!(state.account && state.account.cookie && state.account.cookie.trim());
  if (hasCookie) {
    badge.className = "cookie-health-badge valid";
    badge.title = "Blablalink 登录 Cookies 已就绪 (可一键同步游戏内真实超载装备)";
    if (text) text.innerText = "Cookies 已就绪";
  } else {
    badge.className = "cookie-health-badge unconfigured";
    badge.title = "未配置 Cookies，点击进入配置或使用书签脚本导入";
    if (text) text.innerText = "免Cookie/书签导入";
  }
}

function renderAccountAndCharacterSelect() {
  const accSel = document.getElementById("account-select");
  const charSel = document.getElementById("character-select");

  if (accSel) {
    if (state.accounts && state.accounts.length > 0) {
      accSel.innerHTML = state.accounts.map(a => {
        const isSel = state.account && a.account_id === state.account.account_id;
        const charCount = a.character_count != null ? a.character_count : 1;
        return `<option value="${a.account_id}" ${isSel ? 'selected' : ''}>${a.commander_name || '指挥官'} (${charCount} 角色)</option>`;
      }).join("");
    } else if (state.account) {
      accSel.innerHTML = `<option value="${state.account.account_id}" selected>${state.account.commander_name || '指挥官'}</option>`;
    }
  }

  if (charSel && state.account && state.account.characters) {
    charSel.innerHTML = Object.values(state.account.characters).map(c => {
      const isSel = c.id === state.activeCharacterId;
      return `<option value="${c.id}" ${isSel ? 'selected' : ''}>${c.name}</option>`;
    }).join("");
  }

  updateCookieHealthBadge();
}

function syncCurrentCharacterData() {
  if (!state.account || !state.account.characters) return;
  const c = state.account.characters[state.activeCharacterId];
  if (c) {
    c.gear_set = JSON.parse(JSON.stringify(state.gearSet));
    c.template_id = state.activeTemplateId;
    c.target_counts = JSON.parse(JSON.stringify(state.targetCounts));
    c.min_tiers = JSON.parse(JSON.stringify(state.minTiers));
    c.updated_at = new Date().toISOString();
  }
  state.account.active_character_id = state.activeCharacterId;
}

function syncCurrentTargetsToProfile() {
  syncCurrentCharacterData();
  saveAccountToDisk(true);
}

function saveAccountToDisk(silent = false) {
  if (!state.account) return;
  syncCurrentCharacterData();
  LocalStorageAccountManager.saveAccount(state.account);
  state.accounts = LocalStorageAccountManager.listAccounts();
  renderAccountAndCharacterSelect();
  if (!silent) {
    const charName = state.account.characters[state.activeCharacterId]?.name || "当前角色";
    showToast(`已成功保存账号【${state.account.commander_name}】旗下【${charName}】的数据到浏览器！`);
  }
}

function saveCurrentAccountData() {
  saveAccountToDisk(false);
}

function loadCharacterData(characterId, shouldOptimize = true) {
  if (!state.account || !state.account.characters) return;
  const c = state.account.characters[characterId];
  if (!c) return;

  state.activeCharacterId = characterId;
  state.account.active_character_id = characterId;

  const rawGear = c.gear_set || c.gearSet || DEFAULT_CLEAN_GEAR;
  const newGear = {};
  state.pieces.forEach(p => {
    const pData = rawGear[p] || { lines: [] };
    const lines = (pData.lines || []).map(l => ({
      attribute: l.attribute || null,
      tier: l.tier || 11,
      lock_type: l.lock_type || (l.is_locked ? "key" : "none")
    }));
    while (lines.length < 3) {
      lines.push({ attribute: null, tier: 11, lock_type: "none" });
    }
    newGear[p] = { lines: lines.slice(0, 3) };
  });
  state.gearSet = newGear;

  if (c.target_counts && Object.keys(c.target_counts).length > 0) {
    state.activeTemplateId = c.template_id || "custom";
    state.targetCounts = JSON.parse(JSON.stringify(c.target_counts));
    state.minTiers = JSON.parse(JSON.stringify(c.min_tiers || {}));
    renderTemplates();
    renderCustomTargetBuilder();
  } else if (c.template_id) {
    selectTemplate(c.template_id, false);
  } else {
    selectTemplate("standard_dps", false);
  }

  state.pieces.forEach(p => renderGearCard(p));
  renderAccountAndCharacterSelect();

  if (shouldOptimize) {
    triggerOptimize();
  }
}

function onAccountSelectChange(accId) {
  saveAccountToDisk(true);
  const acc = LocalStorageAccountManager.loadAccount(accId);
  if (acc) {
    state.account = acc;
    state.accounts = LocalStorageAccountManager.listAccounts();
    const chars = state.account.characters || {};
    state.activeCharacterId = state.account.active_character_id || Object.keys(chars)[0] || "char_1";
    loadCharacterData(state.activeCharacterId, true);
    showToast(`已切换至账号【${state.account.commander_name}】`);
  }
}

function onCharacterSelectChange(charId) {
  syncCurrentCharacterData();
  saveAccountToDisk(true);
  loadCharacterData(charId, true);
}

function promptNewAccount() {
  const name = prompt("请输入新建指挥官/账号名称（例如：国服主号、国际服小号）：");
  if (!name || !name.trim()) return;
  saveAccountToDisk(true);

  const accId = "acc_" + Date.now();
  const newAcc = {
    account_id: accId,
    commander_name: name.trim(),
    uid: "",
    cookie: "",
    active_character_id: "char_1",
    characters: {
      char_1: {
        id: "char_1",
        name: "角色 1",
        share_url: "",
        template_id: state.activeTemplateId || "standard_dps",
        target_counts: JSON.parse(JSON.stringify(state.targetCounts)),
        min_tiers: JSON.parse(JSON.stringify(state.minTiers)),
        gear_set: JSON.parse(JSON.stringify(DEFAULT_CLEAN_GEAR))
      }
    }
  };
  LocalStorageAccountManager.saveAccount(newAcc);
  state.account = newAcc;
  state.accounts = LocalStorageAccountManager.listAccounts();
  state.activeCharacterId = "char_1";
  renderAccountAndCharacterSelect();
  loadCharacterData("char_1", true);
  showToast(`已新建并切换至账号【${name.trim()}】！`);
}

function promptNewCharacter() {
  const name = prompt("请输入新建角色名称（例如：爱丽丝、灰姑娘、神罚）：");
  if (!name || !name.trim()) return;
  syncCurrentCharacterData();
  saveAccountToDisk(true);

  const charId = "char_" + Date.now();
  state.account.characters[charId] = {
    id: charId,
    name: name.trim(),
    share_url: "",
    template_id: state.activeTemplateId || "standard_dps",
    target_counts: JSON.parse(JSON.stringify(state.targetCounts)),
    min_tiers: JSON.parse(JSON.stringify(state.minTiers)),
    gear_set: JSON.parse(JSON.stringify(DEFAULT_CLEAN_GEAR))
  };
  state.account.active_character_id = charId;
  saveAccountToDisk(true);

  state.activeCharacterId = charId;
  renderAccountAndCharacterSelect();
  loadCharacterData(charId, true);
  showToast(`已在账号【${state.account.commander_name}】下新建角色【${name.trim()}】！`);
}

function deleteCurrentCharacter() {
  if (!state.account || !state.account.characters) return;
  const chars = state.account.characters;
  const charKeys = Object.keys(chars);

  if (charKeys.length <= 1) {
    if (confirm("当前是本账号唯一的角色，确定要清空此角色装备吗？")) {
      resetCurrentGear();
    }
    return;
  }

  const curCharName = chars[state.activeCharacterId]?.name || "当前角色";
  if (!confirm(`确定要从账号【${state.account.commander_name}】中删除角色【${curCharName}】吗？`)) {
    return;
  }

  delete chars[state.activeCharacterId];
  state.activeCharacterId = Object.keys(chars)[0];
  state.account.active_character_id = state.activeCharacterId;
  saveAccountToDisk(true);

  renderAccountAndCharacterSelect();
  loadCharacterData(state.activeCharacterId, true);
  showToast(`已删除角色【${curCharName}】`);
}

function deleteCurrentAccount() {
  if (!state.account) return;
  const accList = state.accounts || [];
  const curName = state.account.commander_name || "当前账号";

  if (accList.length <= 1) {
    if (!confirm(`确定要清空并重置当前账号【${curName}】吗？\n（因为这是唯一的账号，清空后将重置为全新的默认空白账号）`)) {
      return;
    }
    LocalStorageAccountManager.deleteAccount(state.account.account_id);
    state.account = LocalStorageAccountManager.getOrCreateActiveAccount();
    state.accounts = LocalStorageAccountManager.listAccounts();
    const chars = state.account.characters || {};
    state.activeCharacterId = Object.keys(chars)[0] || "char_1";
    renderAccountAndCharacterSelect();
    loadCharacterData(state.activeCharacterId, true);
    showToast(`已清空重置账号【${curName}】`);
    return;
  }

  if (!confirm(`确定要彻底删除账号【${curName}】及其下的所有角色配置吗？此操作无法撤销！`)) {
    return;
  }

  LocalStorageAccountManager.deleteAccount(state.account.account_id);
  state.accounts = LocalStorageAccountManager.listAccounts();
  const nextAccId = state.accounts[0]?.account_id || "account_default";
  state.account = LocalStorageAccountManager.loadAccount(nextAccId) || LocalStorageAccountManager.getOrCreateActiveAccount();
  const chars = state.account.characters || {};
  state.activeCharacterId = state.account.active_character_id || Object.keys(chars)[0] || "char_1";
  renderAccountAndCharacterSelect();
  loadCharacterData(state.activeCharacterId, true);
  showToast(`已删除账号【${curName}】并切换至【${state.account.commander_name}】`);
}

function resetCurrentGear() {
  if (!confirm("确定要一键清空当前4件装备的全部词条并重置为初始空装备吗？")) {
    return;
  }
  state.gearSet = JSON.parse(JSON.stringify(DEFAULT_CLEAN_GEAR));
  state.pieces.forEach(p => renderGearCard(p));
  syncCurrentCharacterData();
  saveAccountToDisk(true);
  triggerOptimize();
  showToast("当前角色4件装备已全部清空重置");
}

function exportAccountWithDialog() {
  syncCurrentCharacterData();
  const acc = state.account || LocalStorageAccountManager.getOrCreateActiveAccount();
  const cmdName = (acc.commander_name || "指挥官").replace(/[/\\?%*:|"<>]/g, "").trim() || "指挥官";
  const defaultFname = `【NIKKE】${cmdName}_账号存档.json`;

  const blob = new Blob([JSON.stringify(acc, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = defaultFname;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast(`账号存档已成功导出为: ${defaultFname}`);
}

function importAccountFromJsonFile(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const content = e.target.result;
      const parsed = JSON.parse(content);

      let res = LocalStorageAccountManager.importAccountJson(parsed, false);
      if (res.conflict) {
        const shouldOverwrite = confirm(res.message);
        if (shouldOverwrite) {
          res = LocalStorageAccountManager.importAccountJson(parsed, true);
        } else {
          showToast("已取消导入覆盖");
          return;
        }
      }

      if (res.success && res.account) {
        state.account = res.account;
        state.accounts = LocalStorageAccountManager.listAccounts();
        const chars = state.account.characters || {};
        state.activeCharacterId = state.account.active_character_id || Object.keys(chars)[0] || "char_1";
        loadCharacterData(state.activeCharacterId, true);
        showToast(res.message || "成功导入账号存档数据！");
      } else {
        alert("导入失败: " + (res.message || "未能识别有效数据"));
      }
    } catch (err) {
      alert("导入文件解析发生异常: " + err.message);
    } finally {
      event.target.value = "";
    }
  };
  reader.readAsText(file);
}

// =========================================================================
// Strategy Mode & Lock Mode Toggles
// =========================================================================

function setStrategyMode(mode) {
  state.strategyMode = mode;
  const appState = LocalStorageAccountManager.getAppState();
  appState.strategy_mode = mode;
  LocalStorageAccountManager.saveAppState(appState);

  const btnSpeed = document.getElementById("btn-strat-speed");
  const btnCeiling = document.getElementById("btn-strat-ceiling");
  if (btnSpeed && btnCeiling) {
    btnSpeed.classList.toggle("active", mode === "speed");
    btnCeiling.classList.toggle("active", mode === "ceiling");
  }

  showToast(`已切换路线至：${mode === 'speed' ? '🚀 速成达标 (理论最快达成目标)' : '👑 极限上限 (核心后置·终局最优)'}`);
  triggerOptimize();
}

function setLockMode(mode) {
  state.lockMode = mode;
  const appState = LocalStorageAccountManager.getAppState();
  appState.lock_mode = mode;
  LocalStorageAccountManager.saveAppState(appState);

  const btnKey = document.getElementById("btn-mode-key");
  const btnModule = document.getElementById("btn-mode-module");
  if (btnKey && btnModule) {
    btnKey.classList.toggle("active", mode === "key");
    btnModule.classList.toggle("active", mode === "module");
  }

  state.pieces.forEach(p => renderGearCard(p));
  triggerOptimize();
}

// =========================================================================
// Mobile Gear Tab Filter Switcher
// =========================================================================

function setMobileGearTab(tab) {
  state.activeMobileGearTab = tab;
  const tabBtns = document.querySelectorAll(".mobile-tab-btn");
  tabBtns.forEach(btn => {
    btn.classList.toggle("active", btn.getAttribute("onclick") === `setMobileGearTab('${tab}')`);
  });
  const grid = document.getElementById("gear-cards-grid");
  if (grid) {
    grid.setAttribute("data-active-tab", tab);
  }
}

// =========================================================================
// Gear Rendering & Line Modification
// =========================================================================

function getTierStyleClass(tier) {
  if (tier <= 11) return "tier-white-black";
  if (tier <= 14) return "tier-white-blue";
  return "tier-black-blue";
}

function getLockBtnHtml(lockType, pieceKey, idx) {
  if (lockType === "key") {
    return `<button type="button" class="lock-btn lock-btn-key" onclick="cycleLock('${pieceKey}', ${idx})" title="钥匙锁 (每次洗练消耗钥匙)">🔑 钥匙</button>`;
  } else if (lockType === "module") {
    return `<button type="button" class="lock-btn lock-btn-module" onclick="cycleLock('${pieceKey}', ${idx})" title="模块永久锁 (已支付石头锁定)">🔷 模块</button>`;
  }
  return `<button type="button" class="lock-btn lock-btn-none" onclick="cycleLock('${pieceKey}', ${idx})" title="未锁定 (点击切换锁定)">🔓 解锁</button>`;
}

function renderGearCard(pieceKey) {
  const card = document.getElementById(`gear-card-${pieceKey}`);
  if (!card) return;

  const slotsContainer = card.querySelector(".gear-slots-container");
  if (!slotsContainer) return;

  const gear = state.gearSet[pieceKey];
  const chosenAttrs = gear.lines.map(l => l.attribute).filter(Boolean);

  slotsContainer.innerHTML = gear.lines.map((line, idx) => {
    const otherChosenAttrs = chosenAttrs.filter((a, i) => i !== idx);

    const optionsHtml = Object.entries(state.attributeNames).map(([key, name]) => {
      const isSelected = line.attribute === key;
      const isDuplicate = otherChosenAttrs.includes(key);
      const disabledAttr = (isDuplicate && !isSelected) ? 'disabled style="color: #64748b;"' : '';
      const dupLabel = (isDuplicate && !isSelected) ? ` (本件已选)` : '';
      return `<option value="${key}" ${isSelected ? 'selected' : ''} ${disabledAttr}>${name}${dupLabel}</option>`;
    }).join("");

    let tierSelectHtml = "";
    if (line.attribute && state.tierValues[line.attribute]) {
      const tiers = state.tierValues[line.attribute];
      const tierOpts = [];
      for (let t = 15; t >= 1; t--) {
        const val = tiers[t - 1];
        let label = `T${t} (${val.toFixed(2)}% 白字)`;
        if (t >= 15) label = `T15 (${val.toFixed(2)}% 极值黑字)`;
        else if (t >= 12) label = `T${t} (${val.toFixed(2)}% 蓝字)`;
        tierOpts.push(`<option value="${t}" ${t === line.tier ? 'selected' : ''}>${label}</option>`);
      }
      const tierStyleClass = getTierStyleClass(line.tier);
      tierSelectHtml = `
        <select class="tier-select ${tierStyleClass}" 
          onchange="onTierSelectChange('${pieceKey}', ${idx}, this.value)"
          title="下拉选择数值阶级 (T1~T15)">
          ${tierOpts.join("")}
        </select>
      `;
    } else {
      tierSelectHtml = `
        <select class="tier-select tier-disabled" disabled>
          <option>-- 未开出/空 --</option>
        </select>
      `;
    }

    return `
      <div class="slot-row">
        <div class="slot-col-idx">#${idx + 1}</div>
        <div class="slot-col-select">
          <select class="flat-select" onchange="onAttributeChange('${pieceKey}', ${idx}, this.value)">
            <option value="none" ${!line.attribute ? 'selected' : ''}>-- 空/未激活 --</option>
            ${optionsHtml}
          </select>
        </div>
        <div class="slot-col-tier">
          ${tierSelectHtml}
        </div>
        <div class="slot-col-lock">
          ${getLockBtnHtml(line.lock_type, pieceKey, idx)}
        </div>
      </div>
    `;
  }).join("");
}

function cycleLock(pieceKey, lineIdx) {
  const line = state.gearSet[pieceKey].lines[lineIdx];
  if (line.lock_type === "none") {
    line.lock_type = "key";
  } else if (line.lock_type === "key") {
    line.lock_type = "module";
  } else {
    line.lock_type = "none";
  }
  renderGearCard(pieceKey);
  triggerOptimize();
}

function onAttributeChange(pieceKey, lineIdx, newAttr) {
  const line = state.gearSet[pieceKey].lines[lineIdx];
  line.attribute = newAttr === "none" ? null : newAttr;
  renderGearCard(pieceKey);
  triggerOptimize();
}

function onTierSelectChange(pieceKey, lineIdx, tierVal) {
  const line = state.gearSet[pieceKey].lines[lineIdx];
  line.tier = parseInt(tierVal, 10) || 11;
  renderGearCard(pieceKey);
  triggerOptimize();
}

// =========================================================================
// Target Presets & Custom Target Builder
// =========================================================================

function selectTemplate(templateId, shouldOptimize = true) {
  state.activeTemplateId = templateId;
  const tmpl = state.templates.find(t => t.id === templateId);
  if (tmpl && templateId !== "custom") {
    state.targetCounts = JSON.parse(JSON.stringify(tmpl.targets));
    state.minTiers = JSON.parse(JSON.stringify(tmpl.min_tiers || {}));
  }

  renderTemplates();
  renderCustomTargetBuilder();
  syncCurrentTargetsToProfile();

  if (shouldOptimize) {
    triggerOptimize();
  }
}

function renderTemplates() {
  const container = document.getElementById("template-pills-container");
  if (!container) return;

  container.innerHTML = state.templates.map(t => {
    const isActive = t.id === state.activeTemplateId;
    return `
      <div 
        class="template-pill ${isActive ? 'active' : ''}" 
        onclick="selectTemplate('${t.id}')"
        title="${t.desc}">
        <span class="pill-name">${t.name}</span>
      </div>
    `;
  }).join("");
}

function renderCustomTargetBuilder() {
  const container = document.getElementById("custom-targets-container");
  if (!container) return;

  const entries = Object.entries(state.targetCounts);
  if (entries.length === 0) {
    container.innerHTML = `<div class="empty-hint">当前未设置任何目标词条，请在上方选择预设模板或点击“添加目标属性”。</div>`;
    return;
  }

  container.innerHTML = entries.map(([attrKey, count]) => {
    const currentMinTier = state.minTiers[attrKey] || 11;
    const attrOptions = Object.entries(state.attributeNames).map(([k, name]) => {
      return `<option value="${k}" ${k === attrKey ? 'selected' : ''}>${name}</option>`;
    }).join("");

    let tierOptions = "";
    for (let t = 15; t >= 1; t--) {
      let label = `T${t} (门槛)`;
      if (t >= 15) label = `T15 (满级黑字)`;
      else if (t >= 12) label = `T${t} (蓝字门槛)`;
      tierOptions += `<option value="${t}" ${t === currentMinTier ? 'selected' : ''}>${label}</option>`;
    }

    return `
      <div class="custom-target-row" data-attr="${attrKey}">
        <div class="target-field-select">
          <select class="flat-select" onchange="onCustomTargetAttrChange('${attrKey}', this.value)">
            ${attrOptions}
          </select>
        </div>
        <div class="target-field-count">
          <span class="field-prefix">条数:</span>
          <select class="flat-select select-compact" onchange="onCustomTargetCountChange('${attrKey}', this.value)">
            <option value="1" ${count === 1 ? 'selected' : ''}>1 条</option>
            <option value="2" ${count === 2 ? 'selected' : ''}>2 条</option>
            <option value="3" ${count === 3 ? 'selected' : ''}>3 条</option>
            <option value="4" ${count === 4 ? 'selected' : ''}>4 条</option>
          </select>
        </div>
        <div class="target-field-tier">
          <span class="field-prefix">最低:</span>
          <select class="flat-select select-compact" onchange="onCustomTargetTierChange('${attrKey}', this.value)">
            ${tierOptions}
          </select>
        </div>
        <button type="button" class="btn-remove-target" onclick="removeCustomTargetRow('${attrKey}')" title="移除此目标">✕</button>
      </div>
    `;
  }).join("");
}

function onCustomTargetAttrChange(oldAttr, newAttr) {
  if (oldAttr === newAttr) return;
  const count = state.targetCounts[oldAttr] || 4;
  const tier = state.minTiers[oldAttr] || 11;

  delete state.targetCounts[oldAttr];
  delete state.minTiers[oldAttr];

  state.targetCounts[newAttr] = count;
  state.minTiers[newAttr] = tier;
  state.activeTemplateId = "custom";

  renderTemplates();
  renderCustomTargetBuilder();
  syncCurrentTargetsToProfile();
  triggerOptimize();
}

function onCustomTargetCountChange(attr, newCount) {
  state.targetCounts[attr] = parseInt(newCount, 10) || 1;
  state.activeTemplateId = "custom";
  renderTemplates();
  syncCurrentTargetsToProfile();
  triggerOptimize();
}

function onCustomTargetTierChange(attr, newTier) {
  state.minTiers[attr] = parseInt(newTier, 10) || 11;
  state.activeTemplateId = "custom";
  renderTemplates();
  syncCurrentTargetsToProfile();
  triggerOptimize();
}

function addNewCustomTargetRow() {
  const existingAttrs = Object.keys(state.targetCounts);
  const avail = Object.keys(state.attributeNames).find(a => !existingAttrs.includes(a));
  if (!avail) {
    showToast("所有 9 种属性已全部添加到目标中！");
    return;
  }
  state.targetCounts[avail] = 4;
  state.minTiers[avail] = 11;
  state.activeTemplateId = "custom";

  renderTemplates();
  renderCustomTargetBuilder();
  syncCurrentTargetsToProfile();
  triggerOptimize();
}

function removeCustomTargetRow(attr) {
  delete state.targetCounts[attr];
  delete state.minTiers[attr];
  state.activeTemplateId = "custom";

  renderTemplates();
  renderCustomTargetBuilder();
  syncCurrentTargetsToProfile();
  triggerOptimize();
}

// =========================================================================
// Optimization Dispatcher (Native JavaScript Engine)
// =========================================================================

function triggerOptimize() {
  state.isLoading = true;
  try {
    const gearSetObj = {};
    for (const p of state.pieces) {
      const pData = state.gearSet[p] || { lines: [] };
      const lines = (pData.lines || []).map(ld => NIKKE_CORE.LineState.from_dict(ld));
      gearSetObj[p] = new NIKKE_CORE.GearState(lines);
    }

    const optimizer = new NIKKE_CORE.OverloadOptimizer(
      gearSetObj,
      state.targetCounts,
      state.minTiers,
      state.lockMode,
      state.strategyMode || "speed"
    );

    const data = optimizer.compute_next_best_action();
    state.optimizationResult = data;
    renderRecommendation();
    renderAllGearCardsHighlight();
    renderTargetSummary();
    updateMobileActionBar();
  } catch (err) {
    console.error("Optimize execution failed:", err);
  } finally {
    state.isLoading = false;
  }
}

function updateMobileActionBar() {
  const textEl = document.getElementById("mobile-rec-text");
  if (textEl && state.optimizationResult) {
    const p = state.optimizationResult.recommended_piece;
    if (p) {
      const actName = state.optimizationResult.action_type === "reset_attributes" ? "重置数值" : "变更效果";
      const cost = state.optimizationResult.cost_per_roll || 1;
      textEl.innerText = `🎯 推荐:【${state.pieceNames[p]}】${actName} (${cost}模块/抽)`;
    } else {
      textEl.innerText = `🎉 恭喜！全身词条已全部达标`;
    }
  }
}

function renderAllGearCardsHighlight() {
  state.pieces.forEach(p => {
    const card = document.getElementById(`gear-card-${p}`);
    if (!card) return;
    const isFocus = state.optimizationResult && state.optimizationResult.recommended_piece === p;
    card.classList.toggle("recommended-focus", isFocus);
    const focusBadge = card.querySelector(".focus-badge");
    if (focusBadge) {
      focusBadge.style.display = isFocus ? "inline-flex" : "none";
    }
  });
}

function renderTargetSummary() {
  const container = document.getElementById("target-badges-container");
  const totalBadge = document.getElementById("progress-total-badge");
  if (!container || !state.optimizationResult || !state.optimizationResult.global_stats) return;

  const stats = state.optimizationResult.global_stats;
  const targetSums = stats.target_sums || {};
  const totalGoals = Object.keys(stats.target_counts).length;
  let satisfiedGoals = 0;

  const badgesHtml = Object.entries(stats.target_counts).map(([attr, reqCnt]) => {
    const currCnt = stats.current_counts[attr] || 0;
    const totalSum = stats.total_sums[attr] || 0;
    const reqSum = targetSums[attr] || 0;
    const isDone = totalSum >= (reqSum - 0.001);
    const name = state.attributeNames[attr] || attr;

    if (isDone) satisfiedGoals++;

    return `
      <div class="target-badge ${isDone ? 'badge-done' : ''}">
        <span class="badge-title">${name}</span>
        <span class="badge-ratio">${totalSum.toFixed(2)}% / ${reqSum.toFixed(2)}%</span>
        <span class="badge-sum">(${currCnt} / ${reqCnt}条)</span>
        ${isDone ? '<span class="badge-check">✓ 达标</span>' : ''}
      </div>
    `;
  }).join("");

  container.innerHTML = badgesHtml;
  if (totalBadge) {
    const isAllDone = stats.is_all_satisfied || (satisfiedGoals >= totalGoals);
    totalBadge.innerText = `总体达标: ${satisfiedGoals} / ${totalGoals} 项 (综合数值)`;
    totalBadge.style.background = isAllDone ? "rgba(16, 185, 129, 0.25)" : "rgba(6, 182, 212, 0.15)";
    totalBadge.style.color = isAllDone ? "var(--accent-emerald)" : "var(--accent-cyan)";
  }
}

// =========================================================================
// Decision Master Card & Probability Calculator Rendering
// =========================================================================

function renderRecommendation() {
  const panel = document.getElementById("master-recommendation-panel");
  if (!panel || !state.optimizationResult) return;

  const res = state.optimizationResult;

  if (res.status === "completed") {
    panel.innerHTML = `
      <div class="decision-card completed-card">
        <div class="decision-card-head">
          <div class="decision-title">
            <span class="decision-icon">🎉</span>
            <span class="decision-heading">目标组合全部达成！</span>
          </div>
        </div>
        <div class="decision-body">
          <p class="rationale-text" style="color: #6ee7b7; font-size: 14px;">${res.rationale}</p>
        </div>
      </div>
    `;
    return;
  }

  const pieceName = res.recommended_piece_name;
  const actionName = res.action_name;
  const locks = res.locks || [];
  const costPerRoll = res.cost_per_roll;
  const keyCostPerRoll = res.key_cost_per_roll || 0;
  const expectedModules = res.expected_modules;
  const expectedKeys = res.expected_keys || 0;

  let locksBadge = "";
  if (locks.length === 0) {
    locksBadge = `<span class="badge-tag tag-green">0 锁裸洗 (最省石头)</span>`;
  } else {
    const lockIndicesStr = locks.map(i => `#${i + 1}`).join(", ");
    locksBadge = `<span class="badge-tag tag-yellow">锁定第 ${lockIndicesStr} 栏</span>`;
  }

  const treeHtml = (res.decision_tree || []).map(node => {
    let typeClass = "tree-pivot";
    if (node.type === "success") typeClass = "tree-success";
    else if (node.type === "retry") typeClass = "tree-retry";

    return `
      <div class="tree-item ${typeClass}">
        <span class="tree-cond">${node.condition}</span>
        <span class="tree-arrow">➔</span>
        <span class="tree-action">${node.action}</span>
      </div>
    `;
  }).join("");

  const rationaleFormatted = (res.rationale || "")
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .split("\n\n")
    .map(p => `<p class="rationale-para">${p}</p>`)
    .join("");

  let singleRollCostHtml = `<strong>${costPerRoll}</strong> 颗石头`;
  if (state.lockMode === "key" && keyCostPerRoll > 0) {
    singleRollCostHtml += ` + <strong>${keyCostPerRoll}</strong> 把钥匙`;
  }

  let totalExpectedCostHtml = `<strong>~${expectedModules}</strong> 颗石头`;
  if (state.lockMode === "key" && expectedKeys > 0) {
    totalExpectedCostHtml += ` + <strong>${expectedKeys}</strong> 把钥匙`;
  }

  const calcSectionHtml = renderProbabilityCalculator(expectedModules, expectedKeys);

  panel.innerHTML = `
    <div class="decision-card">
      <div class="decision-card-head">
        <div class="decision-title">
          <span class="decision-icon">💡</span>
          <div class="decision-heading-group">
            <span class="decision-heading">下一步最优洗练建议</span>
            <span class="decision-subheading">${res.strategy_mode === 'speed' ? '🚀 速成达标最优解' : '👑 极限上限·后置最优'}</span>
          </div>
        </div>
        <div class="decision-header-actions">
          <button type="button" id="btn-undo-roll" class="btn-tool" onclick="undoSimulateRoll()" title="撤回上一抽模拟 (Ctrl+Z)">
            <span>↩️</span> 撤回上一抽
          </button>
          <button type="button" id="btn-simulate-roll" class="btn-simulate" onclick="simulateRoll()" title="模拟洗一次 (空格键)">
            <span>🎲</span> 模拟洗一次
          </button>
        </div>
      </div>

      <div class="decision-grid">
        <div class="decision-col-main">
          <div class="action-highlight-box">
            <div class="highlight-item">
              <span class="h-label">推荐部位</span>
              <span class="h-val piece-val">${pieceName}</span>
            </div>
            <div class="highlight-item">
              <span class="h-label">推荐操作</span>
              <span class="h-val action-val">${actionName}</span>
            </div>
            <div class="highlight-item">
              <span class="h-label">锁定建议</span>
              <div class="h-val locks-val">${locksBadge}</div>
            </div>
          </div>

          <div class="cost-summary-box">
            <div class="cost-item">
              <span class="cost-label">单次消耗:</span>
              <span class="cost-val">${singleRollCostHtml}</span>
            </div>
            <div class="cost-item">
              <span class="cost-label">该件达成平均期望:</span>
              <span class="cost-val highlight-gold">${totalExpectedCostHtml}</span>
            </div>
          </div>

          <div class="rationale-box">
            <div class="rationale-title">🧠 算法推演理由与策略拆解:</div>
            ${rationaleFormatted}
          </div>

          ${calcSectionHtml}
        </div>

        <div class="decision-col-tree">
          <div class="tree-title">
            <span>🌲</span> 后置 If-Then 分支决策树 (洗出结果应对策略)
          </div>
          <div class="tree-list">
            ${treeHtml}
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderProbabilityCalculator(expectedModules, expectedKeys) {
  const currentMods = state.inventory.modules;
  const currentKeys = state.inventory.keys;

  let modRatio = expectedModules > 0 ? (currentMods / expectedModules) : 10.0;
  let probMod = 1.0 - Math.exp(-modRatio * 1.15);
  probMod = Math.max(0.01, Math.min(0.999, probMod));

  let overallProb = probMod;
  if (state.lockMode === "key" && expectedKeys > 0) {
    let keyRatio = currentKeys / expectedKeys;
    let probKey = 1.0 - Math.exp(-keyRatio * 1.15);
    probKey = Math.max(0.01, Math.min(0.999, probKey));
    overallProb = Math.min(probMod, probKey);
  }

  const probPercent = (overallProb * 100).toFixed(1);
  let pLevelClass = "prob-green";
  let pLevelDesc = "极大概率达成 (资源充裕)";
  if (overallProb < 0.4) {
    pLevelClass = "prob-red";
    pLevelDesc = "风险极高 (容易破产，建议积攒资源)";
  } else if (overallProb < 0.75) {
    pLevelClass = "prob-yellow";
    pLevelDesc = "中等概率达成 (有一定看脸风险)";
  }

  return `
    <div class="inventory-calc-card">
      <div class="inventory-header-row">
        <span class="inventory-title">🎒 背包资源达标概率计算器</span>
        <div class="inventory-inputs-row">
          <div class="inventory-input-group">
            <span>现有石头:</span>
            <input type="number" class="inventory-input-field" min="0" value="${currentMods}" onchange="onInventoryChange('modules', this.value)" />
          </div>
          <div class="inventory-input-group">
            <span>现有钥匙:</span>
            <input type="number" class="inventory-input-field" min="0" value="${currentKeys}" onchange="onInventoryChange('keys', this.value)" />
          </div>
        </div>
      </div>

      <div class="inventory-results-grid">
        <div class="inventory-metric-tile">
          <span class="inv-metric-label">手头资源达成概率</span>
          <span class="inv-metric-val ${pLevelClass}">${probPercent}%</span>
        </div>
        <div class="inventory-metric-tile">
          <span class="inv-metric-label">安全度评估</span>
          <span class="inv-metric-val ${pLevelClass}" style="font-size: 11px;">${pLevelDesc}</span>
        </div>
        <div class="inventory-metric-tile">
          <span class="inv-metric-label">石头缺口/盈余</span>
          <span class="inv-metric-val">${(currentMods - expectedModules) >= 0 ? `+${(currentMods - expectedModules).toFixed(1)} (盈余)` : `${(currentMods - expectedModules).toFixed(1)} (缺口)`}</span>
        </div>
        <div class="inventory-metric-tile">
          <span class="inv-metric-label">钥匙缺口/盈余</span>
          <span class="inv-metric-val">${state.lockMode === 'key' ? ((currentKeys - expectedKeys) >= 0 ? `+${currentKeys - expectedKeys} (盈余)` : `${currentKeys - expectedKeys} (缺口)`) : '无需钥匙'}</span>
        </div>
      </div>
    </div>
  `;
}

function onInventoryChange(type, val) {
  const num = Math.max(0, parseInt(val, 10) || 0);
  state.inventory[type] = num;
  renderRecommendation();
}

// =========================================================================
// Simulation Roll & Undo Engine (Offline-Native)
// =========================================================================

function simulateRoll() {
  if (!state.optimizationResult || !state.optimizationResult.recommended_piece) return;
  const piece = state.optimizationResult.recommended_piece;
  const actionType = state.optimizationResult.action_type;

  const recLocks = state.optimizationResult.locks || [];
  state.gearSet[piece].lines.forEach((line, idx) => {
    if (line.lock_type === "module") return;
    if (recLocks.includes(idx)) {
      line.lock_type = state.lockMode === "key" ? "key" : "module";
    } else {
      line.lock_type = "none";
    }
  });

  state.rollHistory.push({
    piece: piece,
    lines: JSON.parse(JSON.stringify(state.gearSet[piece].lines))
  });
  if (state.rollHistory.length > 30) state.rollHistory.shift();

  const lines = state.gearSet[piece].lines.map(ld => NIKKE_CORE.LineState.from_dict(ld));
  const gear = new NIKKE_CORE.GearState(lines);

  let newGear;
  if (actionType === "reset_attributes") {
    newGear = NIKKE_CORE.roll_reset_attributes(gear);
  } else {
    newGear = NIKKE_CORE.roll_change_effects(gear);
  }

  state.gearSet[piece].lines = newGear.to_dict().lines;
  renderGearCard(piece);

  const actionText = actionType === "reset_attributes" ? "【重新设置数值】" : "【变更效果】";
  showToast(`已对【${state.pieceNames[piece]}】完成一次 ${actionText}！(可按 Ctrl+Z 撤回)`);
  triggerOptimize();
}

function undoSimulateRoll() {
  if (!state.rollHistory || state.rollHistory.length === 0) {
    showToast("暂无可撤回的模拟记录");
    return;
  }
  const lastState = state.rollHistory.pop();
  state.gearSet[lastState.piece].lines = lastState.lines;
  renderGearCard(lastState.piece);
  showToast(`已撤回对【${state.pieceNames[lastState.piece]}】的上一次模拟！`);
  triggerOptimize();
}

function showToast(msg) {
  let toast = document.getElementById("app-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "app-toast";
    toast.className = "toast-notice";
    document.body.appendChild(toast);
  }
  toast.innerText = msg;
  toast.style.display = "block";
  setTimeout(() => {
    toast.style.display = "none";
  }, 4000);
}

// =========================================================================
// Blablalink Importer Modal & Bookmarklet Handler
// =========================================================================

const CONSOLE_SNIPPET_CODE = `(async function() {
  try {
    console.log("%c[NIKKE Optimizer Extractor]%c 开始提取角色装备数据...", "color: #00e5ff; font-weight: bold;", "color: inherit;");
    const u = window.location.href;
    const p = new URLSearchParams(window.location.search);
    const rawNikkeId = parseInt(p.get("nikke") || "0", 10);
    const op = p.get("openid") || p.get("uid") || "";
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

    let charName = "";
    const nameEls = Array.from(document.querySelectorAll("h1, .nikke-name, [class*='char-name'], [class*='name']"));
    for (const el of nameEls) {
      const t = (el.innerText || "").trim();
      if (t && !t.includes("CV") && !t.includes("cv") && !t.includes("釘宮") && t.length < 30) {
        charName = t;
        break;
      }
    }
    if (!charName && rawNikkeId === 94) charName = "貝斯蒂 (Besti)";

    // 方案 1: 从 Vue 3 / TanStack Query 全局缓存直读 (0网络延迟 · 100% 精确)
    let queryData = null;
    try {
      const app = document.querySelector("#app")?.__vue_app__;
      if (app && app._context && app._context.provides) {
        const queryClient = Object.values(app._context.provides).find(v => v && typeof v.getQueryCache === "function");
        if (queryClient) {
          const allQueries = queryClient.getQueryCache().getAll();
          for (const q of allQueries) {
            const k = Array.isArray(q.queryKey) ? q.queryKey : [];
            if (k[0] === "character_detail" && q.state && q.state.data) {
              queryData = q.state.data;
              console.log("[Extractor] 成功从 Vue Query 内存中直接获取角色详情:", queryData);
              break;
            }
          }
        }
      }
    } catch (e) {}

    // 方案 2: 调用官方代理接口探测 (多大区遍历探测，带绝对容错)
    if (!queryData && uid) {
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
            console.log("[Extractor] 成功通过官方 API 探测到角色装备:", queryData);
            break;
          }
        } catch (apiErr) {}
      }
    }

    // 方案 3: DOM 深度解析已渲染卡片 (父容器文本联合匹配，容错展开与兄弟节点)
    let domGears = null;
    try {
      const toggleBtn = document.querySelector(".btn-toggle, [class*='btn-toggle']");
      if (toggleBtn && !toggleBtn.classList.contains("expanded")) {
        toggleBtn.click();
        await new Promise(r => setTimeout(r, 200));
      }

      const equipCards = Array.from(document.querySelectorAll(".nikkes-detail-equips, [class*='nikkes-detail-equip']"));
      if (equipCards.length >= 4) {
        const pieces = ["head", "torso", "arms", "legs"];
        const ATTR_KWS = {
          elemental_damage: ["优越", "優越", "elemental", "우월", "우코"],
          atk: ["攻击", "攻擊", "atk", "공격", "공증"],
          max_ammo: ["装弹", "裝彈", "ammunition", "ammo", "장탄"],
          charge_speed: ["蓄力速度", "charge speed", "차속"],
          charge_damage: ["蓄力伤害", "蓄力傷害", "charge damage", "차댐"],
          crit_rate: ["暴击率", "暴擊率", "crit rate", "크확"],
          crit_damage: ["暴击伤害", "暴擊傷害", "crit damage", "크뎀"],
          hit_rate: ["命中", "hit rate", "명중"],
          def: ["防御", "防禦", "def", "방어"]
        };

        function detectAttr(str) {
          const s = (str || "").toLowerCase();
          for (const [key, kws] of Object.entries(ATTR_KWS)) {
            if (kws.some(kw => s.includes(kw.toLowerCase()))) return key;
          }
          return null;
        }

        domGears = {};
        for (let i = 0; i < 4; i++) {
          const card = equipCards[i];
          const lines = [];
          const candidates = Array.from(card.querySelectorAll("div, p")).filter(el => {
            const t = el.innerText || "";
            return t.includes("%") && detectAttr(t);
          });

          const seen = new Set();
          for (const cand of candidates) {
            const txt = cand.innerText.trim();
            const attr = detectAttr(txt);
            if (attr && !seen.has(attr)) {
              seen.add(attr);
              const m = txt.match(/(\d+(?:\\.\\d+)?)\\s*%/);
              const val = m ? parseFloat(m[1]) : 0;
              const isLocked = !!cand.querySelector("[class*='lock'], svg") || !!cand.closest("[class*='lock']");
              lines.push({ attribute: attr, value: val, tier: 11, lock_type: isLocked ? "module" : "none" });
            }
          }

          while (lines.length < 3) {
            lines.push({ attribute: null, tier: 11, lock_type: "none" });
          }
          domGears[pieces[i]] = { lines: lines.slice(0, 3) };
        }
      }
    } catch (domErr) {
      console.warn("[Extractor] DOM 扫描异常:", domErr);
    }

    if (!queryData && !domGears) {
      alert("⚠️ 提取未完成：\\n未能从当前网页中检测到装备数据。\\n\\n请确认：\\n1. 当前处于 blablalink.com 角色详情页；\\n2. 页面中已展示该角色的装备栏；\\n3. 或右上角已登录个人游戏账号。");
      return;
    }

    const payload = {
      source: "blablalink_extractor_v4",
      url: u,
      nikke_id: rawNikkeId,
      character_name: charName || (rawNikkeId ? "角色#" + rawNikkeId : "导入角色"),
      character_details: queryData || null,
      gear_set: domGears || null
    };

    const jsonStr = JSON.stringify(payload);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(jsonStr);
      alert("✅ 成功提取角色【" + payload.character_name + "】装备词条！\\n数据已写入剪贴板，请切回【NIKKE 优化助手】，点击【从剪贴板一键读取】即可载入！");
    } else {
      prompt("请复制以下提取到的数据：", jsonStr);
    }
  } catch (err) {
    alert("❌ 提取异常: " + err.message);
  }
})();`;

const BOOKMARKLET_CODE = `javascript:(function(){var s=document.createElement('script');s.innerHTML=\`${CONSOLE_SNIPPET_CODE.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$/g, "\\$")}\`;document.body.appendChild(s);})();`;


function openBlablaModal() {
  const modal = document.getElementById("blabla-modal");
  if (modal) {
    modal.style.display = "flex";
    const statusMsg = document.getElementById("blabla-status-msg");
    if (statusMsg) statusMsg.style.display = "none";

    const dragLink = document.getElementById("bookmarklet-drag-link");
    if (dragLink) {
      dragLink.href = BOOKMARKLET_CODE;
    }
  }
}

function closeBlablaModal() {
  const modal = document.getElementById("blabla-modal");
  if (modal) {
    modal.style.display = "none";
  }
}

function copyConsoleSnippet() {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(CONSOLE_SNIPPET_CODE).then(() => {
      showToast("已成功复制 F12 控制台提取代码！");
    }).catch(() => {
      prompt("请手动复制下方控制台代码：", CONSOLE_SNIPPET_CODE);
    });
  } else {
    prompt("请手动复制下方控制台代码：", CONSOLE_SNIPPET_CODE);
  }
}

function copyUserscript() {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(USERSCRIPT_CODE).then(() => {
      showToast("已成功复制配套油猴脚本代码！可粘贴到 Tampermonkey 中安装");
    }).catch(() => {
      prompt("请手动复制下方油猴脚本代码：", USERSCRIPT_CODE);
    });
  } else {
    prompt("请手动复制下方油猴脚本代码：", USERSCRIPT_CODE);
  }
}

const USERSCRIPT_CODE = `// ==UserScript==
// @name         NIKKE 优化助手 BlablaLink 词条同步器
// @namespace    https://github.com/Shizzle/nikke-overload-optimizer
// @version      1.0.0
// @description  在 blablalink.com 角色详情页添加一键导出按钮，精准读取当前妮姬 4 件超载装备词条并同步至离线优化助手
// @author       Shizzle
// @match        *://*.blablalink.com/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(function() {
  'use strict';

  function createFloatingButton() {
    if (document.getElementById('nikke-optimizer-sync-btn')) return;

    const btn = document.createElement('button');
    btn.id = 'nikke-optimizer-sync-btn';
    btn.innerHTML = '<span>🚀</span> 导出装备到洗练助手';
    btn.style.position = 'fixed';
    btn.style.bottom = '24px';
    btn.style.right = '24px';
    btn.style.zIndex = '99999';
    btn.style.padding = '12px 20px';
    btn.style.background = 'linear-gradient(135deg, #00b4d8 0%, #0077b6 100%)';
    btn.style.color = '#ffffff';
    btn.style.border = '2px solid rgba(255, 255, 255, 0.4)';
    btn.style.borderRadius = '30px';
    btn.style.boxShadow = '0 6px 16px rgba(0, 180, 216, 0.4)';
    btn.style.cursor = 'pointer';
    btn.style.fontSize = '14px';
    btn.style.fontWeight = 'bold';
    btn.style.display = 'flex';
    btn.style.alignItems = 'center';
    btn.style.gap = '8px';
    btn.style.transition = 'all 0.25s ease';

    btn.onclick = async () => {
      btn.disabled = true;
      btn.innerText = '⏳ 正在提取装备...';
      try {
        await runExtraction();
      } finally {
        btn.disabled = false;
        btn.innerHTML = '<span>🚀</span> 导出装备到洗练助手';
      }
    };
    document.body.appendChild(btn);
  }

  async function runExtraction() {
    const p = new URLSearchParams(window.location.search);
    const rawNikkeId = parseInt(p.get("nikke") || "0", 10);
    const op = p.get("openid") || p.get("uid") || "";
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

    let charName = "";
    const nameEls = Array.from(document.querySelectorAll("h1, .nikke-name, [class*='char-name'], [class*='name']"));
    for (const el of nameEls) {
      const t = (el.innerText || "").trim();
      if (t && !t.includes("CV") && !t.includes("cv") && !t.includes("釘宮") && t.length < 30) {
        charName = t;
        break;
      }
    }
    if (!charName && rawNikkeId === 94) charName = "貝斯蒂 (Besti)";

    let queryData = null;
    try {
      const app = document.querySelector("#app")?.__vue_app__;
      if (app && app._context && app._context.provides) {
        const queryClient = Object.values(app._context.provides).find(v => v && typeof v.getQueryCache === "function");
        if (queryClient) {
          const allQueries = queryClient.getQueryCache().getAll();
          for (const q of allQueries) {
            const k = Array.isArray(q.queryKey) ? q.queryKey : [];
            if (k[0] === "character_detail" && q.state && q.state.data) {
              queryData = q.state.data;
              break;
            }
          }
        }
      }
    } catch (e) {}

    if (!queryData && uid) {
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

    let domGears = null;
    try {
      const toggleBtn = document.querySelector(".btn-toggle, [class*='btn-toggle']");
      if (toggleBtn && !toggleBtn.classList.contains("expanded")) {
        toggleBtn.click();
        await new Promise(r => setTimeout(r, 200));
      }

      const equipCards = Array.from(document.querySelectorAll(".nikkes-detail-equips, [class*='nikkes-detail-equip']"));
      if (equipCards.length >= 4) {
        const pieces = ["head", "torso", "arms", "legs"];
        const ATTR_KWS = {
          elemental_damage: ["优越", "優越", "elemental", "우월", "우코"],
          atk: ["攻击", "攻擊", "atk", "공격", "공증"],
          max_ammo: ["装弹", "裝彈", "ammunition", "ammo", "장탄"],
          charge_speed: ["蓄力速度", "charge speed", "차속"],
          charge_damage: ["蓄力伤害", "蓄力傷害", "charge damage", "차댐"],
          crit_rate: ["暴击率", "暴擊率", "crit rate", "크확"],
          crit_damage: ["暴击伤害", "暴擊傷害", "crit damage", "크뎀"],
          hit_rate: ["命中", "hit rate", "명중"],
          def: ["防御", "防禦", "def", "방어"]
        };

        function detectAttr(str) {
          const s = (str || "").toLowerCase();
          for (const [key, kws] of Object.entries(ATTR_KWS)) {
            if (kws.some(kw => s.includes(kw.toLowerCase()))) return key;
          }
          return null;
        }

        domGears = {};
        for (let i = 0; i < 4; i++) {
          const card = equipCards[i];
          const lines = [];
          const candidates = Array.from(card.querySelectorAll("div, p")).filter(el => {
            const t = el.innerText || "";
            return t.includes("%") && detectAttr(t);
          });

          const seen = new Set();
          for (const cand of candidates) {
            const txt = cand.innerText.trim();
            const attr = detectAttr(txt);
            if (attr && !seen.has(attr)) {
              seen.add(attr);
              const m = txt.match(/(\\d+(?:\\.\\d+)?)\\s*%/);
              const val = m ? parseFloat(m[1]) : 0;
              const isLocked = !!cand.querySelector("[class*='lock'], svg") || !!cand.closest("[class*='lock']");
              lines.push({ attribute: attr, value: val, tier: 11, lock_type: isLocked ? "module" : "none" });
            }
          }

          while (lines.length < 3) {
            lines.push({ attribute: null, tier: 11, lock_type: "none" });
          }
          domGears[pieces[i]] = { lines: lines.slice(0, 3) };
        }
      }
    } catch (domErr) {}

    if (!queryData && !domGears) {
      alert("⚠️ 未能检测到装备数据。请确认处于角色详情页并展开了装备区。");
      return;
    }

    const payload = {
      source: "blablalink_extractor_v4",
      url: window.location.href,
      nikke_id: rawNikkeId,
      character_name: charName || (rawNikkeId ? "角色#" + rawNikkeId : "导入角色"),
      character_details: queryData || null,
      gear_set: domGears || null
    };

    const jsonStr = JSON.stringify(payload);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(jsonStr);
      alert("🎉 提取成功！已将角色【" + payload.character_name + "】4件装备写入剪贴板！切回优化助手一键读取即可！");
    } else {
      prompt("请复制以下装备数据：", jsonStr);
    }
  }

  setInterval(() => {
    if (window.location.pathname.includes('/nikke') || window.location.search.includes('nikke=')) {
      createFloatingButton();
    }
  }, 1000);
})();\`;

async function readFromClipboardAndImport() {
  const statusMsg = document.getElementById("blabla-status-msg");
  try {
    if (!navigator.clipboard || !navigator.clipboard.readText) {
      throw new Error("浏览器环境限制了剪贴板自动读取权限，请手动在下方文本框中按 Ctrl+V 粘贴后点击解析！");
    }
    const text = await navigator.clipboard.readText();
    if (!text || !text.trim()) {
      showToast("剪贴板内容为空，请先在官网控制台或书签运行提取！");
      return;
    }
    const jsonInput = document.getElementById("modal-json-input");
    if (jsonInput) jsonInput.value = text.trim();
    importFromModalJson();
  } catch (err) {
    if (statusMsg) {
      statusMsg.className = "modal-status-msg status-error";
      statusMsg.innerText = `提示: ${err.message}`;
      statusMsg.style.display = "block";
    }
    showToast("请手动在下方文本框中按 Ctrl+V 粘贴后点击解析");
  }
}

function importFromModalJson() {
  const jsonInput = document.getElementById("modal-json-input");
  const statusMsg = document.getElementById("blabla-status-msg");
  if (!jsonInput || !jsonInput.value.trim()) {
    if (statusMsg) {
      statusMsg.className = "modal-status-msg status-error";
      statusMsg.innerText = "请先在文本框中粘贴 JSON 数据或角色链接！";
      statusMsg.style.display = "block";
    }
    return;
  }

  const rawText = jsonInput.value.trim();

  // 1. Try parsing as JSON FIRST (Prevents JSON containing url/nikke= from triggering URL prompt)
  let raw = null;
  let isJson = false;
  if (rawText.startsWith("{") || rawText.startsWith("[")) {
    try {
      raw = JSON.parse(rawText);
      isJson = true;
    } catch (e) {
      isJson = false;
    }
  }

  // 2. Direct URL or Query String Input support (ONLY if NOT a JSON object)
  if (!isJson && (rawText.startsWith("http://") || rawText.startsWith("https://") || rawText.startsWith("nikke="))) {
    try {
      const { decoded_uid, nikke_id } = NIKKE_CORE.parse_blabla_url(rawText);
      if (!nikke_id) {
        throw new Error("未能从链接中识别出角色编号 (nikke=...)");
      }
      const charMeta = NIKKE_CORE.NIKKE_CHARACTERS_DATA[nikke_id] || { name: `角色 #${nikke_id}`, type: "rifle" };
      const charName = charMeta.name;

      const confirmGen = confirm(
        `已识别角色【${charName}】！\n\n⚠️ 重要提醒：\n仅凭网页链接无法直接跨域获取您账号在游戏内的真实超载词条（真实装备数据需要登录官网提取）。\n\n是否为您生成该武器类型的【基准初始装备】供洗练模拟？\n（点击【确定】生成基准装备，点击【取消】返回使用方式一提取游戏内真实词条）`
      );
      if (!confirmGen) {
        if (statusMsg) {
          statusMsg.className = "modal-status-msg status-warning";
          statusMsg.innerText = "已取消。如需导入您游戏内的真实装备，请在官网登录后使用 F12 控制台代码提取！";
          statusMsg.style.display = "block";
        }
        return;
      }

      const starterGear = NIKKE_CORE.generate_starter_gear(nikke_id);
      const acc = state.account || LocalStorageAccountManager.getOrCreateActiveAccount();
      const chars = acc.characters || {};
      const charId = String(nikke_id);
      chars[charId] = {
        id: charId,
        name: charName,
        share_url: rawText,
        template_id: state.activeTemplateId || "standard_dps",
        target_counts: JSON.parse(JSON.stringify(state.targetCounts)),
        min_tiers: JSON.parse(JSON.stringify(state.minTiers)),
        gear_set: starterGear,
        updated_at: new Date().toISOString()
      };
      acc.active_character_id = charId;
      LocalStorageAccountManager.saveAccount(acc);

      state.account = acc;
      state.activeCharacterId = charId;
      renderAccountAndCharacterSelect();
      loadCharacterData(charId, true);
      showToast(`已为角色【${charName}】载入基准装备！`);
      closeBlablaModal();
      return;
    } catch (urlErr) {
      if (statusMsg) {
        statusMsg.className = "modal-status-msg status-error";
        statusMsg.innerText = `❌ 链接解析失败: ${urlErr.message}`;
        statusMsg.style.display = "block";
      }
      return;
    }
  }

  // 3. Process Extracted JSON Data
  try {
    if (!raw) {
      raw = JSON.parse(rawText);
    }

    // A. Full account export/import
    if (raw.characters || raw.account_id) {
      const res = LocalStorageAccountManager.importAccountJson(raw, true);
      if (res.success && res.account) {
        state.account = res.account;
        state.accounts = LocalStorageAccountManager.listAccounts();
        const chars = state.account.characters || {};
        state.activeCharacterId = state.account.active_character_id || Object.keys(chars)[0] || "char_1";
        loadCharacterData(state.activeCharacterId, true);
        showToast("成功载入账号数据！");
        closeBlablaModal();
        return;
      }
    }

    // B. Character / Extractor payload
    let importedGear = null;
    let charName = "导入角色";

    // Accurate Character Name Resolution (Filter out CV name)
    const nId = raw.nikke_id || raw.character_details?.name_code;
    if (raw.nikke_id && NIKKE_CORE.NIKKE_CHARACTERS_DATA[raw.nikke_id]) {
      charName = NIKKE_CORE.NIKKE_CHARACTERS_DATA[raw.nikke_id].name;
    } else if (raw.character_details?.name_code) {
      const found = Object.values(NIKKE_CORE.NIKKE_CHARACTERS_DATA).find(c => c.name_code === raw.character_details.name_code);
      if (found) charName = found.name;
    }
    
    if (charName === "导入角色" && raw.character_name) {
      const cleanName = raw.character_name.trim();
      if (!cleanName.includes("CV") && !cleanName.includes("CV：") && !cleanName.includes("釘宮")) {
        charName = cleanName;
      } else if (raw.nikke_id) {
        charName = `角色 #${raw.nikke_id}`;
      }
    }

    // Parse Gear Data (Prioritize character_details which has 100% exact option IDs)
    if (raw.character_details) {
      importedGear = NIKKE_CORE.parse_character_details_gear(raw.character_details);
    } else if (raw.gearSet || raw.gear_set) {
      importedGear = raw.gearSet || raw.gear_set;
    } else if (raw.head && raw.torso) {
      importedGear = raw;
    }

    if (!importedGear) {
      throw new Error("未能识别出包含 4 件超载装备 (head, torso, arms, legs) 的词条数据");
    }

    const newGear = {};
    for (const p of state.pieces) {
      const pData = importedGear[p] || { lines: [] };
      const lines = (pData.lines || []).map(l => ({
        attribute: l.attribute || null,
        tier: l.tier || 11,
        value: l.value || 0,
        lock_type: l.lock_type || (l.is_locked ? "key" : "none")
      }));
      while (lines.length < 3) {
        lines.push({ attribute: null, tier: 11, value: 0, lock_type: "none" });
      }
      newGear[p] = { lines: lines.slice(0, 3) };
    }

    // Save to active character
    const acc = state.account || LocalStorageAccountManager.getOrCreateActiveAccount();
    const chars = acc.characters || {};
    const charKey = String(raw.nikke_id || state.activeCharacterId || "char_1");
    if (!chars[charKey]) {
      chars[charKey] = {
        id: charKey,
        name: charName,
        share_url: raw.url || "",
        template_id: state.activeTemplateId || "standard_dps",
        target_counts: JSON.parse(JSON.stringify(state.targetCounts)),
        min_tiers: JSON.parse(JSON.stringify(state.minTiers)),
        gear_set: newGear,
        updated_at: new Date().toISOString()
      };
    } else {
      chars[charKey].name = charName;
      chars[charKey].gear_set = newGear;
      chars[charKey].updated_at = new Date().toISOString();
    }
    acc.active_character_id = charKey;
    LocalStorageAccountManager.saveAccount(acc);

    state.account = acc;
    state.activeCharacterId = charKey;
    state.gearSet = newGear;
    renderAccountAndCharacterSelect();
    loadCharacterData(charKey, true);

    showToast(`成功解析并导入【${charName}】的真实超载装备！`);
    closeBlablaModal();
  } catch (err) {
    if (statusMsg) {
      statusMsg.className = "modal-status-msg status-error";
      statusMsg.innerText = `❌ 解析异常: ${err.message}`;
      statusMsg.style.display = "block";
    }
  }
}

// =========================================================================
// About Modal Dialog
// =========================================================================

function openAboutModal() {
  const modal = document.getElementById("about-modal");
  if (modal) modal.style.display = "flex";
}

function closeAboutModal() {
  const modal = document.getElementById("about-modal");
  if (modal) modal.style.display = "none";
}

// =========================================================================
// App Initialization
// =========================================================================

function initApp() {
  state.pieces = NIKKE_CORE.PIECES;
  state.pieceNames = NIKKE_CORE.PIECE_NAMES_CN;
  state.attributes = NIKKE_CORE.ATTRIBUTE_WEIGHTS;
  state.attributeNames = NIKKE_CORE.ATTRIBUTE_NAMES_CN;
  state.attributeShort = NIKKE_CORE.ATTRIBUTE_SHORT_CN;
  state.tierValues = NIKKE_CORE.TIER_VALUES;
  state.templates = NIKKE_CORE.TARGET_TEMPLATES;

  // Restore saved app preferences
  const appState = LocalStorageAccountManager.getAppState();
  if (appState.lock_mode) state.lockMode = appState.lock_mode;
  if (appState.strategy_mode) state.strategyMode = appState.strategy_mode;

  const btnKey = document.getElementById("btn-mode-key");
  const btnModule = document.getElementById("btn-mode-module");
  if (btnKey && btnModule) {
    btnKey.classList.toggle("active", state.lockMode === "key");
    btnModule.classList.toggle("active", state.lockMode === "module");
  }

  const btnSpeed = document.getElementById("btn-strat-speed");
  const btnCeiling = document.getElementById("btn-strat-ceiling");
  if (btnSpeed && btnCeiling) {
    btnSpeed.classList.toggle("active", state.strategyMode === "speed");
    btnCeiling.classList.toggle("active", state.strategyMode === "ceiling");
  }

  // Initialize account system
  initAccountSystem();

  // Render presets & builder
  renderTemplates();
  renderCustomTargetBuilder();
  state.pieces.forEach(p => renderGearCard(p));

  // Run initial optimization
  triggerOptimize();

  // Keyboard shortcuts: Space for simulate, Ctrl+Z for undo, Escape for modals
  window.addEventListener("keydown", (e) => {
    const tag = document.activeElement ? document.activeElement.tagName : "";
    if (["INPUT", "SELECT", "TEXTAREA"].includes(tag)) return;

    if (e.code === "Space") {
      e.preventDefault();
      simulateRoll();
    } else if ((e.ctrlKey || e.metaKey) && (e.key === "z" || e.key === "Z")) {
      e.preventDefault();
      undoSimulateRoll();
    } else if (e.key === "Escape") {
      closeAboutModal();
      closeBlablaModal();
    }
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    initApp();
  });
} else {
  initApp();
}

