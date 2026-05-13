/**
 * WebSocket 服务器
 * 实现实时预警推送，客户端连接后自动推送新预警
 */

const WebSocket = require('ws');

/**
 * WebSocket 服务器管理类
 */
class WebSocketServer {
  constructor() {
    this.wss = null;
    this.clients = new Set();
  }

  /**
   * 初始化 WebSocket 服务器
   * @param {Object} server - HTTP 服务器实例
   */
  init(server) {
    this.wss = new WebSocket.Server({ server });

    this.wss.on('connection', (ws) => {
      console.log('[WebSocket] 新客户端连接');
      this.clients.add(ws);

      // 发送欢迎消息
      ws.send(JSON.stringify({
        type: 'connected',
        data: { message: '已连接到预警系统实时推送' }
      }));

      // 处理客户端消息
      ws.on('message', (message) => {
        try {
          const data = JSON.parse(message);
          this.handleClientMessage(ws, data);
        } catch (err) {
          console.error('[WebSocket] 消息解析错误:', err.message);
        }
      });

      // 客户端断开
      ws.on('close', () => {
        console.log('[WebSocket] 客户端断开连接');
        this.clients.delete(ws);
      });

      // 错误处理
      ws.on('error', (err) => {
        console.error('[WebSocket] 客户端错误:', err.message);
        this.clients.delete(ws);
      });
    });

    console.log('[WebSocket] WebSocket 服务器已初始化');
    return this;
  }

  /**
   * 处理客户端消息
   * @param {Object} ws - WebSocket 客户端
   * @param {Object} data - 消息数据
   */
  handleClientMessage(ws, data) {
    switch (data.type) {
      case 'ping':
        ws.send(JSON.stringify({ type: 'pong', data: { time: Date.now() } }));
        break;
      case 'subscribe':
        console.log('[WebSocket] 客户端订阅:', data.topic || '默认主题');
        break;
      default:
        console.log('[WebSocket] 未知消息类型:', data.type);
    }
  }

  /**
   * 广播消息到所有客户端
   * @param {Object} message - 消息对象
   */
  broadcast(message) {
    const messageStr = JSON.stringify(message);
    let sentCount = 0;

    for (const client of this.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(messageStr);
        sentCount++;
      }
    }

    console.log(`[WebSocket] 广播消息至 ${sentCount} 个客户端: ${message.type}`);
    return sentCount;
  }

  /**
   * 发送预警消息（专门用于预警推送）
   * @param {Object} alertRecord - 预警记录
   */
  broadcastAlert(alertRecord) {
    this.broadcast({
      type: 'alert',
      data: alertRecord
    });
  }

  /**
   * 发送系统消息
   * @param {string} message - 系统消息
   */
  broadcastSystemMessage(message) {
    this.broadcast({
      type: 'system',
      data: { message }
    });
  }

  /**
   * 获取当前连接的客户端数量
   * @returns {number} 客户端数量
   */
  getClientCount() {
    return this.clients.size;
  }

  /**
   * 关闭所有客户端连接
   */
  close() {
    for (const client of this.clients) {
      client.close();
    }
    this.clients.clear();
    if (this.wss) {
      this.wss.close();
    }
    console.log('[WebSocket] 服务器已关闭');
  }
}

// 导出单例
const wsServer = new WebSocketServer();

module.exports = {
  WebSocketServer,
  wsServer
};