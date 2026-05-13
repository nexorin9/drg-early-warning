/**
 * 错误处理中间件
 * 统一处理所有未捕获的异常和错误
 */

const fs = require('fs');
const path = require('path');

// 确保日志目录存在
const logDir = path.join(__dirname, '../../../data');
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

const errorLogPath = path.join(logDir, 'error.log');

/**
 * 写入错误日志
 * @param {Error} err - 错误对象
 * @param {Object} req - 请求对象
 */
function writeErrorLog(err, req) {
  const timestamp = new Date().toISOString();
  const logEntry = `[${timestamp}] ${req.method} ${req.path}\n` +
    `Error: ${err.message}\n` +
    `Stack: ${err.stack}\n` +
    `${'-'.repeat(80)}\n`;

  fs.appendFile(errorLogPath, logEntry, (writeErr) => {
    if (writeErr) {
      console.error('[ErrorHandler] 写入错误日志失败:', writeErr.message);
    }
  });
}

/**
 * 错误处理中间件
 */
function errorHandler(err, req, res, next) {
  console.error('[ErrorHandler]', err.message);

  // 写入日志
  writeErrorLog(err, req);

  // 确定状态码
  const statusCode = err.statusCode || err.status || 500;

  // 构建错误响应
  const errorResponse = {
    error: err.message || 'Internal Server Error',
    code: err.code || 'INTERNAL_ERROR',
    timestamp: new Date().toISOString()
  };

  // 在开发环境添加堆栈跟踪
  if (process.env.NODE_ENV === 'development' || process.env.DEBUG) {
    errorResponse.stack = err.stack;
  }

  // 发送错误响应
  res.status(statusCode).json(errorResponse);
}

/**
 * 404 处理
 */
function notFoundHandler(req, res) {
  res.status(404).json({
    error: 'Not Found',
    code: 'NOT_FOUND',
    path: req.path,
    method: req.method,
    timestamp: new Date().toISOString()
  });
}

/**
 * 异步处理包装
 * 用于包装异步路由处理函数
 */
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = {
  errorHandler,
  notFoundHandler,
  asyncHandler,
  writeErrorLog
};