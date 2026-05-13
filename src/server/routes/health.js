/**
 * 健康检查路由
 * GET /api/health - 返回服务状态
 */

const express = require('express');
const router = express.Router();
const { feeAccumulator } = require('../../services/fee-accumulator');
const { patientManager } = require('../../services/patient-manager');
const { alertHistory } = require('../../services/alert-history');

/**
 * GET /api/health
 * 健康检查接口
 */
router.get('/', (req, res) => {
  try {
    const memUsage = process.memoryUsage();
    const memUsageMB = {
      rss: (memUsage.rss / 1024 / 1024).toFixed(2),
      heapTotal: (memUsage.heapTotal / 1024 / 1024).toFixed(2),
      heapUsed: (memUsage.heapUsed / 1024 / 1024).toFixed(2),
      external: (memUsage.external / 1024 / 1024).toFixed(2)
    };

    const riskStats = feeAccumulator.getRiskStats();
    const alertStats = alertHistory.getStats();

    const health = {
      status: 'ok',
      uptime: Math.floor(process.uptime()),
      memoryUsage: memUsageMB,
      dbStatus: 'ok', // SQLite 内存模式，无需检查
      rulesLoaded: true,
      server: {
        nodeVersion: process.version,
        platform: process.platform
      },
      stats: {
        patients: patientManager.patients.size,
        riskDistribution: riskStats,
        alerts: {
          total: alertStats.total,
          unread: alertStats.unread
        }
      },
      timestamp: new Date().toISOString()
    };

    // 检查内存阈值（超过 500MB 认为不健康）
    if (parseFloat(memUsageMB.heapUsed) > 500) {
      health.status = 'warning';
      health.message = '内存使用较高';
    }

    const statusCode = health.status === 'ok' ? 200 : 503;
    res.status(statusCode).json(health);
  } catch (err) {
    console.error('[HealthRoutes] 健康检查失败:', err);
    res.status(503).json({
      status: 'error',
      error: err.message,
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * GET /api/health/ready
 * 就绪检查
 */
router.get('/ready', (req, res) => {
  res.json({
    ready: true,
    timestamp: new Date().toISOString()
  });
});

/**
 * GET /api/health/live
 * 存活检查
 */
router.get('/live', (req, res) => {
  res.json({
    alive: true,
    timestamp: new Date().toISOString()
  });
});

module.exports = router;