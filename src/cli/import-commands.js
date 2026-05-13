/**
 * 数据导入命令
 * 支持从 JSON/CSV 文件导入患者档案、医嘱记录
 */

const fs = require('fs');
const path = require('path');
const chalk = require('chalk');
const { feeAccumulator } = require('../services/fee-accumulator');
const { patientManager } = require('../services/patient-manager');
const { alertPush } = require('../services/alert-push');

/**
 * 导入 JSON 格式数据
 * @param {string} filePath - 文件路径
 */
async function importJSON(filePath) {
  console.log(chalk.blue(`开始导入 JSON 文件: ${filePath}`));

  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    const data = JSON.parse(content);

    if (!Array.isArray(data)) {
      throw new Error('JSON 数据必须是数组格式');
    }

    // 检测数据类型
    const firstItem = data[0];
    if (firstItem.drgCode || firstItem.department) {
      return await importPatients(data);
    } else if (firstItem.orderName || firstItem.fee) {
      return await importOrders(data);
    } else {
      throw new Error('无法识别数据类型，请检查文件格式');
    }
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new Error(`文件不存在: ${filePath}`);
    }
    throw error;
  }
}

/**
 * 导入患者数据
 * @param {Array} patients - 患者数据数组
 */
async function importPatients(patients) {
  let successCount = 0;
  let failCount = 0;
  const errors = [];

  for (const patient of patients) {
    try {
      // 验证必填字段
      if (!patient.id || !patient.name) {
        errors.push(`患者 ${JSON.stringify(patient)} 缺少必填字段 (id/name)`);
        failCount++;
        continue;
      }

      // 创建患者会话
      patientManager.createPatient(patient.id, {
        name: patient.name,
        gender: patient.gender || '未知',
        age: patient.age || 0,
        department: patient.department || '未知科室',
        admissionDate: patient.admissionDate || new Date().toISOString(),
        drgCode: patient.drgCode || null,
        drgName: patient.drgName || '',
        attendingDoctor: patient.attendingDoctor || '未知医生',
        insuranceType: patient.insuranceType || '未知'
      });

      successCount++;
    } catch (error) {
      errors.push(`导入患者 ${patient.id} 失败: ${error.message}`);
      failCount++;
    }
  }

  return {
    success: successCount,
    fail: failCount,
    errors: errors.slice(0, 10) // 最多返回10条错误
  };
}

/**
 * 导入医嘱数据
 * @param {Array} orders - 医嘱数据数组
 */
async function importOrders(orders) {
  let successCount = 0;
  let failCount = 0;
  const errors = [];
  const patientIds = new Set();

  for (const order of orders) {
    try {
      // 验证必填字段
      if (!order.patientId || !order.orderName || order.fee === undefined) {
        errors.push(`医嘱 ${JSON.stringify(order)} 缺少必填字段 (patientId/orderName/fee)`);
        failCount++;
        continue;
      }

      // 添加医嘱
      const result = feeAccumulator.addOrder(order.patientId, {
        orderName: order.orderName,
        orderType: order.orderType || '其他',
        fee: parseFloat(order.fee),
        orderDate: order.orderDate || new Date().toISOString()
      });

      if (result) {
        patientIds.add(order.patientId);
        successCount++;
      } else {
        errors.push(`添加医嘱失败: 患者 ${order.patientId} 不存在`);
        failCount++;
      }
    } catch (error) {
      errors.push(`导入医嘱 ${order.orderName} 失败: ${error.message}`);
      failCount++;
    }
  }

  // 触发所有涉及患者的预警检查
  for (const patientId of patientIds) {
    try {
      const session = feeAccumulator.getSession(patientId);
      if (session) {
        alertPush.checkAndPush(patientId, session.riskLevel);
      }
    } catch (e) {
      // 忽略单个患者的预警检查错误
    }
  }

  return {
    success: successCount,
    fail: failCount,
    errors: errors.slice(0, 10)
  };
}

/**
 * 导入 CSV 格式数据
 * @param {string} filePath - 文件路径
 */
async function importCSV(filePath) {
  console.log(chalk.blue(`开始导入 CSV 文件: ${filePath}`));

  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.trim().split('\n');

    if (lines.length < 2) {
      throw new Error('CSV 文件至少需要包含表头和一行数据');
    }

    // 解析表头
    const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));

    // 检测数据类型（根据表头判断）
    const isPatientCSV = headers.includes('name') && headers.includes('department');
    const isOrderCSV = headers.includes('orderName') && headers.includes('fee');

    if (!isPatientCSV && !isOrderCSV) {
      throw new Error('无法识别 CSV 类型，请确保包含正确的表头');
    }

    const data = [];
    for (let i = 1; i < lines.length; i++) {
      const values = parseCSVLine(lines[i]);
      if (values.length !== headers.length) {
        continue; // 跳过格式不正确的行
      }

      const item = {};
      headers.forEach((header, index) => {
        item[header] = values[index];
      });
      data.push(item);
    }

    if (isPatientCSV) {
      return await importPatients(data);
    } else {
      return await importOrders(data);
    }
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new Error(`文件不存在: ${filePath}`);
    }
    throw error;
  }
}

/**
 * 解析 CSV 行（处理引号）
 * @param {string} line - CSV 行
 * @returns {Array} 解析后的值数组
 */
function parseCSVLine(line) {
  const values = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      values.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  values.push(current.trim());

  return values;
}

/**
 * 验证导入数据
 * @param {Array} data - 数据数组
 * @returns {Object} 验证结果
 */
function validateImportData(data) {
  if (!Array.isArray(data)) {
    return { valid: false, error: '数据必须是数组格式' };
  }

  if (data.length === 0) {
    return { valid: false, error: '数据数组不能为空' };
  }

  const firstItem = data[0];
  const keys = Object.keys(firstItem);

  // 判断数据类型
  if (firstItem.drgCode || firstItem.department) {
    // 患者数据验证
    const required = ['id', 'name'];
    const missing = required.filter(key => !keys.includes(key));
    if (missing.length > 0) {
      return { valid: false, error: `患者数据缺少必填字段: ${missing.join(', ')}` };
    }
    return { valid: true, type: 'patient', count: data.length };
  } else if (firstItem.orderName || firstItem.fee) {
    // 医嘱数据验证
    const required = ['patientId', 'orderName', 'fee'];
    const missing = required.filter(key => !keys.includes(key));
    if (missing.length > 0) {
      return { valid: false, error: `医嘱数据缺少必填字段: ${missing.join(', ')}` };
    }
    return { valid: true, type: 'order', count: data.length };
  }

  return { valid: false, error: '无法识别数据类型' };
}

/**
 * 显示导入结果
 * @param {Object} result - 导入结果
 */
function displayImportResult(result) {
  console.log(chalk.bold('\n导入完成:'));
  console.log(chalk.green(`  成功: ${result.success} 条`));

  if (result.fail > 0) {
    console.log(chalk.red(`  失败: ${result.fail} 条`));
  }

  if (result.errors && result.errors.length > 0) {
    console.log(chalk.yellow('\n错误详情 (前10条):'));
    result.errors.forEach(err => {
      console.log(chalk.yellow(`  - ${err}`));
    });
  }
}

module.exports = {
  importJSON,
  importCSV,
  validateImportData,
  displayImportResult
};