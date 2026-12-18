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
})(typeof window !== "undefined" ? window : globalThis);
