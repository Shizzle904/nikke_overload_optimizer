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
})(typeof window !== "undefined" ? window : globalThis);
