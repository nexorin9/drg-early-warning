/**
 * API 认证中间件
 * 使用 API Key 方式保护所有 /api/* 端点
 */

require('dotenv').config();

// 从环境变量获取 API Key
const API_KEY = process.env.API_KEY;

/**
 * API 认证中间件
 * 检查请求头中的 X-API-Key
 */
function authMiddleware(req, res, next) {
  // 获取请求中的 API Key
  const requestApiKey = req.headers['x-api-key'];

  // 检查是否提供了 API Key
  if (!requestApiKey) {
    return res.status(401).json({
      error: '缺少 API Key',
      code: 'MISSING_API_KEY',
      message: '请在请求头中提供 X-API-Key',
      timestamp: new Date().toISOString()
    });
  }

  // 验证 API Key 是否匹配
  if (requestApiKey !== API_KEY) {
    return res.status(401).json({
      error: '无效的 API Key',
      code: 'INVALID_API_KEY',
      message: '提供的 API Key 无效',
      timestamp: new Date().toISOString()
    });
  }

  // 认证通过，继续处理请求
  next();
}

/**
 * 可选的认证检查函数
 * 用于在某些情况下跳过认证（如开发环境）
 */
function isAuthEnabled() {
  return !!API_KEY;
}

/**
 * 条件认证中间件
 * 仅当配置了 API_KEY 时才进行认证检查
 */
function conditionalAuthMiddleware(req, res, next) {
  // 如果没有配置 API_KEY，则跳过认证（开发模式）
  if (!API_KEY) {
    console.log('[Auth] 未配置 API_KEY，跳过认证（开发模式）');
    return next();
  }

  // 否则执行认证检查
  return authMiddleware(req, res, next);
}

module.exports = {
  authMiddleware,
  conditionalAuthMiddleware,
  isAuthEnabled
};