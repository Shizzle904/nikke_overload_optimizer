// ==UserScript==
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

    btn.onmouseenter = () => {
      btn.style.transform = 'translateY(-2px) scale(1.04)';
      btn.style.boxShadow = '0 8px 22px rgba(0, 180, 216, 0.6)';
    };
    btn.onmouseleave = () => {
      btn.style.transform = 'translateY(0) scale(1)';
      btn.style.boxShadow = '0 6px 16px rgba(0, 180, 216, 0.4)';
    };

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

    // 1. Vue 3 Query Cache 内存直读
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

    // 2. 官方接口多大区探测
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

    // 3. DOM 深度扫描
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
    } catch (domErr) {}

    if (!queryData && !domGears) {
      alert("⚠️ 未能检测到当前角色的装备数据。\n请确认：\n1. 当前处于角色详情页；\n2. 页面中已展示该角色的装备栏。");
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
      alert(`🎉 提取成功！\n已将角色【${payload.character_name}】的 4 件超载装备词条写入剪贴板！\n\n请切回【NIKKE 优化助手】，点击【从剪贴板一键读取并载入】即可！`);
    } else {
      prompt("请复制以下装备数据：", jsonStr);
    }
  }

  // 轮询确保 SPA 路由切换后按钮始终挂载
  setInterval(() => {
    if (window.location.pathname.includes('/nikke') || window.location.search.includes('nikke=')) {
      createFloatingButton();
    }
  }, 1000);
})();
