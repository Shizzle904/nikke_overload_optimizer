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
})(typeof window !== "undefined" ? window : globalThis);
