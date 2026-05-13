/**
 * DRG 分组对比分析 API 路由
 */

const express = require('express');
const router = express.Router();
const {
  compareDRGByDepartment,
  compareDRGByDoctor,
  getAvailableDRGCodes,
  getDRGStats
} = require('../../services/drg-comparison');

/**
 * GET /api/analysis/drg
 * 获取所有可用的 DRG 分组列表
 */
router.get('/drg', (req, res) => {
  try {
    const drgCodes = getAvailableDRGCodes();
    res.json({
      success: true,
      data: drgCodes
    });
  } catch (error) {
    console.error('Failed to get DRG codes:', error);
    res.status(500).json({
      success: false,
      error: '获取 DRG 分组列表失败'
    });
  }
});

/**
 * GET /api/analysis/drg/:code/stats
 * 获取指定 DRG 分组的统计信息
 */
router.get('/drg/:code/stats', (req, res) => {
  try {
    const { code } = req.params;
    const stats = getDRGStats(decodeURIComponent(code));
    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('Failed to get DRG stats:', error);
    res.status(500).json({
      success: false,
      error: '获取 DRG 统计信息失败'
    });
  }
});

/**
 * GET /api/analysis/drg/:code/department
 * 获取 DRG 分组按科室的费用对比数据
 */
router.get('/drg/:code/department', (req, res) => {
  try {
    const { code } = req.params;
    const result = compareDRGByDepartment(decodeURIComponent(code));
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Failed to compare DRG by department:', error);
    res.status(500).json({
      success: false,
      error: '按科室对比 DRG 费用失败'
    });
  }
});

/**
 * GET /api/analysis/drg/:code/doctor
 * 获取 DRG 分组按医生的费用对比数据
 */
router.get('/drg/:code/doctor', (req, res) => {
  try {
    const { code } = req.params;
    const result = compareDRGByDoctor(decodeURIComponent(code));
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Failed to compare DRG by doctor:', error);
    res.status(500).json({
      success: false,
      error: '按医生对比 DRG 费用失败'
    });
  }
});

module.exports = router;
