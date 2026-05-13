/**
 * DRG 分组规则引擎
 * 实现诊断、手术操作到 DRG 分组的匹配逻辑
 * 基于国家医保局 DRG 分组规范 (CHS-DRG v1.0)
 */

const fs = require('fs');
const path = require('path');
const { DIPEngine, calculateDipScore, calculateDipFee } = require('./dip-engine');

// 标准费用表（简化版，实际应从数据库加载）
const STANDARD_FEES = {
  'FR1': 4500,  // 消化系统疾病
  'FR2': 5200,  // 肝胆系统疾病
  'FR3': 3800,  // 呼吸系统疾病
  'FR4': 6000,  // 心血管系统疾病
  'FR5': 4800,  // 神经系统疾病
  'FR6': 5500,  // 泌尿系统疾病
  'FR7': 4200,  // 骨科疾病
  'FR8': 7000   // 复杂手术
};

/**
 * 从规则文件加载 DRG 规则
 * @param {string} configPath - 规则配置文件路径
 * @returns {Array} DRG 规则数组
 */
function loadRules(configPath) {
  try {
    const data = fs.readFileSync(configPath, 'utf-8');
    return JSON.parse(data);
  } catch (err) {
    console.warn(`加载规则文件失败: ${configPath}, 使用内置默认规则`);
    return getDefaultRules();
  }
}

/**
 * 获取默认 DRG 规则
 */
function getDefaultRules() {
  return [
    {
      drgCode: 'FR1',
      drgName: '消化系统疾病',
      adrgList: ['D1', 'D2', 'D3'],
      weight: 0.8,
      feeRange: { min: 3000, max: 6000 },
      averageFee: 4500,
      stayDays: { min: 3, max: 14 },
      diagnosisCodes: ['K25', 'K26', 'K27', 'K29'],
      procedureCodes: ['31.1', '31.2', '45.41'],
      description: '消化系统常见疾病',
      mdc: 'MDC1',
      mdcName: '消化系统疾病'
    },
    {
      drgCode: 'FR2',
      drgName: '肝胆系统疾病',
      adrgList: ['H1', 'H2', 'H3'],
      weight: 1.2,
      feeRange: { min: 4000, max: 7000 },
      averageFee: 5200,
      stayDays: { min: 5, max: 21 },
      diagnosisCodes: ['K76.0', 'K80.0', 'K80.1', 'K81.0'],
      procedureCodes: ['51.22', '51.23', '51.24'],
      description: '肝胆系统疾病',
      mdc: 'MDC1',
      mdcName: '消化系统疾病'
    },
    {
      drgCode: 'FR3',
      drgName: '呼吸系统疾病',
      adrgList: ['R1', 'R2', 'R3'],
      weight: 0.9,
      feeRange: { min: 2500, max: 5000 },
      averageFee: 3800,
      stayDays: { min: 2, max: 12 },
      diagnosisCodes: ['J18.9', 'J20.9', 'J44.1'],
      procedureCodes: ['96.04', '93.99'],
      description: '呼吸系统常见疾病',
      mdc: 'MDC4',
      mdcName: '呼吸系统疾病'
    },
    {
      drgCode: 'FR4',
      drgName: '心血管系统疾病',
      adrgList: ['C1', 'C2', 'C3'],
      weight: 1.5,
      feeRange: { min: 5000, max: 8000 },
      averageFee: 6000,
      stayDays: { min: 5, max: 18 },
      diagnosisCodes: ['I25.1', 'I50.0', 'I21.0', 'I21.1'],
      procedureCodes: ['36.10', '36.11', '36.12'],
      description: '心血管系统疾病',
      mdc: 'MDC5',
      mdcName: '心血管系统疾病'
    },
    {
      drgCode: 'FR5',
      drgName: '神经系统疾病',
      adrgList: ['N1', 'N2', 'N3'],
      weight: 1.1,
      feeRange: { min: 4000, max: 6500 },
      averageFee: 4800,
      stayDays: { min: 4, max: 16 },
      diagnosisCodes: ['I63.0', 'I63.1', 'I64.0', 'G40.0'],
      procedureCodes: ['38.01', '38.02', '01.24'],
      description: '神经系统疾病',
      mdc: 'MDC1',
      mdcName: '神经系统疾病'
    }
  ];
}

/**
 * 根据诊断和手术编码匹配 DRG 分组
 * @param {Array} diagnoses - 诊断编码数组（包含主诊断和次诊断）
 * @param {Array} procedures - 手术操作编码数组
 * @param {Array} rules - DRG 规则数组
 * @param {string} mode - 模式：'DRG' 或 'DIP'
 * @param {Object} dipEngine - DIP 引擎实例（当 mode='DIP' 时使用）
 * @returns {Object} 匹配结果
 */
function matchDRG(diagnoses, procedures, rules, mode = 'DRG', dipEngine = null) {
  // DIP 模式
  if (mode === 'DIP') {
    if (dipEngine) {
      return dipEngine.calculate(diagnoses, procedures);
    }
    // 使用独立 DIP 计算
    const dipResult = calculateDipScore(diagnoses, procedures, rules);
    dipResult.standardFee = dipResult.score * 10; // 简化计算
    return dipResult;
  }

  // DRG 模式（默认）
  if (!diagnoses || diagnoses.length === 0) {
    return {
      drgCode: '',
      drgName: '',
      weight: 0,
      standardFee: 0,
      matched: false,
      matchType: 'none'
    };
  }

  const mainDiagnosis = diagnoses[0]; // 主诊断

  // 遍历规则找到匹配的 DRG
  for (const rule of rules) {
    // 检查诊断编码是否匹配
    if (rule.diagnosisCodes.includes(mainDiagnosis.code)) {
      // 如果有手术操作，检查是否匹配
      if (procedures && procedures.length > 0) {
        const matchedProcedure = procedures.find(p =>
          rule.procedureCodes.includes(p.code)
        );
        if (matchedProcedure) {
          return {
            drgCode: rule.drgCode,
            drgName: rule.drgName,
            weight: rule.weight,
            standardFee: STANDARD_FEES[rule.drgCode] || rule.averageFee,
            matched: true,
            matchType: 'diagnosis+procedure'
          };
        }
      }

      // 仅诊断匹配
      return {
        drgCode: rule.drgCode,
        drgName: rule.drgName,
        weight: rule.weight,
        standardFee: STANDARD_FEES[rule.drgCode] || rule.averageFee,
        matched: true,
        matchType: 'diagnosis_only'
      };
    }
  }

  // 未匹配到具体分组，归入默认分组
  return {
    drgCode: 'FR0',
    drgName: '未分类疾病',
    weight: 1.0,
    standardFee: 5000,
    matched: false,
    matchType: 'default'
  };
}

/**
 * 计算标准费用
 * @param {string} drgCode - DRG 编码
 * @returns {number} 标准费用
 */
function calculateStandardFee(drgCode) {
  return STANDARD_FEES[drgCode] || 5000;
}

/**
 * 计算医嘱总费用
 * @param {Array} orders - 医嘱数组
 * @returns {number} 总费用
 */
function calculateTotalFee(orders) {
  if (!orders || orders.length === 0) {
    return 0;
  }
  return orders.reduce((sum, order) => {
    return sum + (order.fee || order.amount || 0);
  }, 0);
}

/**
 * 规则配置文件加载器
 */
class RuleLoader {
  constructor() {
    this.rules = [];
    this.configPath = '';
    this.watchInterval = null;
  }

  /**
   * 加载规则
   * @param {string} configPath - 配置文件路径
   */
  load(configPath) {
    this.configPath = configPath;
    this.rules = loadRules(configPath);
    console.log(`[RuleLoader] 已加载 ${this.rules.length} 条 DRG 规则`);
  }

  /**
   * 热更新 - 监听文件变化
   * @param {Function} callback - 变化时的回调函数
   */
  watch(callback) {
    if (!this.configPath || !fs.existsSync(this.configPath)) {
      return;
    }

    let lastMtime = fs.statSync(this.configPath).mtime;

    this.watchInterval = setInterval(() => {
      try {
        const stat = fs.statSync(this.configPath);
        if (stat.mtime > lastMtime) {
          console.log('[RuleLoader] 检测到规则文件变化，正在重载...');
          this.load(this.configPath);
          lastMtime = stat.mtime;
          if (callback) callback(this.rules);
        }
      } catch (err) {
        // 忽略错误
      }
    }, 5000);
  }

  /**
   * 停止监听
   */
  unwatch() {
    if (this.watchInterval) {
      clearInterval(this.watchInterval);
      this.watchInterval = null;
    }
  }

  /**
   * 获取当前规则
   * @returns {Array} 规则数组
   */
  getRules() {
    return this.rules;
  }
}

module.exports = {
  matchDRG,
  calculateStandardFee,
  calculateTotalFee,
  RuleLoader,
  getDefaultRules,
  STANDARD_FEES,
  DIPEngine,
  calculateDipScore,
  calculateDipFee
};