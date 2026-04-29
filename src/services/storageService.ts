import type { StorageData, TabGroup, Category, ExtensionSettings } from '@/types';

const DEFAULT_STORAGE_KEY = 'tabSyncManager';

const DEFAULT_SETTINGS: ExtensionSettings = {
  autoSync: true,
  syncInterval: 5000,
  theme: 'light'
};

const DEFAULT_CATEGORIES: Category[] = [
  {
    id: 'default',
    name: '默认分类',
    color: '#3b82f6',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    order: 0
  }
];

class StorageService {
  private listeners: Set<() => void> = new Set();

  // 初始化存储
  async initialize(): Promise<StorageData> {
    try {
      const result = await chrome.storage.local.get(DEFAULT_STORAGE_KEY);
      const data = result[DEFAULT_STORAGE_KEY] as StorageData | undefined;
      
      if (data) {
        // 确保数据结构完整
        const mergedData: StorageData = {
          tabGroups: data.tabGroups || [],
          categories: data.categories || DEFAULT_CATEGORIES,
          settings: { ...DEFAULT_SETTINGS, ...data.settings },
          lastSyncAt: data.lastSyncAt
        };
        return mergedData;
      }
      
      // 创建默认数据
      const defaultData: StorageData = {
        tabGroups: [],
        categories: DEFAULT_CATEGORIES,
        settings: DEFAULT_SETTINGS,
        lastSyncAt: Date.now()
      };
      
      await this.save(defaultData);
      return defaultData;
    } catch (error) {
      console.error('Storage initialization error:', error);
      // 返回默认数据
      return {
        tabGroups: [],
        categories: DEFAULT_CATEGORIES,
        settings: DEFAULT_SETTINGS,
        lastSyncAt: Date.now()
      };
    }
  }

  // 保存数据
  async save(data: StorageData): Promise<void> {
    try {
      data.lastSyncAt = Date.now();
      await chrome.storage.local.set({ [DEFAULT_STORAGE_KEY]: data });
      this.notifyListeners();
    } catch (error) {
      console.error('Storage save error:', error);
      throw error;
    }
  }

  // 获取数据
  async get(): Promise<StorageData> {
    try {
      const result = await chrome.storage.local.get(DEFAULT_STORAGE_KEY);
      return result[DEFAULT_STORAGE_KEY] as StorageData || await this.initialize();
    } catch (error) {
      console.error('Storage get error:', error);
      return {
        tabGroups: [],
        categories: DEFAULT_CATEGORIES,
        settings: DEFAULT_SETTINGS,
        lastSyncAt: Date.now()
      };
    }
  }

  // 保存标签页组
  async saveTabGroup(tabGroup: TabGroup): Promise<void> {
    const data = await this.get();
    const existingIndex = data.tabGroups.findIndex(g => g.id === tabGroup.id);
    
    if (existingIndex >= 0) {
      data.tabGroups[existingIndex] = { ...tabGroup, updatedAt: Date.now() };
    } else {
      data.tabGroups.push({ ...tabGroup, createdAt: Date.now(), updatedAt: Date.now() });
    }
    
    await this.save(data);
  }

  // 删除标签页组
  async deleteTabGroup(groupId: string): Promise<void> {
    const data = await this.get();
    data.tabGroups = data.tabGroups.filter(g => g.id !== groupId);
    await this.save(data);
  }

  // 获取标签页组
  async getTabGroups(): Promise<TabGroup[]> {
    const data = await this.get();
    return data.tabGroups;
  }

  // 保存分类
  async saveCategory(category: Category): Promise<void> {
    const data = await this.get();
    const existingIndex = data.categories.findIndex(c => c.id === category.id);
    
    if (existingIndex >= 0) {
      data.categories[existingIndex] = { ...category, updatedAt: Date.now() };
    } else {
      data.categories.push({ ...category, createdAt: Date.now(), updatedAt: Date.now() });
    }
    
    await this.save(data);
  }

  // 删除分类
  async deleteCategory(categoryId: string): Promise<void> {
    const data = await this.get();
    // 不能删除默认分类
    if (categoryId === 'default') {
      return;
    }
    
    data.categories = data.categories.filter(c => c.id !== categoryId);
    // 将该分类下的标签页组移动到默认分类
    data.tabGroups = data.tabGroups.map(g => {
      if (g.categoryId === categoryId) {
        return { ...g, categoryId: 'default', updatedAt: Date.now() };
      }
      return g;
    });
    
    await this.save(data);
  }

  // 获取分类
  async getCategories(): Promise<Category[]> {
    const data = await this.get();
    return [...data.categories].sort((a, b) => a.order - b.order);
  }

  // 更新设置
  async updateSettings(settings: Partial<ExtensionSettings>): Promise<void> {
    const data = await this.get();
    data.settings = { ...data.settings, ...settings };
    await this.save(data);
  }

  // 获取设置
  async getSettings(): Promise<ExtensionSettings> {
    const data = await this.get();
    return data.settings;
  }

  // 清空所有数据
  async clear(): Promise<void> {
    try {
      await chrome.storage.local.remove(DEFAULT_STORAGE_KEY);
      this.notifyListeners();
    } catch (error) {
      console.error('Storage clear error:', error);
      throw error;
    }
  }

  // 订阅存储变化
  subscribe(callback: () => void): () => void {
    this.listeners.add(callback);
    return () => {
      this.listeners.delete(callback);
    };
  }

  // 通知所有订阅者
  private notifyListeners(): void {
    this.listeners.forEach(callback => {
      try {
        callback();
      } catch (error) {
        console.error('Storage listener error:', error);
      }
    });
  }
}

// 导出单例
export const storageService = new StorageService();
