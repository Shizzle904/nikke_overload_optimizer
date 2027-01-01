# 更新日志 (Changelog)

本项目所有主要版本演进与核心变更均精简汇总于此；若需查阅某版本的详细机制拆解、UI 改动说明或工程重构实录，请直接点击下方文档导航（完整归档索引见 [docs/releases/README.md](docs/releases/README.md)）。

## 📚 详细版本更新文档导航

| 版本 | 发布日期 | 核心主题 | 详细更新文档 |
| :--- | :--- | :--- | :--- |
| **v1.5.0** | 2027-01-01 | v2 算法（Stage-1 Bellman、全子集枚举、Stage-2 64 状态 MDP）+ 重设数值「保留/应用」判定器、降阶推荐、高档词条丢弃提示 + 下一步指引与手机/电脑录入优化 | [RELEASE_NOTES_v1.5.0.md](docs/releases/RELEASE_NOTES_v1.5.0.md) |
| **v1.4.1** | 2026-12-19 | v1.4.0 审计收尾（副词条任意槽保护 / `min_value` 按持有属性 / 子集 tiebreak 潜分）+ 卷积魔改（numpy dense 278× / FFT 3.5×）+ UI 输入 debounce（10×）与 tab 详情精简重绘（1.7×） | [RELEASE_NOTES_v1.4.1.md](docs/releases/RELEASE_NOTES_v1.4.1.md) |
| **v1.4.0** | 2026-12-18 | 条件化 `smart_pinned`、四件套非对称配阶轻量 BnB、Stage-2 联合马尔可夫、`smart` 未来步永锁 PMF 同步与目标感知潜分分析 | [RELEASE_NOTES_v1.4.0.md](docs/releases/RELEASE_NOTES_v1.4.0.md) |
| **v1.3.3** | 2026-11-27 | 副词条死锁、鸽巢永锁、跨件最小子集计费、Stage-1 副池扣减等 7 项双端算法修复与全量 63 项测试 | [RELEASE_NOTES_v1.3.3.md](docs/releases/RELEASE_NOTES_v1.3.3.md) |
| **v1.3.2** | 2026-11-24 | 两阶段智能降锁、去幽灵总和滞回跨件改派、BlablaLink 延时防漏读与 46 组全阶段双端回归矩阵 | [RELEASE_NOTES_v1.3.2.md](docs/releases/RELEASE_NOTES_v1.3.2.md) |
| **v1.3.0** | 2026-11-24 | 工程模块化拆分、单一数据源配置、`4.5x~4.9x` 算力与 DOM 性能优化及 8 项 Bug 修复 | [RELEASE_NOTES_v1.3.md](docs/releases/RELEASE_NOTES_v1.3.md) |
| **v1.2.0** | 2026-11-24 | 离散 PMF 精确花费预测 (`P90`/`P95`)、单件分布曲线、高配速成预警与 Linear Obsidian UI | [RELEASE_NOTES_v1.2.md](docs/releases/RELEASE_NOTES_v1.2.md) |
| **v1.1.0** | 2026-11-20 | EV 智能混锁、潜在分数评级、动态总和差额折算与 Chrome SidePanel 升级 | [RELEASE_NOTES_v1.1.md](docs/releases/RELEASE_NOTES_v1.1.md) |
| **v1.0.0** | 2026-10-25 | 初版算法引擎（支持 2026.09 防重阶机制）、BlablaLink 插件读取与旧桌面端基线 | [README.md](README.md)（旧桌面版已归档，见提交 `741ecf1`） |

---

## 版本变更精简记录

### [v1.5.0] — 2027-01-01
**v2 算法升级、降阶推荐与下一步指引**
- **算法（双端同步）**：Stage-1 Bellman DAG MDP、入口全锁子集枚举、Stage-2 64 状态 MDP；新增 `s2_policy`（重设数值保留/应用判定、降阶/缓锁提示）与 `high_tier_discard`（速成模式丢弃 T13+ 目标词条时的提示与 `protect_high_tier` 一键保留）。
- **UI**：4 步进度条、「下一步」卡片与窄屏吸底条、洗出结果判定器（带数值的档位下拉框）、降阶/缓锁提示、If-Then 改写；决策栏折叠时只留关键信息。
- **录入**：触屏点档位/词条弹出底部选择面板；电脑上档位框可直接敲数字、L 切换上锁；窄屏已完成部位自动折叠。
- **布局**：两栏布局左列不再出现空洞；步骤条与卡片对齐；档位框去掉「蓝字/极值」字样避免截断；标题旁显示版本号。
- **已知问题**：v2 使 case 25 的 Python 求解耗时约 60ms→180ms。

### [v1.4.1] — 2026-12-19
**v1.4.0 审计收尾、卷积性能魔改与 UI 交互优化**
- **审计收尾（双端同步）**：D.12a `compute_effective_piece_targets` 未达标主词条分支改为任意槽(1/2/3)达标副词条均保护，对齐 `allocate_targets_to_pieces` 任意槽认领（实测槽1 `crit_damage T11` 的 `sec_needed` 0→1，副详情行不再消失）；D.12b 副详情 `min_value` 按当前持有最佳副词条属性取值（持 `crit_rate T11` 时 16.44→5.7）；B.6 `_select_sufficient_unmet_subset` 成本平局加入潜分总和升序 tiebreak（先洗低潜件、保高潜胚子）。沉淀 case4/5、case6、d12a、d12b 四项回归。
- **卷积魔改**：Python `convolve_sparse_pmfs` → numpy dense O(N²) C 卷积（S4 3×T15 端到端 360.9→18.3ms，**19.7×**，保真 max_abs_diff 1.17e-14、P50/P90 分位数逐位相同）；JS → 旋转因子表 radix-2 FFT，宽支撑(≥128) O(N log N)、窄支撑保留标量稀疏（S4 端到端 7.33→3.67ms，**2.0×**，0 漂移）。Python↔JS parity 76/76 绿。
- **UI 交互**：输入类触发（inventory / target count / tier / secondary toggle / add-remove row）200ms trailing debounce，10 次快速变更合并为 1 次 compute（**10×**）；`setGearTab` 仅刷新激活件详情面板（`renderSinglePieceCostDetail`）不重建全 4 卡 innerHTML（**1.7×**）。`onSecondaryMinTierChange` 保留同步以兼容 headless 探针同步读取。
- 全量 **76 项**测试绿（含 neon headless Chrome 探针、UI viewport/collapse、Python↔JS parity），SSoT `build_extension.py --check` 零漂移。

### [v1.4.0] — 2026-12-18
**跨件调度升级、非对称配阶 BnB、Stage-2 联合马尔可夫与 `smart` 未来步永锁同步**
- **条件化 `smart_pinned` & 词条级保护**：未达标部位不再因非目标永锁或高阶词条被整件锁死；新增 `(piece, attr)` 保护确保 `T12+` / 已达标 / 永锁目标词条不被迁离，仅迁移低阶未达标词条。
- **四件套非对称配阶轻量 BnB**：新增 `config/game_rules.json` (`schema_version 1.3.0`) `v3_strategy.asymmetric_bnb` 参数组与 `_optimize_asymmetric_tiers_bnb`，带 6 重工程护栏（仅 `speed` 模式、`max_tier_cap=14`、`tier_bump_cap=2`、`min_ev_saving=max(5.0,8%)`、`new_p90<=orig_p90` 与 `proj_stats` 一致性）。
- **Stage-2 联合马尔可夫**：将未锁已达标目标槽纳入 `_compute_stage2_markov` 联合状态空间并移除旧版串联恢复补丁，50,000 次蒙特卡洛误差收敛至 `0.16~0.38` 石。
- **`smart` 模式未来步永锁切换 + PMF 平移**：Stage-1/Stage-2 未来步按 EV 自动切换永久锁并精确平移 PMF，保持期望与 P50/P90/P95 同步。
- **目标感知潜分上限 & Stage-1 1 槽对齐**：`compute_ceiling_analysis` 改按 `target_counts` 判定主词条；Stage-1 按属性计算 `max(min_t, 12)` 保留概率并固化 `[2,1,0]` 降序防护注释。

### [v1.3.3] — 2026-11-27
**算法审计修复、蒙特卡洛校准与全量 63 项回归**
- **副词条死锁 & 文案修复**：修复主词条达标后单件已有 $\ge 1$ 条达标副词条时误判 `none` 死锁的问题，并补齐 `none` 状态独立动作名称。
- **鸽巢强制解锁 & 3 锁硬上限**：修复 `T12+` 非目标永久锁占槽导致 3 词条无解幻觉的问题；`change_effects` 严格限制 `len(locks) <= 2`，杜绝回填非法 3 锁。
- **跨件最小充分子集 & 2 目标幽灵总和消除**：新增 `_select_sufficient_unmet_subset` 避免跨件共享缺口或超额部件重复计费与卷积；剔除 `change_effects` 部位必洗掉的 1 槽白字幽灵总和。
- **Stage-1 12-bit 副池扣减 & 数值校准**：追踪已锁定副词条使 2 副词条 DP 误差从 `-36.8%` 收敛至 `+0.8%`；修复 Stage-2 降锁多算已有永锁钥匙、速成 `[1,2]` 锁位加分倒挂与稀缺汇率第二分支死代码。
- **审计文档与回归测试**：新增 `docs/ALGORITHM_ARCHITECTURE_AND_AUDIT.md` 与 `tests/test_audit_bugfixes.py`，全量 **63 项**单测全绿。

### [v1.3.2] — 2026-11-24
**实战决策修复、滞回全局跨件改派与 24 组一致性验证**
- **BlablaLink 加载延时防护**：在 `config/game_rules.json` 新增可配置延时参数并同步扩展前端，配合异步 DOM 轮询等待与空装备重试护栏，防止页面未渲染完导致抓空或误覆写。
- **阶段一智能降锁 & 超额配额裁剪**：在 3 词条 3 槽（30%）瓶颈下支持 `2→1`、`2→0`、`1→0` 通用锁降级并解除非目标 `<T12` 冗余锁（严格保护 `T12+` 蓝/黑字）；修复超额 3 词条配额裁剪异常。
- **阶段二低阶已达标槽不锁**：引入 `compute_floor_required_tiers` 与精确几何恢复成本 + PMF 卷积，识别 `<T11` 未永锁的已达标槽位并建议不锁顺带重随提阶。
- **滞回门控全局跨件改派（含 3 词条去幽灵总和修复）**：枚举最多 48 组跨件分配候选并基于 3 槽鸽巢原理消除未分配旧词条的幽灵总和折扣与假 `T1+`，校准封顶防抖门槛（`min(10.0, max(5.0, 6%))`）触发改派并在装备卡片展示提示横幅。
- **46 组全阶段双端回归矩阵**：将 `tests/test_24_config_matrix.py` 扩充至 46 组（涵盖真实玩家反馈、开荒期、两阶段边界、总和折算、跨件改派、副词条保护与背包 CDF 单调性），Python 与无头 Chrome JS 端 **61 项**测试全绿。

### [v1.3.0] — 2026-11-24
**架构重构、配置化与全面性能优化**
- **单一数据源与构建流水线**：抽离 `config/game_rules.json` 统一管理数值机制与抓取规则；升级 `scripts/build_extension.py` 自动同步 JS 配置并支持 `--check` 漂移检测，将扩展版本号升至 `1.3.0`。
- **双端高内聚拆分**：Python 后端按职责拆分为 `core/`（概率/DAG/马尔可夫/EV/调度）、`adapters/`（BlablaLink 与 Cookie 适配）与 `persistence/`（存档与清洗）；扩展前端拆分为 `styles/*.css`、`shared/core/*.js`、`persistence/`、`adapters/`、`ui/` 与 `content/` 子模块。
- **算力与交互性能**：实现 Stage-1 位压缩整数 DAG 与单遍双 PMF 求值、Stage-2 条件/重阶预计算与等价分组去重、128 槽单件 Solver LRU 缓存、$O(\text{cap})$ 单遍前缀和统计及侧边栏槽位原地 DOM 修补（Python/V8 冷计算提速 **4.5x~4.9x**，单件增量连抽进入亚毫秒级）。
- **Bug 修复与体验完善**：补齐四件套全球精确分布卷积（`global_exact_cdf_prob`）、完成态横幅撤回与统计按钮、库存输入框焦点保持、暴击伤害词条匹配优先级、`LineState` 零阶越界防护、狙击预设修正及内容脚本幂等安全加固；归档历史桌面端并清理冗余脚本与死 CSS（测试增至 57 项全通过）。

### [v1.2.0] — 2026-11-24（提交 `4aa0e96`、`bc0ceed`）
**精确花费分布曲线、高配预警与 Linear Obsidian UI**
- **精确费用预测与图表**：引入离散吸收态马尔可夫链 PMF 与分布卷积，新增单件短期/毕业 `P25`/`P50`/`期望`/`P90`/`P95` 预算以及概率密度 + 累计达成率（CDF）双曲线 SVG 图表与四区间明细。
- **高配速成终局预警**：当主词条 `≥ 8` 条且均阶 `≥ T10` 仍启用「速成」路线时，自动提示长远风险并支持一键切回「极限上限」。
- **Linear Obsidian（Scheme A）视觉升级**：去除冗余 Emoji 并全部替换为纯色内联 SVG 图标，收敛高亮聚焦至唯一推荐装备，对齐 4 列等宽槽位与三态语义分色，折叠态精简适配宽窄屏。
- **配额重平衡与抓取消噪**：在 `allocate_targets_to_pieces` 中新增多级驱逐与 1 步腾挪交换（Python/JS 严格一致）；过滤 BlablaLink 弹窗误读词并清洗历史脏数据（测试覆盖扩至 56 项）。

### [v1.1.0] — 2026-11-20 ~ 2026-11-21（提交 `c0609cd`、`a37f18b`、`4fe7154`、`086ac79`）
**EV 智能混锁、动态总和调度与引擎缺陷收敛**
- **EV 智能混锁与锁态分离**：按周常资源汇率（1 模块 ≈ 30 钥匙 / 3 抽盈亏线）混合搭配钥匙锁与模块永锁；区分“系统推荐锁”与“游戏实际锁”，新增一键对齐。
- **潜在分数 & 动态总和差额**：引入 4 件装备潜分评级与跨部位剩余百分比/最低阶动态折算；上线精简 3 行 If-Then 现场应对速查与模拟器统计胶囊。
- **热修复迭代 (`a37f18b` ~ `086ac79`)**：精确区分“已有但未达阶副词条”与“空缺副词条”；隔离 `reset_attributes` 排序 ROI；支持在重设数值阶段建议解除未达标永久模块锁并修复 5 项求解器/UI 隐患。

### [v1.0.0] — 2026-10-25（初始提交 `741ecf1`）
**初始基线版本**
- 实现基于 2026.09 官方防重阶保护规则的核心概率模型（双权重无放回池、15 阶数值体系、两阶段期望评估）。
- 提供 Chrome SidePanel 浏览器扩展（含 BlablaLink 实时读取同步与独立洗练模拟器）及早期 Python 桌面版/离线单页工具，建立基础单元测试体系。
