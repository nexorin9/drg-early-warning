/**
 * 费用累加器单元测试
 */
const { FeeAccumulator } = require('../src/services/fee-accumulator');
const { RiskLevel } = require('../src/models/risk-level');

describe('费用累加器测试', () => {
  let accumulator;

  beforeEach(() => {
    accumulator = new FeeAccumulator();
  });

  describe('addOrder', () => {
    test('添加首条医嘱应创建新会话', () => {
      const result = accumulator.addOrder('P001', { orderName: '血常规', fee: 50 }, 5000);
      expect(result.addedFee).toBe(50);
      expect(result.totalFee).toBe(50);
      expect(result.riskLevel).toBe(RiskLevel.SAFE);
      expect(result.orderCount).toBe(1);
    });

    test('多次添加医嘱应累加费用', () => {
      accumulator.addOrder('P001', { orderName: '血常规', fee: 50 }, 5000);
      const result = accumulator.addOrder('P001', { orderName: 'CT检查', fee: 300 }, 5000);
      expect(result.totalFee).toBe(350);
      expect(result.orderCount).toBe(2);
    });

    test('不同患者费用独立计算', () => {
      accumulator.addOrder('P001', { fee: 100 }, 5000);
      accumulator.addOrder('P002', { fee: 200 }, 5000);
      expect(accumulator.getCurrentFee('P001')).toBe(100);
      expect(accumulator.getCurrentFee('P002')).toBe(200);
    });

    test('标准费用为 0 时返回 SAFE', () => {
      const result = accumulator.addOrder('P001', { fee: 100 }, 0);
      expect(result.riskLevel).toBe(RiskLevel.SAFE);
    });
  });

  describe('getCurrentFee', () => {
    test('不存在的患者返回 0', () => {
      expect(accumulator.getCurrentFee('NONEXISTENT')).toBe(0);
    });

    test('已存在的患者返回正确费用', () => {
      accumulator.addOrder('P001', { fee: 123.5 }, 5000);
      expect(accumulator.getCurrentFee('P001')).toBe(123.5);
    });
  });

  describe('resetPatient', () => {
    test('重置患者后费用归零', () => {
      accumulator.addOrder('P001', { fee: 100 }, 5000);
      accumulator.resetPatient('P001');
      expect(accumulator.getCurrentFee('P001')).toBe(0);
    });
  });

  describe('clearAll', () => {
    test('清空所有会话', () => {
      accumulator.addOrder('P001', { fee: 100 }, 5000);
      accumulator.addOrder('P002', { fee: 200 }, 5000);
      accumulator.clearAll();
      expect(accumulator.getCurrentFee('P001')).toBe(0);
      expect(accumulator.getCurrentFee('P002')).toBe(0);
    });
  });

  describe('getRiskLevel', () => {
    test('费用 < 60% 标准返回 SAFE', () => {
      expect(accumulator.getRiskLevel(100, 5000)).toBe(RiskLevel.SAFE);
      expect(accumulator.getRiskLevel(2999, 5000)).toBe(RiskLevel.SAFE);
    });

    test('费用 60-80% 标准返回 ATTENTION', () => {
      expect(accumulator.getRiskLevel(3000, 5000)).toBe(RiskLevel.ATTENTION);
      expect(accumulator.getRiskLevel(3999, 5000)).toBe(RiskLevel.ATTENTION);
    });

    test('费用 80-100% 标准返回 WARNING', () => {
      expect(accumulator.getRiskLevel(4000, 5000)).toBe(RiskLevel.WARNING);
      expect(accumulator.getRiskLevel(4999, 5000)).toBe(RiskLevel.WARNING);
    });

    test('费用 >= 100% 标准返回 CRITICAL', () => {
      expect(accumulator.getRiskLevel(5000, 5000)).toBe(RiskLevel.CRITICAL);
      expect(accumulator.getRiskLevel(6000, 5000)).toBe(RiskLevel.CRITICAL);
    });

    test('标准费用 <= 0 返回 SAFE', () => {
      expect(accumulator.getRiskLevel(5000, 0)).toBe(RiskLevel.SAFE);
      expect(accumulator.getRiskLevel(5000, -100)).toBe(RiskLevel.SAFE);
    });
  });

  describe('getRiskAdvice', () => {
    test('SAFE 档位返回正常建议', () => {
      const advice = accumulator.getRiskAdvice(RiskLevel.SAFE, '血常规');
      expect(advice).toContain('安全');
    });

    test('ATTENTION 档位返回注意建议', () => {
      const advice = accumulator.getRiskAdvice(RiskLevel.ATTENTION, 'CT检查');
      expect(advice).toContain('注意');
    });

    test('WARNING 档位返回警告建议', () => {
      const advice = accumulator.getRiskAdvice(RiskLevel.WARNING, '手术');
      expect(advice).toContain('警告');
    });

    test('CRITICAL 档位返回危险建议', () => {
      const advice = accumulator.getRiskAdvice(RiskLevel.CRITICAL, '重症监护');
      expect(advice).toContain('危险');
    });
  });

  describe('getRiskTrend', () => {
    test('不存在的患者返回空数组', () => {
      expect(accumulator.getRiskTrend('NONEXISTENT')).toEqual([]);
    });

    test('患者有风险趋势记录', () => {
      accumulator.addOrder('P001', { fee: 100 }, 5000);
      accumulator.addOrder('P001', { fee: 200 }, 5000);
      const trend = accumulator.getRiskTrend('P001');
      expect(trend.length).toBe(2);
      expect(trend[0]).toHaveProperty('totalFee');
      expect(trend[0]).toHaveProperty('riskLevel');
    });
  });

  describe('getOrderHistory', () => {
    test('不存在的患者返回空数组', () => {
      expect(accumulator.getOrderHistory('NONEXISTENT')).toEqual([]);
    });

    test('患者有医嘱历史', () => {
      accumulator.addOrder('P001', { orderName: '血常规', fee: 50 });
      accumulator.addOrder('P001', { orderName: '尿常规', fee: 30 });
      const history = accumulator.getOrderHistory('P001');
      expect(history.length).toBe(2);
      expect(history[0].orderName).toBe('血常规');
      expect(history[1].orderName).toBe('尿常规');
    });
  });

  describe('getSession', () => {
    test('获取患者完整会话', () => {
      accumulator.addOrder('P001', { fee: 100 }, 5000);
      const session = accumulator.getSession('P001');
      expect(session).not.toBeNull();
      expect(session.patientId).toBe('P001');
      expect(session.totalFee).toBe(100);
    });

    test('不存在的患者返回 null', () => {
      expect(accumulator.getSession('NONEXISTENT')).toBeNull();
    });
  });

  describe('getRiskStats', () => {
    test('空系统返回全零统计', () => {
      const stats = accumulator.getRiskStats();
      expect(stats.total).toBe(0);
      expect(stats.safe).toBe(0);
      expect(stats.attention).toBe(0);
      expect(stats.warning).toBe(0);
      expect(stats.critical).toBe(0);
    });

    test('统计各档位患者数量', () => {
      // SAFE 患者
      accumulator.addOrder('P001', { fee: 100 }, 5000);
      // WARNING 患者 (80%)
      accumulator.addOrder('P002', { fee: 4200 }, 5000);
      // CRITICAL 患者
      accumulator.addOrder('P003', { fee: 5500 }, 5000);

      const stats = accumulator.getRiskStats();
      expect(stats.total).toBe(3);
      expect(stats.safe).toBe(1);
      expect(stats.warning).toBe(1);
      expect(stats.critical).toBe(1);
    });
  });

  describe('addAlertRecord', () => {
    test('添加预警记录', () => {
      accumulator.addAlertRecord({
        patientId: 'P001',
        riskLevel: RiskLevel.WARNING,
        message: '测试预警'
      });
      const alerts = accumulator.getAlertHistory('P001');
      expect(alerts.length).toBe(1);
      expect(alerts[0].patientId).toBe('P001');
    });

    test('获取所有预警', () => {
      accumulator.addAlertRecord({ patientId: 'P001', riskLevel: RiskLevel.WARNING });
      accumulator.addAlertRecord({ patientId: 'P002', riskLevel: RiskLevel.CRITICAL });
      const allAlerts = accumulator.getAlertHistory();
      expect(allAlerts.length).toBe(2);
    });
  });
});
