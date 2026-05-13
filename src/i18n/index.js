/**
 * 国际化支持模块
 */

const fs = require('fs');
const path = require('path');

const zh = require('./zh.json');
const en = require('./en.json');

const resources = { zh, en };

let currentLang = 'zh';

/**
 * 设置当前语言
 * @param {string} lang - 语言代码 'zh' 或 'en'
 */
function setLanguage(lang) {
  if (resources[lang]) {
    currentLang = lang;
  }
}

/**
 * 获取当前语言
 * @returns {string}
 */
function getLanguage() {
  return currentLang;
}

/**
 * 获取翻译文本
 * @param {string} key - 键，格式为 'section.subsection.key'，例如 'risk.safe'
 * @param {string} lang - 可选语言代码，默认使用当前语言
 * @returns {string}
 */
function t(key, lang) {
  const language = lang || currentLang;
  const resource = resources[language] || resources.zh;

  const keys = key.split('.');
  let value = resource;

  for (const k of keys) {
    if (value && typeof value === 'object' && k in value) {
      value = value[k];
    } else {
      // 如果找不到，尝试返回中文
      value = resources.zh;
      for (const zk of keys) {
        if (value && typeof value === 'object' && zk in value) {
          value = value[zk];
        } else {
          return key; // 返回原始键
        }
      }
      break;
    }
  }

  return value;
}

/**
 * 获取所有翻译资源
 * @param {string} lang - 语言代码
 * @returns {object}
 */
function getTranslations(lang) {
  return resources[lang] || resources.zh;
}

/**
 * 获取支持的语言列表
 * @returns {string[]}
 */
function getSupportedLanguages() {
  return Object.keys(resources);
}

module.exports = {
  setLanguage,
  getLanguage,
  t,
  getTranslations,
  getSupportedLanguages,
  resources
};