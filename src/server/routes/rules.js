/**
 * 规则配置管理路由
 * API 端点：
 * - GET /api/rules - 获取所有规则
 * - GET /api/rules/drg - 获取 DRG 规则
 * - GET /api/rules/dip - 获取 DIP 规则
 * - GET /api/rules/:id - 获取单条规则
 * - PUT /api/rules/drg/:code - 更新 DRG 规则
 * - PUT /api/rules/dip/:code - 更新 DIP 规则
 * - POST /api/rules/reload - 强制重载规则
 * - GET /api/rules/status - 获取规则服务状态
 */

const express = require('express');
const router = express.Router();
const { ruleConfigService } = require('../../services/rule-config');

/**
 * GET /api/rules
 * 获取所有规则
 */
router.get('/', (req, res) => {
  try {
    const drgRules = ruleConfigService.getDrgRules();
    const dipRules = ruleConfigService.getDipRules();

    res.json({
      success: true,
      data: {
        drg: drgRules,
        dip: dipRules
      },
      summary: {
        drgRuleCount: drgRules.length,
        dipRuleCount: dipRules.length,
        lastLoadedAt: ruleConfigService.lastLoadedAt
      }
    });
  } catch (err) {
    console.error('[RulesRoutes] 获取规则列表失败:', err);
    res.status(500).json({
      error: '获取规则列表失败',
      code: 'GET_RULES_FAILED',
      details: err.message
    });
  }
});

/**
 * GET /api/rules/drg
 * 获取 DRG 规则
 */
router.get('/drg', (req, res) => {
  try {
    const rules = ruleConfigService.getDrgRules();

    res.json({
      success: true,
      data: rules,
      count: rules.length
    });
  } catch (err) {
    console.error('[RulesRoutes] 获取 DRG 规则失败:', err);
    res.status(500).json({
      error: '获取 DRG 规则失败',
      code: 'GET_DRG_RULES_FAILED',
      details: err.message
    });
  }
});

/**
 * GET /api/rules/dip
 * 获取 DIP 规则
 */
router.get('/dip', (req, res) => {
  try {
    const rules = ruleConfigService.getDipRules();

    res.json({
      success: true,
      data: rules,
      count: rules.length
    });
  } catch (err) {
    console.error('[RulesRoutes] 获取 DIP 规则失败:', err);
    res.status(500).json({
      error: '获取 DIP 规则失败',
      code: 'GET_DIP_RULES_FAILED',
      details: err.message
    });
  }
});

/**
 * GET /api/rules/:type/:code
 * 获取单条规则
 * type: 'drg' 或 'dip'
 * code: 规则编码
 */
router.get('/:type/:code', (req, res) => {
  try {
    const { type, code } = req.params;
    let rule = null;

    if (type.toLowerCase() === 'drg') {
      rule = ruleConfigService.getDrgRuleByCode(code.toUpperCase());
    } else if (type.toLowerCase() === 'dip') {
      rule = ruleConfigService.getDipRuleByCode(code.toUpperCase());
    } else {
      return res.status(400).json({
        error: '无效的规则类型',
        code: 'INVALID_RULE_TYPE',
        hint: '使用 drg 或 dip'
      });
    }

    if (!rule) {
      return res.status(404).json({
        error: '规则不存在',
        code: 'RULE_NOT_FOUND',
        type,
        code
      });
    }

    res.json({
      success: true,
      data: rule
    });
  } catch (err) {
    console.error('[RulesRoutes] 获取规则详情失败:', err);
    res.status(500).json({
      error: '获取规则详情失败',
      code: 'GET_RULE_FAILED',
      details: err.message
    });
  }
});

/**
 * PUT /api/rules/drg/:code
 * 更新 DRG 规则
 */
router.put('/drg/:code', (req, res) => {
  try {
    const { code } = req.params;
    const updates = req.body;

    // 验证更新数据
    if (!updates || Object.keys(updates).length === 0) {
      return res.status(400).json({
        error: '更新数据不能为空',
        code: 'EMPTY_UPDATE'
      });
    }

    const result = ruleConfigService.updateDrgRule(code.toUpperCase(), updates);

    if (!result.success) {
      return res.status(404).json({
        error: result.message,
        code: 'UPDATE_FAILED'
      });
    }

    res.json({
      success: true,
      message: result.message,
      data: result.rule
    });
  } catch (err) {
    console.error('[RulesRoutes] 更新 DRG 规则失败:', err);
    res.status(500).json({
      error: '更新 DRG 规则失败',
      code: 'UPDATE_DRG_FAILED',
      details: err.message
    });
  }
});

/**
 * POST /api/rules/validate
 * 验证规则
 */
router.post('/validate', (req, res) => {
  try {
    const { rules, ruleType } = req.body;

    if (!rules || !Array.isArray(rules)) {
      return res.status(400).json({
        error: '缺少 rules 数组',
        code: 'MISSING_RULES'
      });
    }

    const type = ruleType || 'DRG';
    const result = ruleConfigService.validateRules(rules, type);

    res.json({
      success: true,
      ...result
    });
  } catch (err) {
    console.error('[RulesRoutes] 验证规则失败:', err);
    res.status(500).json({
      error: '验证规则失败',
      code: 'VALIDATE_FAILED',
      details: err.message
    });
  }
});

/**
 * POST /api/rules/reload
 * 强制重载规则
 */
router.post('/reload', (req, res) => {
  try {
    console.log('[RulesRoutes] 收到规则重载请求');
    const result = ruleConfigService.hotReload();

    res.json({
      success: true,
      message: result.message,
      data: {
        drgRuleCount: result.drgRuleCount,
        dipRuleCount: result.dipRuleCount,
        loadedAt: result.loadedAt
      }
    });
  } catch (err) {
    console.error('[RulesRoutes] 重载规则失败:', err);
    res.status(500).json({
      error: '重载规则失败',
      code: 'RELOAD_FAILED',
      details: err.message
    });
  }
});

/**
 * GET /api/rules/status
 * 获取规则服务状态
 */
router.get('/status', (req, res) => {
  try {
    const status = ruleConfigService.getStatus();

    res.json({
      success: true,
      data: status
    });
  } catch (err) {
    console.error('[RulesRoutes] 获取状态失败:', err);
    res.status(500).json({
      error: '获取状态失败',
      code: 'GET_STATUS_FAILED',
      details: err.message
    });
  }
});

module.exports = router;