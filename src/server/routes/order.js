/**
 * 医嘱管理路由
 * API 端点：
 * - POST /api/order/add - 录入新医嘱
 * - GET /api/order/:patientId/history - 获取医嘱历史
 * - POST /api/order/batch - 批量录入医嘱（用于测试）
 * - GET /api/order/stats - 获取医嘱统计
 */

const express = require('express');
const router = express.Router();
const { feeAccumulator } = require('../../services/fee-accumulator');
const { patientManager } = require('../../services/patient-manager');
const { alertPusher } = require('../../services/alert-push');
const { riskScorer } = require('../../services/risk-scorer');
const { matchDRG, calculateStandardFee, calculateTotalFee } = require('../../engine/drg-engine');

/**
 * POST /api/order/add
 * 录入新医嘱
 */
router.post('/add', (req, res) => {
  try {
    const { patientId, orderName, fee, category, orderTime } = req.body;

    if (!patientId) {
      return res.status(400).json({
        error: '缺少必要字段：patientId',
        code: 'MISSING_PATIENT_ID'
      });
    }

    // 查找患者档案获取标准费用
    const patient = patientManager.getPatient(patientId);
    const standardFee = patient?.standardFee || 5000;

    // 创建医嘱对象
    const order = {
      orderName: orderName || '未命名医嘱',
      fee: fee || 0,
      category: category || '检查',
      orderTime: orderTime || new Date().toISOString()
    };

    // 添加医嘱并更新费用
    const result = feeAccumulator.addOrder(patientId, order, standardFee);

    // 获取风险建议
    const advice = riskScorer.getRiskAdvice(
      result.riskLevel,
      patient?.mainDiagnosis || '当前病种',
      { totalFee: result.totalFee, standardFee: result.standardFee }
    );

    // 检查是否需要触发预警
    const previousLevel = alertPusher.getPreviousLevel(patientId);
    if (alertPusher.shouldAlert(result.riskLevel, previousLevel)) {
      alertPusher.pushAlert(patientId, result.riskLevel, {
        name: patient?.name || patientId,
        totalFee: result.totalFee,
        standardFee: result.standardFee,
        drgName: patient?.mainDiagnosis || '当前病种'
      });
    }

    // 计算费用占比
    const feeRatio = standardFee > 0 ? ((result.totalFee / standardFee) * 100).toFixed(1) : 0;

    res.status(201).json({
      success: true,
      data: {
        patientId,
        orderName: order.orderName,
        addedFee: result.addedFee,
        currentFee: result.totalFee,
        standardFee: result.standardFee,
        feeRatio,
        riskLevel: result.riskLevel,
        riskAdvice: advice,
        orderCount: result.orderCount,
        message: result.riskLevel === 'safe' || result.riskLevel === 'attention'
          ? '医嘱录入成功'
          : `预警：费用占比已达 ${feeRatio}%`
      }
    });
  } catch (err) {
    console.error('[OrderRoutes] 录入医嘱失败:', err);
    res.status(500).json({
      error: '录入医嘱失败',
      code: 'ADD_ORDER_FAILED',
      details: err.message
    });
  }
});

/**
 * POST /api/order/batch
 * 批量录入医嘱（用于模拟测试）
 */
router.post('/batch', (req, res) => {
  try {
    const { patientId, orders } = req.body;

    if (!patientId || !Array.isArray(orders)) {
      return res.status(400).json({
        error: '缺少必要字段：patientId 或 orders（数组）',
        code: 'MISSING_REQUIRED_FIELDS'
      });
    }

    const patient = patientManager.getPatient(patientId);
    const standardFee = patient?.standardFee || 5000;
    const results = [];

    for (const orderData of orders) {
      const order = {
        orderName: orderData.orderName || '批量医嘱',
        fee: orderData.fee || 0,
        category: orderData.category || '检查',
        orderTime: orderData.orderTime || new Date().toISOString()
      };

      const result = feeAccumulator.addOrder(patientId, order, standardFee);
      results.push({
        orderName: order.orderName,
        addedFee: result.addedFee,
        totalFee: result.totalFee,
        riskLevel: result.riskLevel
      });
    }

    // 获取最终状态
    const finalSession = feeAccumulator.getSession(patientId);
    const advice = riskScorer.getRiskAdvice(
      finalSession?.riskLevel || 'safe',
      patient?.mainDiagnosis || '当前病种',
      { totalFee: finalSession?.totalFee || 0, standardFee }
    );

    res.json({
      success: true,
      data: {
        patientId,
        totalOrders: orders.length,
        results,
        currentFee: finalSession?.totalFee || 0,
        standardFee,
        riskLevel: finalSession?.riskLevel || 'safe',
        riskAdvice: advice
      },
      message: `批量录入 ${orders.length} 条医嘱完成`
    });
  } catch (err) {
    console.error('[OrderRoutes] 批量录入失败:', err);
    res.status(500).json({
      error: '批量录入失败',
      code: 'BATCH_ADD_FAILED',
      details: err.message
    });
  }
});

/**
 * GET /api/order/:patientId/history
 * 获取患者医嘱历史
 */
router.get('/:patientId/history', (req, res) => {
  try {
    const { patientId } = req.params;
    const patient = patientManager.getPatient(patientId);

    if (!patient) {
      return res.status(404).json({
        error: '患者不存在',
        code: 'PATIENT_NOT_FOUND'
      });
    }

    const orders = feeAccumulator.getOrderHistory(patientId);
    const riskTrend = feeAccumulator.getRiskTrend(patientId);
    const session = feeAccumulator.getSession(patientId);

    res.json({
      success: true,
      data: {
        patientId,
        patientName: patient.name,
        orderCount: orders.length,
        currentFee: session?.totalFee || 0,
        standardFee: patient.standardFee,
        riskLevel: session?.riskLevel || 'safe',
        orders,
        riskTrend
      }
    });
  } catch (err) {
    console.error('[OrderRoutes] 获取医嘱历史失败:', err);
    res.status(500).json({
      error: '获取医嘱历史失败',
      code: 'GET_HISTORY_FAILED',
      details: err.message
    });
  }
});

/**
 * GET /api/order/stats
 * 获取医嘱统计
 */
router.get('/stats', (req, res) => {
  try {
    const allSessions = feeAccumulator.getAllSessions();
    let totalOrders = 0;
    let totalFee = 0;

    for (const session of allSessions.values()) {
      totalOrders += session.orders.length;
      totalFee += session.totalFee;
    }

    res.json({
      success: true,
      data: {
        totalPatients: allSessions.size,
        totalOrders,
        totalFee,
        averageFee: allSessions.size > 0 ? (totalFee / allSessions.size).toFixed(2) : 0
      }
    });
  } catch (err) {
    console.error('[OrderRoutes] 获取统计失败:', err);
    res.status(500).json({
      error: '获取统计失败',
      code: 'GET_STATS_FAILED',
      details: err.message
    });
  }
});

module.exports = router;