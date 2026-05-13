/**
 * 前端国际化支持
 */

(function() {
  'use strict';

  const resources = {
    zh: {
      app: {
        title: '医保结算事前风险预警系统',
        subtitle: '实时监控 · 智能预警 · DRG/DIP 双模式'
      },
      nav: {
        dashboard: '仪表盘',
        patients: '患者管理',
        settings: '设置'
      },
      risk: {
        safe: '安全',
        attention: '关注',
        warning: '预警',
        critical: '危急',
        safeDesc: '费用在标准范围60%以下',
        attentionDesc: '费用达到标准范围60%-80%',
        warningDesc: '费用达到标准范围80%-100%',
        criticalDesc: '费用超出DRG标准范围'
      },
      patient: {
        title: '患者费用概览',
        id: '患者ID',
        name: '姓名',
        department: '科室',
        admissionDate: '入院日期',
        currentFee: '当前费用',
        standardFee: '标准费用',
        riskLevel: '风险档位',
        noData: '暂无数据'
      },
      order: {
        title: '医嘱录入',
        patientId: '患者ID',
        orderName: '医嘱名称',
        fee: '费用',
        diagnosis: '诊断',
        submit: '提交',
        success: '医嘱录入成功',
        failed: '医嘱录入失败'
      },
      alert: {
        title: '预警列表',
        time: '时间',
        patient: '患者',
        level: '档位',
        fee: '费用',
        suggestion: '建议',
        empty: '暂无预警',
        markRead: '标记已读'
      },
      api: {
        success: '操作成功',
        failed: '操作失败',
        notFound: '资源不存在',
        unauthorized: '未授权',
        rateLimited: '请求过于频繁，请稍后再试',
        invalidInput: '输入参数无效',
        serverError: '服务器内部错误'
      },
      settings: {
        title: '预警设置',
        thresholds: '风险阈值配置',
        safe: '安全阈值 (%)',
        attention: '关注阈值 (%)',
        warning: '预警阈值 (%)',
        critical: '危急阈值 (%)',
        save: '保存设置',
        saved: '设置已保存',
        soundEnabled: '启用声音提醒',
        refreshInterval: '刷新间隔 (秒)'
      },
      health: {
        status: '服务状态',
        uptime: '运行时长',
        memory: '内存使用',
        database: '数据库状态',
        rulesLoaded: '规则加载状态',
        healthy: '健康',
        unhealthy: '异常'
      }
    },
    en: {
      app: {
        title: 'Medical Insurance Pre-settlement Risk Early Warning',
        subtitle: 'Real-time Monitoring · Intelligent Alert · DRG/DIP Dual Mode'
      },
      nav: {
        dashboard: 'Dashboard',
        patients: 'Patients',
        settings: 'Settings'
      },
      risk: {
        safe: 'Safe',
        attention: 'Attention',
        warning: 'Warning',
        critical: 'Critical',
        safeDesc: 'Fee below 60% of standard',
        attentionDesc: 'Fee at 60-80% of standard',
        warningDesc: 'Fee at 80-100% of standard',
        criticalDesc: 'Fee exceeds DRG standard'
      },
      patient: {
        title: 'Patient Fee Overview',
        id: 'Patient ID',
        name: 'Name',
        department: 'Department',
        admissionDate: 'Admission Date',
        currentFee: 'Current Fee',
        standardFee: 'Standard Fee',
        riskLevel: 'Risk Level',
        noData: 'No Data'
      },
      order: {
        title: 'Order Entry',
        patientId: 'Patient ID',
        orderName: 'Order Name',
        fee: 'Fee',
        diagnosis: 'Diagnosis',
        submit: 'Submit',
        success: 'Order added successfully',
        failed: 'Order addition failed'
      },
      alert: {
        title: 'Alert List',
        time: 'Time',
        patient: 'Patient',
        level: 'Level',
        fee: 'Fee',
        suggestion: 'Suggestion',
        empty: 'No alerts',
        markRead: 'Mark as Read'
      },
      api: {
        success: 'Operation successful',
        failed: 'Operation failed',
        notFound: 'Resource not found',
        unauthorized: 'Unauthorized',
        rateLimited: 'Too many requests, please try again later',
        invalidInput: 'Invalid input parameter',
        serverError: 'Internal server error'
      },
      settings: {
        title: 'Alert Settings',
        thresholds: 'Risk Threshold Configuration',
        safe: 'Safe Threshold (%)',
        attention: 'Attention Threshold (%)',
        warning: 'Warning Threshold (%)',
        critical: 'Critical Threshold (%)',
        save: 'Save Settings',
        saved: 'Settings saved',
        soundEnabled: 'Enable sound alerts',
        refreshInterval: 'Refresh Interval (seconds)'
      },
      health: {
        status: 'Service Status',
        uptime: 'Uptime',
        memory: 'Memory Usage',
        database: 'Database Status',
        rulesLoaded: 'Rules Loaded',
        healthy: 'Healthy',
        unhealthy: 'Unhealthy'
      }
    }
  };

  let currentLang = localStorage.getItem('language') || 'zh';

  // i18n namespace for global access
  window.i18n = {
    /**
     * Get translation by key
     * @param {string} key - Dot notation key like 'risk.safe'
     * @returns {string}
     */
    t: function(key) {
      const resource = resources[currentLang] || resources.zh;
      const keys = key.split('.');
      let value = resource;

      for (const k of keys) {
        if (value && typeof value === 'object' && k in value) {
          value = value[k];
        } else {
          // Fallback to Chinese
          let fallback = resources.zh;
          for (const fk of key.split('.')) {
            if (fallback && typeof fallback === 'object' && fk in fallback) {
              fallback = fallback[fk];
            } else {
              return key;
            }
          }
          return fallback;
        }
      }

      return value;
    },

    /**
     * Set language
     * @param {string} lang - 'zh' or 'en'
     */
    setLang: function(lang) {
      if (resources[lang]) {
        currentLang = lang;
        localStorage.setItem('language', lang);
        this.updateUI();
      }
    },

    /**
     * Get current language
     * @returns {string}
     */
    getLang: function() {
      return currentLang;
    },

    /**
     * Toggle language
     */
    toggleLang: function() {
      this.setLang(currentLang === 'zh' ? 'en' : 'zh');
    },

    /**
     * Update all UI elements with data-i18n attribute
     */
    updateUI: function() {
      document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        el.textContent = this.t(key);
      });

      // Dispatch event for components to update
      document.dispatchEvent(new CustomEvent('languageChanged', { detail: { lang: currentLang } }));
    },

    /**
     * Get all translations for current language
     * @returns {object}
     */
    getTranslations: function() {
      return resources[currentLang];
    }
  };

  // Auto-initialize on DOM ready
  document.addEventListener('DOMContentLoaded', function() {
    // Update initial UI
    window.i18n.updateUI();
  });

})();