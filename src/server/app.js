/**
 * Express API 服务器
 * 医保结算事前风险预警系统 - REST API
 */

require('dotenv').config();
const express = require('express');

// 导入配置验证（启动最开始执行，验证失败禁止启动）
const { validateAndStart } = require('../utils/config-validator');
validateAndStart();

const compression = require('compression');
const path = require('path');

// 导入路由
const patientRoutes = require('./routes/patient');
const orderRoutes = require('./routes/order');
const alertRoutes = require('./routes/alert');
const healthRoutes = require('./routes/health');
const rulesRoutes = require('./routes/rules');
const analysisRoutes = require('./routes/analysis');

// 导入中间件
const { errorHandler, notFoundHandler } = require('./middleware/error-handler');
const requestLogger = require('./middleware/logger');
const { conditionalAuthMiddleware } = require('./middleware/auth');
const { apiLimiter } = require('./middleware/rate-limit');

// 导入服务
const { feeAccumulator } = require('../services/fee-accumulator');
const { patientManager } = require('../services/patient-manager');
const { alertPusher } = require('../services/alert-push');
const { riskScorer } = require('../services/risk-scorer');
const { ruleConfigService } = require('../services/rule-config');

// 导入 WebSocket 服务器
const { wsServer } = require('./websocket');

// 导入国际化模块
const i18n = require('../i18n');

// 初始化规则配置服务
ruleConfigService.init();

// 创建 Express 应用
const app = express();
const PORT = process.env.PORT || 3000;

// i18n 中间件：根据 query.lang 或 Accept-Language 选择语言
app.use((req, res, next) => {
  const lang = req.query.lang || req.headers['accept-language'];
  if (lang && lang.toLowerCase().includes('en')) {
    i18n.setLanguage('en');
  } else {
    i18n.setLanguage('zh');
  }
  next();
});

// 中间件配置
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 请求压缩中间件（gzip/brotli）
app.use(compression({
  level: 6,
  threshold: 1024,
  filter: (req, res) => {
    if (req.headers['x-no-compression']) {
      return false;
    }
    return compression.filter(req, res);
  }
}));

// 请求日志中间件
app.use(requestLogger);

// 静态文件服务
app.use(express.static(path.join(__dirname, '../../public')));

// API 路由（应用认证中间件和限流）
app.use('/api', apiLimiter);
app.use('/api', conditionalAuthMiddleware);
app.use('/api/patient', patientRoutes);
app.use('/api/order', orderRoutes);
app.use('/api/alert', alertRoutes);
app.use('/api/health', healthRoutes);
app.use('/api/rules', rulesRoutes);
app.use('/api/analysis', analysisRoutes);

// 首页路由
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../../public/index.html'));
});

// 404 处理
app.use(notFoundHandler);

// 错误处理中间件
app.use(errorHandler);

// 集成预警推送到费用累加器
alertPusher.integrateWithFeeAccumulator(feeAccumulator, patientManager);

// 启动服务器
const server = app.listen(PORT, () => {
  console.log(`[Server] 医保结算事前风险预警系统已启动`);
  console.log(`[Server] HTTP 服务: http://localhost:${PORT}`);
  console.log(`[Server] API 端点: http://localhost:${PORT}/api`);
  console.log(`[Server] Web 界面: http://localhost:${PORT}/`);

  // 初始化 WebSocket 服务器
  wsServer.init(server);

  // 设置 alert-pusher 的广播函数
  alertPusher.setBroadcastFn((message) => {
    wsServer.broadcast(message);
  });

  console.log(`[Server] WebSocket 服务: ws://localhost:${PORT}`);
});

// 优雅关闭
process.on('SIGTERM', () => {
  console.log('[Server] 收到 SIGTERM 信号，正在关闭...');
  server.close(() => {
    console.log('[Server] 服务器已关闭');
    process.exit(0);
  });
});

module.exports = app;