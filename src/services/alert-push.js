/**
 * 预警推送服务
 * 当风险档位达到 warning 及以上时，触发预警事件
 */

const { alertHistory } = require('./alert-history');
const { riskScorer } = require('./risk-scorer');
const { RiskLevel } = require('../models/risk-level');

/**
 * 预警推送器类
 */
class AlertPusher {
  constructor() {
    // 上次的风险档位记录（用于防止重复推送）
    this.previousLevels = new Map();
    // 广播函数（由 WebSocket 设置）
    this.broadcastFn = null;
    // 预警回调函数列表
    this.callbacks = [];
  }

  /**
   * 设置广播函数（用于 WebSocket）
   * @param {Function} fn - 广播函数
   */
  setBroadcastFn(fn) {
    this.broadcastFn = fn;
  }

  /**
   * 注册预警回调
   * @param {Function} callback - 回调函数
   */
  onAlert(callback) {
    this.callbacks.push(callback);
  }

  /**
   * 触发预警
   * @param {string} patientId - 患者ID
   * @param {string} riskLevel - 当前风险档位
   * @param {Object} patientInfo - 患者信息
   * @returns {Object|null} 预警记录
   */
  pushAlert(patientId, riskLevel, patientInfo = {}) {
    // 只对 warning 及以上级别触发预警
    if (riskLevel === RiskLevel.SAFE || riskLevel === RiskLevel.ATTENTION) {
      return null;
    }

    // 防止重复推送（同一档位不重复推送）
    const previousLevel = this.previousLevels.get(patientId);
    if (previousLevel === riskLevel) {
      return null;
    }

    // 检查是否应该推送
    if (!riskScorer.shouldAlert(riskLevel, previousLevel || RiskLevel.SAFE)) {
      // 如果是降级后的重新升级，也允许推送
      if (previousLevel && riskLevel !== RiskLevel.CRITICAL) {
        // 非 critical 的同档位不重复推送
      }
    }

    // 计算费用占比
    const totalFee = patientInfo.totalFee || 0;
    const standardFee = patientInfo.standardFee || 5000;
    const feeRatio = standardFee > 0 ? Math.round((totalFee / standardFee) * 100) : 0;

    // 获取建议
    const advice = riskScorer.getRiskAdvice(
      riskLevel,
      patientInfo.drgName || '当前病种',
      { totalFee, standardFee }
    );

    // 构建预警消息
    const levelLabels = {
      [RiskLevel.WARNING]: '预警',
      [RiskLevel.CRITICAL]: '超支警告'
    };

    const message = `${levelLabels[riskLevel]}：患者 ${patientInfo.name || patientId} ` +
      `在 ${patientInfo.drgName || '当前病种'} 分组下，` +
      `累计费用 ${totalFee} 元（标准 ${standardFee} 元，占比 ${feeRatio}%）`;

    // 创建预警记录
    const alertRecord = alertHistory.addAlert({
      patientId,
      patientName: patientInfo.name || '',
      riskLevel,
      totalFee,
      standardFee,
      feeRatio,
      message,
      advice: advice.action
    });

    // 更新上次的风险档位
    this.previousLevels.set(patientId, riskLevel);

    // 广播到 WebSocket
    if (this.broadcastFn) {
      this.broadcastFn({
        type: 'alert',
        data: alertRecord
      });
    }

    // 调用所有回调
    for (const callback of this.callbacks) {
      try {
        callback(alertRecord);
      } catch (err) {
        console.error('[AlertPusher] 预警回调错误:', err.message);
      }
    }

    return alertRecord;
  }

  /**
   * 判断是否应该推送预警
   * @param {string} currentLevel - 当前档位
   * @param {string} previousLevel - 上次档位
   * @returns {boolean} 是否应该推送
   */
  shouldAlert(currentLevel, previousLevel) {
    // 只有 warning 和 critical 需要推送
    if (currentLevel !== RiskLevel.WARNING && currentLevel !== RiskLevel.CRITICAL) {
      return false;
    }

    // 同一档位不重复推送
    if (currentLevel === previousLevel) {
      return false;
    }

    // 从 lower 档位升级过来才推送
    return riskScorer.shouldAlert(currentLevel, previousLevel || RiskLevel.SAFE);
  }

  /**
   * 获取患者上次的风险档位
   * @param {string} patientId - 患者ID
   * @returns {string} 上次风险档位
   */
  getPreviousLevel(patientId) {
    return this.previousLevels.get(patientId) || RiskLevel.SAFE;
  }

  /**
   * 重置患者预警状态
   * @param {string} patientId - 患者ID
   */
  resetPatient(patientId) {
    this.previousLevels.delete(patientId);
  }

  /**
   * 获取当前未读的预警列表
   * @param {string} patientId - 患者ID（可选）
   * @returns {Array} 未读预警列表
   */
  getUnreadAlerts(patientId) {
    return alertHistory.getUnreadAlerts(patientId);
  }

  /**
   * 标记预警已读
   * @param {string} alertId - 预警ID
   * @returns {boolean} 是否成功
   */
  markAlertRead(alertId) {
    return alertHistory.markAsRead(alertId);
  }

  /**
   * 获取预警统计
   * @returns {Object} 预警统计
   */
  getStats() {
    return alertHistory.getStats();
  }

  /**
   * 集成到费用累加器（当风险升级时自动推送）
   * @param {Object} feeAccumulator - 费用累加器实例
   * @param {Object} patientManager - 患者管理器实例
   */
  integrateWithFeeAccumulator(feeAccumulator, patientManager) {
    // 监听费用变化
    const originalAddOrder = feeAccumulator.addOrder.bind(feeAccumulator);

    feeAccumulator.addOrder = (patientId, order, standardFee) => {
      const result = originalAddOrder(patientId, order, standardFee);

      // 检查是否需要触发预警
      const previousLevel = this.getPreviousLevel(patientId);
      if (this.shouldAlert(result.riskLevel, previousLevel)) {
        const patient = patientManager.getPatient(patientId);
        this.pushAlert(patientId, result.riskLevel, {
          name: patient?.name || patientId,
          totalFee: result.totalFee,
          standardFee: result.standardFee,
          drgName: patient?.mainDiagnosis || '当前病种'
        });
      }

      return result;
    };
  }
}

// 导出单例
const alertPusher = new AlertPusher();

module.exports = {
  AlertPusher,
  alertPusher
};