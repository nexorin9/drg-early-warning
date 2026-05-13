/**
 * 风险档位枚举
 * - safe: 安全 (<60% 标准费用)
 * - attention: 注意 (60-80% 标准费用)
 * - warning: 警告 (80-100% 标准费用)
 * - critical: 危险 (>100% 标准费用)
 */
const RiskLevel = {
  SAFE: 'safe',
  ATTENTION: 'attention',
  WARNING: 'warning',
  CRITICAL: 'critical'
};

/**
 * 风险档位配置（含颜色和阈值）
 */
const RiskLevelConfig = {
  level: '',
  label: '',
  color: '',
  bgColor: '',
  threshold: 0
};

/**
 * 风险趋势数据点
 */
const RiskTrend = {
  timestamp: '',
  totalFee: 0,
  standardFee: 0,
  riskLevel: '',
  orderCount: 0
};

/**
 * 风险档位常量配置
 */
const RISK_LEVEL_CONFIG = [
  { level: RiskLevel.SAFE, label: '安全', color: '#52c41a', bgColor: '#f6ffed', threshold: 0.6 },
  { level: RiskLevel.ATTENTION, label: '注意', color: '#faad14', bgColor: '#fffbe6', threshold: 0.8 },
  { level: RiskLevel.WARNING, label: '警告', color: '#fa8c16', bgColor: '#fff7e6', threshold: 1.0 },
  { level: RiskLevel.CRITICAL, label: '危险', color: '#f5222d', bgColor: '#fff1f0', threshold: Infinity }
];

module.exports = { RiskLevel, RiskLevelConfig, RiskTrend, RISK_LEVEL_CONFIG };