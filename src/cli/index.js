/**
 * CLI 工具入口
 * 医保结算事前风险预警系统 - 命令行工具
 */

const { Command } = require('commander');
const path = require('path');
const fs = require('fs');

// 简单的颜色输出（兼容 CommonJS）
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
const { RuleLoader } = require('../engine/drg-engine');

// 初始化规则加载器
const ruleLoader = new RuleLoader();
const configPath = path.join(__dirname, '../../config/sample-drg-rules.json');
if (fs.existsSync(configPath)) {
  ruleLoader.load(configPath);
}

/**
 * 初始化模拟数据库
 */
function initDatabase() {
  console.log(c.blue('正在初始化模拟数据库...'));

  // 创建示例患者
  const patients = patientManager.initMockPatients(5);
  console.log(c.green(`✓ 已创建 ${patients.length} 个模拟患者`));

  // 为每个患者随机添加一些医嘱
  const orderNames = ['血常规', '肝功能检查', '心电图', 'CT检查', '输液', '西药费', '中药费', '护理费', '床位费', '手术费'];
  const departments = ['消化内科', '心内科', '呼吸内科'];

  patients.forEach((patient, index) => {
    const orderCount = Math.floor(Math.random() * 4) + 1;
    for (let i = 0; i < orderCount; i++) {
      const orderName = orderNames[Math.floor(Math.random() * orderNames.length)];
      const fee = Math.floor(Math.random() * 500) + 100;

      feeAccumulator.addOrder(patient.id, {
        orderName,
        fee,
        department: departments[index % departments.length],
        orderTime: new Date().toISOString()
      }, patient.standardFee);
    }
    console.log(c.gray(`  - ${patient.id} (${patient.name}): ${orderCount} 条医嘱`));
  });

  console.log(c.green('\n✓ 模拟数据库初始化完成!'));
  console.log(c.blue('使用 drg-cli list-patients 查看所有患者'));
}

/**
 * 添加医嘱
 * @param {string} patientId - 患者ID
 * @param {string} orderName - 医嘱名称
 * @param {string} fee - 费用
 */
function addOrder(patientId, orderName, fee) {
  const patient = patientManager.getPatient(patientId);

  if (!patient) {
    console.log(c.red(`✗ 错误: 患者 ${patientId} 不存在`));
    console.log(c.blue('使用 drg-cli list-patients 查看所有患者'));
    return;
  }

  const feeNum = parseFloat(fee);
  if (isNaN(feeNum) || feeNum <= 0) {
    console.log(c.red(`✗ 错误: 费用必须为正数`));
    return;
  }

  // 添加医嘱
  const result = feeAccumulator.addOrder(patientId, {
    orderName,
    fee: feeNum,
    orderTime: new Date().toISOString()
  }, patient.standardFee);

  // 获取风险档位颜色
  const riskColors = {
    'safe': c.green,
    'attention': c.yellow,
    'warning': c.orange,
    'critical': c.red
  };
  const colorFn = riskColors[result.riskLevel] || c.white;

  console.log(c.blue('\n医嘱录入成功!'));
  console.log(`患者 ID: ${patientId}`);
  console.log(`医嘱名称: ${orderName}`);
  console.log(`本次费用: ${c.cyan('¥' + feeNum.toFixed(2))}`);
  console.log(`累计费用: ${c.cyan('¥' + result.totalFee.toFixed(2))} / ${c.cyan('¥' + result.standardFee.toFixed(2))}`);
  console.log(`风险档位: ${colorFn(result.riskLevel.toUpperCase())}`);
  console.log(`\n建议: ${result.riskAdvice}`);
}

/**
 * 查询患者费用状态
 * @param {string} patientId - 患者ID
 */
function queryPatient(patientId) {
  const patient = patientManager.getPatientFullProfile(patientId);

  if (!patient) {
    console.log(c.red(`✗ 错误: 患者 ${patientId} 不存在`));
    console.log(c.blue('使用 drg-cli list-patients 查看所有患者'));
    return;
  }

  // 风险档位颜色
  const riskColors = {
    'safe': c.green,
    'attention': c.yellow,
    'warning': c.orange,
    'critical': c.red
  };
  const colorFn = riskColors[patient.riskLevel] || c.white;
  const riskLabels = {
    'safe': '安全',
    'attention': '注意',
    'warning': '警告',
    'critical': '危险'
  };

  console.log(c.blue('\n========================================'));
  console.log(c.blue(`  患者费用查询 - ${patient.name}`));
  console.log(c.blue('========================================\n'));

  console.log(c.gray('基本信息:'));
  console.log(`  患者 ID:    ${patient.id}`);
  console.log(`  科室:       ${patient.department}`);
  console.log(`  主诊医生:   ${patient.attendingDoctor}`);
  console.log(`  主诊断:     ${patient.mainDiagnosis}`);

  console.log(c.gray('\n费用信息:'));
  console.log(`  当前累计:   ${c.cyan('¥' + patient.currentFee.toFixed(2))}`);
  console.log(`  标准费用:   ${c.cyan('¥' + patient.standardFee.toFixed(2))}`);
  console.log(`  费用占比:   ${colorFn(((patient.currentFee / patient.standardFee) * 100).toFixed(1) + '%')}`);

  console.log(c.gray('\n风险状态:'));
  console.log(`  风险档位:   ${colorFn(riskLabels[patient.riskLevel] + ' (' + patient.riskLevel + ')')}`);
  console.log(`  医嘱数量:   ${patient.orderCount}`);

  if (patient.riskTrend && patient.riskTrend.length > 0) {
    console.log(c.gray('\n风险变化趋势:'));
    const lastTrend = patient.riskTrend.slice(-5);
    lastTrend.forEach((t, i) => {
      const trendColor = riskColors[t.riskLevel] || c.white;
      const time = new Date(t.timestamp).toLocaleTimeString();
      console.log(`  ${time}  ${trendColor(t.riskLevel.padEnd(10))}  ¥${t.totalFee.toFixed(2)}`);
    });
  }

  if (patient.orderHistory && patient.orderHistory.length > 0) {
    console.log(c.gray('\n医嘱记录:'));
    patient.orderHistory.slice(-5).forEach((order, i) => {
      const orderTime = new Date(order.orderTime).toLocaleString();
      console.log(`  ${i + 1}. ${order.orderName} - ¥${order.fee.toFixed(2)} (${orderTime})`);
    });
  }

  // 生成预警建议
  const advice = feeAccumulator.getRiskAdvice(patient.riskLevel, '');
  console.log(c.gray('\n处理建议:'));
  console.log(`  ${advice}`);

  console.log(c.blue('\n========================================\n'));
}

/**
 * 列出所有患者
 */
function listPatients() {
  const patients = patientManager.getAllPatients();

  if (patients.length === 0) {
    console.log(c.yellow('\n暂无患者数据'));
    console.log(c.blue('使用 drg-cli init 初始化模拟数据\n'));
    return;
  }

  // 风险档位颜色
  const riskColors = {
    'safe': c.green,
    'attention': c.yellow,
    'warning': c.orange,
    'critical': c.red
  };
  const riskLabels = {
    'safe': '安全',
    'attention': '注意',
    'warning': '警告',
    'critical': '危险'
  };

  console.log(c.blue('\n========================================'));
  console.log(c.blue(`  患者列表 (共 ${patients.length} 人)`));
  console.log(c.blue('========================================\n'));

  console.log(c.gray('ID         姓名    科室        医生      费用          风险'));
  console.log(c.gray('─────────────────────────────────────────────────────────────────'));

  patients.forEach(p => {
    const colorFn = riskColors[p.riskLevel] || c.white;
    const id = p.id.padEnd(10);
    const name = p.name.padEnd(6);
    const dept = (p.department || '').padEnd(10);
    const doctor = (p.attendingDoctor || '').padEnd(8);
    const fee = `¥${(p.totalFee || 0).toFixed(0).padStart(6)} / ¥${p.standardFee.toFixed(0).padStart(6)}`;
    const risk = riskLabels[p.riskLevel] || '未知';

    console.log(`${id} ${c.white(name)} ${c.gray(dept)} ${c.gray(doctor)} ${c.cyan(fee)}  ${colorFn(risk)}`);
  });

  console.log(c.gray('\n─────────────────────────────────────────────────────────────────\n'));

  // 风险统计
  const stats = feeAccumulator.getRiskStats();
  console.log(c.blue('风险分布统计:'));
  console.log(`  ${c.green('安全 (safe):')}     ${stats.safe} 人`);
  console.log(`  ${c.yellow('注意 (attention):')} ${stats.attention} 人`);
  console.log(`  ${c.orange('警告 (warning):')}   ${stats.warning} 人`);
  console.log(`  ${c.red('危险 (critical):')}  ${stats.critical} 人`);
  console.log();
}

// 创建命令行程序
const program = new Command();

program
  .name('drg-cli')
  .description('医保结算事前风险预警系统 - CLI 工具')
  .version('1.0.0');

// 初始化命令
program
  .command('init')
  .description('初始化模拟数据库')
  .action(() => {
    initDatabase();
  });

// 添加医嘱命令
program
  .command('add-order')
  .description('录入新医嘱')
  .argument('<patientId>', '患者ID')
  .argument('<orderName>', '医嘱名称')
  .argument('<fee>', '费用金额')
  .action((patientId, orderName, fee) => {
    addOrder(patientId, orderName, fee);
  });

// 查询患者命令
program
  .command('query')
  .description('查询患者费用状态')
  .argument('<patientId>', '患者ID')
  .action((patientId) => {
    queryPatient(patientId);
  });

// 列出患者命令
program
  .command('list-patients')
  .alias('list')
  .description('列出所有患者')
  .action(() => {
    listPatients();
  });

// 注册批量命令
const { registerBatchCommands } = require('./batch-commands');
registerBatchCommands(program);

// 注册导出命令
const { registerExportCommands } = require('./export-commands');
registerExportCommands(program);

// 注册报告命令
const { registerReportCommands } = require('./report-commands');
registerReportCommands(program);

// 解析命令行参数
program.parse();