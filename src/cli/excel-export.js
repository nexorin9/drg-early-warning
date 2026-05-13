/**
 * Excel 导出命令
 * 医保结算事前风险预警系统 - Excel 格式预警报告导出
 */

const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');

// 导入预警历史服务
const { alertHistory } = require('../services/alert-history');
// 导入患者管理服务
const { patientManager } = require('../services/patient-manager');
// 导入DRG引擎（用于获取DRG分组信息）
const { drgEngine } = require('../engine/drg-engine');

/**
 * 计算标准差
 * @param {Array} values - 数值数组
 * @param {number} mean - 平均值
 * @returns {number} 标准差
 */
function calculateStdDev(values, mean) {
  if (values.length === 0) return 0;
  const squareDiffs = values.map(v => Math.pow(v - mean, 2));
  const avgSquareDiff = squareDiffs.reduce((sum, v) => sum + v, 0) / values.length;
  return Math.sqrt(avgSquareDiff);
}

/**
 * 导出预警报告为 Excel 格式
 * @param {string} outputPath - 输出文件路径
 * @param {Object} options - 导出选项
 * @returns {number} 记录数
 */
function exportReportExcel(outputPath, options = {}) {
  // 初始化存储
  const dataDir = path.join(__dirname, '../../data');
  alertHistory.initStorage(dataDir);

  // 获取预警记录
  let alerts = alertHistory.alerts;

  // 按日期过滤
  if (options.from) {
    alerts = alerts.filter(a => a.createdAt >= options.from);
  }
  if (options.to) {
    alerts = alerts.filter(a => a.createdAt <= options.to);
  }

  // 获取所有患者信息
  const patients = patientManager.getAllPatients();
  const patientMap = new Map();
  patients.forEach(p => patientMap.set(p.id, p));

  // 创建工作簿
  const workbook = XLSX.utils.book_new();

  // ========== Sheet1: 预警总览 ==========
  const sheet1Data = [
    ['ID', '患者ID', '患者姓名', '科室', '风险档位', '当前费用', '标准费用', '费用占比', '预警消息', '时间', '已读']
  ];

  alerts.forEach(a => {
    const patient = patientMap.get(a.patientId) || {};
    sheet1Data.push([
      a.id,
      a.patientId,
      a.patientName || patient.name || '',
      patient.department || '',
      getRiskLevelText(a.riskLevel),
      a.totalFee || 0,
      a.standardFee || 0,
      a.feeRatio ? `${(a.feeRatio * 100).toFixed(1)}%` : '0%',
      a.message || '',
      a.createdAt || '',
      a.read ? '是' : '否'
    ]);
  });

  const sheet1 = XLSX.utils.aoa_to_sheet(sheet1Data);
  // 设置列宽
  sheet1['!cols'] = [
    { wch: 30 }, { wch: 12 }, { wch: 10 }, { wch: 12 },
    { wch: 10 }, { wch: 12 }, { wch: 12 }, { wch: 10 },
    { wch: 40 }, { wch: 22 }, { wch: 6 }
  ];
  XLSX.utils.book_append_sheet(workbook, sheet1, '预警总览');

  // ========== Sheet2: 按科室统计 ==========
  const deptStats = {};

  alerts.forEach(a => {
    const patient = patientMap.get(a.patientId) || {};
    const dept = patient.department || '未知科室';

    if (!deptStats[dept]) {
      deptStats[dept] = {
        patients: new Set(),
        totalFee: 0,
        alertCount: 0,
        criticalCount: 0,
        fees: []
      };
    }

    deptStats[dept].patients.add(a.patientId);
    deptStats[dept].totalFee += a.totalFee || 0;
    deptStats[dept].alertCount++;
    if (a.riskLevel === 'critical') {
      deptStats[dept].criticalCount++;
    }
    if (a.totalFee) {
      deptStats[dept].fees.push(a.totalFee);
    }
  });

  const sheet2Data = [
    ['科室', '患者数', '预警数', '危重预警数', '平均费用', '费用标准差', '风险分布']
  ];

  Object.entries(deptStats).forEach(([dept, stats]) => {
    const avgFee = stats.fees.length > 0
      ? stats.totalFee / stats.fees.length
      : 0;
    const stdDev = calculateStdDev(stats.fees, avgFee);
    const riskDist = `${stats.criticalCount}危/${stats.alertCount - stats.criticalCount}其他`;

    sheet2Data.push([
      dept,
      stats.patients.size,
      stats.alertCount,
      stats.criticalCount,
      avgFee.toFixed(2),
      stdDev.toFixed(2),
      riskDist
    ]);
  });

  // 按预警数降序排序
  sheet2Data.slice(1).sort((a, b) => b[2] - a[2]);

  const sheet2 = XLSX.utils.aoa_to_sheet(sheet2Data);
  sheet2['!cols'] = [
    { wch: 15 }, { wch: 10 }, { wch: 10 }, { wch: 12 },
    { wch: 12 }, { wch: 12 }, { wch: 15 }
  ];
  XLSX.utils.book_append_sheet(workbook, sheet2, '按科室统计');

  // ========== Sheet3: 按 DRG 分组 ==========
  const drgStats = {};

  alerts.forEach(a => {
    // 从患者信息中获取DRG分组
    const patient = patientMap.get(a.patientId) || {};
    const drgCode = patient.drgCode || a.drgCode || 'DRG001';
    const drgName = patient.drgName || a.drgName || '未知分组';

    if (!drgStats[drgCode]) {
      drgStats[drgCode] = {
        name: drgName,
        patients: new Set(),
        totalFee: 0,
        caseCount: 0,
        fees: [],
        standardFee: patient.standardFee || 5000
      };
    }

    drgStats[drgCode].patients.add(a.patientId);
    drgStats[drgCode].totalFee += a.totalFee || 0;
    drgStats[drgCode].caseCount++;
    if (a.totalFee) {
      drgStats[drgCode].fees.push(a.totalFee);
    }
  });

  const sheet3Data = [
    ['DRG编码', 'DRG名称', '病例数', '患者数', '总费用', '平均费用', '费用标准差', '标准费用', '费用超标率']
  ];

  Object.entries(drgStats).forEach(([code, stats]) => {
    const avgFee = stats.fees.length > 0
      ? stats.totalFee / stats.fees.length
      : 0;
    const stdDev = calculateStdDev(stats.fees, avgFee);
    const overRate = stats.standardFee > 0
      ? `${((avgFee / stats.standardFee) * 100).toFixed(1)}%`
      : '0%';

    sheet3Data.push([
      code,
      stats.name,
      stats.caseCount,
      stats.patients.size,
      stats.totalFee.toFixed(2),
      avgFee.toFixed(2),
      stdDev.toFixed(2),
      stats.standardFee,
      overRate
    ]);
  });

  // 按病例数降序排序
  sheet3Data.slice(1).sort((a, b) => b[2] - a[2]);

  const sheet3 = XLSX.utils.aoa_to_sheet(sheet3Data);
  sheet3['!cols'] = [
    { wch: 12 }, { wch: 20 }, { wch: 10 }, { wch: 10 },
    { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 10 }, { wch: 12 }
  ];
  XLSX.utils.book_append_sheet(workbook, sheet3, '按DRG分组');

  // 确保目录存在
  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  // 写入文件
  XLSX.writeFile(workbook, outputPath);

  return alerts.length;
}

/**
 * 获取风险等级中文文本
 * @param {string} level - 风险等级
 * @returns {string} 中文文本
 */
function getRiskLevelText(level) {
  const map = {
    'safe': '安全',
    'attention': '关注',
    'warning': '预警',
    'critical': '危重'
  };
  return map[level] || level;
}

module.exports = {
  exportReportExcel,
  getRiskLevelText
};