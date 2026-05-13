/**
 * 预警管理路由
 * API 端点：
 * - GET /api/alert/:patientId - 获取患者预警列表
 * - PUT /api/alert/:alertId/read - 标记已读
 * - GET /api/alert/stats - 获取预警统计
 * - GET /api/alert/recent - 获取最近预警
 */

const express = require('express');
const router = express.Router();
const { alertHistory } = require('../../services/alert-history');
const { feeAccumulator } = require('../../services/fee-accumulator');

/**
 * GET /api/alert/:patientId
 * 获取患者预警列表
 */
router.get('/:patientId', (req, res) => {
  try {
    const { patientId } = req.params;
    const alerts = alertHistory.getAlertsByPatient(patientId);

    res.json({
      success: true,
      data: alerts,
      count: alerts.length,
      unreadCount: alerts.filter(a => !a.read).length
    });
  } catch (err) {
    console.error('[AlertRoutes] 获取预警列表失败:', err);
    res.status(500).json({
      error: '获取预警列表失败',
      code: 'GET_ALERTS_FAILED',
      details: err.message
    });
  }
});

/**
 * PUT /api/alert/:alertId/read
 * 标记预警为已读
 */
router.put('/:alertId/read', (req, res) => {
  try {
    const { alertId } = req.params;
    const success = alertHistory.markAsRead(alertId);

    if (!success) {
      return res.status(404).json({
        error: '预警记录不存在',
        code: 'ALERT_NOT_FOUND'
      });
    }

    res.json({
      success: true,
      message: `预警 ${alertId} 已标记为已读`
    });
  } catch (err) {
    console.error('[AlertRoutes] 标记已读失败:', err);
    res.status(500).json({
      error: '标记已读失败',
      code: 'MARK_READ_FAILED',
      details: err.message
    });
  }
});

/**
 * GET /api/alert/stats
 * 获取预警统计
 */
router.get('/stats', (req, res) => {
  try {
    // 从费用累加器获取风险统计
    const riskStats = feeAccumulator.getRiskStats();

    // 从预警历史获取预警统计
    const alertStats = alertHistory.getStats();

    // 合并统计
    const combinedStats = {
      totalPatients: riskStats.total,
      riskDistribution: {
        safe: riskStats.safe,
        attention: riskStats.attention,
        warning: riskStats.warning,
        critical: riskStats.critical
      },
      alertStats: {
        total: alertStats.total,
        unread: alertStats.unread,
        todayCount: alertStats.todayCount,
        todayCritical: alertStats.todayCritical
      },
      riskPercentage: {
        safe: riskStats.total > 0 ? ((riskStats.safe / riskStats.total) * 100).toFixed(1) : 0,
        attention: riskStats.total > 0 ? ((riskStats.attention / riskStats.total) * 100).toFixed(1) : 0,
        warning: riskStats.total > 0 ? ((riskStats.warning / riskStats.total) * 100).toFixed(1) : 0,
        critical: riskStats.total > 0 ? ((riskStats.critical / riskStats.total) * 100).toFixed(1) : 0
      }
    };

    res.json({
      success: true,
      data: combinedStats
    });
  } catch (err) {
    console.error('[AlertRoutes] 获取统计失败:', err);
    res.status(500).json({
      error: '获取统计失败',
      code: 'GET_STATS_FAILED',
      details: err.message
    });
  }
});

/**
 * GET /api/alert/recent
 * 获取最近预警
 */
router.get('/recent', (req, res) => {
  try {
    const { limit = 50 } = req.query;
    const alerts = alertHistory.getRecentAlerts(parseInt(limit) || 50);

    res.json({
      success: true,
      data: alerts,
      count: alerts.length
    });
  } catch (err) {
    console.error('[AlertRoutes] 获取最近预警失败:', err);
    res.status(500).json({
      error: '获取最近预警失败',
      code: 'GET_RECENT_FAILED',
      details: err.message
    });
  }
});

/**
 * DELETE /api/alert/:alertId
 * 删除预警记录
 */
router.delete('/:alertId', (req, res) => {
  try {
    const { alertId } = req.params;
    const success = alertHistory.deleteAlert(alertId);

    if (!success) {
      return res.status(404).json({
        error: '预警记录不存在',
        code: 'ALERT_NOT_FOUND'
      });
    }

    res.json({
      success: true,
      message: `预警 ${alertId} 已删除`
    });
  } catch (err) {
    console.error('[AlertRoutes] 删除预警失败:', err);
    res.status(500).json({
      error: '删除预警失败',
      code: 'DELETE_ALERT_FAILED',
      details: err.message
    });
  }
});

/**
 * POST /api/alert/read-all
 * 标记所有预警为已读
 */
router.post('/read-all', (req, res) => {
  try {
    const { patientId } = req.body;

    if (patientId) {
      const count = alertHistory.markAllAsRead(patientId);
      res.json({
        success: true,
        message: `患者 ${patientId} 的 ${count} 条预警已标记为已读`
      });
    } else {
      // 标记所有
      for (const alert of alertHistory.alerts) {
        alert.read = true;
      }
      alertHistory.saveToDisk();
      res.json({
        success: true,
        message: '所有预警已标记为已读'
      });
    }
  } catch (err) {
    console.error('[AlertRoutes] 批量标记已读失败:', err);
    res.status(500).json({
      error: '批量标记已读失败',
      code: 'MARK_ALL_READ_FAILED',
      details: err.message
    });
  }
});

module.exports = router;