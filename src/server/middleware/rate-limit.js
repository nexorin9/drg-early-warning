/**
 * Rate Limiting 中间件
 * 防止恶意刷接口：每个 IP 每分钟最多 100 请求
 */

const rateLimit = require('express-rate-limit');

// 创建 Rate Limiter 实例
const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 分钟窗口
  max: 100, // 每个 IP 每窗口最多 100 请求
  standardHeaders: true, // 返回 RateLimit-* 头
  legacyHeaders: false, // 禁用 X-RateLimit-* 头
  message: {
    error: '请求过于频繁',
    code: 'RATE_LIMIT_EXCEEDED',
    message: '您的请求过于频繁，请稍后再试',
    retryAfter: 60
  },
  skip: (req) => {
    // 跳过健康检查端点
    return req.path === '/api/health';
  }
});

// 更加严格的 limiter，用于敏感操作
const strictLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20, // 每分钟最多 20 请求
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: '请求过于频繁',
    code: 'RATE_LIMIT_EXCEEDED',
    message: '操作过于频繁，请稍后再试',
    retryAfter: 60
  }
});

module.exports = {
  apiLimiter,
  strictLimiter
};