/**
 * 请求日志中间件
 * 记录所有 API 请求
 */

/**
 * 生成请求 ID
 */
function generateRequestId() {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * 获取状态码颜色标记（纯文本版本）
 */
function getStatusMarker(statusCode) {
  if (statusCode >= 500) return '[ERR]';
  if (statusCode >= 400) return '[WARN]';
  return '[OK]';
}

/**
 * 格式化时间
 */
function formatTime(date) {
  return date.toISOString();
}

/**
 * 请求日志中间件
 */
function logger(req, res, next) {
  const requestId = generateRequestId();
  const startTime = Date.now();

  // 在请求对象上附加信息
  req.requestId = requestId;

  // 拦截响应完成事件
  const originalEnd = res.end;
  res.end = function(...args) {
    const duration = Date.now() - startTime;
    const { method, path } = req;
    const { statusCode } = res;

    // 格式化日志输出（纯文本，无颜色依赖）
    const timestamp = formatTime(new Date());
    const statusMarker = getStatusMarker(statusCode);
    const logMessage = `[${timestamp}] [${requestId}] ${method} ${path} -> ${statusCode} ${statusMarker} (${duration}ms)`;

    console.log(logMessage);

    // 调用原始 end
    return originalEnd.apply(this, args);
  };

  next();
}

/**
 * 开发环境详细日志中间件
 */
function devLogger(req, res, next) {
  const requestId = generateRequestId();
  const startTime = Date.now();

  req.requestId = requestId;

  const timestamp = formatTime(new Date());
  console.log(`[${timestamp}] [Request] ${req.method} ${req.path}${req.query && Object.keys(req.query).length > 0 ? ' ?' + JSON.stringify(req.query) : ''}`);

  const originalEnd = res.end;
  res.end = function(...args) {
    const duration = Date.now() - startTime;
    const statusMarker = getStatusMarker(res.statusCode);
    const timestamp2 = formatTime(new Date());

    console.log(`[${timestamp2}] [Response] ${req.method} ${req.path} -> ${res.statusCode} ${statusMarker} (${duration}ms)`);

    return originalEnd.apply(this, args);
  };

  next();
}

// 根据环境选择日志中间件
const requestLogger = process.env.NODE_ENV === 'development'
  ? devLogger
  : logger;

module.exports = requestLogger;