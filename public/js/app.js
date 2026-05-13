/**
 * 医保结算事前风险预警系统 - 前端主逻辑
 */

(function() {
  'use strict';

  // 全局状态
  const state = {
    patients: [],
    selectedPatientId: null,
    riskPieChart: null,
    feeTrendChart: null,
    alertList: null,
    progressBar: null,
    refreshInterval: null,
    ws: null,
    wsConnected: false
  };

  // API 基础路径
  const API_BASE = '/api';

  // 刷新间隔
  const REFRESH_INTERVAL = 10000;

  // ==================== 初始化 ====================

  let orderForm = null;

  document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
  });

  function initializeApp() {
    initWebSocket();
    initCharts();
    initProgressBar();
    initAlertList();
    initOrderForm();
    bindEvents();
    loadInitialData();
    startAutoRefresh();
    startHealthCheck();
  }

  // ==================== WebSocket 实时推送 ====================

  function initWebSocket() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}`;

    try {
      state.ws = new WebSocket(wsUrl);

      state.ws.onopen = function() {
        console.log('[WebSocket] 已连接');
        state.wsConnected = true;
        updateConnectionStatus(true);
      };

      state.ws.onmessage = function(event) {
        try {
          const message = JSON.parse(event.data);
          handleWebSocketMessage(message);
        } catch (err) {
          console.error('[WebSocket] 消息解析错误:', err);
        }
      };

      state.ws.onclose = function() {
        console.log('[WebSocket] 连接关闭');
        state.wsConnected = false;
        updateConnectionStatus(false);
        // 5秒后重连
        setTimeout(initWebSocket, 5000);
      };

      state.ws.onerror = function(err) {
        console.error('[WebSocket] 错误:', err);
        state.wsConnected = false;
        updateConnectionStatus(false);
      };
    } catch (err) {
      console.error('[WebSocket] 初始化失败:', err);
    }
  }

  function handleWebSocketMessage(message) {
    console.log('[WebSocket] 收到消息:', message.type);

    switch (message.type) {
      case 'connected':
        console.log('[WebSocket] 已连接到预警系统实时推送');
        break;

      case 'alert':
        // 新预警到达
        if (message.data) {
          showToast(`预警: ${message.data.patientId} - ${message.data.message || '新预警'}`, 'warning');
          // 刷新预警统计
          loadAlertStats();
          // 播放声音（如启用）
          if (state.alertList && message.data.riskLevel === 'critical') {
            state.alertList.playSound();
          }
        }
        break;

      case 'pong':
        // 心跳响应
        break;

      case 'system':
        // 系统消息
        if (message.data && message.data.message) {
          showToast(message.data.message, 'info');
        }
        break;

      default:
        console.log('[WebSocket] 未知消息类型:', message.type);
    }
  }

  function updateConnectionStatus(connected) {
    const statusEl = document.getElementById('ws-status');
    if (statusEl) {
      statusEl.textContent = connected ? '实时' : '轮询';
      statusEl.className = connected ? 'status-connected' : 'status-disconnected';
    }
  }

  function sendWsMessage(data) {
    if (state.ws && state.ws.readyState === WebSocket.OPEN) {
      state.ws.send(JSON.stringify(data));
    }
  }

  function initAlertList() {
    state.alertList = new AlertList({
      apiBase: API_BASE,
      onMarkRead: function(alertId) {
        console.log('预警已标记为已读:', alertId);
        loadAlertStats();
      },
      onPatientClick: function(patientId) {
        selectPatient(patientId);
      },
      soundEnabled: true
    });
  }

  function initOrderForm() {
    orderForm = new OrderForm({
      apiBase: API_BASE,
      onSuccess: function(data) {
        // 刷新当前患者详情
        if (state.selectedPatientId) {
          loadPatientDetails(state.selectedPatientId);
        }
        // 刷新预警统计
        loadAlertStats();
        loadPatients();
      },
      onError: function(err) {
        console.error('医嘱录入失败:', err);
      },
      onRiskAlert: function(alertData) {
        showToast(`预警: ${alertData.patientId} ${alertData.message}`, 'warning');
        loadAlertStats();
      }
    });
  }

  // ==================== 图表初始化 ====================

  function initCharts() {
    initRiskPieChart();
    initFeeTrendChart();
  }

  // 风险档位筛选状态
  let currentRiskFilter = null;

  // 点击风险档位后的筛选回调
  function onRiskLevelClick(riskLevel) {
    // 切换筛选：如果点击已选中的档位，则取消筛选
    if (currentRiskFilter === riskLevel) {
      currentRiskFilter = null;
      renderPatientList();
      showToast('已取消风险筛选', 'info');
    } else {
      currentRiskFilter = riskLevel;
      renderPatientList();
      const labels = { safe: '安全', attention: '关注', warning: '警告', critical: '危险' };
      showToast(`筛选: ${labels[riskLevel]} (${riskLevel})`, 'info');
    }
  }

  function initRiskPieChart() {
    const chartDom = document.getElementById('risk-pie-chart');
    if (!chartDom) return;

    // 使用独立的 RiskPieChart 模块
    state.riskPieChart = RiskPieChart.init('risk-pie-chart', onRiskLevelClick);
    RiskPieChart.startAutoRefresh(REFRESH_INTERVAL);
  }

  function initFeeTrendChart() {
    const chartDom = document.getElementById('fee-trend-line');
    if (!chartDom) return;

    // 使用独立的 FeeTrendChart 模块
    state.feeTrendChart = FeeTrendChart.init('fee-trend-line', function(patientId) {
      selectPatient(patientId);
    });
  }

  function initProgressBar() {
    state.progressBar = new FeeProgressBar({
      containerId: 'fee-progress',
      currentEl: 'fee-current',
      standardEl: 'fee-standard',
      badgeEl: 'risk-badge'
    });
  }

  // ==================== 事件绑定 ====================

  function bindEvents() {
    // 刷新按钮
    const refreshBtn = document.getElementById('refresh-btn');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', loadInitialData);
    }

    // 新增患者按钮
    const addPatientBtn = document.getElementById('add-patient-btn');
    if (addPatientBtn) {
      addPatientBtn.addEventListener('click', showAddPatientModal);
    }

    // 新增患者表单提交
    const addPatientForm = document.getElementById('add-patient-form');
    if (addPatientForm) {
      addPatientForm.addEventListener('submit', handleAddPatient);
    }

    // 模态框
    $('#add-patient-modal').modal();
    $('#add-order-modal').modal();

    // 语言切换按钮
    const langToggle = document.getElementById('lang-toggle');
    if (langToggle) {
      langToggle.addEventListener('click', function() {
        const currentLang = window.i18n.getLang();
        const newLang = currentLang === 'zh' ? 'en' : 'zh';
        window.i18n.setLang(newLang);
        document.getElementById('lang-label').textContent = newLang === 'zh' ? 'EN' : '中';
      });
    }

    // 响应式调整
    window.addEventListener('resize', handleResize);
  }

  function handleResize() {
    if (state.riskPieChart) {
      state.riskPieChart.resize();
    }
    if (state.feeTrendChart) {
      state.feeTrendChart.resize();
    }
  }

  // ==================== 数据加载 ====================

  function loadInitialData() {
    Promise.all([
      loadPatients(),
      loadAlertStats()
    ]).then(() => {
      showToast('数据已刷新', 'success');
    }).catch(err => {
      console.error('加载初始数据失败:', err);
      showToast('数据加载失败', 'error');
    });
  }

  function loadPatients() {
    return fetch(`${API_BASE}/patient`)
      .then(res => res.json())
      .then(data => {
        state.patients = data.patients || data || [];
        renderPatientList();
      });
  }

  function loadAlertStats() {
    return RiskPieChart.fetchStats()
      .then(stats => {
        RiskPieChart.update(stats);
        updateAlertCount(stats.critical > 0 ? 1 : 0);
        // AlertList component handles its own data loading
        if (state.alertList) {
          state.alertList.refresh();
        }
      })
      .catch(() => {
        // 如果 alert/stats 失败，使用默认值
        RiskPieChart.update({
          safe: 0,
          attention: 0,
          warning: 0,
          critical: 0
        });
      });
  }

  function loadRecentAlerts() {
    // 使用 AlertList 组件来加载预警，保留此函数作为兼容
    if (state.alertList) {
      state.alertList.refresh();
    }
  }

  function loadPatientDetails(patientId) {
    return Promise.all([
      fetch(`${API_BASE}/patient/${patientId}`).then(res => res.json()),
      fetch(`${API_BASE}/order/${patientId}/history`).then(res => res.json()).catch(() => ({ orders: [] }))
    ]).then(([patientData, orderData]) => {
      updatePatientDetailCard(patientData);
      updateFeeTrendChart(orderData.orders || []);
    });
  }

  // ==================== 渲染函数 ====================

  function renderPatientList() {
    const container = document.getElementById('patient-list');
    if (!container) return;

    // 根据风险档位筛选患者
    let displayPatients = state.patients;
    if (currentRiskFilter) {
      displayPatients = state.patients.filter(p => p.riskLevel === currentRiskFilter);
    }

    if (displayPatients.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <i class="users icon"></i>
          <p>${currentRiskFilter ? '该风险档位暂无患者' : '暂无患者数据'}</p>
          ${currentRiskFilter ? '<button class="ui primary button" onclick="clearRiskFilter()">显示全部患者</button>' : '<button class="ui primary button" onclick="showAddPatientModal()">添加患者</button>'}
        </div>
      `;
      return;
    }

    // 如果有筛选，显示筛选提示
    const filterHint = currentRiskFilter ?
      `<div class="filter-hint">风险筛选: ${getRiskLabel(currentRiskFilter)} <button class="ui mini compact button" onclick="clearRiskFilter()">清除</button></div>` : '';

    container.innerHTML = filterHint + displayPatients.map(patient => {
      const riskClass = getRiskClass(patient.riskLevel);
      const riskLabel = getRiskLabel(patient.riskLevel);
      const currentFee = patient.currentFee || 0;
      const standardFee = patient.standardFee || 6000;

      return `
        <div class="patient-item ${patient.id === state.selectedPatientId ? 'active' : ''}"
             data-patient-id="${patient.id}"
             onclick="selectPatient('${patient.id}')">
          <div class="patient-id">${patient.id}</div>
          <div class="patient-info">
            ${patient.name ? patient.name + ' | ' : ''}${patient.department || ''}
          </div>
          <div class="patient-fee">
            <span class="fee">¥${currentFee.toFixed(2)}</span>
            <span class="risk-tag ${riskClass}">${riskLabel}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderAlertList(alerts) {
    const container = document.getElementById('alert-list');
    if (!container) return;

    if (alerts.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <i class="bell slash icon"></i>
          <p>暂无预警信息</p>
        </div>
      `;
      return;
    }

    container.innerHTML = alerts.map(alert => {
      const alertClass = getAlertClass(alert.riskLevel);
      const riskLabel = getRiskLabel(alert.riskLevel);

      return `
        <div class="alert-item ${alertClass}">
          <div class="alert-header">
            <span class="alert-patient">${alert.patientId}</span>
            <span class="alert-time">${formatTime(alert.timestamp)}</span>
          </div>
          <div class="alert-message">${alert.message || getDefaultMessage(alert.riskLevel)}</div>
          <div class="alert-advice">
            <strong>建议:</strong> ${alert.advice || getDefaultAdvice(alert.riskLevel)}
          </div>
          <div class="alert-actions">
            <button class="ui mini compact button" onclick="markAlertRead('${alert.id}')">
              标记已读
            </button>
            <button class="ui mini compact primary button" onclick="selectPatient('${alert.patientId}')">
              查看患者
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  function updateAlertCount(count) {
    const countEl = document.getElementById('alert-count');
    if (countEl) {
      countEl.textContent = count;
    }
  }

  function updatePatientDetailCard(patient) {
    if (!patient || !patient.id) {
      if (state.progressBar) {
        state.progressBar.update(0, 0, 'safe');
      }
      return;
    }

    const currentFee = patient.currentFee || 0;
    const standardFee = patient.standardFee || 6000;
    const riskLevel = patient.riskLevel || 'safe';

    // 使用进度条组件更新显示
    if (state.progressBar) {
      state.progressBar.update(currentFee, standardFee, riskLevel);
    }
  }

  function updateFeeTrendChart(orders) {
    if (!state.feeTrendChart || !orders || orders.length === 0) {
      if (state.feeTrendChart) {
        FeeTrendChart.update([]);
      }
      return;
    }

    // 计算费用累计
    let cumulative = 0;
    const data = orders.map((order, index) => {
      cumulative += order.fee || 0;
      return {
        name: `#${index + 1}`,
        value: cumulative,
        orderName: order.orderName || order.name || '医嘱' + (index + 1),
        timestamp: order.timestamp
      };
    });

    const patient = state.patients.find(p => p.id === state.selectedPatientId);
    const standardFee = patient ? (patient.standardFee || 6000) : 6000;

    const patientData = {
      patientId: state.selectedPatientId,
      patientName: patient ? (patient.name || patient.id) : state.selectedPatientId,
      standardFee: standardFee,
      orders: data,
      color: '#667eea'
    };

    FeeTrendChart.update([patientData]);

    // 更新当前患者 ID 显示
    const trendPatientEl = document.getElementById('trend-patient-id');
    if (trendPatientEl) {
      trendPatientEl.textContent = state.selectedPatientId || '--';
    }
  }

  // ==================== 交互处理 ====================

  window.selectPatient = function(patientId) {
    state.selectedPatientId = patientId;

    // 更新选中状态
    document.querySelectorAll('.patient-item').forEach(item => {
      item.classList.toggle('active', item.dataset.patientId === patientId);
    });

    // 加载患者详情
    loadPatientDetails(patientId);
  };

  window.showAddPatientModal = function() {
    const modal = document.getElementById('add-patient-modal');
    if (modal) {
      $('#add-patient-modal').modal('show');
    }
  };

  function handleAddPatient(e) {
    e.preventDefault();

    const form = e.target;
    const formData = new FormData(form);
    const patientData = {
      patientId: formData.get('patientId'),
      name: formData.get('patientName'),
      department: formData.get('department'),
      diagnosis: formData.get('diagnosis')
    };

    fetch(`${API_BASE}/patient/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patientData)
    })
      .then(res => res.json())
      .then(data => {
        if (data.success !== false) {
          showToast(`患者 ${patientData.patientId} 创建成功`, 'success');
          $('#add-patient-modal').modal('hide');
          form.reset();
          loadPatients();
        } else {
          showToast(data.error || '创建失败', 'error');
        }
      })
      .catch(err => {
        console.error('创建患者失败:', err);
        showToast('创建失败', 'error');
      });
  }

  window.showAddOrderModal = function(patientId) {
    const patientIdInput = document.getElementById('order-patient-id');
    if (patientIdInput) {
      patientIdInput.value = patientId || state.selectedPatientId || '';
    }
    $('#add-order-modal').modal('show');
  }

  function handleAddOrder(e) {
    e.preventDefault();

    const form = e.target;
    const formData = new FormData(form);
    const orderData = {
      patientId: formData.get('patientId'),
      orderName: formData.get('orderName'),
      fee: parseFloat(formData.get('fee')),
      procedure: formData.get('procedure')
    };

    fetch(`${API_BASE}/order/add`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(orderData)
    })
      .then(res => res.json())
      .then(data => {
        showToast(`医嘱录入成功: ¥${orderData.fee.toFixed(2)}`, 'success');
        $('#add-order-modal').modal('hide');
        form.reset();

        // 更新当前患者详情
        if (state.selectedPatientId) {
          loadPatientDetails(state.selectedPatientId);
        }

        // 刷新预警统计
        loadAlertStats();
        loadPatients();
      })
      .catch(err => {
        console.error('录入医嘱失败:', err);
        showToast('录入失败', 'error');
      });
  }

  function handlePatientSearch(e) {
    const keyword = e.target.value.toLowerCase();

    document.querySelectorAll('.patient-item').forEach(item => {
      const patientId = item.dataset.patientId.toLowerCase();
      const visible = patientId.includes(keyword);
      item.style.display = visible ? '' : 'none';
    });
  }

  window.markAlertRead = function(alertId) {
    fetch(`${API_BASE}/alert/${alertId}/read`, {
      method: 'PUT'
    })
      .then(() => {
        showToast('已标记为已读', 'success');
        loadAlertStats();
      })
      .catch(err => {
        console.error('标记已读失败:', err);
      });
  };

  // 清除风险筛选
  window.clearRiskFilter = function() {
    currentRiskFilter = null;
    renderPatientList();
    showToast('已显示全部患者', 'info');
  };

  // ==================== 工具函数 ====================

  function getRiskClass(riskLevel) {
    const map = {
      'safe': 'risk-safe',
      'attention': 'risk-attention',
      'warning': 'risk-warning',
      'critical': 'risk-critical'
    };
    return map[riskLevel] || 'risk-safe';
  }

  function getRiskLabel(riskLevel) {
    const map = {
      'safe': '安全',
      'attention': '关注',
      'warning': '警告',
      'critical': '危险'
    };
    return map[riskLevel] || '未知';
  }

  function getAlertClass(riskLevel) {
    return `alert-${riskLevel}`;
  }

  function getDefaultMessage(riskLevel) {
    const map = {
      'safe': '费用在安全范围内',
      'attention': '费用接近标准值，需要关注',
      'warning': '费用接近上限，请注意',
      'critical': '费用已超标，需要立即处理'
    };
    return map[riskLevel] || '未知状态';
  }

  function getDefaultAdvice(riskLevel) {
    const map = {
      'safe': '继续监控',
      'attention': '建议检查医嘱合理性',
      'warning': '建议审核高费用医嘱',
      'critical': '立即评估患者情况，必要时调整治疗方案'
    };
    return map[riskLevel] || '请联系医保办';
  }

  function formatTime(timestamp) {
    if (!timestamp) return '--';
    const date = new Date(timestamp);
    return date.toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const iconMap = {
      'success': 'check circle',
      'warning': 'exclamation triangle',
      'error': 'times circle',
      'info': 'info circle'
    };

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <i class="${iconMap[type]} icon"></i>
      <span>${message}</span>
    `;

    container.appendChild(toast);

    // 自动移除
    setTimeout(() => {
      toast.style.animation = 'slideIn 0.3s ease reverse';
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }

  function debounce(func, wait) {
    let timeout;
    return function(...args) {
      clearTimeout(timeout);
      timeout = setTimeout(() => func.apply(this, args), wait);
    };
  }

  function startAutoRefresh() {
    // RiskPieChart 已内置自动刷新，这里只刷新患者列表
    state.refreshInterval = setInterval(() => {
      loadPatients();
    }, REFRESH_INTERVAL);
  }

  // ==================== 健康检查 ====================

  function startHealthCheck() {
    checkHealthStatus();
    // 每30秒检查一次健康状态
    setInterval(checkHealthStatus, 30000);
  }

  function checkHealthStatus() {
    fetch(`${API_BASE}/health`)
      .then(res => {
        const statusEl = document.getElementById('service-status');
        if (statusEl) {
          if (res.ok) {
            statusEl.textContent = '正常';
            statusEl.className = 'status-ok';
          } else {
            statusEl.textContent = '异常';
            statusEl.className = 'status-error';
          }
        }
      })
      .catch(() => {
        const statusEl = document.getElementById('service-status');
        if (statusEl) {
          statusEl.textContent = '离线';
          statusEl.className = 'status-error';
        }
      });
  }

})();