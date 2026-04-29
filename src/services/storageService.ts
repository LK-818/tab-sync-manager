import type { StorageData, TabGroup, Category, ExtensionSettings } from '@/types';

const DEFAULT_STORAGE_KEY = 'tabSyncManager';
const STORAGE_VERSION = 1;

const DEFAULT_SETTINGS: ExtensionSettings = {
  autoSync: true,
  syncInterval: 5000,
  theme: 'light'
};

function getDefaultCategories(): Category[] {
  const now = Date.now();
  return [
    {
      id: 'default',
      name: '默认分类',
      color: '#3b82f6',
      createdAt: now,
      updatedAt: now,
      order: 0
    }
  ];
}

function getDefaultData(): StorageData {
  return {
    tabGroups: [],
    categories: getDefaultCategories(),
    settings: { ...DEFAULT_SETTINGS },
    lastSyncAt: Date.now(),
    version: STORAGE_VERSION
  };
}

// 扩展 StorageData 接口以包含版本号
interface StorageDataWithVersion extends StorageData {
  version?: number;
}

class StorageService {
  private listeners: Set<() => void> = new Set();
  private initialized = false;
  private cachedData: StorageData | null = null;

  // 数据迁移函数
  private migrateData(data: StorageDataWithVersion): StorageData {
    const version = data.version || 0;
    
    // 版本 0 到版本 1 的迁移
    if (version < 1) {
      console.log('Migrating storage data from version', version, 'to', STORAGE_VERSION);
      // 添加版本号
      (data as StorageDataWithVersion).version = STORAGE_VERSION;
      
      // 确保 categories 存在
      if (!data.categories || data.categories.length === 0) {
        data.categories = getDefaultCategories();
      }
      
      // 确保 settings 存在
      if (!data.settings) {
        data.settings = { ...DEFAULT_SETTINGS };
      } else {
        data.settings = { ...DEFAULT_SETTINGS, ...data.settings };
      }
    }
    
    return data as StorageData;
  }

  // 初始化存储
  async initialize(): Promise<StorageData> {
    if (this.initialized && this.cachedData) {
      return { ...this.cachedData };
    }
    
    try {
      const result = await chrome.storage.local.get(DEFAULT_STORAGE_KEY);
      const rawData = result[DEFAULT_STORAGE_KEY] as StorageDataWithVersion | undefined;
      
      if (rawData) {
        // 迁移数据到最新版本
        const migratedData = this.migrateData(rawData);
        
        // 确保数据结构完整
        const mergedData: StorageData = {
          tabGroups: migratedData.tabGroups || [],
          categories: migratedData.categories || getDefaultCategories(),
          settings: { ...DEFAULT_SETTINGS, ...migratedData.settings },
          lastSyncAt: migratedData.lastSyncAt || Date.now(),
          version: STORAGE_VERSION
        };
        
        // 保存合并后的数据（确保持久化）
        await this.saveInternal(mergedData);
        
        this.cachedData = mergedData;
        this.initialized = true;
        
        return { ...mergedData };
      }
      
      // 没有数据，创建默认数据
      const defaultData = getDefaultData();
      await this.saveInternal(defaultData);
      
      this.cachedData = defaultData;
      this.initialized = true;
      
      return { ...defaultData };
    } catch (error) {
      console.error('Storage initialization error:', error);
      
      // 出错时使用默认数据，但不保存到存储（避免覆盖可能存在的损坏数据）
      const fallbackData = getDefaultData();
      this.cachedData = fallbackData;
      this.initialized = true;
      
      return { ...fallbackData };
    }
  }

  // 内部保存方法（不触发通知）
  private async saveInternal(data: StorageData): Promise<void> {
    try {
      const dataToSave: StorageDataWithVersion = {
        ...data,
        lastSyncAt: Date.now(),
        version: STORAGE_VERSION
      };
      
      await chrome.storage.local.set({ [DEFAULT_STORAGE_KEY]: dataToSave });
      this.cachedData = { ...dataToSave };
    } catch (error) {
      console.error('Storage internal save error:', error);
      throw error;
    }
  }

  // 保存数据（公开方法，触发通知）
  async save(data: StorageData): Promise<void> {
    try {
      await this.saveInternal(data);
      this.notifyListeners();
    } catch (error) {
      console.error('Storage save error:', error);
      throw error;
    }
  }

  // 获取数据
  async get(): Promise<StorageData> {
    // 如果已初始化且有缓存，返回缓存
    if (this.initialized && this.cachedData) {
      return { ...this.cachedData };
    }
    
    // 否则重新初始化
    return await this.initialize();
  }

  // 强制从存储重新读取（绕过缓存）
  async refresh(): Promise<StorageData> {
    this.initialized = false;
    this.cachedData = null;
    return await this.initialize();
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
