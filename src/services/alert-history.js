/**
 * 预警历史记录服务
 * 管理预警日志和历史记录
 */

const fs = require('fs');
const path = require('path');

/**
 * 预警记录数据结构
 */
const AlertRecord = {
  id: '',
  patientId: '',
  patientName: '',
  riskLevel: '',
  totalFee: 0,
  standardFee: 0,
  feeRatio: 0,
  message: '',
  advice: '',
  createdAt: '',
  read: false
};

/**
 * 预警历史管理器类
 */
class AlertHistory {
  constructor() {
    this.alerts = [];
    this.storagePath = null;
    this.autoSave = true;
  }

  /**
   * 初始化存储路径
   * @param {string} dataDir - 数据目录
   */
  initStorage(dataDir) {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    this.storagePath = path.join(dataDir, 'alerts.json');
    this.loadFromDisk();
  }

  /**
   * 从磁盘加载预警记录
   */
  loadFromDisk() {
    if (!this.storagePath || !fs.existsSync(this.storagePath)) {
      return;
    }

    try {
      const data = fs.readFileSync(this.storagePath, 'utf-8');
      const parsed = JSON.parse(data);
      this.alerts = Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      console.warn('[AlertHistory] 加载预警历史失败:', err.message);
      this.alerts = [];
    }
  }

  /**
   * 保存预警记录到磁盘
   */
  saveToDisk() {
    if (!this.storagePath || !this.autoSave) {
      return;
    }

    try {
      fs.writeFileSync(this.storagePath, JSON.stringify(this.alerts, null, 2), 'utf-8');
    } catch (err) {
      console.warn('[AlertHistory] 保存预警历史失败:', err.message);
    }
  }

  /**
   * 添加预警记录
   * @param {Object} alert - 预警对象
   * @returns {Object} 创建的预警记录
   */
  addAlert(alert) {
    const record = {
      id: `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      patientId: alert.patientId || '',
      patientName: alert.patientName || '',
      riskLevel: alert.riskLevel || 'safe',
      totalFee: alert.totalFee || 0,
      standardFee: alert.standardFee || 0,
      feeRatio: alert.feeRatio || 0,
      message: alert.message || '',
      advice: alert.advice || '',
      createdAt: new Date().toISOString(),
      read: false
    };

    this.alerts.push(record);

    // 限制记录数量（保留最近1000条）
    if (this.alerts.length > 1000) {
      this.alerts = this.alerts.slice(-1000);
    }

    this.saveToDisk();
    return record;
  }

  /**
   * 获取患者的所有预警记录
   * @param {string} patientId - 患者ID
   * * @param {boolean} includeRead - 是否包含已读记录
   * @returns {Array} 预警记录数组
   */
  getAlertsByPatient(patientId, includeRead = true) {
    return this.alerts
      .filter(a => a.patientId === patientId)
      .filter(a => includeRead || !a.read)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  /**
   * 获取未读预警记录
   * @param {string} patientId - 患者ID（可选）
   * @returns {Array} 未读预警记录
   */
  getUnreadAlerts(patientId = null) {
    let alerts = this.alerts.filter(a => !a.read);
    if (patientId) {
      alerts = alerts.filter(a => a.patientId === patientId);
    }
    return alerts.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  /**
   * 标记预警为已读
   * @param {string} alertId - 预警ID
   * @returns {boolean} 是否成功
   */
  markAsRead(alertId) {
    const alert = this.alerts.find(a => a.id === alertId);
    if (!alert) {
      return false;
    }
    alert.read = true;
    this.saveToDisk();
    return true;
  }

  /**
   * 标记患者的所有预警为已读
   * @param {string} patientId - 患者ID
   * @returns {number} 已标记数量
   */
  markAllAsRead(patientId) {
    let count = 0;
    for (const alert of this.alerts) {
      if (alert.patientId === patientId && !alert.read) {
        alert.read = true;
        count++;
      }
    }
    if (count > 0) {
      this.saveToDisk();
    }
    return count;
  }

  /**
   * 获取预警统计
   * @param {string} patientId - 患者ID（可选）
   * @returns {Object} 统计信息
   */
  getStats(patientId = null) {
    let alerts = patientId
      ? this.alerts.filter(a => a.patientId === patientId)
      : this.alerts;

    const stats = {
      total: alerts.length,
      unread: alerts.filter(a => !a.read).length,
      byLevel: {
        safe: 0,
        attention: 0,
        warning: 0,
        critical: 0
      },
      todayCount: 0,
      todayCritical: 0
    };

    const today = new Date().toISOString().split('T')[0];

    for (const alert of alerts) {
      if (alert.riskLevel) {
        stats.byLevel[alert.riskLevel] = (stats.byLevel[alert.riskLevel] || 0) + 1;
      }
      if (alert.createdAt && alert.createdAt.startsWith(today)) {
        stats.todayCount++;
        if (alert.riskLevel === 'critical') {
          stats.todayCritical++;
        }
      }
    }

    return stats;
  }

  /**
   * 删除预警记录
   * @param {string} alertId - 预警ID
   * @returns {boolean} 是否成功
   */
  deleteAlert(alertId) {
    const index = this.alerts.findIndex(a => a.id === alertId);
    if (index === -1) {
      return false;
    }
    this.alerts.splice(index, 1);
    this.saveToDisk();
    return true;
  }

  /**
   * 清空所有预警记录
   */
  clearAll() {
    this.alerts = [];
    this.saveToDisk();
  }

  /**
   * 清空指定患者的预警记录
   * @param {string} patientId - 患者ID
   */
  clearByPatient(patientId) {
    this.alerts = this.alerts.filter(a => a.patientId !== patientId);
    this.saveToDisk();
  }

  /**
   * 获取最近的预警记录
   * @param {number} limit - 数量限制
   * @returns {Array} 预警记录数组
   */
  getRecentAlerts(limit = 50) {
    return this.alerts
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, limit);
  }

  /**
   * 导出预警记录
   * @param {string} format - 格式（json/csv）
   * @param {Object} options - 导出选项
   * @returns {string} 导出内容
   */
  export(format = 'json', options = {}) {
    let alerts = this.alerts;

    // 按日期过滤
    if (options.from) {
      alerts = alerts.filter(a => a.createdAt >= options.from);
    }
    if (options.to) {
      alerts = alerts.filter(a => a.createdAt <= options.to);
    }

    if (format === 'csv') {
      const headers = ['ID', '患者ID', '患者姓名', '风险档位', '当前费用', '标准费用', '费用占比', '消息', '时间', '已读'];
      const rows = alerts.map(a => [
        a.id,
        a.patientId,
        a.patientName,
        a.riskLevel,
        a.totalFee,
        a.standardFee,
        a.feeRatio,
        `"${(a.message || '').replace(/"/g, '""')}"`,
        a.createdAt,
        a.read ? '是' : '否'
      ]);
      return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    }

    return JSON.stringify(alerts, null, 2);
  }
}

// 导出单例
const alertHistory = new AlertHistory();

module.exports = {
  AlertHistory,
  alertHistory,
  AlertRecord
};