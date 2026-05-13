# Medical Insurance Settlement Pre-Risk Early Warning System

## Project Overview

The system calculates the current cumulative expense risk tier in DRG/DIP in real time when doctors place orders or nurses execute them, and issues warnings when expenses are close to exceeding limits—instead of reconciling accounts after the fact. The goal is to help hospitals proactively detect abnormal expenses and effectively control medical insurance settlement risks.

## Core Features

- :hospital: **DRG/DIP Rule Engine**: Automatically matches DRG groups based on patient diagnoses and surgical procedures, calculating standard expense caps
- :chart_with_upwards_trend: **Real-time Expense Accumulation**: Updates patient cumulative expenses in real time when orders are entered
- :warning: **Risk Scoring**: Tier-based risk assessment (safe/attention/warning/critical) based on expense percentage
- :bell: **Alert Push**: Automatically triggers warning notifications when risk escalates
- :keyboard: **CLI Tool**: Batch testing, data import, report export
- :bar_chart: **Web Visualization Dashboard**: ECharts displaying risk distribution and expense trends

## Tech Stack

- Node.js + Express
- ECharts Visualization
- SQLite Local Storage
- TypeScript
- WebSocket Real-time Push

## Quick Start

### Install Dependencies

```bash
npm install
```

### Environment Configuration

Copy `.env.example` to `.env` and modify configuration as needed:

```bash
cp .env.example .env
```

Main configuration items:
- `PORT`: Service port (default 3000)
- `DB_PATH`: Database path (default ./data/medicare.db)
- `API_KEY`: API authentication key (optional)

### Initialize Database

```bash
npm run migrate
```

### Start Service

```bash
# Production
npm start

# Development (hot reload)
npm run dev
```

### Access Web Interface

- Main Dashboard: http://localhost:3000
- Director Dashboard: http://localhost:3000/dashboard.html
- Settings Page: http://localhost:3000/settings.html

## Feature List

### :hospital: DRG/DIP Rule Engine
- [x] DRG group matching (based on diagnosis, surgical procedures)
- [x] DIP score calculation by disease type
- [x] Standard expense cap query
- [x] Hot rule update (no restart required)

### :chart_with_upwards_trend: Real-time Expense Calculation
- [x] Real-time order expense accumulation
- [x] Patient session management
- [x] Expense history tracking
- [x] Multi-patient parallel management

### :warning: Risk Scoring
- [x] Four-tier risk assessment (safe/attention/warning/critical)
- [x] Trend analysis
- [x] Rectification suggestion generation
- [x] Risk color coding

### :bell: Alert Push
- [x] Automatic alert triggering
- [x] History management
- [x] WebSocket real-time push
- [x] Sound alert (critical tier)

### :keyboard: CLI Command Tool

```bash
# Initialize mock data
npx drg-cli init

# Batch create patients
npx drg-cli batch-create <count>

# Add order
npx drg-cli add-order <patientId> <orderName> <fee>

# Query patient expense status
npx drg-cli query <patientId>

# List all patients
npx drg-cli list-patients

# Batch add orders
npx drg-cli batch-add <patientId> <count>

# Import data (JSON/CSV)
npx drg-cli import <filePath>

# Export alert report
npx drg-cli export-report <outputPath> [--format csv|json|xlsx]

# Generate Markdown report
npx drg-cli report <patientId> [--output ./report.md]

# Stress test
npx drg-cli stress-test <concurrent> <total>
```

### :bar_chart: Web Visualization Dashboard
- [x] Risk distribution pie chart
- [x] Patient expense trend line chart
- [x] Order entry form
- [x] Alert list component
- [x] Director dashboard view (BI Dashboard)
- [x] DRG group comparison analysis (boxplot)
- [x] Alert threshold configuration interface

## API Documentation

### Patient Management

| Method | Path | Description |
|------|------|------|
| POST | `/api/patient/create` | Create patient record |
| GET | `/api/patient/:id` | Get patient info (including expense and risk tier) |
| GET | `/api/patient/:id/orders` | Get patient order list |
| DELETE | `/api/patient/:id` | Clear patient session data |
| GET | `/api/patient/search?q=<keyword>` | Search patients (by name/ID/department) |
| PUT | `/api/patient/:id` | Update patient record |

### Order Management

| Method | Path | Description |
|------|------|------|
| POST | `/api/order/add` | Add new order |
| GET | `/api/order/:patientId/history` | Get patient order history |
| POST | `/api/order/batch` | Batch add orders (for testing) |

### Alert Management

| Method | Path | Description |
|------|------|------|
| GET | `/api/alert/:patientId` | Get patient alert list |
| PUT | `/api/alert/:alertId/read` | Mark alert as read |
| GET | `/api/alert/stats` | Get alert statistics |

### Rule Configuration

| Method | Path | Description |
|------|------|------|
| GET | `/api/rules` | Get all rules |
| PUT | `/api/rules/:id` | Update single rule |
| POST | `/api/rules/reload` | Force reload rules |

### System

| Method | Path | Description |
|------|------|------|
| GET | `/health` | Health check |

### Request Examples

```bash
# Create patient
curl -X POST http://localhost:3000/api/patient/create \
  -H "Content-Type: application/json" \
  -d '{"name":"Zhang San","department":"Cardiology","admDate":"2026-05-06"}'

# Add order
curl -X POST http://localhost:3000/api/order/add \
  -H "Content-Type: application/json" \
  -d '{"patientId":"P001","orderName":"Echocardiography","fee":350}'

# Query alert statistics
curl http://localhost:3000/api/alert/stats
```

### Response Format

Success response:
```json
{
  "success": true,
  "data": { ... }
}
```

Error response:
```json
{
  "success": false,
  "error": "Error message",
  "code": "ERROR_CODE"
}
```

## CLI Usage Examples

### 1. Initialize Project

```bash
npx drg-cli init
```

### 2. Create Test Patient and Add Orders

```bash
# Create 5 test patients
npx drg-cli batch-create 5

# Add orders for P001
npx drg-cli add-order P001 "ECG" 50
npx drg-cli add-order P001 "Cardiac Enzyme Test" 200
npx drg-cli add-order P001 "Echocardiography" 350

# Query patient expense status
npx drg-cli query P001
```

### 3. Export Report

```bash
# Export CSV format
npx drg-cli export-report ./report.csv --format csv

# Export Excel format
npx drg-cli export-report ./report.xlsx --format xlsx

# Export specified date range
npx drg-cli export-report ./report.csv --from 2026-05-01 --to 2026-05-31
```

### 4. Import Data

```bash
# Import JSON format
npx drg-cli import ./data/sample-patients.json

# Import CSV format
npx drg-cli import ./data/sample-orders.csv
```

## Configuration Guide

### Environment Variables (.env)

| Variable | Default | Description |
|--------|--------|------|
| PORT | 3000 | Service listening port |
| DB_PATH | ./data/medicare.db | SQLite database path |
| API_KEY | - | API authentication key (optional) |
| LOG_LEVEL | info | Log level: info/warn/error |
| ALERT_THRESHOLD_SAFE | 0.6 | Safe tier threshold (60%) |
| ALERT_THRESHOLD_ATTENTION | 0.8 | Attention tier threshold (80%) |
| ALERT_THRESHOLD_WARNING | 1.0 | Warning tier threshold (100%) |

### DRG Rule Configuration (config/sample-drg-rules.json)

```json
{
  "drgCode": "F61",
  "drgName": "Heart Failure, Without Complications",
  "adrgList": ["I50.0", "I50.1", "I50.9"],
  "weight": 1.2,
  "feeRange": {
    "min": 4000,
    "max": 8000
  },
  "description": "Congestive heart failure, without complications or comorbidities"
}
```

### DIP Rule Configuration (config/sample-dip-rules.json)

```json
{
  "dipCode": "DIP001",
  "dipName": "Acute Myocardial Infarction",
  "diagnosisGroups": ["I21.0", "I21.1", "I21.2"],
  "score": 120,
  "pointValue": 100,
  "description": "Acute ST-segment elevation myocardial infarction"
}
```

## Project Structure

```
drg-early-warning/
├── src/
│   ├── engine/           # DRG/DIP rule engine
│   │   ├── drg-engine.ts
│   │   ├── dip-engine.ts
│   │   └── rule-loader.ts
│   ├── services/        # Business services
│   │   ├── fee-accumulator.ts
│   │   ├── risk-scorer.ts
│   │   ├── alert-push.ts
│   │   ├── patient-manager.ts
│   │   └── rule-config.ts
│   ├── server/          # Express API server
│   │   ├── app.ts
│   │   ├── websocket.ts
│   │   ├── routes/
│   │   └── middleware/
│   ├── cli/              # CLI tool
│   │   ├── index.ts
│   │   ├── batch-commands.ts
│   │   ├── export-commands.ts
│   │   └── import-commands.ts
│   ├── models/           # Data models
│   ├── utils/            # Utilities
│   │   └── logger.ts
│   └── scripts/          # Database migration scripts
├── public/               # Web frontend resources
│   ├── index.html        # Main dashboard
│   ├── dashboard.html    # Director dashboard
│   ├── settings.html     # Settings page
│   ├── js/
│   └── css/
├── config/               # Rule configuration
├── data/                 # Data storage
├── tests/                # Unit tests
├── Dockerfile
├── docker-compose.yml
└── package.json
```

## Risk Tier Description

| Tier | Expense % | Color | Description | Recommended Action |
|------|-----------|-------|-------------|-------------------|
| safe | <60% | Green | Expense within safe range | Normal order entry |
| attention | 60-80% | Yellow | Needs attention | Monitor expense change trends |
| warning | 80-100% | Orange | Warning, requires review | Consider if high-cost orders are necessary |
| critical | >100% | Red | Exceeded limit, mandatory alert | Suspend order entry, can Override after review |

## FAQ

### Q: Risk tier not updated after order entry?
A: Check if API response contains correct expense information, verify risk scoring service is working. Check logs/app.log for detailed logs.

### Q: WebSocket push not received?
A: Confirm no cross-origin errors in browser console, check if WebSocket connection URL is correct (should be ws://localhost:3000).

### Q: Rule file changes not taking effect?
A: System supports hot update, modifying JSON files in config/ will auto-reload. You can also manually call POST /api/rules/reload.

### Q: How to add custom DRG rules?
A: Create a new JSON file in config/ or add to existing sample-drg-rules.json, then call POST /api/rules/reload to take effect.

### Q: CLI command reports "command not found"?
A: Use `npx drg-cli <command>` or run `npm link` for global linking first.

### Q: How to run stress test?
A: `npx drg-cli stress-test 10 100` means 10 concurrent connections, 100 total requests.

### Q: How to view real-time logs?
A: `tail -f data/app.log` or check the service status indicator at the bottom of the web interface.

## Related Documentation

- [DRG Grouping Principles](https://www.nhc.gov.cn/wjw//)
- [DIP Payment Technical Specification](https://www.nhc.gov.cn/)
- [ECharts Documentation](https://echarts.apache.org/)

## Contributing

Issues and Pull Requests are welcome!

### Development Environment Setup

```bash
# Clone repository
git clone <repo-url>
cd drg-early-warning

# Install dependencies
npm install

# Start development server (hot reload)
npm run dev

# Run tests
npm test

# Run test coverage
npm run test:coverage
```

### Code Standards

- Use TypeScript, follow `tsconfig.json` configuration
- Run `npm run lint` before committing to ensure consistent code style
- All new features require corresponding unit tests
- API changes require updating README API documentation

### Branch Management

- `main`: Stable version
- `develop`: Development branch
- Feature branch naming: `feature/<feature-name>`
- Bugfix branch naming: `fix/<issue-description>`

### Commit Standards

Recommended use of Conventional Commits format:

```
feat: Add new feature
fix: Fix issue
docs: Documentation update
style: Code format adjustment
refactor: Refactoring
test: Test related
chore: Build/tool related
```