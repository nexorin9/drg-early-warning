/**
 * 规则配置管理服务
 * 实现 DRG/DIP 规则的热更新：不重启服务即可加载新规则
 */

const fs = require('fs');
const path = require('path');

// 规则文件路径
const CONFIG_DIR = path.join(__dirname, '../../config');

/**
 * 规则配置服务类
 * 管理 DRG/DIP 规则的加载、验证和热更新
 */
class RuleConfigService {
  constructor() {
    this.drgRules = [];
    this.dipRules = [];
    this.lastLoadedAt = null;
    this.watchInterval = null;
    this.listeners = [];
  }

  /**
   * 初始化：加载所有规则
   */
  init() {
    this.loadRules();
    this.startWatching();
  }

  /**
   * 从配置文件加载 DRG 规则
   */
  loadRules() {
    try {
      // 加载 DRG 规则
      const drgPath = path.join(CONFIG_DIR, 'sample-drg-rules.json');
      if (fs.existsSync(drgPath)) {
        const data = fs.readFileSync(drgPath, 'utf-8');
        this.drgRules = JSON.parse(data);
        console.log(`[RuleConfig] 已加载 ${this.drgRules.length} 条 DRG 规则`);
      }

      // 加载 DIP 规则
      const dipPath = path.join(CONFIG_DIR, 'sample-dip-rules.json');
      if (fs.existsSync(dipPath)) {
        const data = fs.readFileSync(dipPath, 'utf-8');
        this.dipRules = JSON.parse(data);
        console.log(`[RuleConfig] 已加载 ${this.dipRules.length} 条 DIP 规则`);
      }

      this.lastLoadedAt = new Date().toISOString();

      // 通知监听器
      this.notifyListeners();
    } catch (err) {
      console.error('[RuleConfig] 加载规则失败:', err.message);
      throw err;
    }
  }

  /**
   * 验证规则合法性
   * @param {Array} rules - 规则数组
   * @param {string} ruleType - 规则类型 ('DRG' or 'DIP')
   * @returns {Object} 验证结果
   */
  validateRules(rules, ruleType = 'DRG') {
    const errors = [];
    const warnings = [];

    if (!Array.isArray(rules)) {
      return {
        valid: false,
        errors: ['规则必须是数组格式']
      };
    }

    for (let i = 0; i < rules.length; i++) {
      const rule = rules[i];

      // 必填字段检查
      if (ruleType === 'DRG') {
        if (!rule.drgCode) {
          errors.push(`规则 #${i + 1}: 缺少 drgCode 字段`);
        }
        if (!rule.drgName) {
          errors.push(`规则 #${i + 1}: 缺少 drgName 字段`);
        }
        if (rule.weight !== undefined && (typeof rule.weight !== 'number' || rule.weight <= 0)) {
          errors.push(`规则 #${i + 1}: weight 必须是正数`);
        }
        if (rule.feeRange) {
          if (typeof rule.feeRange.min !== 'number' || typeof rule.feeRange.max !== 'number') {
            errors.push(`规则 #${i + 1}: feeRange.min 和 feeRange.max 必须是数字`);
          }
          if (rule.feeRange.min > rule.feeRange.max) {
            errors.push(`规则 #${i + 1}: feeRange.min 不能大于 feeRange.max`);
          }
        }
      } else if (ruleType === 'DIP') {
        if (!rule.dipCode) {
          errors.push(`规则 #${i + 1}: 缺少 dipCode 字段`);
        }
        if (!rule.dipName) {
          errors.push(`规则 #${i + 1}: 缺少 dipName 字段`);
        }
      }

      // 警告：检查重复编码
      const codes = rules.map(r => ruleType === 'DRG' ? r.drgCode : r.dipCode).filter(Boolean);
      const uniqueCodes = new Set(codes);
      if (codes.length !== uniqueCodes.size) {
        warnings.push(`存在重复的 ${ruleType} 编码`);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      validatedCount: rules.length
    };
  }

  /**
   * 热更新：重新加载规则文件
   */
  hotReload() {
    console.log('[RuleConfig] 执行热更新...');
    this.loadRules();
    return {
      success: true,
      message: '规则热更新完成',
      drgRuleCount: this.drgRules.length,
      dipRuleCount: this.dipRules.length,
      loadedAt: this.lastLoadedAt
    };
  }

  /**
   * 启动文件监控
   */
  startWatching() {
    if (this.watchInterval) {
      return;
    }

    // 每 5 秒检查文件变化
    this.watchInterval = setInterval(() => {
      let changed = false;

      const drgPath = path.join(CONFIG_DIR, 'sample-drg-rules.json');
      const dipPath = path.join(CONFIG_DIR, 'sample-dip-rules.json');

      // 检查 DRG 规则文件
      if (fs.existsSync(drgPath)) {
        const stat = fs.statSync(drgPath);
        if (this.lastDrgMtime && stat.mtime > this.lastDrgMtime) {
          console.log('[RuleConfig] 检测到 DRG 规则文件变化');
          changed = true;
        }
        this.lastDrgMtime = stat.mtime;
      }

      // 检查 DIP 规则文件
      if (fs.existsSync(dipPath)) {
        const stat = fs.statSync(dipPath);
        if (this.lastDipMtime && stat.mtime > this.lastDipMtime) {
          console.log('[RuleConfig] 检测到 DIP 规则文件变化');
          changed = true;
        }
        this.lastDipMtime = stat.mtime;
      }

      if (changed) {
        this.hotReload();
      }
    }, 5000);

    console.log('[RuleConfig] 已启动规则文件监控（5秒轮询）');
  }

  /**
   * 停止文件监控
   */
  stopWatching() {
    if (this.watchInterval) {
      clearInterval(this.watchInterval);
      this.watchInterval = null;
      console.log('[RuleConfig] 已停止规则文件监控');
    }
  }

  /**
   * 获取所有 DRG 规则
   * @returns {Array} DRG 规则数组
   */
  getDrgRules() {
    return this.drgRules;
  }

  /**
   * 获取所有 DIP 规则
   * @returns {Array} DIP 规则数组
   */
  getDipRules() {
    return this.dipRules;
  }

  /**
   * 获取单条 DRG 规则
   * @param {string} drgCode - DRG 编码
   * @returns {Object|null} 规则对象
   */
  getDrgRuleByCode(drgCode) {
    return this.drgRules.find(r => r.drgCode === drgCode) || null;
  }

  /**
   * 获取单条 DIP 规则
   * @param {string} dipCode - DIP 编码
   * @returns {Object|null} 规则对象
   */
  getDipRuleByCode(dipCode) {
    return this.dipRules.find(r => r.dipCode === dipCode) || null;
  }

  /**
   * 更新单条 DRG 规则
   * @param {string} drgCode - DRG 编码
   * @param {Object} updates - 更新内容
   * @returns {Object} 更新结果
   */
  updateDrgRule(drgCode, updates) {
    const index = this.drgRules.findIndex(r => r.drgCode === drgCode);
    if (index === -1) {
      return { success: false, message: `未找到 DRG 规则: ${drgCode}` };
    }

    // 深拷贝并更新
    const updated = { ...this.drgRules[index], ...updates };
    this.drgRules[index] = updated;

    // 保存到文件
    this.saveDrgRules();

    return {
      success: true,
      message: `DRG 规则 ${drgCode} 已更新`,
      rule: updated
    };
  }

  /**
   * 保存 DRG 规则到文件
   */
  saveDrgRules() {
    try {
      const drgPath = path.join(CONFIG_DIR, 'sample-drg-rules.json');
      fs.writeFileSync(drgPath, JSON.stringify(this.drgRules, null, 2), 'utf-8');
      console.log(`[RuleConfig] DRG 规则已保存到文件`);
    } catch (err) {
      console.error('[RuleConfig] 保存规则失败:', err.message);
    }
  }

  /**
   * 添加监听器
   * @param {Function} listener - 监听函数
   */
  addListener(listener) {
    this.listeners.push(listener);
  }

  /**
   * 移除监听器
   * @param {Function} listener - 监听函数
   */
  removeListener(listener) {
    const index = this.listeners.indexOf(listener);
    if (index > -1) {
      this.listeners.splice(index, 1);
    }
  }

  /**
   * 通知所有监听器
   */
  notifyListeners() {
    const data = {
      drgRules: this.drgRules,
      dipRules: this.dipRules,
      loadedAt: this.lastLoadedAt
    };
    this.listeners.forEach(listener => {
      try {
        listener(data);
      } catch (err) {
        console.error('[RuleConfig] 监听器执行失败:', err.message);
      }
    });
  }

  /**
   * 获取规则服务状态
   * @returns {Object} 状态信息
   */
  getStatus() {
    return {
      loaded: this.drgRules.length > 0 || this.dipRules.length > 0,
      drgRuleCount: this.drgRules.length,
      dipRuleCount: this.dipRules.length,
      lastLoadedAt: this.lastLoadedAt,
      watching: !!this.watchInterval,
      listenerCount: this.listeners.length
    };
  }
}

// 导出单例
const ruleConfigService = new RuleConfigService();

module.exports = {
  RuleConfigService,
  ruleConfigService
};