# NIKKE 超载词条优化助手 v1.3.2 修复与跨件推演更新说明

> **版本定位**：`v1.3.2` 聚焦于真实玩家实战反馈中暴露的核心决策盲区与网页读取痛点，在延续 `v1.3.0` 模块化架构与毫秒级算力的基础上，完成**两阶段智能降锁、去幽灵总和的滞回门控全局跨件改派、BlablaLink 加载延时防护**以及 **46 组全生命周期双端一致回归矩阵**。

---

## 一、核心修复与算法升级

### 1. BlablaLink 页面加载延时与空装备误覆写防护
- **问题现象**：在 BlablaLink 角色页网络较慢或 DOM 异步渲染尚未完成时触发读取，容易抓到空装备并覆盖本地已录入词条。
- **修复方案**：
  - 在单一数据源 `config/game_rules.json` 中新增可配置加载延时参数，并通过 `scripts/build_extension.py` 自动同步至扩展前端（`extension/shared/core/config.js`、`extension/shared/core.js`）。
  - 在 `extension/content.js`、`extension/sidepanel.js` 与 `extension/adapters/blabla_sync.js` 中增加异步 DOM 轮询等待与空装备二次重试保护，避免页面加载中途读空或误覆写。

### 2. 阶段一（变更效果）通用锁降级与冗余锁清理
- **问题现象**：目标设为 3 词条且存在 3 槽（30% 出现率）瓶颈时，若前/中槽已有 2 个或 1 个中等词条，旧逻辑偶尔会死守 2 锁或低价值 1 锁，导致单抽耗石翻倍且长尾 `P90` 暴涨。
- **修复方案**：
  - 在 `core/ev_locks.py` 与 `extension/shared/core/ev_locks.js` 中引入通用 `change_effects` 锁子集降级比较，覆盖 `2→1`、`2→0`、`1→0` 全路径，并清理非目标 `<T12` 槽位的无效锁定。
  - **高阶稀缺保护**：严格锁定保护 `T12+` 蓝/黑字稀缺词条，绝不因盲目省单抽而洗掉毕业胚子。

### 3. 阶段二（重设数值）低阶已达标槽不锁（精确恢复成本 + PMF 卷积）
- **问题现象**：当某属性（如最大装弹数）的全局总和或阶段门槛已满足、但本件仅占一个低阶白字（如 `T3` 装弹）时，旧逻辑误判该槽“已达标”而推荐用钥匙/模块锁住再洗其他槽，既拉高每抽耗石又白白放弃了顺带提阶的机会。
- **修复方案**：
  - 在 `core/allocator.py` 与 `extension/shared/core/allocator.js` 新增 `compute_floor_required_tiers(piece_targets, global_stats)`，区分局部最低要求与实际保底门槛。
  - 将 `floor_required_tiers` 贯通至 `core/mdp_solver.py`、`core/ev_locks.py`、`core/optimizer.py` 及对应 JS 模块：对未永锁（`lock_type != "module"`）且 `< T11` 的已达标槽，精确计算解锁重随后的**几何恢复期望、钥匙花费与 `convolve_sparse_pmfs` 完整 PMF 分布卷积**；在满足期望省石 `> 1.5` 且 `P90` 不恶化时自动推荐**不锁顺带重洗**，并在决策依据中标注 **「低阶已达标槽不锁」**。

### 4. 滞回门控的全局跨件重新分配（Global Cross-Piece Reallocation）
- **问题现象**：单件视角下某部位可能苦等 3 词条，但另一件空白件或双目标件接手该属性反而能省下大量石头；同时若无门槛限制，微弱波动会导致推荐部件在多件之间来回横跳。
- **修复方案**：
  - 在 `allocator` 中更新 `_project_global_stats_for_allocation`（对 Baseline 与候选对称投影：除相对基线挪走的属性外，依据 3 槽鸽巢原理扣除满 3 词条分配件上物理不可能共存的未分配旧词条，并在 `compute_effective_piece_targets` 对总和已满的持有件保留精确最低维持阶以消除假 `T1+`）与 `_generate_global_allocation_candidates`（上限 `48` 组候选，固定已毕业件与仅需 `reset_attributes` 的部件，并使用统一 ASCII 签名 `_allocation_primary_sig` 保证 Py/JS 决胜序一致）。
  - 在 `optimizer` 中结合全局 `P50 / P90` 分布卷积与**滞回防抖门控**（当 `省石 ≥ min(10.0, max(5.0, baseline_ev * 6%))`，或 `省石 ≥ 3.0 且 P90 降低 ≥ 20`，同时全局 `cand_p90 <= baseline_p90` 且纯钥匙模式下不违规增钥时才触发改派）。
  - 在 `extension/ui/gear_cards.js` 与 `extension/styles/gear_cards.css` 新增跨件改派横幅提示（`.gear-realloc-note`）及精细化解锁提示。

### 5. 超额 3 词条配额裁剪 & 46 组全阶段 Py↔JS 一致性矩阵
- 修复全局配额分配中超额 3 词条的冗余裁剪逻辑，杜绝不必要的锁槽推荐。
- 在 `tests/test_24_config_matrix.py` 构建共 **46 组**全生命周期配置矩阵（涵盖全部真实玩家反馈、开荒期极端空/超限输入、阶段一锁位阈值、阶段二混锁盈亏线与双低阶放开、全局总和折算与跨件改派、副词条保护与背包 CDF 单调性），在无头 Chrome 中逐项校验 Python 与 JS 扩展的完全一致性。

---

## 二、全量验证基线（v1.3.2）
- **单一数据源与构建检查**：`python scripts/build_extension.py` & `python scripts/build_extension.py --check` 零漂移通过。
- **单元测试与端到端回归**：`python -m unittest discover -s tests -v` 全量 **61 项**用例（含 46 组无头 Chrome Py↔JS 一致性矩阵）全部通过。
