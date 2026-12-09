# dsh-peak-context

为 **DeepSeek Harness (DSH)** 在模型切换按钮左侧添加极简 SVG 空心进度环，颜色标注峰谷状态、高亮弧长表示上下文占用比例，点击后弹出浮层展示：

1. **上下文窗口分布**（位于浮层上方）
   - 展示已使用百分比、已用 / 总量 Token、分段进度条及「指令与工具 / 对话 / 剩余」明细。
2. **DeepSeek 峰谷时段与实时单价**（位于浮层下方，北京时间 UTC+8）
   - 🔵 **蓝色圆环**：空闲时段（5 折）—— 工作日非高峰时段、周末全天（含调休上班的周末）及中国法定节假日全天
   - 🔴 **红色圆环**：高峰时段（原价）—— 非法定节假日的周一至周五 `09:00–12:00`、`14:00–18:00`
   - ⚪ **中性灰圆环**：当前选中非 DeepSeek 模型（浮层隐藏峰谷价格，仅保留上下文窗口）
   - 倒计时精确到分钟，并自动按中英文界面切换人民币（`¥ / 百万 Token`）或美元（`$ / 1M tokens`）实时单价（缓存命中、缓存未命中、输出）。
3. **自动同步与离线兜底**
   - 内置 2026–2027 年中国法定节假日与 DeepSeek 官方价格表兜底。
   - Host 端后台按年同步 [`NateScarlet/holiday-cn`](https://github.com/NateScarlet/holiday-cn)（仅取 `isOffDay === true`）与 DeepSeek 官方定价文档并持久化缓存至 `$DSH_HOME/storages/peak-context-cache.json`。

## 安装（需手动执行）

```bash
dsh plugin add D:\Projects\dsh-peak-context
```

## 开发与校验

```bash
npm install
npm run typecheck
npm run build
npm test
```
