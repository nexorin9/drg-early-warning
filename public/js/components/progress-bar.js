/**
 * 费用进度条组件
 * 实时显示当前费用占标准费用的百分比，进度条颜色随风险档位变化
 */

class FeeProgressBar {
  constructor(options = {}) {
    this.containerId = options.containerId || 'fee-progress';
    this.currentEl = options.currentEl || 'fee-current';
    this.standardEl = options.standardEl || 'fee-standard';
    this.badgeEl = options.badgeEl || 'risk-badge';
    this.progressEl = document.getElementById(this.containerId);

    // 风险档位阈值配置
    this.thresholds = {
      safe: { min: 0, max: 0.6, color: '#21ba45', label: 'safe' },
      attention: { min: 0.6, max: 0.8, color: '#fbbd08', label: 'attention' },
      warning: { min: 0.8, max: 1.0, color: '#ff9800', label: 'warning' },
      critical: { min: 1.0, max: Infinity, color: '#db2828', label: 'critical' }
    };

    this.currentFee = 0;
    this.standardFee = 0;
    this.currentLevel = 'safe';

    this.init();
  }

  init() {
    if (this.progressEl) {
      this.progressEl.className = 'ui progress';
    }
  }

  /**
   * 更新进度条显示
   * @param {number} currentFee - 当前费用
   * @param {number} standardFee - 标准费用
   * @param {string} riskLevel - 风险档位
   */
  update(currentFee, standardFee, riskLevel = null) {
    this.currentFee = currentFee;
    this.standardFee = standardFee;

    // 计算风险档位
    if (!riskLevel) {
      const ratio = standardFee > 0 ? currentFee / standardFee : 0;
      riskLevel = this.getRiskLevel(ratio);
    }
    this.currentLevel = riskLevel;

    // 更新费用显示
    const currentEl = document.getElementById(this.currentEl);
    const standardEl = document.getElementById(this.standardEl);
    if (currentEl) currentEl.textContent = currentFee.toFixed(2);
    if (standardEl) standardEl.textContent = standardFee.toFixed(2);

    // 计算百分比
    const percent = standardFee > 0 ? Math.min((currentFee / standardFee) * 100, 100) : 0;
    const ratio = standardFee > 0 ? currentFee / standardFee : 0;

    // 更新进度条
    if (this.progressEl) {
      const levelConfig = this.thresholds[riskLevel] || this.thresholds.safe;

      // 设置进度条颜色
      const barEl = this.progressEl.querySelector('.bar');
      if (barEl) {
        barEl.style.backgroundColor = levelConfig.color;
        barEl.style.transition = 'width 0.5s ease-out, background-color 0.3s ease';
      }

      // 设置进度条百分比和颜色
      $(this.progressEl).progress({
        percent: percent,
        text: {
          active: `${percent.toFixed(1)}%`,
          value: `${currentFee.toFixed(2)} / ${standardFee.toFixed(2)}`
        }
      });
    }

    // 更新风险徽章
    this.updateRiskBadge(riskLevel);

    return { percent, riskLevel };
  }

  /**
   * 根据费用比例获取风险档位
   */
  getRiskLevel(ratio) {
    if (ratio >= 1.0) return 'critical';
    if (ratio >= 0.8) return 'warning';
    if (ratio >= 0.6) return 'attention';
    return 'safe';
  }

  /**
   * 更新风险徽章
   */
  updateRiskBadge(riskLevel) {
    const badgeEl = document.getElementById(this.badgeEl);
    if (!badgeEl) return;

    const levelConfig = this.thresholds[riskLevel] || this.thresholds.safe;
    const labels = {
      safe: 'safe - 安全',
      attention: 'attention - 关注',
      warning: 'warning - 预警',
      critical: 'critical - 危险'
    };

    badgeEl.innerHTML = `<span class="ui label" style="background-color: ${levelConfig.color}; color: white;">${labels[riskLevel] || riskLevel}</span>`;
  }

  /**
   * 获取阈值标注信息
   */
  getThresholdMarkers() {
    return [
      { position: 60, label: '60%' },
      { position: 80, label: '80%' },
      { position: 100, label: '100%' }
    ];
  }

  /**
   * 触发预警动画效果
   */
  flashWarning() {
    if (this.currentLevel === 'critical' || this.currentLevel === 'warning') {
      const barEl = this.progressEl?.querySelector('.bar');
      if (barEl) {
        barEl.classList.add('flash-warning');
        setTimeout(() => barEl.classList.remove('flash-warning'), 1000);
      }
    }
  }

  /**
   * 绑定患者选择事件
   */
  bindPatientSelect(callback) {
    this.onPatientSelect = callback;
  }
}

// 创建全局实例
window.FeeProgressBar = FeeProgressBar;