/**
 * 实时费用累加器
 * 维护患者费用累计，当新医嘱录入时更新累计并返回新增金额
 */

const { RISK_LEVEL_CONFIG, RiskLevel } = require('../models/risk-level');
const { calculateTotalFee } = require('../engine/drg-engine');

/**
 * 患者会话数据结构
 */
const PatientSession = {
  patientId: '',
  orders: [],
  totalFee: 0,
  standardFee: 0,
  riskLevel: RiskLevel.SAFE,
  lastUpdated: '',
  riskTrend: []
};

/**
 * 费用累加器类
 * 管理所有患者会话和费用计算
 */
class FeeAccumulator {
  constructor() {
    // 内存中的患者会话存储
    this.sessions = new Map();
    // 预警历史
    this.alertHistory = [];
  }

  /**
   * 添加医嘱并更新费用
   * @param {string} patientId - 患者ID
   * @param {Object} order - 医嘱对象
   * @param {number} standardFee - 标准费用
   * @returns {Object} { addedFee, totalFee, riskLevel, riskAdvice }
   */
  addOrder(patientId, order, standardFee = 5000) {
    // 获取或创建患者会话
    let session = this.sessions.get(patientId);
    if (!session) {
      session = {
        patientId,
        orders: [],
        totalFee: 0,
        standardFee,
        riskLevel: RiskLevel.SAFE,
        lastUpdated: new Date().toISOString(),
        riskTrend: []
      };
      this.sessions.set(patientId, session);
    }

    // 添加医嘱
    const addedFee = order.fee || order.amount || 0;
    session.orders.push({
      ...order,
      orderTime: order.orderTime || new Date().toISOString()
    });

    // 更新总费用
    session.totalFee += addedFee;
    session.standardFee = standardFee;
    session.lastUpdated = new Date().toISOString();

    // 计算新的风险档位
    const riskLevel = this.getRiskLevel(session.totalFee, standardFee);

    // 记录风险趋势
    session.riskTrend.push({
      timestamp: session.lastUpdated,
      totalFee: session.totalFee,
      standardFee: standardFee,
      riskLevel,
      orderCount: session.orders.length
    });

    // 限制趋势记录数量（保留最近50条）
    if (session.riskTrend.length > 50) {
      session.riskTrend = session.riskTrend.slice(-50);
    }

    session.riskLevel = riskLevel;

    // 生成建议
    const riskAdvice = this.getRiskAdvice(riskLevel, order.orderName || '当前医嘱');

    return {
      addedFee,
      totalFee: session.totalFee,
      standardFee,
      riskLevel,
      riskAdvice,
      orderCount: session.orders.length
    };
  }

  /**
   * 获取患者当前费用
   * @param {string} patientId - 患者ID
   * @returns {number} 当前累计费用
   */
  getCurrentFee(patientId) {
    const session = this.sessions.get(patientId);
    return session ? session.totalFee : 0;
  }

  /**
   * 获取患者会话信息
   * @param {string} patientId - 患者ID
   * @returns {Object} 会话信息
   */
  getSession(patientId) {
    return this.sessions.get(patientId) || null;
  }

  /**
   * 获取所有患者会话
   * @returns {Map} 所有会话
   */
  getAllSessions() {
    return this.sessions;
  }

  /**
   * 重置患者会话
   * @param {string} patientId - 患者ID
   */
  resetPatient(patientId) {
    this.sessions.delete(patientId);
  }

  /**
   * 清空所有会话
   */
  clearAll() {
    this.sessions.clear();
    this.alertHistory = [];
  }

  /**
   * 计算风险档位
   * @param {number} totalFee - 当前总费用
   * @param {number} standardFee - 标准费用
   * @returns {string} 风险档位
   */
  getRiskLevel(totalFee, standardFee) {
    if (standardFee <= 0) {
      return RiskLevel.SAFE;
    }

    const ratio = totalFee / standardFee;

    if (ratio < 0.6) {
      return RiskLevel.SAFE;
    } else if (ratio < 0.8) {
      return RiskLevel.ATTENTION;
    } else if (ratio < 1.0) {
      return RiskLevel.WARNING;
    } else {
      return RiskLevel.CRITICAL;
    }
  }

  /**
   * 获取风险档位配置
   * @param {string} riskLevel - 风险档位
   * @returns {Object} 档位配置
   */
  getRiskLevelConfig(riskLevel) {
    const config = RISK_LEVEL_CONFIG.find(c => c.level === riskLevel);
    return config || RISK_LEVEL_CONFIG[0];
  }

  /**
   * 获取风险建议
   * @param {string} riskLevel - 风险档位
   * @param {string} orderName - 当前医嘱名称
   * @returns {string} 建议文本
   */
  getRiskAdvice(riskLevel, orderName) {
    const advices = {
      [RiskLevel.SAFE]: '费用在安全范围内，可正常执行医嘱。',
      [RiskLevel.ATTENTION]: `注意：累计费用已达到标准费用的60%-80%，建议关注后续费用变化。`,
      [RiskLevel.WARNING]: `警告：累计费用已达到标准费用的80%-100%，建议评估后续医嘱的必要性，考虑是否需要调整治疗方案。`,
      [RiskLevel.CRITICAL]: `危险：累计费用已超过标准费用！建议立即评估后续医嘱，必要时与科室主任或医保办沟通。`
    };
    return advices[riskLevel] || advices[RiskLevel.SAFE];
  }

  /**
   * 获取患者风险趋势
   * @param {string} patientId - 患者ID
   * @returns {Array} 风险趋势数组
   */
  getRiskTrend(patientId) {
    const session = this.sessions.get(patientId);
    return session ? session.riskTrend : [];
  }

  /**
   * 获取患者医嘱历史
   * @param {string} patientId - 患者ID
   * @returns {Array} 医嘱数组
   */
  getOrderHistory(patientId) {
    const session = this.sessions.get(patientId);
    return session ? session.orders : [];
  }

  /**
   * 获取预警历史
   * @param {string} patientId - 患者ID（可选）
   * @returns {Array} 预警历史
   */
  getAlertHistory(patientId = null) {
    if (patientId) {
      return this.alertHistory.filter(a => a.patientId === patientId);
    }
    return this.alertHistory;
  }

  /**
   * 添加预警记录
   * @param {Object} alert - 预警对象
   */
  addAlertRecord(alert) {
    this.alertHistory.push({
      ...alert,
      id: `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      createdAt: new Date().toISOString()
    });
  }

  /**
   * 获取风险统计
   * @returns {Object} 各档位患者数量
   */
  getRiskStats() {
    const stats = {
      total: 0,
      safe: 0,
      attention: 0,
      warning: 0,
      critical: 0
    };

    for (const session of this.sessions.values()) {
      stats.total++;
      stats[session.riskLevel]++;
    }

    return stats;
  }
}

// 导出单例
const feeAccumulator = new FeeAccumulator();

module.exports = {
  FeeAccumulator,
  feeAccumulator,
  PatientSession
};