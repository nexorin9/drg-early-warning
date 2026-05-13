/**
 * 风险评分器单元测试
 */
const { RiskScorer } = require('../src/services/risk-scorer');
const { RiskLevel, RISK_LEVEL_CONFIG } = require('../src/models/risk-level');

describe('风险评分器测试', () => {
  let scorer;

  beforeEach(() => {
    scorer = new RiskScorer();
  });

  describe('calculateRiskLevel', () => {
    test('费用 < 60% 返回 SAFE', () => {
      expect(scorer.calculateRiskLevel(100, 5000)).toBe(RiskLevel.SAFE);
      expect(scorer.calculateRiskLevel(2999, 5000)).toBe(RiskLevel.SAFE);
    });

    test('费用 60-80% 返回 ATTENTION', () => {
      expect(scorer.calculateRiskLevel(3000, 5000)).toBe(RiskLevel.ATTENTION);
      expect(scorer.calculateRiskLevel(3999, 5000)).toBe(RiskLevel.ATTENTION);
    });

    test('费用 80-100% 返回 WARNING', () => {
      expect(scorer.calculateRiskLevel(4000, 5000)).toBe(RiskLevel.WARNING);
      expect(scorer.calculateRiskLevel(4999, 5000)).toBe(RiskLevel.WARNING);
    });

    test('费用 >= 100% 返回 CRITICAL', () => {
      expect(scorer.calculateRiskLevel(5000, 5000)).toBe(RiskLevel.CRITICAL);
      expect(scorer.calculateRiskLevel(6000, 5000)).toBe(RiskLevel.CRITICAL);
    });

    test('标准费用 <= 0 返回 SAFE', () => {
      expect(scorer.calculateRiskLevel(5000, 0)).toBe(RiskLevel.SAFE);
      expect(scorer.calculateRiskLevel(5000, -100)).toBe(RiskLevel.SAFE);
    });

    test('边界值 60% 临界点', () => {
      expect(scorer.calculateRiskLevel(3000, 5000)).toBe(RiskLevel.ATTENTION);
      expect(scorer.calculateRiskLevel(2999, 5000)).toBe(RiskLevel.SAFE);
    });

    test('边界值 80% 临界点', () => {
      expect(scorer.calculateRiskLevel(4000, 5000)).toBe(RiskLevel.WARNING);
      expect(scorer.calculateRiskLevel(3999, 5000)).toBe(RiskLevel.ATTENTION);
    });

    test('边界值 100% 临界点', () => {
      expect(scorer.calculateRiskLevel(5000, 5000)).toBe(RiskLevel.CRITICAL);
      expect(scorer.calculateRiskLevel(4999, 5000)).toBe(RiskLevel.WARNING);
    });
  });

  describe('getRiskLevelConfig', () => {
    test('获取 SAFE 配置', () => {
      const config = scorer.getRiskLevelConfig(RiskLevel.SAFE);
      expect(config.level).toBe(RiskLevel.SAFE);
      expect(config.label).toBe('安全');
      expect(config.color).toBe('#52c41a');
    });

    test('获取 ATTENTION 配置', () => {
      const config = scorer.getRiskLevelConfig(RiskLevel.ATTENTION);
      expect(config.level).toBe(RiskLevel.ATTENTION);
      expect(config.label).toBe('注意');
      expect(config.color).toBe('#faad14');
    });

    test('获取 WARNING 配置', () => {
      const config = scorer.getRiskLevelConfig(RiskLevel.WARNING);
      expect(config.level).toBe(RiskLevel.WARNING);
      expect(config.label).toBe('警告');
      expect(config.color).toBe('#fa8c16');
    });

    test('获取 CRITICAL 配置', () => {
      const config = scorer.getRiskLevelConfig(RiskLevel.CRITICAL);
      expect(config.level).toBe(RiskLevel.CRITICAL);
      expect(config.label).toBe('危险');
      expect(config.color).toBe('#f5222d');
    });

    test('未知档位返回 SAFE 配置', () => {
      const config = scorer.getRiskLevelConfig('UNKNOWN');
      expect(config.level).toBe(RiskLevel.SAFE);
    });
  });

  describe('calculateFeeRatio', () => {
    test('正常计算费用占比', () => {
      expect(scorer.calculateFeeRatio(2500, 5000)).toBe(50);
      expect(scorer.calculateFeeRatio(5000, 5000)).toBe(100);
    });

    test('超出 100% 计算', () => {
      expect(scorer.calculateFeeRatio(7500, 5000)).toBe(150);
    });

    test('标准费用为 0 返回 0', () => {
      expect(scorer.calculateFeeRatio(5000, 0)).toBe(0);
    });

    test('边界值精确计算', () => {
      expect(scorer.calculateFeeRatio(3000, 5000)).toBe(60);
      expect(scorer.calculateFeeRatio(4000, 5000)).toBe(80);
    });
  });

  describe('getRiskAdvice', () => {
    test('SAFE 建议包含安全提示', () => {
      const advice = scorer.getRiskAdvice(RiskLevel.SAFE, '消化系统疾病', {
        totalFee: 2000,
        standardFee: 5000
      });
      expect(advice.title).toBe('费用安全');
      expect(advice.content).toContain('消化系统疾病');
      expect(advice.action).toBeTruthy();
    });

    test('ATTENTION 建议包含注意提示', () => {
      const advice = scorer.getRiskAdvice(RiskLevel.ATTENTION, '心血管疾病', {
        totalFee: 3500,
        standardFee: 5000
      });
      expect(advice.title).toBe('注意监控');
      expect(advice.content).toContain('70'); // 3500/5000 = 70%
    });

    test('WARNING 建议包含预警提示', () => {
      const advice = scorer.getRiskAdvice(RiskLevel.WARNING, '神经系统疾病');
      expect(advice.title).toBe('预警提示');
      expect(advice.action).toContain('立即');
    });

    test('CRITICAL 建议包含超支警告', () => {
      const advice = scorer.getRiskAdvice(RiskLevel.CRITICAL, '骨科疾病');
      expect(advice.title).toBe('超支警告');
      expect(advice.action).toContain('必须立即');
    });

    test('默认 drgName 为当前病种', () => {
      const advice = scorer.getRiskAdvice(RiskLevel.SAFE);
      expect(advice.content).toContain('当前病种');
    });
  });

  describe('analyzeRiskTrend', () => {
    test('数据不足返回 stable', () => {
      const result = scorer.analyzeRiskTrend([{ totalFee: 100 }]);
      expect(result.trend).toBe('stable');
      expect(result.description).toBe('数据不足，无法判断趋势');
    });

    test('空数组返回 stable', () => {
      const result = scorer.analyzeRiskTrend([]);
      expect(result.trend).toBe('stable');
    });

    test('null 输入返回 stable', () => {
      const result = scorer.analyzeRiskTrend(null);
      expect(result.trend).toBe('stable');
    });

    test('稳定趋势检测', () => {
      // changeRate 需要在 -0.05 到 0.05 之间才算 stable
      // 50 / 5000 = 0.01，符合 stable
      const trend = [
        { totalFee: 1000, standardFee: 5000 },
        { totalFee: 1010, standardFee: 5000 },
        { totalFee: 1020, standardFee: 5000 },
        { totalFee: 1035, standardFee: 5000 },
        { totalFee: 1050, standardFee: 5000 }
      ];
      const result = scorer.analyzeRiskTrend(trend);
      expect(result.trend).toBe('stable');
      expect(result.firstFee).toBe(1000);
      expect(result.lastFee).toBe(1050);
    });

    test('快速上升趋势检测', () => {
      // changeRate > 0.15 算快速上升
      // (2400-1000)/5000 = 0.28 > 0.15
      const trend = [
        { totalFee: 1000, standardFee: 5000 },
        { totalFee: 1200, standardFee: 5000 },
        { totalFee: 1500, standardFee: 5000 },
        { totalFee: 1900, standardFee: 5000 },
        { totalFee: 2400, standardFee: 5000 }
      ];
      const result = scorer.analyzeRiskTrend(trend);
      expect(result.trend).toBe('increasing_rapid');
    });

    test('下降趋势检测', () => {
      // changeRate 需要在 -0.15 到 -0.05 之间才算 decreasing
      // (-300)/5000 = -0.06，符合 decreasing
      const trend = [
        { totalFee: 2000, standardFee: 5000 },
        { totalFee: 1920, standardFee: 5000 },
        { totalFee: 1850, standardFee: 5000 },
        { totalFee: 1760, standardFee: 5000 },
        { totalFee: 1700, standardFee: 5000 }
      ];
      const result = scorer.analyzeRiskTrend(trend);
      expect(result.trend).toBe('decreasing');
    });
  });

  describe('predictOverrun', () => {
    test('已超支返回 willOverrun: true', () => {
      const result = scorer.predictOverrun(
        [{ totalFee: 6000, standardFee: 5000 }],
        5000,
        RiskLevel.CRITICAL
      );
      expect(result.willOverrun).toBe(true);
      expect(result.message).toContain('已经超支');
    });

    test('数据不足返回 null', () => {
      const result = scorer.predictOverrun([], 5000, RiskLevel.SAFE);
      expect(result).toBeNull();
    });

    test('预测超支', () => {
      const trend = [
        { totalFee: 3000, standardFee: 5000 },
        { totalFee: 3200, standardFee: 5000 },
        { totalFee: 3450, standardFee: 5000 },
        { totalFee: 3700, standardFee: 5000 },
        { totalFee: 4000, standardFee: 5000 }
      ];
      const result = scorer.predictOverrun(trend, 5000, RiskLevel.WARNING);
      expect(result).not.toBeNull();
      expect(result.remainingBudget).toBe(1000);
      expect(result.avgIncreasePerOrder).toBe(250);
    });

    test('费用增长放缓不超支', () => {
      const trend = [
        { totalFee: 4000, standardFee: 5000 },
        { totalFee: 4050, standardFee: 5000 },
        { totalFee: 4080, standardFee: 5000 },
        { totalFee: 4100, standardFee: 5000 },
        { totalFee: 4110, standardFee: 5000 }
      ];
      const result = scorer.predictOverrun(trend, 5000, RiskLevel.WARNING);
      expect(result.willOverrun).toBe(false);
    });
  });

  describe('shouldAlert', () => {
    test('档位升级应触发预警', () => {
      expect(scorer.shouldAlert(RiskLevel.ATTENTION, RiskLevel.SAFE)).toBe(true);
      expect(scorer.shouldAlert(RiskLevel.WARNING, RiskLevel.ATTENTION)).toBe(true);
      expect(scorer.shouldAlert(RiskLevel.CRITICAL, RiskLevel.WARNING)).toBe(true);
    });

    test('档位不变不触发预警', () => {
      expect(scorer.shouldAlert(RiskLevel.SAFE, RiskLevel.SAFE)).toBe(false);
      expect(scorer.shouldAlert(RiskLevel.ATTENTION, RiskLevel.ATTENTION)).toBe(false);
      expect(scorer.shouldAlert(RiskLevel.WARNING, RiskLevel.WARNING)).toBe(false);
      expect(scorer.shouldAlert(RiskLevel.CRITICAL, RiskLevel.CRITICAL)).toBe(false);
    });

    test('档位降级不触发预警', () => {
      expect(scorer.shouldAlert(RiskLevel.SAFE, RiskLevel.ATTENTION)).toBe(false);
      expect(scorer.shouldAlert(RiskLevel.ATTENTION, RiskLevel.WARNING)).toBe(false);
    });
  });

  describe('getAllLevelColors', () => {
    test('返回所有档位颜色配置', () => {
      const colors = scorer.getAllLevelColors();
      expect(colors.length).toBe(4);
      expect(colors[0].level).toBe(RiskLevel.SAFE);
      expect(colors[0]).toHaveProperty('color');
      expect(colors[0]).toHaveProperty('bgColor');
      expect(colors[0]).toHaveProperty('label');
    });
  });
});
