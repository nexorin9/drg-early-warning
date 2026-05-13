/**
 * DIP 按病种分值付费规则引擎
 * 基于国家医保局 DIP 分值付费规范
 * 核心逻辑：分值 = 诊断组合分值 + 手术操作分值
 * 费用 = 分值 × 点值费率
 */

const fs = require('fs');
const path = require('path');

/**
 * 默认点值费率（元/分）
 */
const DEFAULT_POINT_VALUE = 10;

/**
 * 从配置文件加载 DIP 规则
 * @param {string} configPath - 配置文件路径
 * @returns {Array} DIP 规则数组
 */
function loadDIPRules(configPath) {
  try {
    if (fs.existsSync(configPath)) {
      const data = fs.readFileSync(configPath, 'utf-8');
      return JSON.parse(data);
    }
  } catch (err) {
    console.warn(`加载DIP规则文件失败: ${configPath}, 使用内置默认规则`);
  }
  return getDefaultDIPRules();
}

/**
 * 获取默认 DIP 规则
 */
function getDefaultDIPRules() {
  return [
    {
      dipCode: 'DIP001',
      dipName: '急性支气管炎',
      diagnosisCombinations: [
        { diagnosisCode: 'J20.9', procedures: [], baseScore: 100 }
      ],
      averageFee: 3000,
      feeRange: { min: 2000, max: 4500 }
    },
    {
      dipCode: 'DIP002',
      dipName: '社区获得性肺炎',
      diagnosisCombinations: [
        { diagnosisCode: 'J18.9', procedures: [], baseScore: 150 },
        { diagnosisCode: 'J18.9', procedures: ['96.04'], baseScore: 280 }
      ],
      averageFee: 5000,
      feeRange: { min: 3500, max: 8000 }
    },
    {
      dipCode: 'DIP003',
      dipName: '胃溃疡',
      diagnosisCombinations: [
        { diagnosisCode: 'K25.9', procedures: [], baseScore: 120 },
        { diagnosisCode: 'K25.9', procedures: ['31.1'], baseScore: 350 }
      ],
      averageFee: 6000,
      feeRange: { min: 4000, max: 10000 }
    },
    {
      dipCode: 'DIP004',
      dipName: '胆囊结石伴胆囊炎',
      diagnosisCombinations: [
        { diagnosisCode: 'K80.0', procedures: [], baseScore: 180 },
        { diagnosisCode: 'K80.0', procedures: ['51.22'], baseScore: 420 },
        { diagnosisCode: 'K80.0', procedures: ['51.23'], baseScore: 480 }
      ],
      averageFee: 8500,
      feeRange: { min: 6000, max: 15000 }
    },
    {
      dipCode: 'DIP005',
      dipName: '冠心病',
      diagnosisCombinations: [
        { diagnosisCode: 'I25.1', procedures: [], baseScore: 200 },
        { diagnosisCode: 'I25.1', procedures: ['36.10'], baseScore: 600 },
        { diagnosisCode: 'I21.0', procedures: ['36.10'], baseScore: 800 }
      ],
      averageFee: 12000,
      feeRange: { min: 8000, max: 25000 }
    }
  ];
}

/**
 * 根据诊断和手术编码计算 DIP 分值
 * @param {Array} diagnoses - 诊断编码数组（包含主诊断和次诊断）
 * @param {Array} procedures - 手术操作编码数组
 * @param {Array} dipRules - DIP 规则数组
 * @returns {Object} DIP 计算结果
 */
function calculateDipScore(diagnoses, procedures, dipRules) {
  if (!diagnoses || diagnoses.length === 0) {
    return {
      dipCode: '',
      dipName: '',
      score: 0,
      pointValue: DEFAULT_POINT_VALUE,
      calculatedFee: 0,
      matched: false,
      matchType: 'none'
    };
  }

  const mainDiagnosis = diagnoses[0];
  const procedureCodes = procedures ? procedures.map(p => p.code || p) : [];

  let bestMatch = null;
  let highestScore = 0;

  // 遍历所有 DIP 规则找最佳匹配
  for (const rule of dipRules) {
    for (const combo of rule.diagnosisCombinations) {
      // 检查诊断编码是否匹配
      if (combo.diagnosisCode === mainDiagnosis.code || combo.diagnosisCode === mainDiagnosis) {
        // 诊断匹配，计算分值
        let comboScore = combo.baseScore || 0;

        // 如果有手术操作，检查是否匹配
        if (combo.procedures && combo.procedures.length > 0 && procedureCodes.length > 0) {
          // 找到匹配的手术操作
          const matchedProcedure = combo.procedures.find(pc =>
            procedureCodes.some(proc => proc.startsWith(pc.split('.')[0]))
          );
          if (matchedProcedure) {
            // 有手术操作加分（简化处理）
            comboScore = combo.baseScore;
          }
        }

        // 选择分值最高的组合
        if (comboScore > highestScore) {
          highestScore = comboScore;
          bestMatch = {
            dipCode: rule.dipCode,
            dipName: rule.dipName,
            score: comboScore,
            matched: true,
            matchType: combo.procedures && combo.procedures.length > 0 ? 'diagnosis+procedure' : 'diagnosis_only'
          };
        }
      }
    }
  }

  // 如果没有找到匹配，返回默认
  if (!bestMatch) {
    return {
      dipCode: 'DIP000',
      dipName: '未分类病种',
      score: 100,
      pointValue: DEFAULT_POINT_VALUE,
      calculatedFee: 100 * DEFAULT_POINT_VALUE,
      matched: false,
      matchType: 'default'
    };
  }

  return bestMatch;
}

/**
 * 根据 DIP 分值和点值计算费用
 * @param {number} score - DIP 分值
 * @param {number} pointValue - 点值费率（元/分）
 * @returns {number} 计算费用
 */
function calculateDipFee(score, pointValue) {
  const pv = pointValue || DEFAULT_POINT_VALUE;
  return Math.round(score * pv * 100) / 100;
}

/**
 * 获取标准 DIP 费用（用于风险评估）
 * @param {string} dipCode - DIP 编码
 * @param {Array} dipRules - DIP 规则数组
 * @returns {number} 标准费用
 */
function getStandardDIPFee(dipCode, dipRules) {
  const rule = dipRules.find(r => r.dipCode === dipCode);
  return rule ? rule.averageFee : 5000;
}

/**
 * DIP 规则引擎类
 */
class DIPEngine {
  constructor() {
    this.rules = [];
    this.configPath = '';
    this.pointValue = DEFAULT_POINT_VALUE;
    this.watchInterval = null;
  }

  /**
   * 加载 DIP 规则
   * @param {string} configPath - 配置文件路径
   * @param {number} pointValue - 点值费率
   */
  load(configPath, pointValue = DEFAULT_POINT_VALUE) {
    this.configPath = configPath;
    this.pointValue = pointValue;
    this.rules = loadDIPRules(configPath);
    console.log(`[DIPEngine] 已加载 ${this.rules.length} 条 DIP 规则, 点值费率: ${this.pointValue}元/分`);
  }

  /**
   * 计算 DIP 分值和费用
   * @param {Array} diagnoses - 诊断数组
   * @param {Array} procedures - 手术操作数组
   * @returns {Object} 计算结果
   */
  calculate(diagnoses, procedures) {
    const result = calculateDipScore(diagnoses, procedures, this.rules);
    result.pointValue = this.pointValue;
    result.calculatedFee = calculateDipFee(result.score, this.pointValue);
    result.standardFee = getStandardDIPFee(result.dipCode, this.rules);
    return result;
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
          console.log('[DIPEngine] 检测到 DIP 规则文件变化，正在重载...');
          this.load(this.configPath, this.pointValue);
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
  DIPEngine,
  calculateDipScore,
  calculateDipFee,
  getStandardDIPFee,
  loadDIPRules,
  getDefaultDIPRules,
  DEFAULT_POINT_VALUE
};