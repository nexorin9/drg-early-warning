/**
 * 医嘱录入表单组件
 */
(function() {
  'use strict';

  // 医嘱录入表单类
  class OrderForm {
    constructor(options = {}) {
      this.apiBase = options.apiBase || '/api';
      this.onSuccess = options.onSuccess || function() {};
      this.onError = options.onError || function() {};
      this.onRiskAlert = options.onRiskAlert || function() {};

      this.init();
    }

    init() {
      this.bindFormSubmit();
      this.bindPatientSelect();
    }

    bindFormSubmit() {
      const form = document.getElementById('add-order-form');
      if (!form) return;

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        this.submitOrder();
      });
    }

    bindPatientSelect() {
      // 患者列表点击时自动填充患者ID
      const patientList = document.getElementById('patient-list');
      if (patientList) {
        patientList.addEventListener('click', (e) => {
          const patientItem = e.target.closest('.patient-item');
          if (patientItem) {
            const patientId = patientItem.dataset.patientId;
            const patientIdInput = document.getElementById('order-patient-id');
            if (patientIdInput && patientIdInput.value === '') {
              patientIdInput.value = patientId;
            }
          }
        });
      }
    }

    setPatientId(patientId) {
      const patientIdInput = document.getElementById('order-patient-id');
      if (patientIdInput) {
        patientIdInput.value = patientId;
      }
    }

    submitOrder() {
      const form = document.getElementById('add-order-form');
      if (!form) return;

      const formData = new FormData(form);
      const orderData = {
        patientId: formData.get('patientId'),
        orderName: formData.get('orderName'),
        fee: parseFloat(formData.get('fee')),
        procedure: formData.get('procedure')
      };

      // 表单验证
      if (!orderData.patientId) {
        this.showError('患者 ID 不能为空');
        return;
      }
      if (!orderData.orderName) {
        this.showError('医嘱名称不能为空');
        return;
      }
      if (!orderData.fee || orderData.fee <= 0) {
        this.showError('费用必须为正数');
        return;
      }

      this.submitToApi(orderData);
    }

    submitToApi(orderData) {
      fetch(`${this.apiBase}/order/add`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderData)
      })
        .then(res => res.json())
        .then(data => {
          if (data.success === false) {
            this.showError(data.error || '录入失败');
            this.onError(data.error);
            return;
          }

          // 显示成功消息
          this.showSuccess(`医嘱录入成功: ¥${orderData.fee.toFixed(2)}`);

          // 检查是否触发了预警
          if (data.riskLevel && data.riskLevel !== 'safe') {
            this.onRiskAlert({
              patientId: orderData.patientId,
              riskLevel: data.riskLevel,
              currentFee: data.currentFee,
              standardFee: data.standardFee,
              message: data.message || this.getDefaultMessage(data.riskLevel)
            });
          }

          // 重置表单
          document.getElementById('add-order-form').reset();
          if (orderData.patientId) {
            document.getElementById('order-patient-id').value = orderData.patientId;
          }

          // 调用成功回调
          this.onSuccess(data);
        })
        .catch(err => {
          console.error('录入医嘱失败:', err);
          this.showError('录入失败，请检查网络连接');
          this.onError(err);
        });
    }

    showSuccess(message) {
      this.showToast(message, 'success');
    }

    showError(message) {
      this.showToast(message, 'error');
    }

    showToast(message, type) {
      const container = document.getElementById('toast-container');
      if (!container) return;

      const iconMap = {
        'success': 'check circle',
        'error': 'times circle',
        'warning': 'exclamation triangle',
        'info': 'info circle'
      };

      const toast = document.createElement('div');
      toast.className = `toast toast-${type}`;
      toast.innerHTML = `
        <i class="${iconMap[type]} icon"></i>
        <span>${message}</span>
      `;

      container.appendChild(toast);

      setTimeout(() => {
        toast.style.animation = 'slideIn 0.3s ease reverse';
        setTimeout(() => toast.remove(), 300);
      }, 3000);
    }

    getDefaultMessage(riskLevel) {
      const map = {
        'safe': '费用在安全范围内',
        'attention': '费用接近标准值，需要关注',
        'warning': '费用接近上限，请注意',
        'critical': '费用已超标，需要立即处理'
      };
      return map[riskLevel] || '未知状态';
    }
  }

  // 暴露到全局
  window.OrderForm = OrderForm;

})();
