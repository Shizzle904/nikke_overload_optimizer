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
})(typeof window !== "undefined" ? window : globalThis);
