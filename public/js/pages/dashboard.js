/**
 * 医保结算事前风险预警系统 - BI 大屏视图
 * 院长/医务处长视角的 BI 仪表盘
 */

(function() {
  'use strict';

  // 全局状态
  let riskPieChart = null;
  let feeRankChart = null;
  let deptAlertChart = null;
  let drgComparisonChart = null;
  let ws = null;
  let refreshInterval = null;
  const API_BASE = '/api';

  // 初始化仪表盘
  function initializeDashboard() {
    updateTime();
    setInterval(updateTime, 1000);
    initWebSocket();
    initCharts();
    loadDashboardData();
    startAutoRefresh();
    bindEvents();
  }

  // 更新时间显示
  function updateTime() {
    const now = new Date();
    const timeStr = now.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
    const el = document.getElementById('current-time');
    if (el) el.textContent = timeStr;
  }

  // 切换全屏
  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
    } else {
      document.exitFullscreen();
    }
  }

  // 绑定事件
  function bindEvents() {
    const fullscreenBtn = document.querySelector('.fullscreen-btn');
    if (fullscreenBtn) {
      fullscreenBtn.addEventListener('click', toggleFullscreen);
    }

    const drgSelect = document.getElementById('drg-select');
    const drgCompareType = document.getElementById('drg-compare-type');
    if (drgSelect) drgSelect.addEventListener('change', loadDrgComparisonData);
    if (drgCompareType) drgCompareType.addEventListener('change', loadDrgComparisonData);
  }

  // WebSocket 连接
  function initWebSocket() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = protocol + '//' + window.location.host;

    try {
      ws = new WebSocket(wsUrl);
      ws.onopen = function() {
        updateServiceStatus('正常', 'risk-safe');
      };
      ws.onmessage = function(event) {
        try {
          const message = JSON.parse(event.data);
          if (message.type === 'alert') {
            addRealtimeAlert(message.data);
          }
        } catch (e) {
          console.error('WebSocket message parse error:', e);
        }
      };
      ws.onclose = function() {
        updateServiceStatus('断开', 'risk-critical');
        setTimeout(initWebSocket, 5000);
      };
      ws.onerror = function() {
        updateServiceStatus('异常', 'risk-critical');
      };
    } catch (e) {
      updateServiceStatus('异常', 'risk-critical');
    }
  }

  // 更新服务状态
  function updateServiceStatus(text, className) {
    const el = document.getElementById('service-status');
    if (el) {
      el.textContent = text;
      el.className = className;
    }
  }

  // 初始化图表
  function initCharts() {
    // 风险分布饼图
    const riskPieDom = document.getElementById('risk-pie-chart');
    if (riskPieDom) {
      riskPieChart = echarts.init(riskPieDom);
      riskPieChart.setOption(getRiskPieOption());
    }

    // 费用排行榜
    const feeRankDom = document.getElementById('fee-rank-chart');
    if (feeRankDom) {
      feeRankChart = echarts.init(feeRankDom);
      feeRankChart.setOption(getFeeRankOption());
    }

    // 科室预警统计
    const deptAlertDom = document.getElementById('dept-alert-chart');
    if (deptAlertDom) {
      deptAlertChart = echarts.init(deptAlertDom);
      deptAlertChart.setOption(getDeptAlertOption());
    }

    // DRG 费用对比箱线图
    const drgCompareDom = document.getElementById('drg-comparison-chart');
    if (drgCompareDom) {
      drgComparisonChart = echarts.init(drgCompareDom);
      drgComparisonChart.setOption(getDrgComparisonOption());
    }

    // 响应式
    window.addEventListener('resize', function() {
      if (riskPieChart) riskPieChart.resize();
      if (feeRankChart) feeRankChart.resize();
      if (deptAlertChart) deptAlertChart.resize();
      if (drgComparisonChart) drgComparisonChart.resize();
    });
  }

  // 风险分布饼图配置
  function getRiskPieOption() {
    return {
      tooltip: {
        trigger: 'item',
        formatter: '{b}: {c} ({d}%)'
      },
      legend: {
        orient: 'vertical',
        left: 'left',
        textStyle: { color: '#c9d1d9' }
      },
      series: [{
        type: 'pie',
        radius: ['40%', '70%'],
        center: ['60%', '50%'],
        data: [
          { value: 0, name: '安全', itemStyle: { color: '#28a745' } },
          { value: 0, name: '关注', itemStyle: { color: '#ffc107' } },
          { value: 0, name: '警告', itemStyle: { color: '#ff9800' } },
          { value: 0, name: '危险', itemStyle: { color: '#dc3545' } }
        ],
        label: { color: '#c9d1d9' },
        emphasis: {
          label: { fontSize: 14, fontWeight: 'bold' }
        }
      }]
    };
  }

  // 费用排行榜配置
  function getFeeRankOption() {
    return {
      tooltip: { trigger: 'axis' },
      grid: { left: '3%', right: '10%', bottom: '3%', top: '3%', containLabel: true },
      xAxis: { type: 'value', axisLabel: { color: '#c9d1d9', formatter: '¥{value}' } },
      yAxis: {
        type: 'category',
        data: [],
        axisLabel: { color: '#c9d1d9' }
      },
      series: [{
        type: 'bar',
        data: [],
        itemStyle: {
          color: function(params) {
            const colors = ['#dc3545', '#ff9800', '#ffc107', '#28a745'];
            return colors[params.dataIndex % colors.length];
          }
        },
        label: { show: true, position: 'right', formatter: '¥{c}', color: '#c9d1d9' }
      }]
    };
  }

  // 科室预警统计配置
  function getDeptAlertOption() {
    return {
      tooltip: { trigger: 'axis' },
      legend: {
        data: ['警告', '危险'],
        textStyle: { color: '#c9d1d9' }
      },
      grid: { left: '3%', right: '4%', bottom: '3%', top: '15%', containLabel: true },
      xAxis: {
        type: 'category',
        data: [],
        axisLabel: { color: '#c9d1d9' }
      },
      yAxis: { type: 'value', axisLabel: { color: '#c9d1d9' } },
      series: [
        {
          name: '警告',
          type: 'bar',
          stack: '总量',
          data: [],
          itemStyle: { color: '#ff9800' }
        },
        {
          name: '危险',
          type: 'bar',
          stack: '总量',
          data: [],
          itemStyle: { color: '#dc3545' }
        }
      ]
    };
  }

  // DRG 费用对比箱线图配置
  function getDrgComparisonOption() {
    return {
      tooltip: {
        trigger: 'item',
        backgroundColor: 'rgba(50, 50, 50, 0.9)',
        borderColor: '#333',
        textStyle: { color: '#fff' }
      },
      grid: { left: '3%', right: '4%', bottom: '3%', top: '3%', containLabel: true },
      xAxis: {
        type: 'category',
        data: [],
        axisLabel: { color: '#c9d1d9' }
      },
      yAxis: {
        type: 'value',
        name: '费用 (元)',
        axisLabel: { color: '#c9d1d9', formatter: '¥{value}' }
      },
      series: [{
        type: 'boxplot',
        data: [],
        itemStyle: { color: '#58a6ff', borderColor: '#1f6feb' }
      }]
    };
  }

  // 加载仪表盘数据
  function loadDashboardData() {
    loadRiskStats();
    loadPatientData();
    loadDrgComparisonData();
  }

  // 加载风险统计
  function loadRiskStats() {
    fetch(API_BASE + '/alert/stats')
      .then(function(res) { return res.json(); })
      .then(function(data) {
        if (data.success !== false) {
          const stats = data.data || data;
          updateRiskStats(stats.riskDistribution || {});
        }
      })
      .catch(function(err) {
        console.error('Failed to load risk stats:', err);
      });
  }

  // 加载患者数据
  function loadPatientData() {
    fetch(API_BASE + '/patient')
      .then(function(res) { return res.json(); })
      .then(function(data) {
        const patients = data.patients || data || [];
        updateFeeRankChart(patients);
        updateDeptAlertChart(patients);
      })
      .catch(function(err) {
        console.error('Failed to load patient data:', err);
      });
  }

  // 更新风险统计卡片
  function updateRiskStats(stats) {
    const statSafe = document.getElementById('stat-safe');
    const statAttention = document.getElementById('stat-attention');
    const statWarning = document.getElementById('stat-warning');
    const statCritical = document.getElementById('stat-critical');

    if (statSafe) statSafe.textContent = stats.safe || 0;
    if (statAttention) statAttention.textContent = stats.attention || 0;
    if (statWarning) statWarning.textContent = stats.warning || 0;
    if (statCritical) statCritical.textContent = stats.critical || 0;

    if (riskPieChart) {
      riskPieChart.setOption({
        series: [{
          data: [
            { value: stats.safe || 0, name: '安全', itemStyle: { color: '#28a745' } },
            { value: stats.attention || 0, name: '关注', itemStyle: { color: '#ffc107' } },
            { value: stats.warning || 0, name: '警告', itemStyle: { color: '#ff9800' } },
            { value: stats.critical || 0, name: '危险', itemStyle: { color: '#dc3545' } }
          ]
        }]
      });
    }
  }

  // 更新费用排行榜
  function updateFeeRankChart(patients) {
    if (!feeRankChart) return;

    // 按费用排序取前10
    const sorted = patients.slice().sort(function(a, b) {
      return (b.currentFee || 0) - (a.currentFee || 0);
    }).slice(0, 10);

    const yData = sorted.map(function(p) { return p.id; });
    const xData = sorted.map(function(p) { return p.currentFee || 0; });

    feeRankChart.setOption({
      yAxis: { data: yData },
      series: [{ data: xData }]
    });

    // 更新 DRG 下拉框选项
    const drgSelect = document.getElementById('drg-select');
    if (drgSelect) {
      const uniqueDrgs = [];
      patients.forEach(function(p) {
        if (p.drgCode && uniqueDrgs.indexOf(p.drgCode) === -1) {
          uniqueDrgs.push(p.drgCode);
        }
      });
      drgSelect.innerHTML = '<option value="">选择 DRG 分组...</option>' +
        uniqueDrgs.map(function(code) {
          return '<option value="' + code + '">' + code + '</option>';
        }).join('');
    }
  }

  // 更新科室预警统计
  function updateDeptAlertChart(patients) {
    if (!deptAlertChart) return;

    // 按科室分组
    const deptMap = {};
    patients.forEach(function(p) {
      const dept = p.department || '未知科室';
      if (!deptMap[dept]) {
        deptMap[dept] = { warning: 0, critical: 0 };
      }
      if (p.riskLevel === 'warning') deptMap[dept].warning++;
      if (p.riskLevel === 'critical') deptMap[dept].critical++;
    });

    const depts = Object.keys(deptMap);
    const warningData = depts.map(function(d) { return deptMap[d].warning; });
    const criticalData = depts.map(function(d) { return deptMap[d].critical; });

    deptAlertChart.setOption({
      xAxis: { data: depts },
      series: [
        { name: '警告', data: warningData },
        { name: '危险', data: criticalData }
      ]
    });
  }

  // 加载 DRG 对比数据
  function loadDrgComparisonData() {
    const drgCode = document.getElementById('drg-select').value;
    const compareType = document.getElementById('drg-compare-type').value;

    if (!drgCode) {
      if (drgComparisonChart) {
        drgComparisonChart.setOption(getDrgComparisonOption());
      }
      return;
    }

    const url = API_BASE + '/analysis/drg/' + encodeURIComponent(drgCode) + '/' + compareType;
    fetch(url)
      .then(function(res) { return res.json(); })
      .then(function(data) {
        if (data.success !== false && data.data) {
          updateDrgComparisonChart(data.data);
        }
      })
      .catch(function() {
        // 使用示例数据
        updateDrgComparisonChart(getSampleDrgData());
      });
  }

  // 更新 DRG 对比图表
  function updateDrgComparisonChart(data) {
    if (!drgComparisonChart) return;

    const categories = data.categories || [];
    const boxData = data.boxData || [];

    drgComparisonChart.setOption({
      xAxis: { data: categories },
      series: [{
        type: 'boxplot',
        data: boxData
      }]
    });
  }

  // 示例 DRG 数据（当 API 不可用时）
  function getSampleDrgData() {
    return {
      categories: ['心内科', '神内科', '呼吸科', '消化科'],
      boxData: [
        [2000, 3500, 4500, 6000, 8000],
        [1500, 3000, 4000, 5500, 7000],
        [1800, 2800, 3800, 5000, 6500],
        [2200, 3800, 4800, 6200, 8500]
      ]
    };
  }

  // 添加实时预警
  function addRealtimeAlert(alertData) {
    const container = document.getElementById('realtime-alerts');
    if (!container) return;

    let riskClass = '';
    if (alertData.riskLevel === 'critical') riskClass = 'critical';
    else if (alertData.riskLevel === 'warning') riskClass = 'warning';

    const timeStr = new Date().toLocaleTimeString('zh-CN');
    const html = '<div class="realtime-alert-item ' + riskClass + '">' +
      '<span class="realtime-alert-time">' + timeStr + '</span>' +
      '<span>' + (alertData.patientId || '患者') + ' - ' + (alertData.message || '新预警') + '</span>' +
      '</div>' + container.innerHTML;

    container.innerHTML = html;

    // 只保留最近10条
    const items = container.querySelectorAll('.realtime-alert-item');
    if (items.length > 10) {
      items[items.length - 1].remove();
    }
  }

  // 自动刷新（每5秒）
  function startAutoRefresh() {
    if (refreshInterval) {
      clearInterval(refreshInterval);
    }
    refreshInterval = setInterval(function() {
      loadDashboardData();
    }, 5000);
  }

  // 页面加载完成后初始化
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeDashboard);
  } else {
    initializeDashboard();
  }

  // 暴露给全局
  window.DashboardApp = {
    loadDashboardData: loadDashboardData,
    toggleFullscreen: toggleFullscreen
  };
})();
