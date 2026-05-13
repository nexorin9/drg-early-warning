/**
 * 患者数据结构
 */
const Patient = {
  id: '',
  name: '',
  idCard: '',
  gender: 'male',
  age: 0,
  visitCardNo: '',
  department: '',
  admissionDate: '',
  attendingDoctor: '',
  mainDiagnosis: '',
  diagnosisCodes: [],
  procedureCodes: [],
  totalFee: 0,
  standardFee: 0,
  riskLevel: 'safe',
  orderCount: 0,
  createdAt: '',
  updatedAt: ''
};

module.exports = { Patient };