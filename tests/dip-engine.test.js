/**
 * DIP 规则引擎测试
 */
const { DIPEngine, calculateDipScore, calculateDipFee, getDefaultDIPRules } = require('../src/engine/dip-engine');

describe('DIP 引擎测试', () => {
  let dipEngine;

  beforeAll(() => {
    dipEngine = new DIPEngine();
    dipEngine.load('./config/sample-dip-rules.json', 10);
  });

  describe('DIPEngine 类', () => {
    test('加载默认 DIP 规则', () => {
      const defaultRules = getDefaultDIPRules();
      expect(defaultRules.length).toBeGreaterThan(0);
    });

    test('DIPEngine 加载规则', () => {
      const rules = dipEngine.getRules();
      expect(rules.length).toBeGreaterThan(0);
    });
  });

  describe('calculateDipScore', () => {
    test('诊断+手术同时匹配', () => {
      const diagnoses = [{ code: 'J18.9' }];
      const procedures = [{ code: '96.04' }];
      const result = dipEngine.calculate(diagnoses, procedures);
      expect(result.matched).toBe(true);
      expect(result.dipCode).toBeTruthy();
      expect(result.score).toBeGreaterThan(0);
    });

    test('纯诊断匹配', () => {
      const diagnoses = [{ code: 'J20.9' }];
      const result = dipEngine.calculate(diagnoses, []);
      expect(result.matched).toBe(true);
      expect(result.matchType).toBe('diagnosis_only');
    });

    test('未匹配病种归入默认', () => {
      const diagnoses = [{ code: 'X99.9' }];
      const result = dipEngine.calculate(diagnoses, []);
      expect(result.dipCode).toBe('DIP000');
      expect(result.matched).toBe(false);
    });

    test('胃溃疡+胃镜检查匹配', () => {
      const diagnoses = [{ code: 'K25.9' }];
      const procedures = [{ code: '31.1' }];
      const result = dipEngine.calculate(diagnoses, procedures);
      expect(result.matched).toBe(true);
      expect(result.dipCode).toBeTruthy();
    });
  });

  describe('calculateDipFee', () => {
    test('基本费用计算', () => {
      const fee = calculateDipFee(280, 10);
      expect(fee).toBe(2800);
    });

    test('零分值返回零费用', () => {
      const fee = calculateDipFee(0, 10);
      expect(fee).toBe(0);
    });

    test('零点值时使用默认点值10', () => {
      // calculateDipFee 使用 pointValue || DEFAULT_POINT_VALUE
      // 所以 pointValue=0 时会使用默认值 10
      const fee = calculateDipFee(280, 0);
      expect(fee).toBe(2800); // 280 * 10 = 2800
    });
  });

  describe('DIP 规则数据结构', () => {
    test('每个 DIP 规则包含必要字段', () => {
      const rules = getDefaultDIPRules();
      rules.forEach(rule => {
        expect(rule).toHaveProperty('dipCode');
        expect(rule).toHaveProperty('dipName');
        expect(rule).toHaveProperty('diagnosisCombinations');
        expect(rule).toHaveProperty('averageFee');
      });
    });
  });
});
