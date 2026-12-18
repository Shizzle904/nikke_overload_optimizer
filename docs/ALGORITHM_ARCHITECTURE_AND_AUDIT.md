# NIKKE 超载词条优化助手：核心算法架构、计算路径与缺陷审计报告

> 审计对象：`nikke_overload_optimizer`（v1.3.2 -> v1.3.3，覆盖 Python 后端 `core/` 与 Chrome 扩展前端 `extension/shared/core/`）
> 审计方式：源码静态通读 + 双端对齐核验 + 边界反例与蒙特卡洛（Monte Carlo）实测验证

---

## 一、核心算法架构与模块拓扑

### 1.1 单一数据源（SSoT）与双端同构架构

所有游戏机制权重、15 阶数值表、锁与重随费用及 v3 策略参数均统一定义于 [`config/game_rules.json`](../config/game_rules.json)（Schema `1.2.0`），通过 `scripts/build_extension.py` 同步至前端 [`extension/shared/core/config.js`](../extension/shared/core/config.js) 并合并生成 [`extension/shared/core.js`](../extension/shared/core.js)。

| 规则类别 | 关键配置值（`config/game_rules.json`） |
| --- | --- |
| 槽位天然概率 (`slot_chances`) | `[1.0, 0.5, 0.3]`（1 槽 100%，2 槽 50%，3 槽 30%） |
| 9 种词条双权重池 (`attribute_weights`) | **稀缺组（权重 10）**：`elemental_damage` / `atk` / `crit_damage` / `def`<br>**常见组（权重 12）**：`max_ammo` / `crit_rate` / `charge_speed` / `charge_damage` / `hit_rate`（总权重 100） |
| 15 阶权重分布 (`tier_weights`) | T1~T5 各 `0.12`（合计 60%）；T6~T10 各 `0.07`（合计 35%）；T11~T15 各 `0.01`（合计 5%，其中 T12+ 蓝黑字 4%） |
| 锁定与重随费用 (`costs`) | 钥匙锁 `[0, 20, 30, 40]`；模块永锁 `[0, 2, 3, 4]`；变更/重设每次耗石 `{0: 1, 1: 2, 2: 3}` |
| v3 策略参数 (`v3_strategy`) | 基准汇率 `30 钥匙/石`（稀缺浮动区间 `[18.0, 48.0]`）；槽位潜能权重 `[1.0, 1.85, 3.2]`；PMF 截断上限 `min=240, max=3000, mult=3.6, pad=80` |

### 1.2 四层核心算法模块

```mermaid
graph TB
    SSoT["config/game_rules.json (SSoT)"] --> L1
    subgraph L4["L4 全局调度与决策输出层 (optimizer.py / optimizer.js)"]
        O1["compute_next_best_action()"]
        O2["_evaluate_allocation() & 全局 PMF 卷积"]
        O3["滞回跨件改派筛选"]
        O4["_score_piece_candidate() & 决策树构建"]
    end
    subgraph L3["L3 全局四件套分配与总和折算层 (allocator.py / allocator.js)"]
        A1["get_global_stats() 全局总和与缺口"]
        A2["allocate_targets_to_pieces() 4级逐出分配"]
        A3["compute_effective_piece_targets() 动态折算"]
        A4["floor_safe / floor_required_tiers / 改派候选生成"]
    end
    subgraph L2["L2 单件两阶段解析求解层 (mdp_solver.py)"]
        S1["Stage1DAGMixin (stage1_dag.py): DAG DP + 双PMF"]
        S2["Stage2MarkovMixin (stage2_markov.py): 顺序锁马尔可夫链 & 混合求解"]
        EV["EVLocksMixin (ev_locks.py): 3档EV混锁 + 两阶段降锁搜索"]
    end
    subgraph L1["L1 机制与概率数学层"]
        M1["mechanics.py: 2026.09 防重阶条件分布表"]
        M2["prob_math.py: 潜能评分 / 稀缺汇率 / 稀疏PMF卷积"]
        M3["potential.py: 四件潜能评级 / 上限分析 / 速成预警"]
    end
    L4 --> L3 --> L2 --> L1
```

#### L1 机制与概率数学层
- **2026.09 防重阶解析表**（[`core/mechanics.py#L264-L283`](../core/mechanics.py#L264-L283)）：预计算剔除当前阶 `exclude_tier` 后的 14 阶归一化条件分布 `_CONDITIONAL_TIER_PROBS`，精准建模「重新设置数值」不重复出原阶的规则。
- **目标感知潜能评分**（[`core/prob_math.py#L55-L129`](../core/prob_math.py#L55-L129)）：
  $$S_{\text{slot}}(i, a, t) = W_{\text{slot}}(i) \cdot P_{\text{attr}}(a) \cdot U(a) \cdot M_{\text{tier}}(i, t, t_{\min})$$
  其中 1 槽白字（$t < t_{\min}$ 且 $t < 12$）触发前置倒挂惩罚 `×0.35`；后两槽均为主词条额外奖励 `REAR_DUAL_SYNERGY_BONUS = +25`。
- **动态稀缺汇率与 PMF 运算**（[`core/prob_math.py#L132-L417`](../core/prob_math.py#L132-L417)）：`compute_effective_exchange_rate` 在 `[18, 48]` 间调整「1 石折合几把钥匙」；`convolve_sparse_pmfs` 对独立部位离散耗石分布做截断稀疏卷积；`pmf_quantile` 带几何尾部外推提取 P50/P90/P95。

#### L2 单件两阶段解析求解层（`SingleGearDPSolver`）
由 [`core/mdp_solver.py#L15-L111`](../core/mdp_solver.py#L15-L111) 组合三个 Mixin：
1. **阶段一 · 变更效果 DAG 逆向 DP**（[`core/stage1_dag.py#L234-L544`](../core/stage1_dag.py#L234-L544)）：
   - 原实现以 8-bit 整数编码 `(lock_mask << 5) | (pri_mask << 2) | sec_left`（缓存上限 64 状态）；`v1.3.3` 已升级为 12-bit 编码以追踪已锁副词条无放回池并提高缓存上限至 128。
   - 枚举所有未锁定槽位的出现配置 `_SLOT_CONFIGS[lock_mask]` 及无放回词条抽取树（区分稀缺组 10 与常见组 12）；1 槽抽中主词条若非最后 1 条需达到 T12+（概率 `prob_blue_black = 0.04`）才锁，否则继续重洗。
   - 对非自环转移做递推求解期望抽数、耗石与额外耗钥，并通过 `_eval_stage1_dual_pmf` 在**单遍 DAG 遍历**中同时算出「阶段一成型 PMF（终端 `term_vec1 = [1, 0, ...]`）」与「全件毕业 PMF（终端 `terminal_pmf2 = s2_pmf`）」。
2. **阶段二 · 重设数值顺序锁马尔可夫链**（[`core/stage2_markov.py#L18-L492`](../core/stage2_markov.py#L18-L492)）：
   - 对当前未达标槽位子集（最多 3 槽 $\Rightarrow \le 2^3 = 8$ 状态）构建顺序加锁马尔可夫转移：首抽使用剔除原阶的 `p_init`，重试使用 $1 \dots t_{\min}-1$ 加权平均条件概率 `_AVG_RETRY_PROB[min_t]`，随着逐条达标动态增加锁数并提高单抽耗石。
   - `_prepare_stage2_mixture` 为阶段一尚未洗完的部位建模：将未来可能获得的词条按「直接达标 vs 落入 $1 \dots t_{\min}-1$ 需洗数值」展开并做规范分组（Canonical Grouping），生成状态无关的紧凑转移计划供任意 `cap` 下求混合 PMF。
3. **L2.5 · EV 混锁与两阶段降锁搜索**（[`core/ev_locks.py#L45-L484`](../core/ev_locks.py#L45-L484)）：
   - `_rank_keeper_lines` 按 `(已永锁, 主词条, 槽位潜能分)` 选出至多 2 个候选锁位（1 槽变更效果需 `>= max(min_t, 12)` 才锁；存在缺失主词条且 3 槽非主词条时禁止锁 2 槽副词条）。
   - `resolve_slot_lock_types` 在 `smart` 模式下判定：
     $$N_{\text{hold}} \cdot K_{\text{roll}} > F_{\text{mod}} \cdot \lambda_{\text{eff}} \cdot \gamma_{\text{flex}} \implies \text{模块永锁，否则钥匙暂保}$$
     其中 $\gamma_{\text{flex}}$：3 槽或蓝黑字 `1.00`，2 槽 `1.35`，1 槽速成 `1.60` / 极限 `∞`，副词条 `2.00`；重设数值未达标槽强制禁永锁。
   - `get_best_action_for_gear`（128 条 LRU 缓存）额外执行：
     - **Stage-1 降锁**：对非目标 `<T12` 锁或 3 词条 3 槽瓶颈（3 槽非目标且目标总数 ≥3）尝试 `2→1 / 2→0 / 1→0` 降锁。
     - **Stage-2 降锁**：对非永锁且 `<T11` 的已达标槽尝试放开，通过独立几何分布估算掉出 `floor_required_tiers` 的恢复成本并卷积至 `grad_pmf`。

#### L3 全局四件套分配与总和折算层（[`core/allocator.py#L31-L596`](../core/allocator.py#L31-L596)）
- `get_global_stats`：计算每个主词条的全球总目标数值 $T_{\text{sum}}(a) = \text{req\_cnt} \cdot V(a, t_{\min})$、实际总和及缺口 `sum_deficits`。
- `allocate_targets_to_pieces`：先认领装备已有主词条及达标副词条，再按 `piece_capacity`（总主词条 ≤8 时基线容量 2）补齐剩余需求；满容量时依次走 Tier 1（逐出超额主词条）→ Tier 2（逐出非保护副词条）→ Tier 3（1 步增广换位）→ Tier 4（兜底逐出副词条），最后对 3 词条超额件裁剪。
- `compute_effective_piece_targets` & `compute_floor_*`：将全局剩余百分比 `t_sum - other_sum` 折算为单件实际所需阶数 `eff_t`（可能低于模板基础阶数），并判断单件洗成 T1 时全局是否仍达标（`floor_safe_attrs`）以及所需最低阶（`floor_required_tiers`）。
- `_generate_global_allocation_candidates`：对 `1 <= count < 4` 的可移动主词条回溯生成最多 48 组跨件改派方案，并由 `_project_global_stats_for_allocation` 扣除改派或 3 词条满槽导致的“幽灵总和”。

#### L4 全局调度与决策输出层（[`core/optimizer.py#L97-L614`](../core/optimizer.py#L97-L614)）
- `_evaluate_allocation` 汇总 4 件的 `SingleGearDPSolver` 计划，计算 `total_rem_mods/keys` 与全局 `P50/P90`。
- 对跨件改派候选实施滞回门控：要求 `cand_p90 <= baseline_p90` 且满足 `ev_saving >= min(10.0, max(5.0, 6% * baseline_ev))` 或 `(ev_saving >= 3.0 and p90_saving >= 20)`。
- `_score_piece_candidate` 结合 ROI、策略模式（`speed` vs `ceiling`）、白板加分、双锁钓 3 槽惩罚（`-500 / -600`）与洗掉已达标词条重罚（`-1000`）选出最优推荐部位并输出解释文案与 3 行动态决策树。

---

## 二、端到端计算路径

```mermaid
flowchart TD
    Start["OverloadOptimizer.compute_next_best_action()"] --> GS["1. get_global_stats()<br/>统计4件总百分比、副词条容量与达标状态"]
    GS --> Pot["2. compute_piece_potentials() & compute_ceiling_analysis()<br/>计算4件目标感知潜能分 (SSS/S/A/B/C) 与倒挂预警"]
    Pot --> Term{"主目标为空 或 全套已达标?"}
    Term -- 是 --> RetTerm["返回 no_targets / completed 终态"]
    Term -- 否 --> BaseAlloc["3. allocate_targets_to_pieces()<br/>生成基线4件目标分配"]
    BaseAlloc --> EvalBase["4. _evaluate_allocation(baseline)"]

    subgraph EvalLoop["单套分配方案评估流水线 (_evaluate_allocation)"]
        direction TB
        Proj["_project_global_stats_for_allocation()<br/>扣除被移出/3主满槽/必洗白字件的幽灵总和"] --> Eff["compute_effective_piece_targets()<br/>compute_floor_safe_attrs() / required_tiers()"]
        Eff --> LoopPiece["遍历4件 gear_set[p] -> SingleGearDPSolver"]
        LoopPiece --> Sat{"is_target_satisfied?"}
        Sat -- 是 --> Zero["返回 0 消耗 / 标记 satisfied"]
        Sat -- 否 --> Act{"are_attributes_present?"}
        Act -- "否 (Stage 1)" --> S1["_rank_keeper_lines -> _solve_stage1_dp_graph<br/>+ _prepare_stage2_mixture + EV混锁 + 降锁搜索"]
        Act -- "是 (Stage 2)" --> S2["_rank_keeper_lines -> _compute_stage2_markov<br/>+ EV混锁 + 低阶(<T11)降锁与掉阶恢复卷积"]
        S1 --> Agg["汇总 ROI、最小充分子集 expected_modules/keys、global_pmf_pairs"]
        S2 --> Agg
    end

    EvalBase --> CandGen["5. _generate_global_allocation_candidates()<br/>对 1<=count<4 主词条回溯生成 <=48 组改派方案"]
    CandGen --> CandEval["逐一运行 _evaluate_allocation(cand) + 全局PMF卷积"]
    CandEval --> Gate{"滞回门控通过?<br/>ev_saving >= min(10,max(5,6%)) 且 cand_p90 <= base_p90"}
    Gate -- 是 --> PickBest["采纳最优改派方案并生成 global_reallocation"]
    Gate -- 否 --> KeepBase["沿用基线方案"]
    PickBest --> Score["6. _score_piece_candidate() 选出唯一推荐部位 best_p"]
    KeepBase --> Score
    Score --> Output["7. 计算全局背包达成率 global_exact_cdf_prob<br/>拼装 rationale 与 3 行 decision_tree 返回"]
```

---

## 三、算法缺陷、边界错误与改进建议审计（v1.3.2 基线）

以下问题均在 `v1.3.2` 基线上通过 Python 最小反例实测复现，且因双端同构，**Python (`core/`) 与 JS 扩展 (`extension/shared/core/`) 曾同步存在相同逻辑缺陷**。

### A. 致命/严重缺陷（P0：死锁、物理无解幻觉或非法操作建议）

#### 1. 副词条补充阶段全套死锁 + 动作名称误报
- **位置**：[`core/allocator.py`](../core/allocator.py)、[`core/optimizer.py`](../core/optimizer.py)；对应 JS [`allocator.js`](../extension/shared/core/allocator.js)、[`optimizer.js`](../extension/shared/core/optimizer.js)。
- **实测复现**：4 件装备均为 `优越 T11 + 暴伤 T11 + 空槽`，目标 `4 优越 T11` + 副池 `['crit_damage', 'crit_rate'] T11`（总副词条容量 8，当前仅 4/8，`is_all_satisfied=False`）。程序输出：
  `status='ready'`, `recommended_piece='head'`, **`action_type='none'`**, **`action_name='【重新设置数值】(Reset Attributes)'`**, `expected_modules=0.0`。
- **根因**：
  1. 主词条全达标后，`allocate_targets_to_pieces` 为 `head` 追加第 2 条副词条使 `sec_assigned_on_p` 非空；但 `compute_effective_piece_targets` 的 `elif sec_assigned_on_p:` 分支写为 `min(room, max(1, present_sec_met))`，当已有 1 条达标副词条时结果恒为 `1`（等于 `present_sec_met`），导致 `delta = 0`、4 件全被判为“无需继续洗练”。
  2. `optimizer` 仅判断 `== "change_effects"` 否则一律输出 `"【重新设置数值】(Reset Attributes)"`，导致 `none` 状态文案错乱。
- **改进（已在 v1.3.3 修复）**：修正 `sec_assigned_on_p` 分支需求计数与 `sec_status` 判定，并为 `recommended_action == "none"` 增加独立文案分支。

#### 2. T12+ 非目标永久锁占槽导致 3 词条无解，求解器却幻觉出有限期望
- **位置**：[`core/ev_locks.py`](../core/ev_locks.py)、[`core/stage1_dag.py`](../core/stage1_dag.py)；对应 JS [`ev_locks.js`](../extension/shared/core/ev_locks.js)、[`stage1_dag.js`](../extension/shared/core/stage1_dag.js)。
- **实测复现**：单件 `1槽 防御 T13 (模块永锁)` + 2/3 槽空，目标 `{elemental_damage:11, atk:11, max_ammo:11}`（仅剩 2 个空槽，物理上绝不可能洗出 3 条主词条）。求解器输出：
  `action='change_effects'`, **`locks=[0]`**, **`allow_unlock_perm=[]`**, **`stage1_modules=92.6`**, **`expected_modules=167.8`**。
- **根因**：`ev_locks` 降锁逻辑硬编码 `tier < 12` 拒绝解除非目标 T12+ 永锁；同时 `stage1_dag` 在 `cur_lock_mask == 7` 驱逐新槽位时未还原未完成掩码。
- **改进（已在 v1.3.3 修复）**：在 `ev_locks` 引入 3 槽鸽巢可行性检查，超过 `3 - (主+副目标数)` 上限的非目标永锁强制加入 `mandatory_unlock_perm`；同时在 `stage1_dag` 添加不可行状态拦截。

#### 3. 3 槽全永锁被强行回填，推荐游戏内非法的“3 锁变更效果”
- **位置**：[`core/optimizer.py`](../core/optimizer.py)、[`core/stage1_dag.py`](../core/stage1_dag.py)；对应 JS [`optimizer.js`](../extension/shared/core/optimizer.js)。
- **实测复现**：`head` 带有 3 个非目标 T13 模块永锁（防御/命中/暴击），目标 `4 优越 + 4 攻击`。程序输出：
  `recommended_piece='head'`, `action_type='change_effects'`, **`locks=[0, 1, 2]`**, **`unlocks=[]`**, **`cost_per_roll=3`**。
- **根因**：`_rank_keeper_lines` 返回 `[:2]` 截断了第 3 个永久锁，使其既不在 `orig_locks` 也不在 `allow_unlock_perm` 中；`optimizer` 随后无条件回填所有不在 `allow_unlock_perm` 中的模块锁，突破 2 锁上限。
- **改进（已在 v1.3.3 修复）**：`get_best_action_for_gear` 入口将未入选前 2 的已有永久锁纳入 `mandatory_unlock_perm`，并在 `optimizer` 严控 `len(locks) <= 2`。

---

### B. 跨件计算与全局分配缺陷（P1/P2）

#### 4. 跨件总和缺口被多件重复计费，全局总期望与 P90 严重高估
- **位置**：[`core/allocator.py`](../core/allocator.py)、[`core/optimizer.py`](../core/optimizer.py) 及对应 JS 模块。
- **实测复现**：
  - **场景 1**：`head/torso` 优越 T15，`arms/legs` 优越 T6，目标 `4 优越 T11`（全局仅差 `2.82%`，任洗 `arms` 或 `legs` 1 件至 T9 期望仅 `4.7` 石即可全套毕业）。系统对两件均分配 T9 并同时累加卷积，输出 **`total_remaining_modules=9.4`、`P50=8 / P90=17`**（高估 2 倍）。
  - **场景 2**：`head/torso/arms` 均有 `优越 T12 + 攻击 T12 + 装弹 T1`，`legs` 为 `优越 T12 + 攻击 T12`，目标 `4优 + 4攻 + 2弹`。3 件均有装弹并被算进单件目标，全局汇总把 3 件的 `53.8` 石全部相加，报出 **`total_remaining_modules=161.4`**（实际只需洗其中 2 件）。
- **改进（已在 v1.3.3 修复）**：在 `_evaluate_allocation` 新增 `_select_sufficient_unmet_subset`，从非空未达标部位子集中选取满足全局主/副目标的最低总成本最小充分子集进行全局期望与 PMF 汇总。

#### 5. 2 目标 `change_effects` 部位的 1 槽白字“幽灵总和”未被剔除
- **位置**：[`core/allocator.py`](../core/allocator.py)；对应 JS [`allocator.js`](../extension/shared/core/allocator.js)。
- **实测复现**：`head/torso` 为 `优越 T11 + 攻击 T10`，`arms` 为 `优越 T11 + 装弹 T11`，`legs` 为 `1槽 攻击 T11`，目标 `4优 + 2攻 + 2弹`。`legs` 执行 0 锁 `change_effects` 会直接洗掉 1 槽白字 `攻击 T11`，但投影仍将其计入全局总和造成虚假达标。
- **改进（已在 v1.3.3 修复）**：在 `_project_global_stats_for_allocation` 中扣除 `change_effects` 部位上 `slot_idx == 0` 且 `< T12` 非永锁的已分配主词条数值。

#### 6. `pinned_pieces` 过度锁死未毕业胚子 + 部位顺序偏置 + 48 候选截断（待后续演进）
- **位置**：[`core/optimizer.py`](../core/optimizer.py)、[`core/allocator.py`](../core/allocator.py)。
- **现象**：当某属性已有超额持平件（如 3 件都有 `T1 装弹` 但需求仅为 `2` 条）且均满足 `all(a in present_attrs)` 时，`pinned_pieces` 将 3 件全部固定导致 `global_reallocation` 无法舍弃其中 1 件的 `T1 装弹`。本轮已通过 Bug #4 修复了全局总耗石重复计费，彻底重构 `pinned_pieces` 与 48 候选分支定界将作为后续架构优化点保留。

#### 7. 推荐件评分 `_score_piece_candidate` 逻辑反转与陈旧状态引用（P2）
- **位置**：[`core/optimizer.py`](../core/optimizer.py)；对应 JS [`optimizer.js`](../extension/shared/core/optimizer.js)。
- **实测复现**：速成模式下 `if 1 in lock_indices: +35 elif 2 in lock_indices: +50` 导致同时锁住 2、3 槽（`locks=[1, 2]`）反而只拿 `+35` 低于单锁 3 槽的 `+50`；`compute_next_best_action` 传入了改派前旧 `global_stats`，且 `is_two_lock_fishing` 未排除当前部位自身。
- **改进（已在 v1.3.3 修复）**：优先判定 `2 in lock_indices (+50)` 再 `elif 1 in lock_indices (+35)`；传入 `chosen_eval["proj_stats"]`；在 `is_two_lock_fishing` 排除 `piece` 自身。

---

### C. 概率模型与费用核算缺陷（P1/P2）

#### 8. Stage-1 DAG 副词条无放回池未递减，造成重复抽取幻觉与概率偏差
- **位置**：[`core/stage1_dag.py`](../core/stage1_dag.py)；对应 JS [`stage1_dag.js`](../extension/shared/core/stage1_dag.js)。
- **实测复现**：2 选 2 副词条场景下 DP 报 `44.45` 石，相对 6,000 次蒙特卡洛（`70.39` 石）偏差 **`-36.8%`**；1 种副词条需求 2 条（物理不可能）仍返回 `98.97` 石。
- **改进（已在 v1.3.3 修复）**：状态扩展为 12-bit 整数跟踪 `used_s10` / `used_s12`，2 选 2 DP 收敛至 **`70.98` 石**（相对 MC 偏差 **`+0.8%`**），并对物理无解配置返回不可行标记。

#### 9. Stage-2 降锁多收已有永锁钥匙费 & 未来永锁首付口径说明
- **位置**：[`core/ev_locks.py`](../core/ev_locks.py)、[`core/stage2_markov.py`](../core/stage2_markov.py)。
- **说明**：
  1. Stage-2 降锁掉阶恢复模型原对已有模块永锁的槽位误收钥匙费（实测多算至 `41` 钥匙），`v1.3.3` 已修正为从 `perm_locked_cnt + 1` 起计费（降为 `24` 钥匙）。
  2. 经核查 20,000 次蒙特卡洛交叉校验基线（`test_mc_20000_cross_validation`），Stage-1/Stage-2 卷石 PMF 当前按纯洗练耗石口径与随机采样对齐，故未强行把未来预计触发的 2~5 石永锁首付混入卷石 PMF。

#### 10. 稀缺汇率 `compute_effective_exchange_rate` 第二分支为数学死代码（P2）
- **位置**：[`core/prob_math.py`](../core/prob_math.py)、[`extension/shared/core/pmf_math.js`](../extension/shared/core/pmf_math.js)。
- **实测复现**：`inventory_modules=50, inventory_keys=80, expected_rolls=20`（`half_expected_keys=300 > 80`）原返回 `30.0`。
- **改进（已在 v1.3.3 修复）**：分母由硬编码 `60` 改为 `half_expected_keys`，实测正确返回 `21.2`。

---

### D. 次要精度偏差与展示不一致（P3，待后续迭代）

| 编号 | 问题简述 | 位置 | 影响与改进建议 |
| --- | --- | --- | --- |
| 11 | **Stage-1 逆序抽取与 1 槽硬编码 T12**：`active_slots` 按 `[2, 1, 0]` 逆序枚举在权重不均（10 vs 12）无放回池下产生约 1%~2% 的 Wallenius 偏差；1 槽保留概率硬编码 `prob_blue_black (T12+, 4%)` 未对齐 `max(min_t, 12)` | [`core/stage1_dag.py`](../core/stage1_dag.py) | 若游戏底层顺序为 1→2→3 槽，后续可统一枚举顺序并按目标各自的 `max(min_t, 12)` 查表。 |
| 12 | **副词条保护口径与极限上限静态权重脱节**：主词条未齐前 `allocate_targets_to_pieces` 认领 1/2/3 槽达标副词条占容量，但 `compute_effective_piece_targets` 仅保护 3 槽；副词条详情 `min_value` 硬取 `secondary_attrs[0]`；`compute_ceiling_analysis` 硬编码 `prio >= 60`（仅优越/攻击），未适配暴击/蓄速模板 | [`core/allocator.py`](../core/allocator.py)、[`core/potential.py`](../core/potential.py) | 后续统一前后两处副词条认领与保护范围，并让 `ceiling_analysis` 接入当前角色 `target_counts` 判定核心属性。 |

---

## 四、Gitea 历史核查、实测验证与修复闭环

### 4.1 仓库历史核查结论
- 私有 Gitea 仓库当前 `main` 分支（`3c7d6a1`）与 Release `v1.3.2`（`74974b4`）均与本地一致，无历史未闭环 Issue / PR。
- 历史提交 `a37f18b`（副词条状态区分）、`086ac79`（`reset_attributes` 解除未达标模块锁）、`7c0ba70`（两阶段降锁与滞回改派）及 `6ce893e`（消除 3 词条满槽幽灵总和）曾分别修复了邻近场景，但均未覆盖上述缺陷。

### 4.2 修复范围与实测对比（Python 与 JS 扩展双端同步修复）

| 缺陷项 | 修复前实测结果 | 修复后实测结果 | 改动文件 |
| :--- | :--- | :--- | :--- |
| 1. 副词条补充阶段死锁 & 文案误报 | 4/8 副词条时返回 `action='none'`、`exp=0.0`，文案显示“重设数值” | 正常进入 `change_effects`（`exp=118.3`），且对 `none` 增加独立文案 | `core/allocator.py`, `core/optimizer.py` 及对应 JS |
| 2. T12+ 非目标永锁导致 3 词条无解幻觉 | 保留 1 槽防御 T13 永锁并算出 `locks=[0]`, `exp=167.8` | 鸽巢强制允许解锁非目标永锁：`locks=[]`, `allow_unlock_perm=[0]` | `core/ev_locks.py` 及对应 JS |
| 3. 3 槽全永锁被强行回填 3 锁 | 输出非法 `locks=[0, 1, 2]`, `cost_per_roll=3` | 严控 `len(locks) <= 2`，输出 `locks=[2]`, `unlocks=[0, 1]` | `core/ev_locks.py`, `core/optimizer.py` 及对应 JS |
| 4. 跨件共享缺口/超额部位重复计费 | 4 优差 2.82% 报 `9.4` 石（MC 为 `4.73`）；3 件 T1 装弹报 `161.4` 石 | 引入最小充分子集选择：`4.7` 石（P50=3/P90=10）；3 件装弹降为 `107.6` 石 | `core/optimizer.py` 及对应 JS |
| 5. 2 目标 1 槽白字“幽灵总和”未扣除 | `legs` 1 槽白字 `攻击 T11` 被 0 锁洗掉却仍使全局 `atk` 假达标 | 剔除必洗掉的 1 槽白字，跨件改派将 `max_ammo` 挪至 `legs`（`ev_saving=61.1`） | `core/allocator.py` 及对应 JS |
| 6. Stage-1 DAG 副池未递减 | 2 副词条 2 选 DP 报 `44.45` 石（MC `70.39`，偏差 `-36.8%`）；1 选需 2 报 `98.97` 石 | 12-bit 状态跟踪已用副词条：DP 报 **`70.98` 石**（偏差 `+0.8%`），无解置为不可行 | `core/stage1_dag.py` 及对应 JS |
| 7. Stage-2 降锁多算永锁钥匙 / 速成 `[1,2]` 反转 / 汇率死代码 | 多算至 `41` 把钥匙；`[1,2]` 仅加 `+35` 低于 `[2]` 的 `+50`；`rate(50,80,20)=30.0` | 钥匙降为 `24`；速成 `[1,2]` 锁位加分修正为 `+50`（消除倒挂）；`rate=21.2` | `core/ev_locks.py`, `core/optimizer.py`, `core/prob_math.py` 及对应 JS |

---

## 五、v1.4.0 / v1.4.1 闭环追记（2026-12-18）

> 追记对象：本审计遗留的"待后续演进/待后续迭代"条目在 v1.4.0 与 v1.4.1（v1.4.0 发布后的审计收尾修复）中的实际闭环状态，全部经实测探针与回归测试验证。

### 5.1 已闭环条目

| 审计条目 | 闭环版本 | 实测验证 |
| :--- | :--- | :--- |
| **B.6** `pinned_pieces` 过度锁死（"3 件 T1 装弹互锁"） | v1.4.0 | 条件化 `smart_pinned`（`optimizer.py`）+ 词条级 `(piece, attr)` 保护（`allocator.py`）；复查报告 Case 3 实测 `94.7 → 54.9` 石（省 `39.8`，P90 降 `72`），已沉淀 `test_p0_smart_pinned_case3/8` |
| **B.6** 48 候选分支定界储备 | v1.4.0 | 非对称配阶轻量 BnB（`speed` 专属，6 重护栏 + `bnb_ev_cache` 记忆化/阶数收窄/`skip_pmf` 延迟护栏）；Case 4 speed 实测 `87.8`（改派 `99.8` 之上再省 `11.0`），沉淀 `test_p0_asymmetric_bnb_s1/s5` + `case4_speed_and_case5_ceiling` + `case6_charge_template` |
| **B.6** 部位顺序偏置（tiebreak 无视潜能） | v1.4.1 | `_select_sufficient_unmet_subset` 的 `rank_key` 在成本平局时加入潜分总和升序（先洗低潜件、保高潜胚子），部位索引序退为最终稳定 tiebreak；双端同步（`optimizer.py` / `optimizer.js`） |
| **4.2#9.2** 未来永锁首付未混入卷石 PMF | v1.4.0 | `smart` 模式未来步 EV 切永锁 + `_shift_vec/_shift_arr` PMF 精确平移；空白胚子 3 主钥匙虚高 `629.3 → 0`（`test_p1_smart_mode_future_perm_lock_eliminates_key_bloat`） |
| **D.11** 1 槽硬编码 T12+（4%）保留概率 | v1.4.0 | `prob_keep_s1` 按属性 `max(min_t, 12)` 查表；3 主 T15 实测省 `2.37` 石（`-4.78%` 虚高消除），沉淀 `test_p3_stage1_slot1_high_tier_t15` |
| **D.11** `[2,1,0]` 逆序枚举 | v1.4.0（接受现状） | 复核报告 Item 6a 实测正序暴涨 `+14.6%~+21.0%`，逆序为正确设计；`stage1_dag.py` L43 已固化防御注释。不均匀权重下 ~1–2% Wallenius 固有偏差保留为已知 Minor |
| **D.12** `ceiling_analysis` 硬编码 `prio >= 60` | v1.4.0 | 改为 `line.attribute in target_counts` 目标感知判定；沉淀 `test_p2_potential_ceiling_target_aware_parity` |
| **D.12a** 副词条认领（任意槽）与保护（仅 3 槽）口径脱节 | v1.4.1 | `compute_effective_piece_targets` 的未达标主词条分支改为任意槽（1/2/3）达标副词条均保护；实测探针：同一 `crit_damage T11` 置槽 1 时 `sec_needed` 由 `0 → 1`、副详情行不再消失，沉淀 `test_audit_d12a_secondary_protection_any_slot` |
| **D.12b** 副详情 `min_value` 硬取 `secondary_attrs[0]` | v1.4.1 | 改为按当前持有最佳副词条属性取值（无持有回退首属性）；实测探针：持 `crit_rate T11` 时 `min_value` 由 `16.44 → 5.7`，沉淀 `test_audit_d12b_secondary_min_value_matches_held_attr` |

### 5.2 仓库与发布状态（取代 4.1 节旧核查结论）

- **Gitea**（NAS `10.0.0.2:30085`）：`antigravity/nikke_overload_optimizer` main = `2121e06`（v1.4.0 并入 + README 口径修正）；Release `v1.4.0`（id 38）附 `nikke_overload_optimizer_extension_v1.4.0.zip`（247,120 B，Manifest V3）。
- **GitHub**：`Shizzle904/nikke_overload_optimizer` main = `2121e06`（平行历史已强推对齐）；Release `v1.4.0`（id 487807914）附同名 zip（247,120 B）。
- **测试口径**：全量 **76 项**（63 既有回归 + 9 项 v1.4.0 专项 + 4 项 v1.4.1 审计收尾回归），Chrome + Node 全启用环境 0 失败 0 错误；SSoT `build_extension.py --check` 零漂移。
- v1.4.1 收尾修复（B.6 tiebreak / D.12a / D.12b）为 v1.4.0 发布后补丁，已发布 zip 为发布时点快照，未回填。
