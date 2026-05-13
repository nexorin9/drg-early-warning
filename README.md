# 医保结算事前风险预警系统

## 项目简介

在医生开医嘱/护士执行时实时计算当前累计费用在 DRG/DIP 里的风险档位，当费用快超标时给出预警，而不是事后对账。系统旨在帮助医院提前发现费用异常，有效控制医保结算风险。

## 核心功能

- :hospital: **DRG/DIP 规则引擎**：根据患者诊断和手术操作自动匹配 DRG 分组，计算标准费用上限
- :chart_with_upwards_trend: **实时费用累加**：医嘱录入时实时更新患者累计费用
- :warning: **风险评分**：按费用占比分档（safe/attention/warning/critical）
- :bell: **预警推送**：风险升级时自动触发预警通知
- :keyboard: **CLI 工具**：批量测试、数据导入、报告导出
- :bar_chart: **Web 可视化面板**：ECharts 图表展示风险分布和费用趋势

## 技术栈

- Node.js + Express
- ECharts 可视化
- SQLite 本地存储
- TypeScript
- WebSocket 实时推送

## 快速开始

### 安装依赖

```bash
npm install
```

### 环境配置

复制 `.env.example` 为 `.env`，根据需要修改配置：

```bash
cp .env.example .env
```

主要配置项：
- `PORT`: 服务端口（默认 3000）
- `DB_PATH`: 数据库路径（默认 ./data/medicare.db）
- `API_KEY`: API 认证密钥（可选）

### 初始化数据库

```bash
npm run migrate
```

### 启动服务

```bash
# 生产环境
npm start

# 开发环境（热重载）
npm run dev
```

### 访问 Web 界面

- 主面板：http://localhost:3000
- 院长大屏：http://localhost:3000/dashboard.html
- 配置页面：http://localhost:3000/settings.html

## 功能列表

### :hospital: DRG/DIP 规则引擎
- [x] DRG 分组匹配（根据诊断、手术操作）
- [x] DIP 按病种分值计算
- [x] 标准费用上限查询
- [x] 规则热更新（无需重启）

### :chart_with_upwards_trend: 实时费用计算
- [x] 医嘱费用实时累加
- [x] 患者会话管理
- [x] 费用历史追踪
- [x] 多患者并行管理

### :warning: 风险评分
- [x] 四档风险评估（safe/attention/warning/critical）
- [x] 趋势分析
- [x] 整改建议生成
- [x] 风险颜色标识

### :bell: 预警推送
- [x] 自动预警触发
- [x] 历史记录管理
- [x] WebSocket 实时推送
- [x] 声音提醒（critical 档位）

### :keyboard: CLI 命令行工具

```bash
# 初始化模拟数据
npx drg-cli init

# 批量创建患者
npx drg-cli batch-create <count>

# 录入医嘱
npx drg-cli add-order <patientId> <orderName> <fee>

# 查询患者费用状态
npx drg-cli query <patientId>

# 列出所有患者
npx drg-cli list-patients

# 批量录入医嘱
npx drg-cli batch-add <patientId> <count>

# 导入数据（JSON/CSV）
npx drg-cli import <filePath>

# 导出预警报告
npx drg-cli export-report <outputPath> [--format csv|json|xlsx]

# 生成 Markdown 报告
npx drg-cli report <patientId> [--output ./report.md]

# 压力测试
npx drg-cli stress-test <concurrent> <total>
```

### :bar_chart: Web 可视化面板
- [x] 风险分布饼图
- [x] 患者费用趋势折线图
- [x] 医嘱录入表单
- [x] 预警列表组件
- [x] 院长大屏视图（BI Dashboard）
- [x] DRG 分组对比分析（箱线图）
- [x] 预警阈值配置界面

## API 文档

### 患者管理

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/patient/create` | 创建患者档案 |
| GET | `/api/patient/:id` | 获取患者信息（含费用和风险档位） |
| GET | `/api/patient/:id/orders` | 获取患者医嘱列表 |
| DELETE | `/api/patient/:id` | 清空患者会话数据 |
| GET | `/api/patient/search?q=<keyword>` | 搜索患者（按姓名/ID/科室） |
| PUT | `/api/patient/:id` | 更新患者档案 |

### 医嘱管理

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/order/add` | 录入新医嘱 |
| GET | `/api/order/:patientId/history` | 获取患者医嘱历史 |
| POST | `/api/order/batch` | 批量录入医嘱（测试用） |

### 预警管理

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/alert/:patientId` | 获取患者预警列表 |
| PUT | `/api/alert/:alertId/read` | 标记预警已读 |
| GET | `/api/alert/stats` | 获取预警统计 |

### 规则配置

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/rules` | 获取所有规则 |
| PUT | `/api/rules/:id` | 更新单条规则 |
| POST | `/api/rules/reload` | 强制重载规则 |

### 系统

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/health` | 健康检查 |

### 请求示例

```bash
# 创建患者
curl -X POST http://localhost:3000/api/patient/create \
  -H "Content-Type: application/json" \
  -d '{"name":"张三","department":"心内科","admDate":"2026-05-06"}'

# 录入医嘱
curl -X POST http://localhost:3000/api/order/add \
  -H "Content-Type: application/json" \
  -d '{"patientId":"P001","orderName":"心脏彩超","fee":350}'

# 查询预警统计
curl http://localhost:3000/api/alert/stats
```

### 响应格式

成功响应：
```json
{
  "success": true,
  "data": { ... }
}
```

错误响应：
```json
{
  "success": false,
  "error": "错误信息",
  "code": "ERROR_CODE"
}
```

## CLI 使用示例

### 1. 初始化项目

```bash
npx drg-cli init
```

### 2. 创建测试患者并录入医嘱

```bash
# 创建 5 个测试患者
npx drg-cli batch-create 5

# 为 P001 添加医嘱
npx drg-cli add-order P001 "心电图" 50
npx drg-cli add-order P001 "心肌酶检测" 200
npx drg-cli add-order P001 "心脏彩超" 350

# 查询患者费用状态
npx drg-cli query P001
```

### 3. 导出报告

```bash
# 导出 CSV 格式
npx drg-cli export-report ./report.csv --format csv

# 导出 Excel 格式
npx drg-cli export-report ./report.xlsx --format xlsx

# 导出指定日期范围
npx drg-cli export-report ./report.csv --from 2026-05-01 --to 2026-05-31
```

### 4. 导入数据

```bash
# 导入 JSON 格式
npx drg-cli import ./data/sample-patients.json

# 导入 CSV 格式
npx drg-cli import ./data/sample-orders.csv
```

## 配置说明

### 环境变量 (.env)

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| PORT | 3000 | 服务监听端口 |
| DB_PATH | ./data/medicare.db | SQLite 数据库路径 |
| API_KEY | - | API 认证密钥（可选） |
| LOG_LEVEL | info | 日志级别：info/warn/error |
| ALERT_THRESHOLD_SAFE | 0.6 | safe 档位阈值（60%） |
| ALERT_THRESHOLD_ATTENTION | 0.8 | attention 档位阈值（80%） |
| ALERT_THRESHOLD_WARNING | 1.0 | warning 档位阈值（100%） |

### DRG 规则配置 (config/sample-drg-rules.json)

```json
{
  "drgCode": "F61",
  "drgName": "心力衰竭，不伴并发症",
  "adrgList": ["I50.0", "I50.1", "I50.9"],
  "weight": 1.2,
  "feeRange": {
    "min": 4000,
    "max": 8000
  },
  "description": "充血性心力衰竭，无并发症或合并症"
}
```

### DIP 规则配置 (config/sample-dip-rules.json)

```json
{
  "dipCode": "DIP001",
  "dipName": "急性心肌梗死",
  "diagnosisGroups": ["I21.0", "I21.1", "I21.2"],
  "score": 120,
  "pointValue": 100,
  "description": "急性 ST 段抬高型心肌梗死"
}
```

## 项目结构

```
drg-early-warning/
├── src/
│   ├── engine/           # DRG/DIP 规则引擎
│   │   ├── drg-engine.ts
│   │   ├── dip-engine.ts
│   │   └── rule-loader.ts
│   ├── services/         # 业务服务
│   │   ├── fee-accumulator.ts
│   │   ├── risk-scorer.ts
│   │   ├── alert-push.ts
│   │   ├── patient-manager.ts
│   │   └── rule-config.ts
│   ├── server/          # Express API 服务器
│   │   ├── app.ts
│   │   ├── websocket.ts
│   │   ├── routes/
│   │   └── middleware/
│   ├── cli/             # 命令行工具
│   │   ├── index.ts
│   │   ├── batch-commands.ts
│   │   ├── export-commands.ts
│   │   └── import-commands.ts
│   ├── models/          # 数据模型
│   ├── utils/           # 工具函数
│   │   └── logger.ts
│   └── scripts/         # 数据库迁移脚本
├── public/              # Web 前端资源
│   ├── index.html      # 主面板
│   ├── dashboard.html   # 院长大屏
│   ├── settings.html    # 配置页面
│   ├── js/
│   └── css/
├── config/              # 规则配置
├── data/                # 数据存储
├── tests/               # 单元测试
├── Dockerfile
├── docker-compose.yml
└── package.json
```

## 风险档位说明

| 档位 | 费用占比 | 颜色 | 说明 | 建议措施 |
|------|----------|------|------|----------|
| safe | <60% | 绿色 | 费用在安全范围 | 正常开医嘱 |
| attention | 60-80% | 黄色 | 需关注 | 注意费用变化趋势 |
| warning | 80-100% | 橙色 | 警告，需审核 | 考虑是否必须开具高价医嘱 |
| critical | >100% | 红色 | 超标，强制预警 | 暂停开医嘱，审核后可Override |

## 常见问题 FAQ

### Q: 医嘱录入后风险档位没有更新？
A: 检查 API 响应是否包含正确的费用信息，确认风险评分服务正常工作。查看 logs/app.log 获取详细日志。

### Q: WebSocket 推送没有收到？
A: 确认浏览器控制台无跨域错误，检查 ws 连接 URL 是否正确（应为 ws://localhost:3000）。

### Q: 规则文件修改后没有生效？
A: 系统支持热更新，修改 config/ 下的 JSON 文件后会自动重载。也可手动调用 POST /api/rules/reload。

### Q: 如何添加自定义 DRG 规则？
A: 在 config/ 目录下创建新的 JSON 文件或在现有 sample-drg-rules.json 中添加，调用 POST /api/rules/reload 生效。

### Q: CLI 命令报 "command not found"？
A: 使用 `npx drg-cli <command>` 或先执行 `npm link` 全局链接后再使用。

### Q: 压力测试如何执行？
A: `npx drg-cli stress-test 10 100` 表示 10 并发，总计 100 请求。

### Q: 如何查看实时日志？
A: `tail -f data/app.log` 或在 Web 界面底部的服务状态指示器查看。

## 相关文档

- [DRG 分组原理](https://www.nhc.gov.cn/wjw//)
- [DIP 付费技术规范](https://www.nhc.gov.cn/)
- [ECharts 文档](https://echarts.apache.org/)

## 贡献指南

欢迎提交 Issue 和 Pull Request！

### 开发环境搭建

```bash
# 克隆仓库
git clone <repo-url>
cd drg-early-warning

# 安装依赖
npm install

# 启动开发服务器（热重载）
npm run dev

# 运行测试
npm test

# 运行测试覆盖率
npm run test:coverage
```

### 代码规范

- 使用 TypeScript，遵循 `tsconfig.json` 配置
- 提交前运行 `npm run lint` 确保代码风格一致
- 所有新功能需添加对应的单元测试
- API 变更需更新 README 中的 API 文档

### 分支管理

- `main`: 稳定版本
- `develop`: 开发分支
- Feature 分支命名: `feature/<功能名>`
- Bugfix 分支命名: `fix/<问题描述>`

### 提交规范

推荐使用Conventional Commits格式：

```
feat: 添加新功能
fix: 修复问题
docs: 文档更新
style: 代码格式调整
refactor: 重构
test: 测试相关
chore: 构建/工具相关
```

---

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！
Wechat:gdgdmp
![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
