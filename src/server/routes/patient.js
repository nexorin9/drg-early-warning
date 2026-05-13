/**
 * 患者管理路由
 * API 端点：
 * - POST /api/patient/create - 创建患者档案
 * - GET /api/patient/:id - 获取患者信息
 * - GET /api/patient/:id/orders - 获取患者医嘱列表
 * - DELETE /api/patient/:id - 清空患者数据
 * - GET /api/patient/search - 搜索患者
 * - PUT /api/patient/:id - 更新患者档案
 */

const express = require('express');
const router = express.Router();
const { patientManager } = require('../../services/patient-manager');
const { feeAccumulator } = require('../../services/fee-accumulator');
const { alertHistory } = require('../../services/alert-history');
const i18n = require('../../i18n');

/**
 * Get localized error message
 */
function getErrorMessage(key, lang) {
  return i18n.t('api.' + key, lang);
}

/**
 * POST /api/patient/create
 * 创建患者档案
 */
router.post('/create', (req, res) => {
  try {
    const patientData = req.body;
    const lang = req.query.lang || (req.headers['accept-language'] && req.headers['accept-language'].toLowerCase().includes('en') ? 'en' : 'zh');

    if (!patientData.id && !patientData.name) {
      return res.status(400).json({
        error: getErrorMessage('invalidInput', lang),
        code: 'MISSING_REQUIRED_FIELD'
      });
    }

    const patient = patientManager.createPatient(patientData);

    res.status(201).json({
      success: true,
      data: patient,
      message: lang === 'en' ? 'Patient created successfully' : '患者档案创建成功'
    });
  } catch (err) {
    console.error('[PatientRoutes] 创建患者失败:', err);
    res.status(500).json({
      error: getErrorMessage('serverError', 'zh'),
      code: 'CREATE_FAILED',
      details: err.message
    });
  }
});

/**
 * GET /api/patient/search
 * 搜索患者
 */
router.get('/search', (req, res) => {
  try {
    const { q } = req.query;

    if (!q) {
      return res.status(400).json({
        error: '缺少搜索关键词',
        code: 'MISSING_KEYWORD'
      });
    }

    const results = patientManager.searchPatients(q);

    res.json({
      success: true,
      data: results,
      count: results.length
    });
  } catch (err) {
    console.error('[PatientRoutes] 搜索患者失败:', err);
    res.status(500).json({
      error: '搜索患者失败',
      code: 'SEARCH_FAILED',
      details: err.message
    });
  }
});

/**
 * GET /api/patient/:id
 * 获取患者完整档案
 */
router.get('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const patient = patientManager.getPatientFullProfile(id);

    if (!patient) {
      return res.status(404).json({
        error: '患者不存在',
        code: 'PATIENT_NOT_FOUND'
      });
    }

    res.json({
      success: true,
      data: patient
    });
  } catch (err) {
    console.error('[PatientRoutes] 获取患者失败:', err);
    res.status(500).json({
      error: '获取患者失败',
      code: 'GET_FAILED',
      details: err.message
    });
  }
});

/**
 * PUT /api/patient/:id
 * 更新患者档案
 */
router.put('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    const updated = patientManager.updatePatient(id, updateData);

    if (!updated) {
      return res.status(404).json({
        error: '患者不存在',
        code: 'PATIENT_NOT_FOUND'
      });
    }

    res.json({
      success: true,
      data: updated,
      message: '患者档案更新成功'
    });
  } catch (err) {
    console.error('[PatientRoutes] 更新患者失败:', err);
    res.status(500).json({
      error: '更新患者失败',
      code: 'UPDATE_FAILED',
      details: err.message
    });
  }
});

/**
 * GET /api/patient/:id/orders
 * 获取患者医嘱列表
 */
router.get('/:id/orders', (req, res) => {
  try {
    const { id } = req.params;
    const patient = patientManager.getPatient(id);

    if (!patient) {
      return res.status(404).json({
        error: '患者不存在',
        code: 'PATIENT_NOT_FOUND'
      });
    }

    const orders = feeAccumulator.getOrderHistory(id);
    const riskTrend = feeAccumulator.getRiskTrend(id);

    res.json({
      success: true,
      data: {
        patientId: id,
        patientName: patient.name,
        orderCount: orders.length,
        orders: orders,
        riskTrend: riskTrend
      }
    });
  } catch (err) {
    console.error('[PatientRoutes] 获取医嘱列表失败:', err);
    res.status(500).json({
      error: '获取医嘱列表失败',
      code: 'GET_ORDERS_FAILED',
      details: err.message
    });
  }
});

/**
 * GET /api/patient/:id/alerts
 * 获取患者预警列表
 */
router.get('/:id/alerts', (req, res) => {
  try {
    const { id } = req.params;
    const alerts = alertHistory.getAlertsByPatient(id);

    res.json({
      success: true,
      data: alerts,
      count: alerts.length
    });
  } catch (err) {
    console.error('[PatientRoutes] 获取预警列表失败:', err);
    res.status(500).json({
      error: '获取预警列表失败',
      code: 'GET_ALERTS_FAILED',
      details: err.message
    });
  }
});

/**
 * DELETE /api/patient/:id
 * 清空患者会话（释放内存）
 */
router.delete('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const success = patientManager.deletePatient(id);

    if (!success) {
      return res.status(404).json({
        error: '患者不存在',
        code: 'PATIENT_NOT_FOUND'
      });
    }

    // 清除预警记录
    alertHistory.clearByPatient(id);

    res.json({
      success: true,
      message: `患者 ${id} 数据已清除`
    });
  } catch (err) {
    console.error('[PatientRoutes] 删除患者失败:', err);
    res.status(500).json({
      error: '删除患者失败',
      code: 'DELETE_FAILED',
      details: err.message
    });
  }
});

/**
 * GET /api/patient
 * 获取所有患者列表
 */
router.get('/', (req, res) => {
  try {
    const patients = patientManager.getAllPatients();

    res.json({
      success: true,
      data: patients,
      count: patients.length
    });
  } catch (err) {
    console.error('[PatientRoutes] 获取患者列表失败:', err);
    res.status(500).json({
      error: '获取患者列表失败',
      code: 'LIST_FAILED',
      details: err.message
    });
  }
});

module.exports = router;