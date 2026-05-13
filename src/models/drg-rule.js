/**
 * DRG 分组规则数据模型
 * 基于国家医保局 DRG 分组规范 (CHS-DRG v1.0)
 */

const DRGRule = {
  drgCode: '',
  drgName: '',
  adrgList: [],
  weight: 0,
  feeRange: { min: 0, max: 0 },
  averageFee: 0,
  stayDays: { min: 0, max: 0 },
  diagnosisCodes: [],
  procedureCodes: [],
  description: '',
  mdc: '',
  mdcName: ''
};

const DRGMatchResult = {
  drgCode: '',
  drgName: '',
  weight: 0,
  standardFee: 0,
  matched: false,
  matchType: 'none'
};

/**
 * DIP 分值付费规则
 */
const DIPRule = {
  dipCode: '',
  dipName: '',
  diagnosisCombinations: [],
  score: 0,
  pointValue: 0,
  averageFee: 0,
  feeRange: { min: 0, max: 0 }
};

module.exports = { DRGRule, DRGMatchResult, DIPRule };