/**
 * DRG 分组对比分析服务
 * 展示同类 DRG 下不同科室/医生的费用分布，发现异常偏高的案例
 */

const { feeAccumulator } = require('./fee-accumulator');

/**
 * 计算某 DRG 分组按科室的费用对比数据
 * @param {string} drgCode - DRG 分组代码
 * @returns {Object} { categories, boxData } - 箱线图数据
 */
function compareDRGByDepartment(drgCode) {
  const sessions = feeAccumulator.getAllSessions();
  const deptDataMap = {};

  for (const session of sessions.values()) {
    // 获取该患者的 DRG 代码
    const patientDrgCode = session.drgCode || getPatientDrgCode(session.patientId);

    if (patientDrgCode !== drgCode) continue;

    const dept = session.department || '未知科室';
    if (!deptDataMap[dept]) {
      deptDataMap[dept] = [];
    }
    deptDataMap[dept].push(session.totalFee);
  }

  return formatBoxData(deptDataMap);
}

/**
 * 计算某 DRG 分组按医生的费用对比数据
 * @param {string} drgCode - DRG 分组代码
 * @returns {Object} { categories, boxData } - 箱线图数据
 */
function compareDRGByDoctor(drgCode) {
  const sessions = feeAccumulator.getAllSessions();
  const doctorDataMap = {};

  for (const session of sessions.values()) {
    const patientDrgCode = session.drgCode || getPatientDrgCode(session.patientId);

    if (patientDrgCode !== drgCode) continue;

    const doctor = session.attendingDoctor || '未知医生';
    if (!doctorDataMap[doctor]) {
      doctorDataMap[doctor] = [];
    }
    doctorDataMap[doctor].push(session.totalFee);
  }

  return formatBoxData(doctorDataMap);
}

/**
 * 获取所有可用的 DRG 分组列表
 * @returns {Array} DRG 代码列表
 */
function getAvailableDRGCodes() {
  const sessions = feeAccumulator.getAllSessions();
  const drgCodes = new Set();

  for (const session of sessions.values()) {
    const patientDrgCode = session.drgCode || getPatientDrgCode(session.patientId);
    if (patientDrgCode) {
      drgCodes.add(patientDrgCode);
    }
  }

  return Array.from(drgCodes);
}

/**
 * 获取 DRG 分组的统计信息
 * @param {string} drgCode - DRG 分组代码
 * @returns {Object} 统计信息
 */
function getDRGStats(drgCode) {
  const sessions = feeAccumulator.getAllSessions();
  const fees = [];

  for (const session of sessions.values()) {
    const patientDrgCode = session.drgCode || getPatientDrgCode(session.patientId);
    if (patientDrgCode === drgCode) {
      fees.push(session.totalFee);
    }
  }

  if (fees.length === 0) {
    return {
      count: 0,
      min: 0,
      max: 0,
      avg: 0,
      median: 0,
      stdDev: 0
    };
  }

  fees.sort((a, b) => a - b);
  const sum = fees.reduce((a, b) => a + b, 0);
  const avg = sum / fees.length;
  const median = fees.length % 2 === 0
    ? (fees[fees.length / 2 - 1] + fees[fees.length / 2]) / 2
    : fees[Math.floor(fees.length / 2)];

  const squaredDiffs = fees.map(f => Math.pow(f - avg, 2));
  const avgSquaredDiff = squaredDiffs.reduce((a, b) => a + b, 0) / fees.length;
  const stdDev = Math.sqrt(avgSquaredDiff);

  return {
    count: fees.length,
    min: fees[0],
    max: fees[fees.length - 1],
    avg: Math.round(avg * 100) / 100,
    median,
    stdDev: Math.round(stdDev * 100) / 100
  };
}

/**
 * 格式化箱线图数据
 * @param {Object} dataMap - { categoryName: [fee1, fee2, ...] }
 * @returns {Object} { categories, boxData }
 */
function formatBoxData(dataMap) {
  const categories = Object.keys(dataMap);
  const boxData = categories.map(cat => {
    const fees = dataMap[cat].sort((a, b) => a - b);
    return calculateBoxPlotValues(fees);
  });

  return { categories, boxData };
}

/**
 * 计算箱线图的五个关键值：min, Q1, median, Q3, max
 * @param {Array} sortedFees - 排序后的费用数组
 * @returns {Array} [min, Q1, median, Q3, max]
 */
function calculateBoxPlotValues(sortedFees) {
  if (sortedFees.length === 0) {
    return [0, 0, 0, 0, 0];
  }

  const n = sortedFees.length;
  const min = sortedFees[0];
  const max = sortedFees[n - 1];
  const median = n % 2 === 0
    ? (sortedFees[n / 2 - 1] + sortedFees[n / 2]) / 2
    : sortedFees[Math.floor(n / 2)];

  const q1Index = Math.floor(n / 4);
  const q3Index = Math.floor(3 * n / 4);
  const q1 = sortedFees[q1Index];
  const q3 = sortedFees[q3Index];

  return [min, q1, median, q3, max];
}

/**
 * 获取患者 DRG 代码（从会话中推断或从配置获取）
 * @param {string} patientId - 患者ID
 * @returns {string|null} DRG 代码
 */
function getPatientDrgCode(patientId) {
  // 优先从会话获取
  const session = feeAccumulator.getSession(patientId);
  if (session && session.drgCode) {
    return session.drgCode;
  }

  // 默认返回示例 DRG 代码用于演示
  return 'DRG-001';
}

module.exports = {
  compareDRGByDepartment,
  compareDRGByDoctor,
  getAvailableDRGCodes,
  getDRGStats,
  calculateBoxPlotValues
};
