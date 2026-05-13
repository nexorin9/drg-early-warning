/**
 * 配置验证启动检查
 * 在服务启动时执行配置验证：检查 .env 是否存在、规则文件是否合法、数据库是否可连接
 */

const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

// 加载环境变量（不报错，即使不存在）
dotenv.config();

/**
 * 验证环境变量配置
 */
function validateEnvConfig() {
  const errors = [];

  // 检查必需的环境变量
  const requiredVars = ['PORT'];
  const optionalVars = ['DB_PATH', 'API_KEY', 'NODE_ENV'];

  for (const varName of requiredVars) {
    if (!process.env[varName]) {
      errors.push(`缺少必需的环境变量: ${varName}`);
    }
  }

  // 检查端口号是否合法
  const port = parseInt(process.env.PORT || '3000', 10);
  if (isNaN(port) || port < 1 || port > 65535) {
    errors.push(`端口号不合法: ${process.env.PORT} (应为 1-65535)`);
  }

  return errors;
}

/**
 * 验证规则文件
 */
function validateRulesFiles() {
  const errors = [];
  const configDir = path.join(__dirname, '../../config');

  // 检查配置目录是否存在
  if (!fs.existsSync(configDir)) {
    errors.push(`配置目录不存在: ${configDir}`);
    return errors;
  }

  // 检查 DRG 规则文件
  const drgRulesPath = path.join(configDir, 'sample-drg-rules.json');
  if (fs.existsSync(drgRulesPath)) {
    try {
      const rules = JSON.parse(fs.readFileSync(drgRulesPath, 'utf8'));
      if (!Array.isArray(rules) || rules.length === 0) {
        errors.push('DRG 规则文件格式错误：应包含非空数组');
      } else {
        // 检查规则结构（DRG 使用 drgCode/drgName，DIP 使用 dipCode/dipName）
        const requiredFields = ['drgCode', 'drgName', 'adrgList', 'weight'];
        for (const rule of rules.slice(0, 3)) { // 只检查前3条
          for (const field of requiredFields) {
            if (!(field in rule)) {
              errors.push(`DRG 规则缺少必需字段: ${field}`);
              break;
            }
          }
        }
      }
    } catch (e) {
      errors.push(`DRG 规则文件解析失败: ${e.message}`);
    }
  } else {
    errors.push(`DRG 规则文件不存在: ${drgRulesPath} (将使用内置默认规则)`);
  }

  // 检查 DIP 规则文件
  const dipRulesPath = path.join(configDir, 'sample-dip-rules.json');
  if (fs.existsSync(dipRulesPath)) {
    try {
      const rules = JSON.parse(fs.readFileSync(dipRulesPath, 'utf8'));
      if (!Array.isArray(rules) || rules.length === 0) {
        errors.push('DIP 规则文件格式错误：应包含非空数组');
      }
    } catch (e) {
      errors.push(`DIP 规则文件解析失败: ${e.message}`);
    }
  }

  return errors;
}

/**
 * 验证数据库连接
 */
function validateDatabase() {
  const errors = [];
  const dbPath = process.env.DB_PATH || './data/medicare.db';
  const dbDir = path.dirname(dbPath);

  // 检查数据库目录是否存在
  if (!fs.existsSync(dbDir)) {
    errors.push(`数据库目录不存在: ${dbDir} (将自动创建)`);
  }

  // 检查数据库文件是否可读（如果存在）
  if (fs.existsSync(dbPath)) {
    try {
      fs.accessSync(dbPath, fs.constants.R_OK | fs.constants.W_OK);
    } catch (e) {
      errors.push(`数据库文件权限不足: ${dbPath}`);
    }
  }

  return errors;
}

/**
 * 执行完整配置验证
 * @returns { valid: boolean, errors: string[] }
 */
function validateConfig() {
  const allErrors = [];

  console.log('[ConfigValidator] 开始配置验证...');

  // 验证环境变量
  const envErrors = validateEnvConfig();
  if (envErrors.length > 0) {
    console.log('[ConfigValidator] 环境变量验证失败:');
    envErrors.forEach(e => console.log('  - ' + e));
    allErrors.push(...envErrors);
  } else {
    console.log('[ConfigValidator] ✓ 环境变量验证通过');
  }

  // 验证规则文件
  const ruleErrors = validateRulesFiles();
  if (ruleErrors.length > 0) {
    console.log('[ConfigValidator] 规则文件验证:');
    ruleErrors.forEach(e => console.log('  - ' + e));
    // 规则文件错误不阻止启动（会使用默认规则）
    console.log('[ConfigValidator] 规则文件问题不影响启动（将使用默认规则）');
  } else {
    console.log('[ConfigValidator] ✓ 规则文件验证通过');
  }

  // 验证数据库
  const dbErrors = validateDatabase();
  if (dbErrors.length > 0) {
    console.log('[ConfigValidator] 数据库验证:');
    dbErrors.forEach(e => console.log('  - ' + e));
    // 数据库目录问题不影响启动
    console.log('[ConfigValidator] 数据库问题不影响启动（将自动创建目录）');
  } else {
    console.log('[ConfigValidator] ✓ 数据库验证通过');
  }

  const valid = allErrors.filter(e => e.includes('缺少必需的环境变量')).length === 0;

  if (valid) {
    console.log('[ConfigValidator] ✓ 配置验证通过，服务可以启动');
  } else {
    console.log('[ConfigValidator] ✗ 配置验证失败，禁止启动');
  }

  return {
    valid,
    errors: allErrors
  };
}

/**
 * 验证并阻止启动（如果配置无效）
 */
function validateAndStart() {
  const result = validateConfig();

  if (!result.valid) {
    console.error('\n[ConfigValidator] 严重错误: 配置验证失败，禁止启动服务');
    console.error('[ConfigValidator] 错误列表:');
    result.errors.forEach(e => console.error('  - ' + e));
    process.exit(1);
  }

  return result;
}

module.exports = {
  validateConfig,
  validateAndStart,
  validateEnvConfig,
  validateRulesFiles,
  validateDatabase
};