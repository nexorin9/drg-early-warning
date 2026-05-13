/**
 * 患者费用趋势线图模块
 * 功能：展示指定患者费用随医嘱录入的变化，支持多患者对比和标准费用参考线
 */

(function() {
  'use strict';

  // 图表实例
  let chartInstance = null;

  // 刷新定时器
  let refreshTimer = null;

  // 刷新间隔（毫秒）
  const REFRESH_INTERVAL = 10000;

  // 多患者对比颜色
  const PATIENT_COLORS = [
    '#667eea', // 紫色
    '#f093fb', // 粉色
    '#4facfe'  // 蓝色
  ];

  // 当前选中的患者 ID 列表（最多3个）
  let selectedPatients = [];

  // 患者标准费用映射
  let patientStandardFees = {};

  /**
   * 初始化费用趋势折线图
   * @param {string} containerId - 图表容器 ID
   * @param {function} onPatientSelect - 点击患者回调函数 (patientId: string) => void
   */
  function initFeeTrend(containerId, onPatientSelect) {
    const chartDom = document.getElementById(containerId);
    if (!chartDom) {
      console.error('[FeeTrend] 图表容器不存在:', containerId);
      return null;
    }

    chartInstance = echarts.init(chartDom);

    // 初始配置
    const option = {
      tooltip: {
        trigger: 'axis',
        formatter: function(params) {
          if (!params || params.length === 0) return '';
          const firstParam = params[0];
          let result = `${firstParam.name}<br/>`;
          params.forEach(function(param) {
            if (param.seriesName !== '标准费用') {
              result += `${param.marker} ${param.seriesName}: ¥${param.value.toFixed(2)}<br/>`;
            }
          });
          // 检查是否有标准费用线
          const standardFeeParam = params.find(function(p) { return p.seriesName === '标准费用'; });
          if (standardFeeParam) {
            result += `${standardFeeParam.marker} ${standardFeeParam.seriesName}: ¥${standardFeeParam.value.toFixed(2)}`;
          }
          return result;
        },
        backgroundColor: 'rgba(50, 50, 50, 0.9)',
        borderColor: '#333',
        textStyle: { color: '#fff' }
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '3%',
        top: '10%',
        containLabel: true
      },
      legend: {
        data: [],
        top: 0,
        textStyle: { fontSize: 10 }
      },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: []
      },
      yAxis: {
        type: 'value',
        name: '费用 (元)',
        axisLabel: {
          formatter: '¥{value}'
        }
      },
      series: []
    };

    chartInstance.setOption(option);

    // 点击事件：点击某患者线选中该患者
    if (typeof onPatientSelect === 'function') {
      chartInstance.on('click', function(params) {
        if (params.seriesName && params.seriesName !== '标准费用') {
          onPatientSelect(params.seriesName);
        }
      });
    }

    // 响应式调整
    window.addEventListener('resize', handleResize);

    return chartInstance;
  }

  /**
   * 获取患者趋势数据
   * @param {string} patientId - 患者 ID
   * @returns {Promise<object>} 返回患者费用历史
   */
  function fetchPatientTrend(patientId) {
    return Promise.all([
      fetch(`/api/patient/${patientId}`).then(function(res) { return res.json(); }),
      fetch(`/api/order/${patientId}/history`).then(function(res) { return res.json(); }).catch(function() { return { orders: [] }; })
    ]).then(function(results) {
      var patient = results[0];
      var orderData = results[1];
      var orders = orderData.orders || [];

      // 计算累计费用
      var cumulative = 0;
      var data = orders.map(function(order, index) {
        cumulative += order.fee || 0;
        return {
          name: '#' + (index + 1),
          value: cumulative,
          orderName: order.orderName || order.name || '医嘱' + (index + 1),
          timestamp: order.timestamp
        };
      });

      return {
        patientId: patientId,
        patientName: patient.name || patientId,
        standardFee: patient.standardFee || 6000,
        currentFee: patient.currentFee || 0,
        riskLevel: patient.riskLevel || 'safe',
        orders: data,
        color: PATIENT_COLORS[selectedPatients.indexOf(patientId) % PATIENT_COLORS.length]
      };
    }).catch(function(err) {
      console.error('[FeeTrend] fetchPatientTrend 失败:', err);
      return null;
    });
  }

  /**
   * 录入医嘱后刷新图表
   * @param {string} patientId - 患者 ID
   * @param {object} newOrder - 新医嘱对象 { orderName, fee }
   * @param {function} callback - 回调函数
   */
  function addOrderAndUpdate(patientId, newOrder, callback) {
    fetchPatientTrend(patientId).then(function(patientData) {
      if (patientData) {
        // 找到当前患者在线数据中的最后一个值
        var lastValue = 0;
        if (patientData.orders && patientData.orders.length > 0) {
          lastValue = patientData.orders[patientData.orders.length - 1].value;
        }

        // 计算新的累计费用
        var newValue = lastValue + (newOrder.fee || 0);
        var newDataPoint = {
          name: '#' + (patientData.orders.length + 1),
          value: newValue,
          orderName: newOrder.orderName || '新医嘱',
          timestamp: new Date().toISOString()
        };

        patientData.orders.push(newDataPoint);
        updateFeeTrendChart([patientData]);
      }

      if (typeof callback === 'function') {
        callback(patientData);
      }
    });
  }

  /**
   * 更新图表数据
   * @param {Array} patientsData - 患者数据数组 [{ patientId, patientName, standardFee, orders, color }]
   */
  function updateFeeTrendChart(patientsData) {
    if (!chartInstance) {
      console.warn('[FeeTrend] 图表实例未初始化');
      return;
    }

    if (!patientsData || patientsData.length === 0) {
      chartInstance.setOption({
        xAxis: { data: [] },
        series: []
      });
      return;
    }

    // 计算所有患者共用的 x 轴标签（取第一个患者的）
    var firstPatient = patientsData[0];
    var xAxisData = firstPatient.orders.map(function(o) { return o.name; });

    // 构建 series 数据
    var series = [];

    // 添加标准费用参考线（取第一个患者的标准费用）
    var standardFee = firstPatient.standardFee || 6000;
    series.push({
      name: '标准费用',
      type: 'line',
      smooth: true,
      data: xAxisData.map(function() { return standardFee; }),
      lineStyle: {
        color: '#dc3545',
        type: 'dashed',
        width: 2
      },
      symbol: 'none',
      tooltip: {
        show: true,
        formatter: function(params) {
          return '标准费用: ¥' + standardFee.toFixed(2);
        }
      },
      z: 0
    });

    // 添加每个患者的数据线
    patientsData.forEach(function(patient, index) {
      if (!patient.orders || patient.orders.length === 0) return;

      var color = patient.color || PATIENT_COLORS[index % PATIENT_COLORS.length];
      var yData = patient.orders.map(function(o) { return o.value; });

      series.push({
        name: patient.patientId,
        type: 'line',
        smooth: true,
        data: yData,
        lineStyle: {
          color: color,
          width: 2
        },
        itemStyle: {
          color: color
        },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: color.replace(')', ', 0.4)').replace('rgb', 'rgba') },
              { offset: 1, color: color.replace(')', ', 0.05)').replace('rgb', 'rgba') }
            ]
          }
        },
        symbol: 'circle',
        symbolSize: 6,
        tooltip: {
          formatter: function(params) {
            if (params.seriesName === '标准费用') return '';
            var order = patient.orders[params.dataIndex];
            return `${params.seriesName}<br/>费用: ¥${params.value.toFixed(2)}<br/>医嘱: ${order.orderName || params.name}`;
          }
        },
        z: index + 1
      });

      // 更新标准费用映射
      patientStandardFees[patient.patientId] = patient.standardFee;
    });

    // 更新图例
    var legendData = series.filter(function(s) { return s.name !== '标准费用'; }).map(function(s) { return s.name; });

    chartInstance.setOption({
      xAxis: { data: xAxisData },
      legend: { data: legendData },
      series: series
    });
  }

  /**
   * 添加患者到对比列表
   * @param {string} patientId - 患者 ID
   * @param {function} callback - 添加后的回调函数
   */
  function addPatientComparison(patientId, callback) {
    if (selectedPatients.length >= 3) {
      console.warn('[FeeTrend] 最多支持3个患者对比');
      return;
    }

    if (selectedPatients.indexOf(patientId) !== -1) {
      console.warn('[FeeTrend] 患者已在对比列表中:', patientId);
      return;
    }

    selectedPatients.push(patientId);

    // 加载该患者数据
    fetchPatientTrend(patientId).then(function(patientData) {
      if (patientData) {
        // 重新加载所有选中患者的数据
        reloadAllPatients().then(function(allData) {
          updateFeeTrendChart(allData);
          if (typeof callback === 'function') {
            callback(allData);
          }
        });
      }
    });
  }

  /**
   * 从对比列表移除患者
   * @param {string} patientId - 患者 ID
   * @param {function} callback - 移除后的回调函数
   */
  function removePatientComparison(patientId, callback) {
    var index = selectedPatients.indexOf(patientId);
    if (index === -1) return;

    selectedPatients.splice(index, 1);
    delete patientStandardFees[patientId];

    if (selectedPatients.length === 0) {
      updateFeeTrendChart([]);
    } else {
      reloadAllPatients().then(function(allData) {
        updateFeeTrendChart(allData);
        if (typeof callback === 'function') {
          callback(allData);
        }
      });
    }
  }

  /**
   * 重新加载所有选中患者的数据
   * @returns {Promise<Array>} 返回所有患者数据
   */
  function reloadAllPatients() {
    var promises = selectedPatients.map(function(patientId) {
      return fetchPatientTrend(patientId);
    });

    return Promise.all(promises).then(function(results) {
      return results.filter(function(r) { return r !== null; });
    });
  }

  /**
   * 获取风险档位标签
   * @param {string} riskLevel - 风险档位
   * @returns {string} 风险标签
   */
  function getRiskLabel(riskLevel) {
    var map = {
      'safe': '安全',
      'attention': '关注',
      'warning': '警告',
      'critical': '危险'
    };
    return map[riskLevel] || '未知';
  }

  /**
   * 获取风险档位颜色
   * @param {string} riskLevel - 风险档位
   * @returns {string} 颜色值
   */
  function getRiskColor(riskLevel) {
    var map = {
      'safe': '#28a745',
      'attention': '#ffc107',
      'warning': '#ff9800',
      'critical': '#dc3545'
    };
    return map[riskLevel] || '#999';
  }

  /**
   * 显示风险档位标签
   * @param {Array} patients - 患者数据数组
   */
  function showRiskLabels(patients) {
    var riskLabelContainer = document.getElementById('risk-labels');
    if (!riskLabelContainer) return;

    if (!patients || patients.length === 0) {
      riskLabelContainer.innerHTML = '';
      return;
    }

    var html = '';
    patients.forEach(function(patient) {
      var color = getRiskColor(patient.riskLevel);
      var label = getRiskLabel(patient.riskLevel);
      html += '<span class="risk-label" style="background-color:' + color + ';">' + patient.patientId + ': ' + label + '</span>';
    });

    riskLabelContainer.innerHTML = html;
  }

  /**
   * 开始自动刷新
   * @param {number} interval - 刷新间隔（毫秒）
   * @param {function} dataFetcher - 数据获取函数 () => Promise
   */
  function startAutoRefresh(interval, dataFetcher) {
    stopAutoRefresh();
    if (typeof dataFetcher === 'function') {
      refreshTimer = setInterval(function() {
        dataFetcher().then(function(patientsData) {
          if (patientsData && patientsData.length > 0) {
            updateFeeTrendChart(patientsData);
          }
        });
      }, interval || REFRESH_INTERVAL);
    }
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
    selectedPatients = [];
    patientStandardFees = {};
  }

  /**
   * 获取图表实例
   */
  function getChartInstance() {
    return chartInstance;
  }

  /**
   * 获取当前选中的患者列表
   */
  function getSelectedPatients() {
    return selectedPatients.slice();
  }

  /**
   * 清除所有患者对比
   */
  function clearAll() {
    selectedPatients = [];
    patientStandardFees = {};
    updateFeeTrendChart([]);
  }

  // 导出模块
  window.FeeTrendChart = {
    init: initFeeTrend,
    fetchTrend: fetchPatientTrend,
    addOrderAndUpdate: addOrderAndUpdate,
    update: updateFeeTrendChart,
    addPatient: addPatientComparison,
    removePatient: removePatientComparison,
    reloadAll: reloadAllPatients,
    showRiskLabels: showRiskLabels,
    startAutoRefresh: startAutoRefresh,
    stopAutoRefresh: stopAutoRefresh,
    dispose: dispose,
    getInstance: getChartInstance,
    getSelectedPatients: getSelectedPatients,
    clearAll: clearAll
  };

})();