import type { SyncEvent, MessageRequest, MessageResponse } from '@/types';

type EventCallback = (event: SyncEvent) => void;

const STORAGE_KEY = 'tabSyncManager';

class SyncService {
  private eventListeners: Map<string, Set<EventCallback>> = new Map();
  private storageChangeListener: ((changes: Record<string, chrome.storage.StorageChange>, areaName: string) => void) | null = null;
  private isInitialized = false;
  private isBackground = false;

  // 设置是否为 background 环境
  setBackgroundContext(isBackground: boolean): void {
    this.isBackground = isBackground;
  }

  // 初始化（仅在 background 中调用）
  initialize(): void {
    if (this.isInitialized) {
      console.warn('SyncService already initialized');
      return;
    }
    
    this.isInitialized = true;
    this.isBackground = true;
    
    // 设置存储变化监听器（用于跨页面同步）
    this.setupStorageListener();
    
    console.log('SyncService initialized in background context');
  }

  // 初始化 popup 环境（使用存储变化监听）
  initializePopup(): void {
    if (this.isInitialized) {
      return;
    }
    
    this.isInitialized = true;
    this.isBackground = false;
    
    // 设置存储变化监听器
    this.setupStorageListener();
    
    console.log('SyncService initialized in popup context');
  }

  // 设置存储变化监听器
  private setupStorageListener(): void {
    if (this.storageChangeListener) {
      return;
    }

    this.storageChangeListener = (changes, areaName) => {
      if (areaName !== 'local') {
        return;
      }

      const storageChange = changes[STORAGE_KEY];
      if (!storageChange) {
        return;
      }

      try {
        const oldValue = storageChange.oldValue;
        const newValue = storageChange.newValue;

        // 检测数据变化类型
        if (!oldValue || !newValue) {
          // 首次存储或清空，触发所有更新
          this.emitEvent({ type: 'TAB_GROUPS_UPDATED', timestamp: Date.now() });
          this.emitEvent({ type: 'CATEGORIES_UPDATED', timestamp: Date.now() });
          this.emitEvent({ type: 'SETTINGS_UPDATED', timestamp: Date.now() });
          return;
        }

        // 检测具体哪些数据变化了
        const oldGroups = oldValue.tabGroups || [];
        const newGroups = newValue.tabGroups || [];
        if (JSON.stringify(oldGroups) !== JSON.stringify(newGroups)) {
          this.emitEvent({ type: 'TAB_GROUPS_UPDATED', timestamp: Date.now() });
        }

        const oldCategories = oldValue.categories || [];
        const newCategories = newValue.categories || [];
        if (JSON.stringify(oldCategories) !== JSON.stringify(newCategories)) {
          this.emitEvent({ type: 'CATEGORIES_UPDATED', timestamp: Date.now() });
        }

        const oldSettings = oldValue.settings || {};
        const newSettings = newValue.settings || {};
        if (JSON.stringify(oldSettings) !== JSON.stringify(newSettings)) {
          this.emitEvent({ type: 'SETTINGS_UPDATED', timestamp: Date.now() });
        }
      } catch (error) {
        console.error('Storage change handling error:', error);
      }
    };

    chrome.storage.onChanged.addListener(this.storageChangeListener);
  }

  // 发送消息到 background
  async sendMessage<T>(type: string, payload?: Record<string, unknown>): Promise<T> {
    try {
      const response = await chrome.runtime.sendMessage({
        type,
        payload
      } as MessageRequest) as MessageResponse;
      
      if (!response) {
        throw new Error('No response from background');
      }
      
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

  // 广播事件（通过存储变化来触发，而不是直接消息）
  broadcastEvent(_event: SyncEvent): void {
    // 在新的架构中，我们通过 chrome.storage.onChanged 来同步
    // 所以这里不需要做额外操作，因为存储变化会自动触发监听器
    console.log('Broadcast event triggered, will be synced via storage change');
  }

  // 订阅事件
  on(eventType: string, callback: EventCallback): () => void {
    // 确保已初始化监听器
    if (!this.isInitialized) {
      this.initializePopup();
    }
    
    if (!this.eventListeners.has(eventType)) {
      this.eventListeners.set(eventType, new Set());
    }
    
    const listeners = this.eventListeners.get(eventType)!;
    listeners.add(callback);
    
    // 返回取消订阅函数
    let isRemoved = false;
    return () => {
      if (isRemoved) return;
      isRemoved = true;
      
      const listeners = this.eventListeners.get(eventType);
      if (listeners) {
        listeners.delete(callback);
      }
    };
  }

  // 取消订阅
  off(eventType: string, callback: EventCallback): void {
    const listeners = this.eventListeners.get(eventType);
    if (listeners) {
      listeners.delete(callback);
    }
  }

  // 触发事件
  private emitEvent(event: SyncEvent): void {
    try {
      // 触发特定类型的监听器
      const listeners = this.eventListeners.get(event.type);
      if (listeners && listeners.size > 0) {
        listeners.forEach(callback => {
          try {
            callback(event);
          } catch (error) {
            console.error('Event listener error:', error);
          }
        });
      }
      
      // 触发通配符监听器
      const wildcardListeners = this.eventListeners.get('*');
      if (wildcardListeners && wildcardListeners.size > 0) {
        wildcardListeners.forEach(callback => {
          try {
            callback(event);
          } catch (error) {
            console.error('Wildcard event listener error:', error);
          }
        });
      }
    } catch (error) {
      console.error('Emit event error:', error);
    }
  }

  // 手动触发刷新（用于需要立即同步的场景）
  async refresh(): Promise<void> {
    // 触发所有更新事件
    this.emitEvent({ type: 'TAB_GROUPS_UPDATED', timestamp: Date.now() });
    this.emitEvent({ type: 'CATEGORIES_UPDATED', timestamp: Date.now() });
    this.emitEvent({ type: 'SETTINGS_UPDATED', timestamp: Date.now() });
  }

  // 销毁
  destroy(): void {
    // 移除存储变化监听器
    if (this.storageChangeListener) {
      try {
        chrome.storage.onChanged.removeListener(this.storageChangeListener);
      } catch (error) {
        console.error('Remove storage listener error:', error);
      }
      this.storageChangeListener = null;
    }
    
    // 清空所有事件监听器
    this.eventListeners.clear();
    
    this.isInitialized = false;
    console.log('SyncService destroyed');
  }
}

// 导出单例
export const syncService = new SyncService();
