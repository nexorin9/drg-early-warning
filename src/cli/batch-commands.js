/**
 * CLI 批量测试命令
 * 医保结算事前风险预警系统 - 批量操作与压力测试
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

// 模拟数据配置
const ORDER_NAMES = [
  '血常规', '肝功能检查', '肾功能检查', '血脂分析', '血糖检测',
  '心电图', '动态心电图', '心脏彩超', '腹部B超', 'CT检查',
  'MRI检查', 'X线胸片', '输液', '西药费', '中药费',
  '护理费', '床位费', '手术费', '麻醉费', '检验费'
];

const DEPARTMENTS = ['消化内科', '心内科', '呼吸内科', '神经内科', '骨科', '泌尿外科', '普外科'];
const DOCTORS = ['张医生', '李医生', '王医生', '赵医生', '刘医生', '陈医生', '杨医生'];
const DIAGNOSES = [
  { code: 'K25', name: '胃溃疡' },
  { code: 'I50.0', name: '心力衰竭' },
  { code: 'J18.9', name: '肺炎' },
  { code: 'I63.0', name: '脑梗死' },
  { code: 'K76.0', name: '肝硬化' },
  { code: 'N18.9', name: '慢性肾病' },
  { code: 'E11.9', name: '2型糖尿病' },
  { code: 'I10', name: '高血压' }
];

/**
 * 生成随机费用
 * @param {number} min - 最小值
 * @param {number} max - 最大值
 * @returns {number} 随机费用
 */
function randomFee(min = 50, max = 2000) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * 批量创建患者
 * @param {number} count - 患者数量
 */
function batchCreatePatients(count) {
  const startTime = Date.now();
  console.log(c.blue(`\n开始批量创建 ${count} 个患者...`));

  const patients = [];
  for (let i = 0; i < count; i++) {
    const diag = DIAGNOSES[Math.floor(Math.random() * DIAGNOSES.length)];
    const patient = patientManager.createPatient({
      id: `P${Date.now()}${String(i).padStart(3, '0')}`,
      name: `测试患者${i + 1}`,
      department: DEPARTMENTS[Math.floor(Math.random() * DEPARTMENTS.length)],
      attendingDoctor: DOCTORS[Math.floor(Math.random() * DOCTORS.length)],
      mainDiagnosis: diag.name,
      diagnosisCodes: [diag.code],
      standardFee: 4000 + Math.floor(Math.random() * 4000)
    });
    patients.push(patient);
  }

  const duration = Date.now() - startTime;

  console.log(c.green(`\n✓ 批量创建完成!`));
  console.log(`  患者数量: ${c.cyan(count)}`);
  console.log(`  耗时: ${c.cyan(duration)}ms`);
  console.log(`  平均耗时: ${c.cyan((duration / count).toFixed(2))}ms/患者`);

  // 显示创建的患者列表（部分）
  if (count <= 20) {
    console.log(c.gray('\n创建的患者ID:'));
    patients.forEach(p => {
      console.log(`  ${p.id} - ${p.name} (${p.department}) - 标准费用: ¥${p.standardFee}`);
    });
  } else {
    console.log(c.gray('\n前5个患者ID:'));
    patients.slice(0, 5).forEach(p => {
      console.log(`  ${p.id} - ${p.name}`);
    });
    console.log(c.gray(`... 共 ${count} 个患者`));
  }

  return patients;
}

/**
 * 批量录入医嘱
 * @param {string} patientId - 患者ID
 * @param {number} count - 医嘱数量
 */
function batchAddOrders(patientId, count) {
  const patient = patientManager.getPatient(patientId);

  if (!patient) {
    console.log(c.red(`\n✗ 错误: 患者 ${patientId} 不存在`));
    return null;
  }

  const startTime = Date.now();
  console.log(c.blue(`\n开始为患者 ${patientId} 批量录入 ${count} 条医嘱...`));

  const orders = [];
  let totalFee = 0;

  for (let i = 0; i < count; i++) {
    const orderName = ORDER_NAMES[Math.floor(Math.random() * ORDER_NAMES.length)];
    const fee = randomFee();

    const result = feeAccumulator.addOrder(patientId, {
      orderName,
      fee,
      orderTime: new Date().toISOString()
    }, patient.standardFee);

    orders.push({ orderName, fee, result });
    totalFee += fee;
  }

  const duration = Date.now() - startTime;
  const session = feeAccumulator.getSession(patientId);

  // 风险颜色
  const riskColors = {
    'safe': c.green,
    'attention': c.yellow,
    'warning': c.orange,
    'critical': c.red
  };
  const colorFn = riskColors[session?.riskLevel] || c.white;

  console.log(c.green(`\n✓ 批量录入完成!`));
  console.log(`  患者 ID: ${c.cyan(patientId)}`);
  console.log(`  医嘱数量: ${c.cyan(count)}`);
  console.log(`  总费用: ${c.cyan('¥' + totalFee.toFixed(2))}`);
  console.log(`  当前累计: ${c.cyan('¥' + (session?.totalFee || 0).toFixed(2))}`);
  console.log(`  标准费用: ${c.cyan('¥' + (session?.standardFee || 0).toFixed(2))}`);
  console.log(`  风险档位: ${colorFn((session?.riskLevel || 'safe').toUpperCase())}`);
  console.log(`  耗时: ${c.cyan(duration)}ms`);
  console.log(`  平均耗时: ${c.cyan((duration / count).toFixed(2))}ms/医嘱`);

  // 显示医嘱记录（部分）
  if (count <= 10) {
    console.log(c.gray('\n录入的医嘱:'));
    orders.forEach((o, i) => {
      console.log(`  ${i + 1}. ${o.orderName} - ¥${o.fee.toFixed(2)}`);
    });
  } else {
    console.log(c.gray('\n前5条医嘱:'));
    orders.slice(0, 5).forEach((o, i) => {
      console.log(`  ${i + 1}. ${o.orderName} - ¥${o.fee.toFixed(2)}`);
    });
    console.log(c.gray(`... 共 ${count} 条医嘱`));
  }

  return {
    patientId,
    orderCount: count,
    totalFee,
    currentFee: session?.totalFee || 0,
    standardFee: session?.standardFee || 0,
    riskLevel: session?.riskLevel || 'safe',
    duration
  };
}

/**
 * 压力测试
 * @param {number} concurrent - 并发数
 * @param {number} total - 总请求数
 */
async function stressTest(concurrent, total) {
  console.log(c.blue(`\n========================================`));
  console.log(c.blue(`  压力测试`));
  console.log(c.blue(`========================================\n`));
  console.log(`  并发数: ${c.cyan(concurrent)}`);
  console.log(`  总请求: ${c.cyan(total)}`);
  console.log(`  预计批次: ${c.cyan(Math.ceil(total / concurrent))}\n`);

  const startTime = Date.now();
  let successCount = 0;
  let errorCount = 0;
  const responseTimes = [];
  const errors = [];

  // 初始化测试患者
  const testPatients = [];
  const patientCount = Math.min(concurrent, 10);
  console.log(c.gray(`初始化 ${patientCount} 个测试患者...`));

  for (let i = 0; i < patientCount; i++) {
    const diag = DIAGNOSES[Math.floor(Math.random() * DIAGNOSES.length)];
    const patient = patientManager.createPatient({
      id: `STRESS_P${i}`,
      name: `压力测试患者${i}`,
      department: DEPARTMENTS[0],
      attendingDoctor: DOCTORS[0],
      mainDiagnosis: diag.name,
      diagnosisCodes: [diag.code],
      standardFee: 5000
    });
    testPatients.push(patient);
  }
  console.log(c.green(`✓ 测试患者初始化完成\n`));

  // 执行压力测试
  const batchCount = Math.ceil(total / concurrent);
  let processedCount = 0;

  console.log(c.blue(`开始压力测试...\n`));

  for (let batch = 0; batch < batchCount; batch++) {
    const batchStartTime = Date.now();
    const batchPromises = [];

    const currentBatchSize = Math.min(concurrent, total - processedCount);

    for (let i = 0; i < currentBatchSize; i++) {
      const patient = testPatients[i % testPatients.length];
      const orderName = ORDER_NAMES[Math.floor(Math.random() * ORDER_NAMES.length)];
      const fee = randomFee();

      const promise = new Promise((resolve) => {
        const reqStartTime = Date.now();

        try {
          feeAccumulator.addOrder(patient.id, {
            orderName,
            fee,
            orderTime: new Date().toISOString()
          }, patient.standardFee);

          const reqDuration = Date.now() - reqStartTime;
          responseTimes.push(reqDuration);
          successCount++;
          resolve({ success: true, duration: reqDuration });
        } catch (error) {
          errorCount++;
          errors.push({ error: error.message, patientId: patient.id });
          resolve({ success: false, error: error.message });
        }
      });

      batchPromises.push(promise);
    }

    await Promise.all(batchPromises);
    processedCount += currentBatchSize;

    const batchDuration = Date.now() - batchStartTime;

    // 显示进度
    const progress = ((processedCount / total) * 100).toFixed(1);
    process.stdout.write(`\r  进度: ${c.cyan(progress)}% (${processedCount}/${total}) - 批次${batch + 1}耗时: ${batchDuration}ms`);
  }

  console.log(c.green(`\n\n✓ 压力测试完成!`));

  const totalDuration = Date.now() - startTime;

  // 统计结果
  const avgResponseTime = responseTimes.length > 0
    ? (responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length).toFixed(2)
    : 0;
  const minResponseTime = responseTimes.length > 0 ? Math.min(...responseTimes) : 0;
  const maxResponseTime = responseTimes.length > 0 ? Math.max(...responseTimes) : 0;

  console.log(c.gray('\n========================================'));
  console.log(c.gray(`  测试报告`));
  console.log(c.gray('========================================\n'));

  console.log(`${c.blue('总请求数:')} ${c.cyan(total)}`);
  console.log(`${c.green('成功数:')} ${c.green(successCount)}`);
  console.log(`${c.red('失败数:')} ${c.red(errorCount)}`);
  console.log(`${c.blue('总耗时:')} ${c.cyan(totalDuration)}ms`);
  console.log(`${c.blue('平均响应时间:')} ${c.cyan(avgResponseTime)}ms`);
  console.log(`${c.blue('最快响应:')} ${c.cyan(minResponseTime)}ms`);
  console.log(`${c.blue('最慢响应:')} ${c.cyan(maxResponseTime)}ms`);
  console.log(`${c.blue('QPS:')} ${c.cyan((successCount / (totalDuration / 1000)).toFixed(2))}`);

  // 当前系统状态
  const stats = feeAccumulator.getRiskStats();
  console.log(c.gray('\n系统状态:'));
  console.log(`  ${c.green('安全:')} ${stats.safe} 人`);
  console.log(`  ${c.yellow('注意:')} ${stats.attention} 人`);
  console.log(`  ${c.orange('警告:')} ${stats.warning} 人`);
  console.log(`  ${c.red('危险:')} ${stats.critical} 人`);

  // 生成报告
  const report = {
    testInfo: {
      timestamp: new Date().toISOString(),
      concurrent,
      totalRequests: total,
      duration: totalDuration
    },
    results: {
      successCount,
      errorCount,
      successRate: ((successCount / total) * 100).toFixed(2) + '%',
      avgResponseTime: parseFloat(avgResponseTime),
      minResponseTime,
      maxResponseTime,
      qps: parseFloat((successCount / (totalDuration / 1000)).toFixed(2))
    },
    systemStatus: stats,
    errors: errors.slice(0, 10) // 最多保留10个错误
  };

  // 保存报告
  const reportPath = path.join(__dirname, '../../data/stress-test-report.json');
  const reportDir = path.dirname(reportPath);

  if (!fs.existsSync(reportDir)) {
    fs.mkdirSync(reportDir, { recursive: true });
  }

  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf-8');
  console.log(c.gray(`\n报告已保存: ${reportPath}`));

  console.log(c.gray('\n========================================\n'));

  return report;
}

/**
 * 注册批量命令到 commander
 * @param {Command} program - commander 实例
 */
function registerBatchCommands(program) {
  // 批量创建患者命令
  program
    .command('batch-create')
    .description('批量创建患者')
    .argument('<count>', '患者数量')
    .action((count) => {
      const num = parseInt(count, 10);
      if (isNaN(num) || num <= 0) {
        console.log(c.red(`\n✗ 错误: 患者数量必须是正整数`));
        return;
      }
      if (num > 1000) {
        console.log(c.yellow(`\n⚠ 警告: 批量创建 ${num} 个患者可能会占用较多内存`));
      }
      batchCreatePatients(num);
    });

  // 批量录入医嘱命令
  program
    .command('batch-add')
    .description('批量录入医嘱')
    .argument('<patientId>', '患者ID')
    .argument('<count>', '医嘱数量')
    .action((patientId, count) => {
      const num = parseInt(count, 10);
      if (isNaN(num) || num <= 0) {
        console.log(c.red(`\n✗ 错误: 医嘱数量必须是正整数`));
        return;
      }
      batchAddOrders(patientId, num);
    });

  // 压力测试命令
  program
    .command('stress-test')
    .description('API 压力测试')
    .argument('<concurrent>', '并发数')
    .argument('<total>', '总请求数')
    .action(async (concurrent, total) => {
      const conc = parseInt(concurrent, 10);
      const tot = parseInt(total, 10);

      if (isNaN(conc) || conc <= 0) {
        console.log(c.red(`\n✗ 错误: 并发数必须是正整数`));
        return;
      }
      if (isNaN(tot) || tot <= 0) {
        console.log(c.red(`\n✗ 错误: 总请求数必须是正整数`));
        return;
      }
      if (conc > tot) {
        console.log(c.yellow(`\n⚠ 警告: 并发数大于总请求数，将调整为总请求数等于并发数`));
      }

      await stressTest(conc, tot);
    });
}

module.exports = {
  registerBatchCommands,
  batchCreatePatients,
  batchAddOrders,
  stressTest
};