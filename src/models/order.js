/**
 * 医嘱数据结构
 */
const OrderType = {
  LAB: 'lab',
  IMAGING: 'imaging',
  TREATMENT: 'treatment',
  SURGERY: 'surgery',
  DRUG: 'drug',
  NURSING: 'nursing',
  OTHER: 'other'
};

const Order = {
  id: '',
  patientId: '',
  orderName: '',
  orderType: OrderType.OTHER,
  fee: 0,
  unit: '',
  quantity: 1,
  department: '',
  doctor: '',
  orderTime: '',
  executed: false,
  executedTime: null
};

module.exports = { Order, OrderType };