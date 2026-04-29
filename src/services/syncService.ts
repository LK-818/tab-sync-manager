import type { SyncEvent, MessageRequest, MessageResponse } from '@/types';

type EventCallback = (event: SyncEvent) => void;

class SyncService {
  private eventListeners: Map<string, Set<EventCallback>> = new Map();
  private messageListener: ((request: unknown, sender: unknown, sendResponse: (response: unknown) => void) => void) | null = null;

  // 初始化
  initialize(): void {
    this.messageListener = (request: unknown, sender: unknown, sendResponse: (response: unknown) => void) => {
      try {
        const msg = request as MessageRequest;
        this.handleMessage(msg, sender, sendResponse);
        return true; // 保持消息通道打开
      } catch (error) {
        console.error('Message handling error:', error);
        sendResponse({ success: false, error: String(error) } as MessageResponse);
        return false;
      }
    };

    chrome.runtime.onMessage.addListener(this.messageListener);
  }

  // 发送消息到 background
  async sendMessage<T>(type: string, payload?: Record<string, unknown>): Promise<T> {
    try {
      const response = await chrome.runtime.sendMessage({
        type,
        payload
      } as MessageRequest) as MessageResponse;
      
      if (response.success) {
        return response.data as T;
      } else {
        throw new Error(response.error || 'Unknown error');
      }
    } catch (error) {
      console.error('Send message error:', error);
      throw error;
    }
  }

  // 广播事件到所有扩展页面
  broadcastEvent(event: SyncEvent): void {
    try {
      // 通知 background 中的其他监听器
      this.emitEvent(event);
      
      // 发送消息到所有扩展页面
      chrome.runtime.sendMessage({
        type: 'SYNC_EVENT',
        payload: { event }
      } as MessageRequest).catch(() => {
        // 忽略没有监听者的错误
      });
    } catch (error) {
      console.error('Broadcast event error:', error);
    }
  }

  // 处理接收到的消息
  private handleMessage(
    request: MessageRequest,
    sender: unknown,
    sendResponse: (response: MessageResponse) => void
  ): void {
    // 处理同步事件
    if (request.type === 'SYNC_EVENT' && request.payload?.event) {
      const event = request.payload.event as SyncEvent;
      this.emitEvent(event);
      sendResponse({ success: true });
      return;
    }

    // 其他消息类型由 background 处理
    sendResponse({ success: false, error: 'Unhandled message type' });
  }

  // 订阅事件
  on(eventType: string, callback: EventCallback): () => void {
    if (!this.eventListeners.has(eventType)) {
      this.eventListeners.set(eventType, new Set());
    }
    
    const listeners = this.eventListeners.get(eventType)!;
    listeners.add(callback);
    
    // 返回取消订阅函数
    return () => {
      const listeners = this.eventListeners.get(eventType);
      if (listeners) {
        listeners.delete(callback);
      }
    };
  }

  // 取消所有订阅
  off(eventType: string, callback: EventCallback): void {
    const listeners = this.eventListeners.get(eventType);
    if (listeners) {
      listeners.delete(callback);
    }
  }

  // 触发事件
  private emitEvent(event: SyncEvent): void {
    const listeners = this.eventListeners.get(event.type);
    if (listeners) {
      listeners.forEach(callback => {
        try {
          callback(event);
        } catch (error) {
          console.error('Event listener error:', error);
        }
      });
    }
    
    // 也触发通配符监听器
    const wildcardListeners = this.eventListeners.get('*');
    if (wildcardListeners) {
      wildcardListeners.forEach(callback => {
        try {
          callback(event);
        } catch (error) {
          console.error('Wildcard event listener error:', error);
        }
      });
    }
  }

  // 销毁
  destroy(): void {
    if (this.messageListener) {
      chrome.runtime.onMessage.removeListener(this.messageListener);
      this.messageListener = null;
    }
    
    // 清空所有监听器
    this.eventListeners.clear();
  }
}

// 导出单例
export const syncService = new SyncService();
