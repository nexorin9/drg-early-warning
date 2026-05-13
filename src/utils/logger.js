/**
 * 结构化日志系统
 * 支持 levels: info, warn, error
 * 输出到 data/app.log，包含时间戳、请求 ID、患者 ID
 * 日志轮转：单文件最大 10MB，超过则创建新文件
 */

const fs = require('fs');
const path = require('path');
const chalk = require('chalk');

// 日志级别配置
const LOG_LEVELS = {
  info: { chalk: chalk.blue, prefix: '[INFO]' },
  warn: { chalk: chalk.yellow, prefix: '[WARN]' },
  error: { chalk: chalk.red, prefix: '[ERROR]' }
};

// 日志文件配置
const LOG_DIR = path.join(__dirname, '../../data');
const LOG_FILE = path.join(LOG_DIR, 'app.log');
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

/**
 * Logger 类
 */
class Logger {
  constructor() {
    this.logStream = null;
    this.rotateIndex = 1;
    this.ensureLogDir();
    this.initLogStream();
  }

  /**
   * 确保日志目录存在
   */
  ensureLogDir() {
    if (!fs.existsSync(LOG_DIR)) {
      fs.mkdirSync(LOG_DIR, { recursive: true });
    }
  }

  /**
   * 初始化日志流
   */
  initLogStream() {
    // 检查是否需要轮转
    this.checkRotate();

    // 追加模式打开日志文件
    this.logStream = fs.createWriteStream(LOG_FILE, { flags: 'a' });

    // 处理流错误
    this.logStream.on('error', (err) => {
      console.error(chalk.red('[Logger] 日志流错误:'), err.message);
    });
  }

  /**
   * 检查并执行日志轮转
   */
  checkRotate() {
    try {
      if (fs.existsSync(LOG_FILE)) {
        const stats = fs.statSync(LOG_FILE);
        if (stats.size >= MAX_FILE_SIZE) {
          this.rotateLog();
        }
      }
    } catch (err) {
      console.error(chalk.red('[Logger] 检查日志轮转失败:'), err.message);
    }
  }

  /**
   * 轮转日志文件
   */
  rotateLog() {
    if (this.logStream) {
      this.logStream.end();
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const rotatedFile = path.join(LOG_DIR, `app-${timestamp}-${this.rotateIndex}.log`);

    try {
      if (fs.existsSync(LOG_FILE)) {
        fs.renameSync(LOG_FILE, rotatedFile);
      }
      this.rotateIndex++;
    } catch (err) {
      console.error(chalk.red('[Logger] 日志轮转失败:'), err.message);
    }

    // 重新初始化日志流
    this.logStream = fs.createWriteStream(LOG_FILE, { flags: 'a' });
  }

  /**
   * 格式化日志消息
   * @param {string} level - 日志级别
   * @param {string} message - 日志消息
   * @param {Object} meta - 附加数据
   * @returns {string} 格式化的日志字符串
   */
  formatMessage(level, message, meta = {}) {
    const timestamp = new Date().toISOString();
    const pid = process.pid;

    let metaStr = '';
    if (Object.keys(meta).length > 0) {
      // 过滤敏感信息
      const safeMeta = {};
      const sensitiveKeys = ['password', 'token', 'apiKey', 'secret', 'authorization'];
      for (const key of Object.keys(meta)) {
        if (sensitiveKeys.some(s => key.toLowerCase().includes(s))) {
          safeMeta[key] = '[REDACTED]';
        } else {
          safeMeta[key] = meta[key];
        }
      }
      metaStr = ` [${JSON.stringify(safeMeta)}]`;
    }

    return `[${timestamp}] [${pid}] ${LOG_LEVELS[level].prefix} ${message}${metaStr}`;
  }

  /**
   * 写入日志
   * @param {string} level - 日志级别
   * @param {string} message - 日志消息
   * @param {Object} meta - 附加数据
   */
  write(level, message, meta = {}) {
    const config = LOG_LEVELS[level];
    if (!config) {
      this.write('error', `未知日志级别: ${level}`, { message });
      return;
    }

    const formattedMessage = this.formatMessage(level, message, meta);

    // 控制台输出（带颜色）
    console.log(config.chalk(formattedMessage));

    // 文件输出
    if (this.logStream) {
      this.logStream.write(formattedMessage + '\n');
    }
  }

  /**
   * Info 级别日志
   */
  info(message, meta = {}) {
    this.write('info', message, meta);
  }

  /**
   * Warn 级别日志
   */
  warn(message, meta = {}) {
    this.write('warn', message, meta);
  }

  /**
   * Error 级别日志
   */
  error(message, meta = {}) {
    this.write('error', message, meta);
  }

  /**
   * 关闭日志流
   */
  close() {
    if (this.logStream) {
      this.logStream.end();
      this.logStream = null;
    }
  }
}

// 导出单例
const logger = new Logger();

// 优雅关闭
process.on('SIGINT', () => {
  logger.info('收到 SIGINT 信号，关闭日志系统');
  logger.close();
  process.exit(0);
});

process.on('SIGTERM', () => {
  logger.info('收到 SIGTERM 信号，关闭日志系统');
  logger.close();
  process.exit(0);
});

module.exports = logger;