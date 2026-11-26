# NIKKE 超载词条优化助手 v1.3.3 算法缺陷修复与蒙特卡洛校准说明

> **版本定位**：`v1.3.3` 基于全量代码审计与蒙特卡洛（Monte Carlo）交叉验证，集中修复了双端（Python `core/` 与 Chrome 扩展 `extension/shared/core/`）在**副词条补充、T12+ 非目标永锁、跨件重复计费、Stage-1 副池无放回递减与混锁评分**上的 7 类核心算法缺陷，并通过 **63 项**全量自动化测试验证。

---

## 一、核心算法修复与校准

### 1. 副词条补充阶段死锁与 `none` 动作文案修复
- **问题现象**：主词条全部达标后，若装备已持有 $\ge 1$ 条达标副词条且仍有副词条缺口（如 4 件各持 1 条达标暴伤、总副词条仅 `4/8`），`compute_effective_piece_targets` 会算出需求量等于已有量，导致全局判定全套无需洗练（`action_type = 'none'`、`expected_modules = 0.0`），且 UI 动作名误显示为「重新设置数值」。
- **修复方案**：在 `core/allocator.py` 与 `extension/shared/core/allocator.js` 修正 `sec_assigned_on_p` 分支的需求计数及 `sec_status` 判定；并在 `optimizer` 双端为 `none` 动作补充独立文案分支。

### 2. `T12+` 非目标永锁鸽巢强制解锁 & 3 槽永锁 2 锁硬上限
- **问题现象**：
  - 当装备带有 `T12+` 非目标永久模块锁（如 `1 槽 命中 T13 永锁`）却需要凑齐 3 条主词条时，旧逻辑因 `< T12` 护栏拒绝解除该永锁，并因 Stage-1 DAG 驱逐逻辑缺失还原而在物理无解状态下算出有限期望。
  - 当 3 个槽位均带有永久模块锁时，`optimizer` 回填第 3 把永锁，触发游戏内非法的「3 锁变更效果」推荐。
- **修复方案**：在 `core/ev_locks.py` 与 `extension/shared/core/ev_locks.js` 新增基于 3 槽鸽巢原理的 `mandatory_unlock_perm` 强制解锁机制；并在 `optimizer` 双端对 `change_effects` 强制执行 `len(locks) <= 2` 硬上限。

### 3. 跨件最小充分子集计费 & 2 目标 1 槽白字幽灵总和消除
- **问题现象**：
  - 当多件未毕业装备共享同一项全局百分比缺口或存在超额认领（如 2 件各差少量百分比、或 3 件各有 `T1` 装弹仅需 2 条）时，全局总和会将所有未达标件直接累加并卷积，导致 `total_remaining_modules` 与 `P90` 被高估 `1.5x~2x`。
  - 2 目标部位若执行 `change_effects` 且 `1 槽` 为不锁白字主词条，旧投影未提前剔除其数值，导致全局总和虚假达标。
- **修复方案**：
  - 在 `core/optimizer.py` 与 `extension/shared/core/optimizer.js` 新增 `_select_sufficient_unmet_subset`，在 15 种非空部位子集中选取满足全部主/副全局目标的最低总成本最小充分子集进行汇总与 PMF 卷积。
  - 在 `allocator` 双端 `_project_global_stats_for_allocation` 中剔除 `change_effects` 部位上必洗掉的 1 槽白字（`< T12` 非永锁）主词条数值。

### 4. Stage-1 DAG 12-bit 副词条无放回池状态扣减
- **问题现象**：原 8-bit DAG 状态未记录已锁定副词条数量，导致 2 选 2 副词条场景下期望耗石相对 6,000 次蒙特卡洛偏差 `-36.8%`（`44.45` vs `70.39`），且 1 种副词条需求 2 条的物理无解配置仍返回有限期望。
- **修复方案**：在 `core/stage1_dag.py` 与 `extension/shared/core/stage1_dag.js` 将状态扩展为 12-bit 整数（追踪 `used_s10` / `used_s12`），新增鸽巢与副池容量不可行拦截，将 2 副词条 DP 偏差收敛至 **`+0.8%`**（`70.98` vs `70.39`）。

### 5. Stage-2 降锁钥匙扣减、速成 `[1, 2]` 加分校准与稀缺汇率修复
- **Stage-2 降锁钥匙扣减**：在 `ev_locks` 双端计算掉阶恢复钥匙成本时跳过已有永久模块锁槽位，消除重复计费。
- **速成模式 `[1, 2]` 锁位加分修正**：在 `optimizer` 双端将速成评分调整为优先判定 `2 in lock_indices (+50)` 再 `elif 1 in lock_indices (+35)`，消除双后槽锁得分低于单锁 3 槽的倒挂。
- **稀缺汇率第二分支修复**：在 `core/prob_math.py` 与 `extension/shared/core/pmf_math.js` 将 `60 <= inv_k < half_expected_keys` 分支的折算分母由硬编码 `60` 修正为 `half_expected_keys`。

---

## 二、文档与全量验证基线（v1.3.3）
- 新增算法架构与缺陷审计文档：[ALGORITHM_ARCHITECTURE_AND_AUDIT.md](../ALGORITHM_ARCHITECTURE_AND_AUDIT.md)。
- 新增双端回归与蒙特卡洛验证套件：`tests/test_audit_bugfixes.py`。
- **单一数据源与构建检查**：`python scripts/build_extension.py` & `python scripts/build_extension.py --check` 零漂移通过。
- **单元测试与端到端回归**：`python -m unittest discover -s tests -v` 全量 **63 项**用例（含 46 组无头 Chrome Py↔JS 一致性矩阵、20,000 次蒙特卡洛交叉校验与新增审计回归测试）全部通过。
