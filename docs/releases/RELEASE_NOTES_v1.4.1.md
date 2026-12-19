# NIKKE 超载词条优化助手 v1.4.1 更新说明

**版本范围**：`v1.4.0` → `v1.4.1`（Chrome 扩展 `manifest.json` 升至 `1.4.1`；`config/game_rules.json` `schema_version 1.3.0` 不变）

`v1.4.1` 是 v1.4.0 发布后的审计收尾 + 性能魔改 + UI 交互优化补丁，维持 Python（`core/`）与 Chrome 扩展前端（`extension/shared/core/`）双端强一致，全部变更经蒙特卡洛交叉校准、headless Chrome 端到端探针与 76 项双端回归测试验证。

---

## 一、算法审计收尾（双端同步）

- **D.12a 副词条任意槽保护**：`compute_effective_piece_targets` 未达标主词条分支改为任意槽(1/2/3)达标副词条均保护，对齐 `allocate_targets_to_pieces` 的任意槽认领。实测探针：同一 `crit_damage T11` 置槽 1 时 `sec_needed` 由 `0 → 1`、副详情行不再消失，消除「全局容量核算记为已满足、单件却重洗掉」的幽灵容量。
- **D.12b 副详情 `min_value` 按持有属性**：不再硬取 `secondary_attrs[0]` 的阶级值，改为按当前持有最佳副词条的属性取值（无持有回退首属性）。实测：持 `crit_rate T11`（5.7）时 `min_value` 由 `16.44 → 5.7`。
- **B.6 子集 tiebreak 加入潜分**：`_select_sufficient_unmet_subset` 的 `rank_key` 在成本平局时加入潜分总和升序（先洗低潜件、保高潜胚子），部位索引序退为最终稳定 tiebreak，消除原有的部位顺序偏置。
- 沉淀 `case4_speed_and_case5_ceiling`、`case6_charge_template`、`d12a_secondary_protection_any_slot`、`d12b_secondary_min_value_matches_held_attr` 四项回归。

## 二、卷积性能魔改（双端，保真）

`convolve_sparse_pmfs` 是双端最热模块（Python T15 极端场景占总耗时 90%、JS 占 78%）。

- **Python → numpy dense 卷积**（`core/prob_math.py`）：numpy 可用时用 `_np.convolve`（O(N²) C 循环），保留原稀疏索引算术与 `next_hi=min(cap,cur_hi+hi_b)` 截断语义；numpy 缺失回退原 Python 稀疏循环。S4 3×T15 端到端 **360.9 → 18.3 ms（19.7×）**，卷积函数 **334.1 → 1.2 ms（278×）**。保真：max_abs_diff **1.17e-14**，P50/P90 分位数逐位相同。
- **JS → 旋转因子表 radix-2 FFT**（`extension/shared/core/pmf_math.js`）：宽支撑(≥128) O(N log N) FFT（`fft_make_twiddle`/`fft_transform`/`fft_convolve`，Float64Array），窄支撑保留标量稀疏双循环。S4 端到端 **7.33 → 3.67 ms（2.0×）**，卷积函数 **5.62 → 1.59 ms（3.5×）**。保真：FFT vs 标量稀疏 max_abs_diff **0**；Python↔JS parity 76/76 绿。

## 三、UI 交互优化

- **输入触发 debounce**（`ui/decision_panel.js`、`ui/targets_panel.js`）：inventory / target count / tier / secondary toggle / add-remove row 等输入类触发加 200ms trailing debounce，快速连击合并为一次 `compute_next_best_action`。实测 10 次快速 inventory 变更 → compute 只 fired **1 次**（同步会 fired 10 次，**10× 合并**）。`onSecondaryMinTierChange` 保留同步以兼容 headless 探针同步读取。
- **tab 切换详情精简重绘**（`ui/gear_cards.js` `setGearTab`）：不再 `renderGearCards()` 全量重建 4 卡 innerHTML，改为循环 `renderSinglePieceCostDetail` 仅刷新激活件详情面板、隐藏其余（CSS `.single-tab-active` 仍处理 cost-strip 隐藏）。实测 tab 切换 **0.27 → 0.16 ms（1.7×）**。
- `sidepanel.js` 暴露 `window.NIKKE_SP_ACTIONS` 全局钩子（调试/探针用）。

## 四、验证

- 全量 **76 项**测试绿：含 `test_mc_20000_cross_validation`（20000 次蒙特卡洛交叉验证）、`test_neon_secondary_slot_present_below_tier_status`（headless Chrome 探针）、`test_sidepanel_ui_viewports_warning_and_collapse`（Chrome headless，viewport 360/430/1440 + tab + collapse + overflow）、`test_python_js_parity`（Chrome + node 双端 parity）、全部 v1.4.0/v1.4.1 审计回归。
- SSoT `python scripts/build_extension.py --check` 零漂移。
- 实机测试通过（Chrome 扩展加载 v1.4.1 manifest，BlablaLink 同步与洗练推演正常）。

## 五、升级与资产

- 老用户覆盖扩展文件后在 `chrome://extensions/` 点击插件卡片 **「刷新 ↻」** 即无损升级至 `v1.4.1`，原有角色数据与收藏配置不丢失。
- 附件：`nikke_overload_optimizer_extension_v1.4.1.zip`（解包扩展，41 文件，Manifest V3）、`nikke_overload_optimizer_extension_v1.4.1.crx`（打包签名扩展，直接拖入 `chrome://extensions` 安装）。
