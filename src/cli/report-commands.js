/**
 * CLI 报告生成命令
 * 医保结算事前风险预警系统 - Markdown 格式患者费用报告生成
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

// 导入服务
const { patientManager } = require('../services/patient-manager');
const { feeAccumulator } = require('../services/fee-accumulator');
const { alertHistory } = require('../services/alert-history');
const { RISK_LEVEL_CONFIG } = require('../models/risk-level');

// 初始化 alertHistory 存储
const dataDir = path.join(__dirname, '../../data');
alertHistory.initStorage(dataDir);

/**
 * 生成 Markdown 格式的患者费用报告
 * @param {string} patientId - 患者ID
 * @returns {string} Markdown 格式报告
 */
function generateMarkdownReport(patientId) {
  const patient = patientManager.getPatientFullProfile(patientId);

  if (!patient) {
    throw new Error(`患者 ${patientId} 不存在`);
  }

  // 风险标签映射
  const riskLabels = {
    'safe': '安全',
    'attention': '注意',
    'warning': '警告',
    'critical': '危险'
  };

  // 风险颜色映射（用于 Markdown 中的 Emoji）
  const riskEmojis = {
    'safe': '🟢',
    'attention': '🟡',
    'warning': '🟠',
    'critical': '🔴'
  };

  const riskLevel = patient.riskLevel || 'safe';
  const feeRatio = patient.standardFee > 0 ? (patient.currentFee / patient.standardFee * 100).toFixed(1) : '0.0';

  // 构建 Markdown 报告
  let md = '';

  // 标题
  md += `# 医保费用预警报告\n\n`;
  md += `**患者 ID**: ${patient.id}\n`;
  md += `**生成时间**: ${new Date().toLocaleString('zh-CN')}\n\n`;
  md += `---\n\n`;

  // 1. 患者档案
  md += `## 1. 患者档案\n\n`;
  md += `| 字段 | 内容 |\n`;
  md += `|------|------|\n`;
  md += `| 患者 ID | ${patient.id} |\n`;
  md += `| 姓名 | ${patient.name || '-'} |\n`;
  md += `| 性别 | ${patient.gender === 'male' ? '男' : patient.gender === 'female' ? '女' : '-'} |\n`;
  md += `| 年龄 | ${patient.age || '-'} |\n`;
  md += `| 科室 | ${patient.department || '-'} |\n`;
  md += `| 主诊医生 | ${patient.attendingDoctor || '-'} |\n`;
  md += `| 主诊断 | ${patient.mainDiagnosis || '-'} |\n`;
  md += `| 入院日期 | ${patient.admissionDate || '-'} |\n`;
  md += `\n\n`;

  // 2. 费用概览
  md += `## 2. 费用概览\n\n`;
  md += `| 指标 | 数值 |\n`;
  md += `|------|------|\n`;
  md += `| 当前累计费用 | **¥${(patient.currentFee || 0).toFixed(2)}** |\n`;
  md += `| 标准费用 | ¥${(patient.standardFee || 0).toFixed(2)} |\n`;
  md += `| 费用占比 | ${feeRatio}% |\n`;
  md += `| 风险档位 | ${riskEmojis[riskLevel]} ${riskLabels[riskLevel]} (${riskLevel}) |\n`;
  md += `| 医嘱数量 | ${patient.orderCount || 0} |\n`;
  md += `\n\n`;

  // 3. 费用时间线
  md += `## 3. 费用时间线\n\n`;

  if (patient.orderHistory && patient.orderHistory.length > 0) {
    md += `| 序号 | 医嘱名称 | 费用 | 时间 |\n`;
    md += `|------|----------|------|------|\n`;
    patient.orderHistory.slice(-10).forEach((order, idx) => {
      const orderTime = new Date(order.orderTime).toLocaleString('zh-CN');
      md += `| ${idx + 1} | ${order.orderName || '-'} | ¥${(order.fee || 0).toFixed(2)} | ${orderTime} |\n`;
    });
  } else {
    md += `暂无医嘱记录。\n`;
  }
  md += `\n\n`;

  // 4. 风险变化趋势
  md += `## 4. 风险变化趋势\n\n`;

  if (patient.riskTrend && patient.riskTrend.length > 0) {
    md += `| 时间 | 累计费用 | 费用占比 | 风险档位 |\n`;
    md += `|------|----------|----------|----------|\n`;
    patient.riskTrend.slice(-10).forEach((trend) => {
      const time = new Date(trend.timestamp).toLocaleString('zh-CN');
      const ratio = trend.standardFee > 0 ? ((trend.totalFee / trend.standardFee) * 100).toFixed(1) : '0.0';
      md += `| ${time} | ¥${(trend.totalFee || 0).toFixed(2)} | ${ratio}% | ${riskEmojis[trend.riskLevel] || '⚪'} ${riskLabels[trend.riskLevel] || trend.riskLevel} |\n`;
    });
  } else {
    md += `暂无风险趋势数据。\n`;
  }
  md += `\n\n`;

  // 5. 预警记录
  md += `## 5. 预警记录\n\n`;

  const alerts = alertHistory.getAlertsByPatient(patientId, false);
  if (alerts && alerts.length > 0) {
    md += `| 时间 | 风险档位 | 当前费用 | 建议 |\n`;
    md += `|------|----------|----------|------|\n`;
    alerts.slice(0, 10).forEach((alert) => {
      const time = new Date(alert.createdAt).toLocaleString('zh-CN');
      md += `| ${time} | ${riskEmojis[alert.riskLevel] || '⚪'} ${riskLabels[alert.riskLevel] || alert.riskLevel} | ¥${(alert.totalFee || 0).toFixed(2)} | ${alert.advice || '-'} |\n`;
    });
  } else {
    md += `暂无预警记录。\n`;
  }
  md += `\n\n`;

  // 6. 处理建议
  md += `## 6. 处理建议\n\n`;

  const advice = feeAccumulator.getRiskAdvice(riskLevel, patient.mainDiagnosis || '');
  md += `${riskEmojis[riskLevel]} **${riskLabels[riskLevel]}**\n\n`;
  md += `${advice}\n\n`;

  if (riskLevel === 'warning' || riskLevel === 'critical') {
    md += `### 建议措施\n\n`;
    if (riskLevel === 'warning') {
      md += `- 评估后续医嘱的必要性\n`;
      md += `- 与主诊医生沟通治疗方案\n`;
      md += `- 关注费用变化趋势\n`;
      md += `- 如需继续治疗，考虑与科室主任或医保办沟通\n`;
    } else {
      md += `- **立即**评估后续医嘱必要性\n`;
      md += `- 与主诊医生紧急沟通\n`;
      md += `- 联系科室主任或医保办寻求指导\n`;
      md += `- 记录费用超支原因\n`;
      md += `- 准备申诉材料（如需要）\n`;
    }
  }
  md += `\n\n`;

  // 页脚
  md += `---\n\n`;
  md += `*本报告由医保结算事前风险预警系统自动生成*\n`;
  md += `*生成时间: ${new Date().toISOString()}*\n`;

  return md;
}

/**
 * 保存报告到文件
 * @param {string} patientId - 患者ID
 * @param {string} outputPath - 输出文件路径
 * @returns {number} 报告字符数
 */
function saveReportToFile(patientId, outputPath) {
  const md = generateMarkdownReport(patientId);

  // 确保目录存在
  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  // 写入文件
  fs.writeFileSync(outputPath, md, 'utf-8');

  return md.length;
}

/**
 * 显示报告到控制台
 * @param {string} patientId - 患者ID
 */
function displayReport(patientId) {
  const md = generateMarkdownReport(patientId);
  console.log(md);
}

/**
 * 注册 report 命令到 commander
 * @param {Command} program - commander 实例
 */
function registerReportCommands(program) {
  program
    .command('report')
    .description('生成 Markdown 格式的患者费用报告')
    .argument('<patientId>', '患者ID')
    .option('-o, --output <path>', '输出文件路径（不指定则输出到控制台）')
    .action((patientId, options) => {
      try {
        if (options.output) {
          const size = saveReportToFile(patientId, options.output);
          console.log(c.green('\n✓ 报告生成成功!'));
          console.log(`  患者 ID: ${c.cyan(patientId)}`);
          console.log(`  输出路径: ${c.cyan(options.output)}`);
          console.log(`  文件大小: ${c.cyan(size + ' 字节')}`);
        } else {
          displayReport(patientId);
        }
      } catch (error) {
        console.log(c.red(`\n✗ 错误: ${error.message}`));
      }
    });
}

module.exports = {
  registerReportCommands,
  generateMarkdownReport,
  saveReportToFile,
  displayReport
};