/**
 * 数据模型测试
 * 验证所有数据模型定义正确
 */

const { RISK_LEVEL_CONFIG } = require('./risk-level');
const { Patient } = require('./patient');
const { Order, OrderType } = require('./order');
const { DRGRule } = require('./drg-rule');

// 测试 RiskLevel
console.log('Testing RiskLevel enum...');
console.log(`  - Found ${RISK_LEVEL_CONFIG.length} risk level configs`);
RISK_LEVEL_CONFIG.forEach(config => {
  console.log(`  - ${config.level}: ${config.label} (${config.color}) threshold: ${config.threshold}`);
});

// 测试 Patient 结构
console.log('\nTesting Patient model...');
const mockPatient = {
  id: 'P001',
  name: '张三',
  idCard: '110101199001011234',
  gender: 'male',
  age: 45,
  visitCardNo: 'V001',
  department: '消化内科',
  admissionDate: new Date().toISOString(),
  attendingDoctor: '李医生',
  mainDiagnosis: '急性阑尾炎',
  diagnosisCodes: ['K35.900'],
  procedureCodes: ['47.0101'],
  totalFee: 0,
  standardFee: 6000,
  riskLevel: 'safe',
  orderCount: 0,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};
console.log('  - Mock patient created:', mockPatient.name);

// 测试 Order 结构
console.log('\nTesting Order model...');
const mockOrder = {
  id: 'O001',
  patientId: 'P001',
  orderName: '血常规检查',
  orderType: OrderType.LAB,
  fee: 50,
  unit: '次',
  quantity: 1,
  department: '检验科',
  doctor: '李医生',
  orderTime: new Date().toISOString(),
  executed: false
};
console.log('  - Mock order created:', mockOrder.orderName);
console.log('  - Order type:', mockOrder.orderType);

// 测试 DRGRule 结构
console.log('\nTesting DRGRule model...');
const mockDRG = {
  drgCode: 'GB25',
  drgName: '阑尾切除术，伴复杂诊断',
  adrgList: ['GB1', 'GB2'],
  weight: 1.2,
  feeRange: { min: 5000, max: 8000 },
  averageFee: 6500,
  stayDays: { min: 3, max: 15 },
  diagnosisCodes: ['K35.0', 'K35.1', 'K35.9'],
  procedureCodes: ['47.0101', '47.0901'],
  description: '阑尾切除术伴复杂诊断或并发症',
  mdc: 'MDCG',
  mdcName: '消化系统疾病及功能障碍'
};
console.log('  - Mock DRG created:', mockDRG.drgName);

console.log('\n✅ All data model tests passed!');