/**
 * 患者会话管理器
 * 管理患者档案和会话状态
 */

const { Patient } = require('../models/patient');
const { feeAccumulator } = require('./fee-accumulator');

/**
 * 患者管理器类
 */
class PatientManager {
  constructor() {
    // 患者档案存储
    this.patients = new Map();
    // SQLite 数据库（可选）
    this.db = null;
  }

  /**
   * 创建患者档案
   * @param {Object} patientData - 患者数据
   * @returns {Object} 创建的患者对象
   */
  createPatient(patientData) {
    const patient = {
      id: patientData.id || `P${Date.now()}`,
      name: patientData.name || '',
      idCard: patientData.idCard || '',
      gender: patientData.gender || 'male',
      age: patientData.age || 0,
      visitCardNo: patientData.visitCardNo || '',
      department: patientData.department || '',
      admissionDate: patientData.admissionDate || new Date().toISOString().split('T')[0],
      attendingDoctor: patientData.attendingDoctor || '',
      mainDiagnosis: patientData.mainDiagnosis || '',
      diagnosisCodes: patientData.diagnosisCodes || [],
      procedureCodes: patientData.procedureCodes || [],
      totalFee: 0,
      standardFee: patientData.standardFee || 5000,
      riskLevel: 'safe',
      orderCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    this.patients.set(patient.id, patient);
    return patient;
  }

  /**
   * 获取患者档案
   * @param {string} patientId - 患者ID
   * @returns {Object|null} 患者对象
   */
  getPatient(patientId) {
    const patient = this.patients.get(patientId);
    if (!patient) {
      return null;
    }

    // 获取实时的费用和风险信息
    const session = feeAccumulator.getSession(patientId);
    if (session) {
      return {
        ...patient,
        totalFee: session.totalFee,
        riskLevel: session.riskLevel,
        orderCount: session.orders.length
      };
    }

    return patient;
  }

  /**
   * 获取所有患者
   * @returns {Array} 患者数组
   */
  getAllPatients() {
    const patients = [];
    for (const [id, patient] of this.patients) {
      patients.push(this.getPatient(id));
    }
    return patients;
  }

  /**
   * 搜索患者
   * @param {string} keyword - 关键词
   * @returns {Array} 匹配的患者数组
   */
  searchPatients(keyword) {
    const results = [];
    const kw = keyword.toLowerCase();

    for (const [id, patient] of this.patients) {
      if (
        patient.id.toLowerCase().includes(kw) ||
        patient.name.toLowerCase().includes(kw) ||
        patient.department.toLowerCase().includes(kw) ||
        patient.attendingDoctor.toLowerCase().includes(kw)
      ) {
        results.push(this.getPatient(id));
      }
    }

    return results;
  }

  /**
   * 更新患者档案
   * @param {string} patientId - 患者ID
   * @param {Object} updateData - 更新数据
   * @returns {Object|null} 更新后的患者对象
   */
  updatePatient(patientId, updateData) {
    const patient = this.patients.get(patientId);
    if (!patient) {
      return null;
    }

    const updated = {
      ...patient,
      ...updateData,
      id: patient.id, // 禁止修改ID
      createdAt: patient.createdAt, // 禁止修改创建时间
      updatedAt: new Date().toISOString()
    };

    this.patients.set(patientId, updated);
    return updated;
  }

  /**
   * 删除患者（清空会话）
   * @param {string} patientId - 患者ID
   * @returns {boolean} 是否成功
   */
  deletePatient(patientId) {
    if (!this.patients.has(patientId)) {
      return false;
    }

    // 清除费用会话
    feeAccumulator.resetPatient(patientId);
    // 清除患者档案
    this.patients.delete(patientId);
    return true;
  }

  /**
   * 获取患者完整档案（含费用、会话、风险）
   * @param {string} patientId - 患者ID
   * @returns {Object|null} 完整档案
   */
  getPatientFullProfile(patientId) {
    const patient = this.patients.get(patientId);
    if (!patient) {
      return null;
    }

    const session = feeAccumulator.getSession(patientId);
    const riskTrend = feeAccumulator.getRiskTrend(patientId);
    const orderHistory = feeAccumulator.getOrderHistory(patientId);

    return {
      ...patient,
      currentFee: session ? session.totalFee : 0,
      standardFee: patient.standardFee,
      riskLevel: session ? session.riskLevel : 'safe',
      orderCount: session ? session.orders.length : 0,
      riskTrend,
      orderHistory
    };
  }

  /**
   * 初始化模拟患者数据
   * @param {number} count - 患者数量
   * @returns {Array} 创建的患者数组
   */
  initMockPatients(count = 5) {
    const departments = ['消化内科', '心内科', '呼吸内科', '神经内科', '骨科'];
    const doctors = ['张医生', '李医生', '王医生', '赵医生', '刘医生'];
    const diagnoses = [
      { code: 'K25', name: '胃溃疡' },
      { code: 'I50.0', name: '心力衰竭' },
      { code: 'J18.9', name: '肺炎' },
      { code: 'I63.0', name: '脑梗死' },
      { code: 'K76.0', name: '肝硬化' }
    ];

    const patients = [];
    for (let i = 0; i < count; i++) {
      const diag = diagnoses[i % diagnoses.length];
      const patient = this.createPatient({
        id: `P${String(i + 1).padStart(4, '0')}`,
        name: `患者${i + 1}`,
        department: departments[i % departments.length],
        attendingDoctor: doctors[i % doctors.length],
        mainDiagnosis: diag.name,
        diagnosisCodes: [diag.code],
        standardFee: 4500 + Math.floor(Math.random() * 3000)
      });
      patients.push(patient);
    }

    return patients;
  }
}

// 导出单例
const patientManager = new PatientManager();

module.exports = {
  PatientManager,
  patientManager
};