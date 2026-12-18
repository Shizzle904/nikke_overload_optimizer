# NIKKE 超载词条优化助手 v1.4.0 更新说明

**发布日期**：2026-12-18  
**版本范围**：`v1.3.3` → `v1.4.0`（`config/game_rules.json` 架构升至 `schema_version: 1.3.0`，Chrome 扩展同步至 `1.4.0`）

## 版本总览

`v1.4.0` 是针对四件套跨件调度、非对称配阶、两阶段精确概率建模与 `smart` 混锁同步的一次全面算法升级。本次更新严格维持 Python（`core/`）与 Chrome 扩展前端（`extension/shared/core/`）单一数据源（SSoT）双端强一致，全部核心优化均经蒙特卡洛交叉校准与双端回归测试验证。

---

## 核心升级清单

### 1. [P0] 条件化 `smart_pinned` 与词条级跨件保护（`optimizer.py/js` & `allocator.py/js`）
- **问题背景**：此前只要装备带有 `module` 永久锁或 `T12+` 蓝/黑字，整件装备即被加入 `pinned_pieces`，导致即使该部位存在非目标永锁占槽或低阶白字目标词条，全局改派也被完全锁死无法避开。
- **v1.4.0 改进**：
  - 部位级 `smart_pinned` 仅在「目标词条已全齐且全部达标（或已无改派意义）」时锁定整件；若存在非目标永锁占槽或未达标低阶词条，允许全局改派将未达标目标词条迁移至更优部位。
  - 在 `allocator` 的候选生成阶段引入 **词条级 `(piece, attr)` 保护**：凡属 `T12+`、`>= req_tier` 或带 `module` 永锁的已持有目标词条绝不被迁离原部位，只允许迁走低阶未达标词条。
  - 实测在 `elem T14 | atk T12 | ammo T3` 场景下，稳妥保住 `elem T14` 与 `atk T12` 并仅将 `max_ammo` 改派至空件，全局期望石头从 **53.8 → 21.8 石（省 32.0 石，P90 从 123 → 45）**。

### 2. [P0] 四件套非对称配阶轻量分支定界（Per-Attribute Alternating BnB）
- **配置化 SSoT**：在 `config/game_rules.json` 新增 `v3_strategy.asymmetric_bnb` 参数组并同步至 `core/constants.py` 与 `extension/shared/core/constants.js`。
- **算法设计**：在获胜跨件分配之后挂载轻量按属性交替分支定界（`_optimize_asymmetric_tiers_bnb`），仅在「各属性剩余总和缺口」框架下寻找更省石头的 4 件非对称目标阶数配比（如高胚件多扛 1~2 阶、低胚件降阶止损），并在 `T15` 边界安全处理 `lo_t <= hi_t`。
- **六重工程护栏**：
  1. 仅在 `speed`（速成）模式启用，`ceiling`（极限上限）模式严格隔离；
  2. `max_tier_cap = 14`（不强迫追 T15 黑字，已有 T15 原样保留）；
  3. `tier_bump_cap = 2`（单属性相对基准阶最多上浮 2 阶）；
  4. 滞回省石门槛 `min_ev_saving = max(5.0, 8%)`（过滤微弱抖动与对称误触发）；
  5. 风险单调门控 `new_p90 <= orig_p90`（不以牺牲长尾风险换取均值微降）；
  6. 与全局 `proj_stats` 幽灵总和折算完全对齐。
- **性能护栏（延迟预算 <200ms/配置）**：BnB 成本表采用跨轮 EV 记忆化（`bnb_ev_cache`，以获胜分配的既有解预填充）、候选阶数收窄至 `{lo_t, orig_t} ∪ [orig_t-3, hi_t]`、并以 `skip_pmf=True` 快速求解（仅取 `expected_modules`，末尾候选评估仍走完整 PMF）。实测 46 配置矩阵最慢单件全链路 **116.5ms**，曾超预算的 `25_ss5_phantom_sum_realloc_smart_speed` 由 ~300ms 降至 **86~112ms**。

### 3. [P1] Stage-2 联合马尔可夫建模（`stage2_markov.py/js` & `ev_locks.py/js`）
- **问题背景**：此前对「未锁但已达标的低阶目标槽（`eff_req_t >= 2`）」在 Stage-2 外部采用串联几何恢复补丁（`rec_mods_extra` / `rec_pmf_pairs`），与主链并不同步。
- **v1.4.0 改进**：将所有未锁的已达标目标槽直接纳入 `_compute_stage2_markov` 联合状态空间，使用剔除原阶的条件分布 `get_conditional_tier_probs(exclude_tier=line.tier)` 精确求解期望与 PMF，移除旧版外挂补丁。50,000 次蒙特卡洛校准偏差收敛至 **0.16~0.38 石**（Case 4B：`51.92` vs MC `52.30`，P90 `118` vs `119`）。

### 4. [P1] `smart` 模式未来步 EV 切换永锁与精确 PMF 平移（`stage1_dag.py/js` & `stage2_markov.py/js`）
- 在 Stage-1 DAG 与 Stage-2 马尔可夫的未来状态转移中，当 `smart` 模式评估出预期锁持抽数超过盈亏线时自动切换为模块永久锁，并通过 `_shift_vec` / `_shift_arr` 对 PMF 进行精确平移，保证 `expected_modules` 与 `P50 / P90 / P95` 严格一致，彻底消除多目标 Stage-1 的虚高钥匙估算。

### 5. [P2] 目标感知的潜分上限分析（`potential.py/js`）
- `compute_ceiling_analysis` 移除硬编码 `prio >= 60` 判断，改为按当前角色目标列表 `line.attribute in target_counts` 动态判定核心主词条，适配蓄速、命中、暴击等特化配装角色。

### 6. [P3] Stage-1 1 槽高阶保留概率对齐与逆序不变量防护（`stage1_dag.py/js`）
- 按属性动态计算 1 槽高阶保留阈值 `max(min_t, 12)` 下的 `prob_keep_s1`，准确刻画 T13~T15 高阶需求；
- 在槽位遍历排序处固化防御注释，明确 `reverse=True`（`[2, 1, 0]` 降序）为状态掩码与无放回概率核心不变量，严禁误改为升序。

---

## 验证与兼容性

- `python3 scripts/build_extension.py --check` 零漂移通过，打包 `dist/nikke_overload_optimizer_extension.zip`（Manifest V3 `v1.4.0`）。
- 新增 `tests/test_v140_upgrades.py` 覆盖全部 6 项升级及 Python ↔ Node.js 双端一致性校验（含 Case 4B/4C 蒙特卡洛锚定回归）；在 Chrome + Node.js 全启用环境下全量 **72 项**单测 0 失败、0 错误（无浏览器环境下仅无头 Chrome 用例跳过）。
- 兼容既有存档与 BlablaLink 数据格式，老用户覆盖扩展文件并在 `chrome://extensions/` 点击刷新即可无损升级至 `v1.4.0`。
