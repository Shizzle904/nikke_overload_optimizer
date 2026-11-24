# NIKKE 超载词条优化助手 v1.3.0 重构审计、架构解耦与性能优化实录

> **版本定位**：`v1.3.0` 为全面**工程化重构与性能跃升版本**——在不改变核心博弈结论的前提下，完成单一数据源配置抽离、Python 与 Chrome 扩展双端高内聚拆分、历史桌面版与私钥安全清理、8 项隐性 Bug 修复，并将冷计算算力提升至 **4.5x~4.9x**、单件交互重绘推进至 **亚毫秒级**。

---

## 一、重构推进过程总览

1. **阶段一 · 只读全面审计与方案规划**
   - 并行扫描 Python 核心模块、Chrome 扩展前后端代码及测试套件，盘点超 300 行大文件、硬编码规则常量、双端算法漂移、历史遗留死代码与性能热点，拟定拆分蓝图与验证基线。
2. **阶段二 · 增量重构与双端同步验证**
   - **安全基线与历史资产清理**：在 `HEAD (bc0ceed)` 建立回滚分支 `backup/pre-audit-20261124`；将 19 个旧桌面 EXE 版历史文件归档至离线压缩包（不纳入 Git 主线），移除私钥 `extension.pem`、测试截图、未用第三方依赖 `chroma.min.js`、系统残留 Emoji、14 条死 CSS 规则与 7 份无断言/损坏测试脚本。
   - **单一数据源 (SSoT) 与构建同步**：建立 `config/game_rules.json` 与 `scripts/build_extension.py --check` 漂移检测，将规则同步与双端组装纳入自动化构建。
   - **高内聚模块化拆分**：按「配置 / 概率与马尔可夫引擎 / 全局调度 / 数据源适配器 / 持久化 / UI 渲染」边界拆解 Python 后端与 Chrome 扩展前后端。
   - **根因修复与算法/DOM 优化**：逐项修复潜伏 Bug，补齐四件套精确分布卷积，完成 Stage-1 DAG、Stage-2 马尔可夫、PMF 前缀和及侧边栏卡片原地 DOM 修补优化。
3. **阶段三 · 全量测试、基准对比与发布文档化**
   - 完成全量 57 项单元测试（含 20,000 次蒙特卡洛交叉验证与无头 Chrome E2E）、构建同步校验及 `v1.3.0` 版本发布同步。

---

## 二、单一数据源 (SSoT) 与模块化架构拆分

### 1. 统一配置源与确定性组装
* **[config/game_rules.json](config/game_rules.json)**（405 行）：集中托管装备部位、槽位概率 (`100%/50%/30%`)、9 词条 `10%/12%` 权重组、15 阶数值表、锁定与消耗常数、v3 策略与高配速成预警阈值 (`min_lines=8, min_avg_tier=10.0`)、推荐模板及 BlablaLink API/抓取黑名单规则（同步修正 `5101: 小紅帽`、`5105: 紅蓮：暗影` 编码映射）。
* **[core/config_loader.py](core/config_loader.py)**（18 行）与 **[scripts/build_extension.py](scripts/build_extension.py)**（347 行）：构建脚本自动生成 `extension/shared/core/config.js`，同步 `BLABLA_RULES`/`BASE_NAMES`/`INPAGE_RULES` 自动块，并将模块化 CSS/JS 确定性组装为 4 个静态入口文件（适配测试单线程 HTTP 服务器并发限制），支持 `--check` 零漂移校验。

### 2. Python 后端模块拓扑（含 `server/*` 向后兼容垫片）
| 层级 | 模块与职责 | 行数 |
| :--- | :--- | :--- |
| **配置与常量** | `core/config_loader.py` · `core/constants.py` · `core/templates.py` | 18 / 99 / 36 |
| **数学与概率底座** | `core/prob_math.py`（分布总结、前缀和 CDF、稀疏 PMF 卷积）· `core/mechanics.py`（规则模拟与 16 项条件梯队概率表） | 417 / 283 |
| **双阶段核心引擎** | `core/stage1_dag.py` · `core/stage2_markov.py` · `core/ev_locks.py` · `core/mdp_solver.py` | 544 / 492 / 338 / 115 |
| **全局策略与调度** | `core/potential.py` · `core/allocator.py` · `core/optimizer.py` | 271 / 375 / 447 |
| **数据源适配器** | `adapters/base.py` · `adapters/cookie_parser.py` · `adapters/blablalink_api.py`（`server/crawler.py` 为兼容垫片） | 34 / 95 / 367 |
| **持久化层** | `persistence/sanitizer.py` · `persistence/account_store.py`（`server/storage.py` 为兼容垫片） | 125 / 298 |

### 3. Chrome 扩展模块化拓扑
* **核心算法库 (`extension/shared/core/`)**：拆分为 `config.js`、`constants.js`、`pmf_math.js`、`mechanics.js`、`stage1_dag.js`、`stage2_markov.js`、`ev_locks.js`、`potential.js`、`allocator.js`、`optimizer.js`、`blabla_parser.js`、`export.js` 共 12 个模块，打包为 `extension/shared/core.js`。
* **样式表 (`extension/styles/`)**：拆分为 `tokens.css`、`layout.css`、`header_profile.css`、`targets.css`、`gear_cards.css`、`decision_modals.css`、`charts.css` 7 份独立样式，打包为 `extension/sidepanel.css`。
* **界面、持久化与适配 (`extension/{persistence,adapters,ui,content}/`)**：
  * `persistence/profile_store.js`（防抖存储 + 卸载刷盘 + DOM 安全渲染）
  * `adapters/blabla_sync.js`（BlablaLink 通信适配）
  * `content/overlay_drawer.js` + `content.js`（悬浮抽屉注入隔离）
  * `ui/{icons,chart_svg,modals,layout_shell,targets_panel,gear_cards,decision_panel,simulator}.js` + `sidepanel.js`

---

## 三、根因 Bug 修复与双端严格一致性

1. **`LineState.value` 零阶越界取 T15 修复**（[core/mechanics.py](core/mechanics.py)）：增加 `1 <= int(tier) <= 15` 合法性校验，消除 `tier=0` 负索引绕回取 T15 满值隐患。
2. **预设数值修正**（[adapters/blablalink_api.py](adapters/blablalink_api.py)）：修复 `sniper` 预设 `charge_speed` T11 数值 `4.71` → `4.92`。
3. **「暴击伤害」抓取优先级修复**（[extension/shared/core/blabla_parser.js](extension/shared/core/blabla_parser.js)）：调整为先匹配 `CriticalDmg`/`暴擊傷害`/`暴击伤害`，再匹配暴击率，消除繁/简/英词条错认。
4. **多部位配额平票与统计单遍复用**（`core/allocator.py` / `allocator.js`、`core/potential.py` / `potential.js`、`core/optimizer.py` / `optimizer.js`）：统一按 `PIECES` 固定序打破平票，透传单遍预计算 `global_stats` 与 `piece_potentials`，对齐前端 `.toFixed(1)` 文案精度。
5. **四件套全球精确分布卷积 (`global_exact_cdf_prob`)**：在 `core/prob_math.py` 与 `extension/shared/core/pmf_math.js` 实现 `convolve_sparse_pmfs`，在 `optimizer.py` / `optimizer.js` 中对未毕业部位 PMF 做稀疏卷积并按剩余库存预算精确截断，使侧边栏「全身4件」达成率正式使用`精确分布`计算。
6. **完成态横幅撤回条补齐 & 输入框焦点保持**（[extension/ui/decision_panel.js](extension/ui/decision_panel.js)）：模拟达到“目标全部达成”横幅时仍渲染 `X抽 · Y石/Z钥` 统计胶囊与`撤回`按钮；重绘决策区前后保留 `.calc-input-modules` / `.calc-input-keys` 焦点。
7. **内容脚本重复注入护栏与安全加固**（[extension/content.js](extension/content.js)、[extension/persistence/profile_store.js](extension/persistence/profile_store.js)）：引入 `__NIKKE_OPTIMIZER_CONTENT_ACTIVE__` 幂等护栏与 `chrome-extension://` Origin 校验；移除模板字符串拼接注入风险并增加 `pagehide`/`beforeunload` 存储刷盘。

---

## 四、算法算力与前端渲染优化机制与实测对比

### 核心优化手段
* **预计算查表**：`mechanics` 预计算 16 项 `_CONDITIONAL_TIER_PROBS`；`stage2_markov` 预计算 `_AVG_RETRY_PROB` 与 `_TIER_SURVIVAL_PROB`。
* **Stage-1 DAG 整数位压缩与双 PMF 融合**：状态键位压缩为 `(lock_mask << 5) | (pri_mask << 2) | sec_left`，预计算 `_EVICT_3_MASK` 与 `_SLOT_CONFIGS`，`enum_draws` 使用 4 整型 `(s10, s12, j10, j12)` 消除递归字典复制；`_eval_stage1_dual_pmf` 单遍同时求解 Stage-1 与毕业 PMF，并在非停留项后启用 `<= 1e-15` 连续 `c_i` 步衰减早停。
* **Stage-2 状态归并与有界 LRU**：混合分布枚举按 `(base_locks_u, sorted_unmet_specs)` 去重，分离期望计划与稀疏 PMF 求值避免重复建链；`SingleGearDPSolver.get_best_action_for_gear` 增加 128 槽有界 LRU 缓存。
* **$O(\text{cap})$ 单遍前缀和 & 原地 DOM 修补**：`summarize_pmf_distribution` 改为单遍累计前缀和查找分位数与各区间 CDF；`gear_cards.js` 将 3 槽位 `.slot-row` 改造成原地 DOM 增量修补，免除每次模拟重建数百个 `<option>` 节点。

### 实测性能对比（预热 + 20 轮均值；单件增量 15 轮）
| 实测场景 | 优化前 | 优化后 | 提升倍数 |
| :--- | :--- | :--- | :--- |
| Python · `Cold_T15_12line`（含四件套卷积） | `61.41 ms` | `12.533 ms` (min `11.715 ms`) | **4.90x** |
| Python · `Cold_Std_T11_10line`（含四件套卷积） | `12.61 ms` | `8.972 ms` (min `8.735 ms`) | **1.41x** |
| Python · `Incremental_1Piece_WarmLRU`（单件变动） | — | `3.495 ms` (min `1.259 ms`) | 亚 4ms 响应 |
| Chrome V8 · `Cold_T15_12line` | `5.135 ms` | `1.130 ms` | **4.54x** |
| Chrome V8 · `Cold_Std_T11_10line` | `1.270 ms` | `0.730 ms` | **1.74x** |
| Chrome V8 · `Incremental_1Piece_WarmLRU`（单件连续洗练） | — | `0.253 ms` | **< 0.3 ms** |

---

## 五、全量验证基线（v1.3.0）
* **配置与打包校验**：`python scripts/build_extension.py` 与 `--check` 均退出码 `0`，零漂移（41 个文件，212.6 KB）。
* **静态编译**：全仓库 Python 模块通过 `python -m py_compile`。
* **自动化测试**：`python -m unittest discover -s tests -v` **共 57 项测试全部通过（16.378s - OK）**，涵盖原 56 项数值概率/蒙特卡洛/Chrome E2E 测试及新增 `test_07_ssot_sync_and_regression_guards`。
