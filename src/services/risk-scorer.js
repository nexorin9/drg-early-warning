/**
 * 风险评分器
 * 计算风险档位、生成建议、分析趋势
 */

const { RiskLevel, RISK_LEVEL_CONFIG } = require('../models/risk-level');

/**
 * 风险评分器类
 */
class RiskScorer {
  constructor() {
    // 档位阈值配置
    this.thresholds = {
      safe: 0.6,      // <60%
      attention: 0.8, // 60-80%
      warning: 1.0,   // 80-100%
      critical: Infinity // >100%
    };
  }

  /**
   * 计算风险档位
   * @param {number} totalFee - 当前总费用
   * @param {number} standardFee - 标准费用
   * @returns {string} 风险档位
   */
  calculateRiskLevel(totalFee, standardFee) {
    if (standardFee <= 0) {
      return RiskLevel.SAFE;
    }

    const ratio = totalFee / standardFee;

    // 风险档位：safe(<60%), attention(60-80%), warning(80-100%), critical(>100%)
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
   * @returns {Object} 档位配置（含颜色、标签）
   */
  getRiskLevelConfig(riskLevel) {
    const config = RISK_LEVEL_CONFIG.find(c => c.level === riskLevel);
    return config || RISK_LEVEL_CONFIG[0];
  }

  /**
   * 计算费用占比
   * @param {number} totalFee - 当前总费用
   * @param {number} standardFee - 标准费用
   * @returns {number} 百分比 (0-100+)
   */
  calculateFeeRatio(totalFee, standardFee) {
    if (standardFee <= 0) return 0;
    return Math.round((totalFee / standardFee) * 100 * 10) / 10;
  }

  /**
   * 获取风险建议
   * @param {string} riskLevel - 风险档位
   * @param {string} drgName - DRG 病种名称
   * @param {Object} options - 额外选项
   * @returns {string} 建议文本
   */
  getRiskAdvice(riskLevel, drgName = '当前病种', options = {}) {
    const { totalFee = 0, standardFee = 0 } = options;
    const ratio = standardFee > 0 ? Math.round((totalFee / standardFee) * 100) : 0;

    const advices = {
      [RiskLevel.SAFE]: {
        title: '费用安全',
        content: `患者在 ${drgName} 分组下的费用处于安全范围内，当前占比${ratio}%。可正常执行医嘱。`,
        action: '继续执行当前治疗方案，定期监控费用变化。'
      },
      [RiskLevel.ATTENTION]: {
        title: '注意监控',
        content: `患者在 ${drgName} 分组下的费用占比已达到${ratio}%（标准费用的60%-80%），建议开始关注。`,
        action: '建议评估后续检查和治疗的必要性，优先选择性价比高的方案。'
      },
      [RiskLevel.WARNING]: {
        title: '预警提示',
        content: `患者在 ${drgName} 分组下的费用占比已达到${ratio}%（标准费用的80%-100%），接近DRG支付标准。`,
        action: '建议立即评估后续医嘱必要性，与科室主任或医保办沟通，考虑调整治疗方案。'
      },
      [RiskLevel.CRITICAL]: {
        title: '超支警告',
        content: `患者在 ${drgName} 分组下的费用占比已达${ratio}%，已超出DRG支付标准！`,
        action: '必须立即评估后续所有医嘱，必要时启动超支审批流程，建议立即联系医务科/医保办。'
      }
    };

    return advices[riskLevel] || advices[RiskLevel.SAFE];
  }

  /**
   * 获取风险趋势分析
   * @param {Array} riskTrend - 风险趋势数据点
   * @returns {Object} 趋势分析结果
   */
  analyzeRiskTrend(riskTrend) {
    if (!riskTrend || riskTrend.length < 2) {
      return {
        trend: 'stable',
        description: '数据不足，无法判断趋势',
        changeRate: 0
      };
    }

    // 取最近的变化
    const recent = riskTrend.slice(-5);
    const first = recent[0];
    const last = recent[recent.length - 1];

    const feeChange = last.totalFee - first.totalFee;
    const changeRate = first.standardFee > 0 ? feeChange / first.standardFee : 0;

    // 计算平均每次增加的费用
    const avgIncrease = feeChange / (recent.length - 1);

    // 判断趋势
    let trend = 'stable';
    if (changeRate > 0.15) {
      trend = 'increasing_rapid';
    } else if (changeRate > 0.05) {
      trend = 'increasing';
    } else if (changeRate < -0.15) {
      trend = 'decreasing_rapid';
    } else if (changeRate < -0.05) {
      trend = 'decreasing';
    }

    const trendDescriptions = {
      'stable': '费用基本稳定',
      'increasing': '费用缓慢上升',
      'increasing_rapid': '费用上升较快',
      'decreasing': '费用缓慢下降',
      'decreasing_rapid': '费用下降较快'
    };

    return {
      trend,
      description: trendDescriptions[trend],
      changeRate: Math.round(changeRate * 100 * 10) / 10,
      avgIncreasePerOrder: Math.round(avgIncrease * 100) / 100,
      firstFee: first.totalFee,
      lastFee: last.totalFee,
      orderCount: recent.length
    };
  }

  /**
   * 预测何时超支
   * @param {Array} riskTrend - 风险趋势数据
   * @param {number} standardFee - 标准费用
   * @param {string} currentRiskLevel - 当前风险档位
   * @returns {Object|null} 预测结果
   */
  predictOverrun(riskTrend, standardFee, currentRiskLevel) {
    if (currentRiskLevel === RiskLevel.CRITICAL) {
      return {
        willOverrun: true,
        message: '已经超支',
        remainingBudget: 0,
        ordersToOverrun: 0
      };
    }

    if (!riskTrend || riskTrend.length < 2) {
      return null;
    }

    const recent = riskTrend.slice(-5);
    const last = recent[recent.length - 1];

    if (last.totalFee >= standardFee) {
      return {
        willOverrun: true,
        message: '已经超支',
        remainingBudget: 0,
        ordersToOverrun: 0
      };
    }

    const remaining = standardFee - last.totalFee;
    const avgIncrease = recent.reduce((sum, p, i) => {
      if (i === 0) return 0;
      return sum + (p.totalFee - recent[i - 1].totalFee);
    }, 0) / (recent.length - 1);

    if (avgIncrease <= 0) {
      return {
        willOverrun: false,
        message: '费用增长已放缓',
        remainingBudget: remaining,
        ordersToOverrun: Infinity
      };
    }

    const ordersToOverrun = Math.ceil(remaining / avgIncrease);

    return {
      willOverrun: ordersToOverrun <= 10,
      message: ordersToOverrun <= 10 ? `预计再开${ordersToOverrun}个医嘱将超支` : `预计${ordersToOverrun}个医嘱后超支`,
      remainingBudget: Math.round(remaining * 100) / 100,
      avgIncreasePerOrder: Math.round(avgIncrease * 100) / 100,
      ordersToOverrun
    };
  }

  /**
   * 评估是否应该触发预警
   * @param {string} currentLevel - 当前档位
   * @param {string} previousLevel - 之前的档位
   * @returns {boolean} 是否应该预警
   */
  shouldAlert(currentLevel, previousLevel) {
    const levelOrder = {
      [RiskLevel.SAFE]: 0,
      [RiskLevel.ATTENTION]: 1,
      [RiskLevel.WARNING]: 2,
      [RiskLevel.CRITICAL]: 3
    };

    // 档位升级时触发预警
    return levelOrder[currentLevel] > levelOrder[previousLevel];
  }

  /**
   * 获取所有档位的颜色配置
   * @returns {Array} 颜色配置数组
   */
  getAllLevelColors() {
    return RISK_LEVEL_CONFIG.map(config => ({
      level: config.level,
      label: config.label,
      color: config.color,
      bgColor: config.bgColor
    }));
  }
}

// 导出单例
const riskScorer = new RiskScorer();

module.exports = {
  RiskScorer,
  riskScorer
};