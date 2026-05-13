/**
 * 预警列表组件
 * 功能：显示实时预警记录，支持滚动加载、标记已读、声音提醒
 */
(function() {
  'use strict';

  // 预警列表类
  class AlertList {
    constructor(options = {}) {
      this.apiBase = options.apiBase || '/api';
      this.onMarkRead = options.onMarkRead || function() {};
      this.onPatientClick = options.onPatientClick || function() {};

      this.alerts = [];
      this.currentPage = 1;
      this.pageSize = 20;
      this.isLoading = false;
      this.hasMore = true;

      // 声音提醒开关
      this.soundEnabled = options.soundEnabled !== false;

      // 最后一次 critical 预警时间（防止重复提醒）
      this.lastCriticalTime = 0;

      this.init();
    }

    init() {
      this.bindScrollEvents();
      this.loadAlerts();
    }

    bindScrollEvents() {
      const container = document.getElementById('alert-list');
      if (!container) return;

      // 使用 Intersection Observer 检测滚动到底部
      this.setupInfiniteScroll(container);
    }

    setupInfiniteScroll(container) {
      // 创建 sentinel 元素用于检测滚动到底部
      const sentinel = document.createElement('div');
      sentinel.className = 'scroll-sentinel';
      sentinel.style.height = '1px';
      container.appendChild(sentinel);

      const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting && this.hasMore && !this.isLoading) {
            this.loadMore();
          }
        });
      }, { threshold: 0.1 });

      observer.observe(sentinel);
      this.scrollObserver = observer;
    }

    /**
     * 从 API 获取预警数据
     */
    fetchAlerts() {
      return fetch(`${this.apiBase}/alert/stats`)
        .then(res => res.json())
        .then(data => {
          if (data.success && data.data && data.data.alertStats) {
            return data.data.alertStats;
          }
          return { alerts: [], total: 0 };
        })
        .catch(err => {
          console.error('[AlertList] 获取预警失败:', err);
          return { alerts: [], total: 0 };
        });
    }

    /**
     * 获取最近预警（使用 /recent 端点支持分页）
     */
    fetchRecentAlerts(page = 1, limit = 20) {
      return fetch(`${this.apiBase}/alert/recent?limit=${limit}`)
        .then(res => res.json())
        .then(data => {
          if (data.success && data.data) {
            return {
              alerts: data.data,
              total: data.count || data.data.length
            };
          }
          return { alerts: [], total: 0 };
        })
        .catch(err => {
          console.error('[AlertList] 获取最近预警失败:', err);
          return { alerts: [], total: 0 };
        });
    }

    /**
     * 加载预警数据
     */
    loadAlerts() {
      if (this.isLoading) return;
      this.isLoading = true;

      this.fetchRecentAlerts(this.currentPage, this.pageSize)
        .then(result => {
          if (this.currentPage === 1) {
            this.alerts = result.alerts || [];
          } else {
            this.alerts = this.alerts.concat(result.alerts || []);
          }

          this.hasMore = this.alerts.length < result.total;
          this.renderAlerts(this.alerts);
          this.checkCriticalAlerts(this.alerts);
        })
        .catch(err => {
          console.error('[AlertList] 加载预警失败:', err);
        })
        .finally(() => {
          this.isLoading = false;
        });
    }

    /**
     * 加载更多（分页）
     */
    loadMore() {
      if (!this.hasMore || this.isLoading) return;
      this.currentPage++;
      this.loadAlerts();
    }

    /**
     * 刷新预警列表
     */
    refresh() {
      this.currentPage = 1;
      this.hasMore = true;
      this.loadAlerts();
    }

    /**
     * 渲染预警列表
     * @param {Array} alerts - 预警数据数组
     */
    renderAlerts(alerts) {
      const container = document.getElementById('alert-list');
      if (!container) return;

      if (!alerts || alerts.length === 0) {
        container.innerHTML = `
          <div class="empty-state">
            <i class="bell slash icon"></i>
            <p>暂无预警信息</p>
          </div>
        `;
        return;
      }

      // 检查是否有未读的 critical 预警
      const hasUnreadCritical = alerts.some(a =>
        a.riskLevel === 'critical' && !a.read
      );

      if (hasUnreadCritical && this.soundEnabled) {
        this.playCriticalAlertSound();
      }

      const html = alerts.map(alert => this.renderAlertItem(alert)).join('');

      // 如果是第一页，直接替换内容；否则追加
      if (this.currentPage === 1) {
        container.innerHTML = html;
      } else {
        // 移除空状态
        const emptyState = container.querySelector('.empty-state');
        if (emptyState) {
          emptyState.remove();
        }
        container.insertAdjacentHTML('beforeend', html);
      }

      // 绑定事件
      this.bindAlertEvents();
    }

    /**
     * 渲染单条预警
     */
    renderAlertItem(alert) {
      const alertClass = `alert-${alert.riskLevel || 'safe'}`;
      const riskLabel = this.getRiskLabel(alert.riskLevel);
      const readClass = alert.read ? 'read' : 'unread';

      return `
        <div class="alert-item ${alertClass} ${readClass}" data-alert-id="${alert.id || alert.alertId}">
          <div class="alert-header">
            <span class="alert-patient">${alert.patientId}</span>
            <span class="alert-time">${this.formatTime(alert.timestamp)}</span>
          </div>
          <div class="alert-message">${alert.message || this.getDefaultMessage(alert.riskLevel)}</div>
          <div class="alert-details">
            <span class="alert-fee">费用: ¥${(alert.currentFee || 0).toFixed(2)}</span>
            <span class="alert-risk-level risk-${alert.riskLevel}">${riskLabel}</span>
          </div>
          <div class="alert-advice">
            <strong>建议:</strong> ${alert.advice || this.getDefaultAdvice(alert.riskLevel)}
          </div>
          <div class="alert-actions">
            ${!alert.read ? `
              <button class="ui mini compact button mark-read-btn" data-alert-id="${alert.id || alert.alertId}">
                <i class="check icon"></i> 标记已读
              </button>
            ` : '<span class="already-read"><i class="check circle icon"></i> 已读</span>'}
            <button class="ui mini compact primary button view-patient-btn" data-patient-id="${alert.patientId}">
              <i class="user icon"></i> 查看患者
            </button>
          </div>
        </div>
      `;
    }

    /**
     * 绑定预警列表事件
     */
    bindAlertEvents() {
      const container = document.getElementById('alert-list');
      if (!container) return;

      // 标记已读按钮
      container.querySelectorAll('.mark-read-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const alertId = btn.dataset.alertId;
          this.markAsRead(alertId);
        });
      });

      // 查看患者按钮
      container.querySelectorAll('.view-patient-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const patientId = btn.dataset.patientId;
          this.onPatientClick(patientId);
        });
      });
    }

    /**
     * 标记预警为已读
     */
    markAsRead(alertId) {
      fetch(`${this.apiBase}/alert/${alertId}/read`, {
        method: 'PUT'
      })
        .then(res => res.json())
        .then(data => {
          if (data.success) {
            // 更新本地状态
            const alertItem = document.querySelector(`[data-alert-id="${alertId}"]`);
            if (alertItem) {
              alertItem.classList.remove('unread');
              alertItem.classList.add('read');
              const actionsDiv = alertItem.querySelector('.alert-actions');
              if (actionsDiv) {
                actionsDiv.innerHTML = '<span class="already-read"><i class="check circle icon"></i> 已读</span>';
              }
            }
            this.onMarkRead(alertId);
          }
        })
        .catch(err => {
          console.error('[AlertList] 标记已读失败:', err);
        });
    }

    /**
     * 检查 critical 预警并播放声音
     */
    checkCriticalAlerts(alerts) {
      const now = Date.now();
      const criticalAlerts = alerts.filter(a =>
        a.riskLevel === 'critical' && !a.read
      );

      if (criticalAlerts.length > 0 && this.soundEnabled) {
        // 防止重复提醒（60秒内只提醒一次）
        if (now - this.lastCriticalTime > 60000) {
          this.playCriticalAlertSound();
          this.lastCriticalTime = now;
        }
      }
    }

    /**
     * 播放 critical 预警声音
     */
    playCriticalAlertSound() {
      try {
        // 创建音频上下文
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();

        // 创建警报音效（使用方波产生器模拟）
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();

        oscillator.type = 'square';
        oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
        oscillator.frequency.setValueAtTime(600, audioContext.currentTime + 0.1);
        oscillator.frequency.setValueAtTime(800, audioContext.currentTime + 0.2);

        gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);

        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);

        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.5);

        // 播放 3 次
        setTimeout(() => this.playAlertBeep(audioContext), 600);
        setTimeout(() => this.playAlertBeep(audioContext), 1200);
      } catch (e) {
        console.warn('[AlertList] 无法播放声音:', e);
      }
    }

    /**
     * 播放蜂鸣声
     */
    playAlertBeep(audioContext) {
      try {
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();

        oscillator.type = 'square';
        oscillator.frequency.setValueAtTime(1000, audioContext.currentTime);

        gainNode.gain.setValueAtTime(0.2, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.15);

        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);

        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.15);
      } catch (e) {
        console.warn('[AlertList] 蜂鸣失败:', e);
      }
    }

    /**
     * 获取风险档位标签
     */
    getRiskLabel(riskLevel) {
      const map = {
        'safe': '安全',
        'attention': '关注',
        'warning': '警告',
        'critical': '危险'
      };
      return map[riskLevel] || '未知';
    }

    /**
     * 获取默认消息
     */
    getDefaultMessage(riskLevel) {
      const map = {
        'safe': '费用在安全范围内',
        'attention': '费用接近标准值，需要关注',
        'warning': '费用接近上限，请注意',
        'critical': '费用已超标，需要立即处理'
      };
      return map[riskLevel] || '未知状态';
    }

    /**
     * 获取默认建议
     */
    getDefaultAdvice(riskLevel) {
      const map = {
        'safe': '继续监控',
        'attention': '建议检查医嘱合理性',
        'warning': '建议审核高费用医嘱',
        'critical': '立即评估患者情况，必要时调整治疗方案'
      };
      return map[riskLevel] || '请联系医保办';
    }

    /**
     * 格式化时间
     */
    formatTime(timestamp) {
      if (!timestamp) return '--';
      const date = new Date(timestamp);
      return date.toLocaleString('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      });
    }

    /**
     * 设置声音开关
     */
    setSoundEnabled(enabled) {
      this.soundEnabled = enabled;
    }

    /**
     * 播放声音（供外部调用，如 WebSocket 新预警到达）
     */
    playSound() {
      if (this.soundEnabled) {
        this.playCriticalAlertSound();
      }
    }

    /**
     * 销毁组件
     */
    dispose() {
      if (this.scrollObserver) {
        this.scrollObserver.disconnect();
      }
      this.alerts = [];
    }
  }

  // 暴露到全局
  window.AlertList = AlertList;

})();