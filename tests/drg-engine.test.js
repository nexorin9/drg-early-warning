/**
 * DRG 引擎单元测试
 */
const {
  matchDRG,
  calculateStandardFee,
  calculateTotalFee,
  getDefaultRules,
  STANDARD_FEES,
  RuleLoader
} = require('../src/engine/drg-engine');

describe('DRG 引擎测试', () => {
  const rules = getDefaultRules();

  describe('matchDRG', () => {
    test('空诊断应返回未匹配', () => {
      const result = matchDRG([], [], rules);
      expect(result.matched).toBe(false);
      expect(result.drgCode).toBe('');
    });

    test('null 诊断应返回未匹配', () => {
      const result = matchDRG(null, null, rules);
      expect(result.matched).toBe(false);
      expect(result.drgCode).toBe('');
    });

    test('主诊断匹配应返回对应 DRG', () => {
      const diagnoses = [{ code: 'K25', name: '胃溃疡' }];
      const result = matchDRG(diagnoses, [], rules);
      expect(result.matched).toBe(true);
      expect(result.drgCode).toBe('FR1');
      expect(result.drgName).toBe('消化系统疾病');
      expect(result.matchType).toBe('diagnosis_only');
    });

    test('诊断+手术同时匹配应返回更精确的 DRG', () => {
      const diagnoses = [{ code: 'K76.0', name: '肝硬化' }];
      const procedures = [{ code: '51.22', name: '胆囊切除术' }];
      const result = matchDRG(diagnoses, procedures, rules);
      expect(result.matched).toBe(true);
      expect(result.drgCode).toBe('FR2');
      expect(result.matchType).toBe('diagnosis+procedure');
    });

    test('未匹配诊断应归入默认分组 FR0', () => {
      const diagnoses = [{ code: 'X99.99', name: '未知疾病' }];
      const result = matchDRG(diagnoses, [], rules);
      expect(result.matched).toBe(false);
      expect(result.drgCode).toBe('FR0');
      expect(result.drgName).toBe('未分类疾病');
    });

    test('心血管疾病诊断匹配', () => {
      const diagnoses = [{ code: 'I25.1', name: '冠心病' }];
      const result = matchDRG(diagnoses, [], rules);
      expect(result.drgCode).toBe('FR4');
      expect(result.drgName).toBe('心血管系统疾病');
    });

    test('呼吸系统疾病诊断匹配', () => {
      const diagnoses = [{ code: 'J18.9', name: '肺炎' }];
      const result = matchDRG(diagnoses, [], rules);
      expect(result.drgCode).toBe('FR3');
      expect(result.drgName).toBe('呼吸系统疾病');
    });

    test('DIP 模式匹配', () => {
      const diagnoses = [{ code: 'J18.9' }];
      const procedures = [{ code: '96.04' }];
      const dipEngine = {
        calculate: (d, p) => ({
          dipCode: 'DIP002',
          dipName: '社区获得性肺炎',
          score: 280,
          matched: true
        })
      };
      const result = matchDRG(diagnoses, procedures, rules, 'DIP', dipEngine);
      expect(result.dipCode).toBe('DIP002');
    });
  });

  describe('calculateStandardFee', () => {
    test('FR1 标准费用为 4500', () => {
      expect(calculateStandardFee('FR1')).toBe(4500);
    });

    test('FR4 标准费用为 6000', () => {
      expect(calculateStandardFee('FR4')).toBe(6000);
    });

    test('未知 DRG 编码返回默认值 5000', () => {
      expect(calculateStandardFee('UNKNOWN')).toBe(5000);
    });

    test('FR8 标准费用为 7000（复杂手术）', () => {
      expect(calculateStandardFee('FR8')).toBe(7000);
    });
  });

  describe('calculateTotalFee', () => {
    test('空医嘱数组返回 0', () => {
      expect(calculateTotalFee([])).toBe(0);
    });

    test('null 输入返回 0', () => {
      expect(calculateTotalFee(null)).toBe(0);
    });

    test('单条医嘱费用计算', () => {
      const orders = [{ fee: 100 }];
      expect(calculateTotalFee(orders)).toBe(100);
    });

    test('多条医嘱费用求和', () => {
      const orders = [
        { fee: 100 },
        { fee: 200 },
        { fee: 300 }
      ];
      expect(calculateTotalFee(orders)).toBe(600);
    });

    test('使用 amount 字段的医嘱', () => {
      const orders = [
        { amount: 150 },
        { amount: 250 }
      ];
      expect(calculateTotalFee(orders)).toBe(400);
    });

    test('混合 fee 和 amount 字段', () => {
      const orders = [
        { fee: 100 },
        { amount: 200 }
      ];
      expect(calculateTotalFee(orders)).toBe(300);
    });
  });

  describe('STANDARD_FEES', () => {
    test('STANDARD_FEES 对象包含所有 DRG', () => {
      expect(STANDARD_FEES['FR1']).toBe(4500);
      expect(STANDARD_FEES['FR2']).toBe(5200);
      expect(STANDARD_FEES['FR3']).toBe(3800);
      expect(STANDARD_FEES['FR4']).toBe(6000);
      expect(STANDARD_FEES['FR5']).toBe(4800);
      expect(STANDARD_FEES['FR6']).toBe(5500);
      expect(STANDARD_FEES['FR7']).toBe(4200);
      expect(STANDARD_FEES['FR8']).toBe(7000);
    });
  });

  describe('getDefaultRules', () => {
    test('默认规则返回数组', () => {
      const rules = getDefaultRules();
      expect(Array.isArray(rules)).toBe(true);
    });

    test('默认规则至少包含 5 个 DRG', () => {
      const rules = getDefaultRules();
      expect(rules.length).toBeGreaterThanOrEqual(5);
    });

    test('每个规则包含必要字段', () => {
      const rules = getDefaultRules();
      rules.forEach(rule => {
        expect(rule).toHaveProperty('drgCode');
        expect(rule).toHaveProperty('drgName');
        expect(rule).toHaveProperty('weight');
        expect(rule).toHaveProperty('diagnosisCodes');
        expect(rule).toHaveProperty('procedureCodes');
      });
    });
  });

  describe('RuleLoader 类', () => {
    test('RuleLoader 实例化', () => {
      const loader = new RuleLoader();
      expect(loader).toBeDefined();
    });

    test('RuleLoader.load 加载规则', () => {
      const loader = new RuleLoader();
      loader.load('./config/sample-drg-rules.json');
      expect(loader.getRules().length).toBeGreaterThan(0);
    });

    test('RuleLoader.load 不存在的文件使用默认规则', () => {
      const loader = new RuleLoader();
      loader.load('./non/existent/path.json');
      // 应该回退到默认规则
      expect(loader.getRules().length).toBeGreaterThan(0);
    });

    test('RuleLoader.unwatch 停止监听', () => {
      const loader = new RuleLoader();
      loader.load('./config/sample-drg-rules.json');
      loader.unwatch();
      // unwatch 不应抛出异常
      expect(true).toBe(true);
    });
  });
});
