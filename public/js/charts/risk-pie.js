/**
 * 风险分布饼图模块
 * 功能：展示当前所有患者的风险档位分布，提供交互式筛选
 */

(function() {
  'use strict';

  // 饼图实例
  let chartInstance = null;

  // 刷新定时器
  let refreshTimer = null;

  // 刷新间隔（毫秒）
  const REFRESH_INTERVAL = 10000;

  // 风险档位配色
  const RISK_COLORS = {
    safe: '#28a745',
    attention: '#ffc107',
    warning: '#ff9800',
    critical: '#dc3545'
  };

  // 风险档位名称映射
  const RISK_LABELS = {
    safe: '安全 (Safe)',
    attention: '关注 (Attention)',
    warning: '警告 (Warning)',
    critical: '危险 (Critical)'
  };

  /**
   * 初始化饼图
   * @param {string} containerId - 图表容器 ID
   * @param {function} onRiskLevelClick - 点击风险档位回调函数 (riskLevel: string) => void
   */
  function initRiskPie(containerId, onRiskLevelClick) {
    const chartDom = document.getElementById(containerId);
    if (!chartDom) {
      console.error('[RiskPie] 图表容器不存在:', containerId);
      return null;
    }

    chartInstance = echarts.init(chartDom);

    // 初始配置
    const option = {
      tooltip: {
        trigger: 'item',
        formatter: function(params) {
          return `${params.name}<br/>患者数: ${params.value} (${params.percent}%)`;
        },
        backgroundColor: 'rgba(50, 50, 50, 0.9)',
        borderColor: '#333',
        textStyle: {
          color: '#fff'
        }
      },
      legend: {
        orient: 'vertical',
        left: 'left',
        top: 'middle',
        textStyle: {
          fontSize: 11,
          color: '#333'
        },
        itemWidth: 14,
        itemHeight: 14,
        itemGap: 8
      },
      series: [{
        type: 'pie',
        radius: ['40%', '70%'],
        center: ['60%', '50%'],
        avoidLabelOverlap: true,
        itemStyle: {
          borderRadius: 6,
          borderColor: '#fff',
          borderWidth: 2
        },
        label: {
          show: false,
          position: 'outside',
          formatter: '{b}: {c}',
          color: '#333'
        },
        emphasis: {
          label: {
            show: true,
            fontSize: 14,
            fontWeight: 'bold'
          },
          itemStyle: {
            shadowBlur: 10,
            shadowOffsetX: 0,
            shadowColor: 'rgba(0, 0, 0, 0.5)'
          }
        },
        labelLine: {
          show: false,
          length: 10,
          length2: 15
        },
        data: [
          { value: 0, name: RISK_LABELS.safe, itemStyle: { color: RISK_COLORS.safe }, riskLevel: 'safe' },
          { value: 0, name: RISK_LABELS.attention, itemStyle: { color: RISK_COLORS.attention }, riskLevel: 'attention' },
          { value: 0, name: RISK_LABELS.warning, itemStyle: { color: RISK_COLORS.warning }, riskLevel: 'warning' },
          { value: 0, name: RISK_LABELS.critical, itemStyle: { color: RISK_COLORS.critical }, riskLevel: 'critical' }
        ]
      }]
    };

    chartInstance.setOption(option);

    // 点击事件：点击某档位筛选对应患者列表
    if (typeof onRiskLevelClick === 'function') {
      chartInstance.on('click', function(params) {
        if (params.data && params.data.riskLevel) {
          onRiskLevelClick(params.data.riskLevel);
        }
      });
    }

    // 响应式调整
    window.addEventListener('resize', handleResize);

    return chartInstance;
  }

  /**
   * 从 API 获取风险统计数据
   * @returns {Promise<object>} 返回风险统计数据
   */
  function fetchRiskStats() {
    return fetch('/api/alert/stats')
      .then(function(res) {
        if (!res.ok) {
          throw new Error('获取风险统计失败: ' + res.status);
        }
        return res.json();
      })
      .then(function(response) {
        // API 返回结构: { success: true, data: { riskDistribution: { safe, attention, warning, critical } } }
        if (response.success && response.data && response.data.riskDistribution) {
          return response.data.riskDistribution;
        }
        // 兼容旧格式或其他返回结构
        return response.data || response;
      })
      .catch(function(err) {
        console.error('[RiskPie] fetchRiskStats 失败:', err);
        // 返回默认值
        return { safe: 0, attention: 0, warning: 0, critical: 0 };
      });
  }

  /**
   * 更新饼图数据
   * @param {object} stats - 风险统计数据 { safe, attention, warning, critical }
   */
  function updateRiskPie(stats) {
    if (!chartInstance) {
      console.warn('[RiskPie] 图表实例未初始化');
      return;
    }

    // 提取风险分布数据
    const data = [
      {
        value: stats.safe || 0,
        name: RISK_LABELS.safe,
        itemStyle: { color: RISK_COLORS.safe },
        riskLevel: 'safe'
      },
      {
        value: stats.attention || 0,
        name: RISK_LABELS.attention,
        itemStyle: { color: RISK_COLORS.attention },
        riskLevel: 'attention'
      },
      {
        value: stats.warning || 0,
        name: RISK_LABELS.warning,
        itemStyle: { color: RISK_COLORS.warning },
        riskLevel: 'warning'
      },
      {
        value: stats.critical || 0,
        name: RISK_LABELS.critical,
        itemStyle: { color: RISK_COLORS.critical },
        riskLevel: 'critical'
      }
    ];

    chartInstance.setOption({
      series: [{
        data: data
      }]
    });
  }

  /**
   * 获取完整统计数据（包含百分比）
   * @returns {Promise<object>} 返回完整统计数据
   */
  function fetchFullStats() {
    return fetch('/api/alert/stats')
      .then(function(res) {
        return res.json();
      })
      .then(function(response) {
        return response.data || response;
      })
      .catch(function(err) {
        console.error('[RiskPie] fetchFullStats 失败:', err);
        return null;
      });
  }

  /**
   * 刷新饼图数据
   */
  function refresh() {
    fetchRiskStats().then(function(stats) {
      updateRiskPie(stats);
    });
  }

  /**
   * 开始自动刷新
   * @param {number} interval - 刷新间隔（毫秒），默认 10 秒
   */
  function startAutoRefresh(interval) {
    stopAutoRefresh(); // 先停止之前的
    refreshTimer = setInterval(refresh, interval || REFRESH_INTERVAL);
  }

  /**
   * 停止自动刷新
   */
  function stopAutoRefresh() {
    if (refreshTimer) {
      clearInterval(refreshTimer);
      refreshTimer = null;
    }
  }

  /**
   * 响应式调整
   */
  function handleResize() {
    if (chartInstance) {
      chartInstance.resize();
    }
  }

  /**
   * 销毁图表
   */
  function dispose() {
    stopAutoRefresh();
    window.removeEventListener('resize', handleResize);
    if (chartInstance) {
      chartInstance.dispose();
      chartInstance = null;
    }
  }

  /**
   * 获取图表实例
   */
  function getChartInstance() {
    return chartInstance;
  }

  // 导出模块
  window.RiskPieChart = {
    init: initRiskPie,
    fetchStats: fetchRiskStats,
    fetchFullStats: fetchFullStats,
    update: updateRiskPie,
    refresh: refresh,
    startAutoRefresh: startAutoRefresh,
    stopAutoRefresh: stopAutoRefresh,
    dispose: dispose,
    getInstance: getChartInstance
  };

})();