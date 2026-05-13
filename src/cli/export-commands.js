/**
 * CLI 导出命令
 * 医保结算事前风险预警系统 - 预警报告导出
 */

const fs = require('fs');
const path = require('path');

// 颜色输出
const c = {
  blue: (text) => `\x1b[34m${text}\x1b[0m`,
  green: (text) => `\x1b[32m${text}\x1b[0m`,
  yellow: (text) => `\x1b[33m${text}\x1b[0m`,
  red: (text) => `\x1b[31m${text}\x1b[0m`,
  cyan: (text) => `\x1b[36m${text}\x1b[0m`,
  gray: (text) => `\x1b[90m${text}\x1b[0m`,
  orange: (text) => `\x1b[38;5;208m${text}\x1b[0m`,
  white: (text) => `${text}`
};

// 导入预警历史服务
const { alertHistory } = require('../services/alert-history');
// 导入 Excel 导出功能
const { exportReportExcel } = require('./excel-export');

/**
 * 导出预警报告为 CSV 格式
 * @param {string} outputPath - 输出文件路径
 * @param {Object} options - 导出选项
 */
function exportReportCSV(outputPath, options = {}) {
  // 初始化存储
  const dataDir = path.join(__dirname, '../../data');
  alertHistory.initStorage(dataDir);

  // 导出数据
  const csvContent = alertHistory.export('csv', options);

  // 确保目录存在
  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  // 写入文件
  fs.writeFileSync(outputPath, csvContent, 'utf-8');

  return csvContent.split('\n').length - 1; // 返回记录数（减去表头）
}

/**
 * 导出预警报告为 JSON 格式
 * @param {string} outputPath - 输出文件路径
 * @param {Object} options - 导出选项
 */
function exportReportJSON(outputPath, options = {}) {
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

  // 生成报告
  const report = {
    exportInfo: {
      timestamp: new Date().toISOString(),
      recordCount: alerts.length,
      dateRange: {
        from: options.from || '全部',
        to: options.to || '全部'
      }
    },
    summary: generateSummary(alerts),
    alerts: alerts
  };

  // 确保目录存在
  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  // 写入文件
  fs.writeFileSync(outputPath, JSON.stringify(report, null, 2), 'utf-8');

  return alerts.length;
}

/**
 * 生成预警统计摘要
 * @param {Array} alerts - 预警记录数组
 * @returns {Object} 统计摘要
 */
function generateSummary(alerts) {
  const summary = {
    total: alerts.length,
    byRiskLevel: {
      safe: 0,
      attention: 0,
      warning: 0,
      critical: 0
    },
    byPatient: {},
    unreadCount: 0,
    todayCount: 0
  };

  const today = new Date().toISOString().split('T')[0];

  for (const alert of alerts) {
    // 按风险等级统计
    if (alert.riskLevel) {
      summary.byRiskLevel[alert.riskLevel] = (summary.byRiskLevel[alert.riskLevel] || 0) + 1;
    }

    // 按患者统计
    if (alert.patientId) {
      if (!summary.byPatient[alert.patientId]) {
        summary.byPatient[alert.patientId] = {
          count: 0,
          patientName: alert.patientName,
          latestRiskLevel: null,
          latestFee: 0
        };
      }
      summary.byPatient[alert.patientId].count++;
      // 更新最新风险级别（按时间排序，所以最后一个就是最新的）
      summary.byPatient[alert.patientId].latestRiskLevel = alert.riskLevel;
      summary.byPatient[alert.patientId].latestFee = alert.totalFee;
    }

    // 统计未读
    if (!alert.read) {
      summary.unreadCount++;
    }

    // 统计今日
    if (alert.createdAt && alert.createdAt.startsWith(today)) {
      summary.todayCount++;
    }
  }

  return summary;
}

/**
 * 显示导出成功信息
 * @param {string} format - 格式
 * @param {string} outputPath - 输出路径
 * @param {number} recordCount - 记录数
 */
function showExportSuccess(format, outputPath, recordCount) {
  console.log(c.green('\n✓ 导出成功!'));
  console.log(`  格式: ${c.cyan(format.toUpperCase())}`);
  console.log(`  路径: ${c.cyan(outputPath)}`);
  console.log(`  记录数: ${c.cyan(recordCount)}`);
}

/**
 * 解析日期范围参数
 * @param {string} fromStr - 起始日期字符串
 * @param {string} toStr - 结束日期字符串
 * @returns {Object} 日期范围选项
 */
function parseDateRange(fromStr, toStr) {
  const options = {};

  if (fromStr) {
    // 验证日期格式
    const fromDate = new Date(fromStr);
    if (isNaN(fromDate.getTime())) {
      console.log(c.red(`✗ 错误: 起始日期格式无效: ${fromStr}`));
      console.log(c.gray('  正确格式: YYYY-MM-DD 或 ISO 8601'));
      return null;
    }
    options.from = fromDate.toISOString();
  }

  if (toStr) {
    // 验证日期格式
    const toDate = new Date(toStr);
    // 将结束日期设置为当天的 23:59:59
    toDate.setHours(23, 59, 59, 999);
    if (isNaN(toDate.getTime())) {
      console.log(c.red(`✗ 错误: 结束日期格式无效: ${toStr}`));
      console.log(c.gray('  正确格式: YYYY-MM-DD 或 ISO 8601'));
      return null;
    }
    options.to = toDate.toISOString();
  }

  return options;
}

/**
 * 注册导出命令到 commander
 * @param {Command} program - commander 实例
 */
function registerExportCommands(program) {
  // 导出报告命令
  program
    .command('export-report')
    .description('导出预警报告到 CSV 或 JSON 文件')
    .argument('<outputPath>', '输出文件路径')
    .option('--format <format>', '输出格式 (csv/json/xlsx)', 'csv')
    .option('--from <date>', '起始日期 (YYYY-MM-DD)')
    .option('--to <date>', '结束日期 (YYYY-MM-DD)')
    .action((outputPath, options) => {
      const format = options.format?.toLowerCase() || 'csv';

      if (!['csv', 'json', 'xlsx'].includes(format)) {
        console.log(c.red(`✗ 错误: 不支持的格式: ${format}`));
        console.log(c.gray('  支持的格式: csv, json, xlsx'));
        return;
      }

      // 解析日期范围
      const dateOptions = parseDateRange(options.from, options.to);
      if (dateOptions === null) {
        return;
      }

      try {
        let recordCount;

        if (format === 'csv') {
          recordCount = exportReportCSV(outputPath, dateOptions);
        } else if (format === 'json') {
          recordCount = exportReportJSON(outputPath, dateOptions);
        } else {
          recordCount = exportReportExcel(outputPath, dateOptions);
        }

        showExportSuccess(format, outputPath, recordCount);
      } catch (error) {
        console.log(c.red(`\n✗ 导出失败: ${error.message}`));
        if (error.code === 'ENOENT') {
          console.log(c.gray('  请检查输出目录是否存在'));
        }
      }
    });
}

module.exports = {
  registerExportCommands,
  exportReportCSV,
  exportReportJSON,
  exportReportExcel,
  generateSummary
};