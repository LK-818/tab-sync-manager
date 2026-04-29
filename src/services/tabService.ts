import type { Tab, TabGroup } from '@/types';

class TabService {
  // 获取当前窗口的所有标签页
  async getCurrentWindowTabs(): Promise<Tab[]> {
    try {
      const tabs = await chrome.tabs.query({ currentWindow: true });
      return tabs.map(this.mapChromeTabToTab).filter((tab): tab is Tab => tab !== null);
    } catch (error) {
      console.error('Get current window tabs error:', error);
      return [];
    }
  }

  // 获取所有窗口的标签页
  async getAllTabs(): Promise<Tab[]> {
    try {
      const tabs = await chrome.tabs.query({});
      return tabs.map(this.mapChromeTabToTab).filter((tab): tab is Tab => tab !== null);
    } catch (error) {
      console.error('Get all tabs error:', error);
      return [];
    }
  }

  // 获取当前活跃的标签页
  async getActiveTab(): Promise<Tab | null> {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      return tab ? this.mapChromeTabToTab(tab) : null;
    } catch (error) {
      console.error('Get active tab error:', error);
      return null;
    }
  }

  // 保存标签页为标签页组
  async saveTabsAsGroup(
    tabs: Tab[],
    name: string,
    categoryId: string = 'default',
    description?: string
  ): Promise<TabGroup> {
    const groupId = `group_${Date.now()}`;
    
    const tabGroup: TabGroup = {
      id: groupId,
      name,
      categoryId,
      tabs: [...tabs],
      createdAt: Date.now(),
      updatedAt: Date.now(),
      description
    };

    return tabGroup;
  }

  // 恢复标签页组
  async restoreTabGroup(tabGroup: TabGroup): Promise<chrome.tabs.Tab[]> {
    try {
      // 创建新窗口
      const window = await chrome.windows.create({});
      const windowId = window.id;
      
      if (!windowId) {
        throw new Error('Failed to create window');
      }

      const restoredTabs: chrome.tabs.Tab[] = [];
      
      // 逐个打开标签页
      for (const tab of tabGroup.tabs) {
        try {
          const restoredTab = await chrome.tabs.create({
            windowId,
            url: tab.url,
            active: tab.active,
            pinned: tab.pinned
          });
          restoredTabs.push(restoredTab);
        } catch (error) {
          console.error(`Failed to restore tab: ${tab.url}`, error);
        }
      }

      return restoredTabs;
    } catch (error) {
      console.error('Restore tab group error:', error);
      throw error;
    }
  }

  // 关闭指定的标签页
  async closeTabs(tabIds: number[]): Promise<void> {
    if (tabIds.length === 0) return;
    
    try {
      await chrome.tabs.remove(tabIds);
    } catch (error) {
      console.error('Close tabs error:', error);
      throw error;
    }
  }

  // 关闭当前窗口的所有标签页
  async closeCurrentWindowTabs(): Promise<void> {
    const tabs = await this.getCurrentWindowTabs();
    const tabIds = tabs.map(t => t.id).filter(id => id !== undefined);
    await this.closeTabs(tabIds);
  }

  // 跳转到指定标签页
  async focusTab(tabId: number): Promise<void> {
    try {
      await chrome.tabs.update(tabId, { active: true });
      const tab = await chrome.tabs.get(tabId);
      if (tab.windowId !== undefined) {
        await chrome.windows.update(tab.windowId, { focused: true });
      }
    } catch (error) {
      console.error('Focus tab error:', error);
      throw error;
    }
  }

  // 批量更新标签页顺序
  async reorderTabs(tabIds: number[], startIndex: number): Promise<void> {
    try {
      await chrome.tabs.move(tabIds, { index: startIndex });
    } catch (error) {
      console.error('Reorder tabs error:', error);
      throw error;
    }
  }

  // 监听标签页变化
  onTabCreated(callback: (tab: Tab) => void): () => void {
    const listener = (tab: chrome.tabs.Tab) => {
      const mappedTab = this.mapChromeTabToTab(tab);
      if (mappedTab) {
        callback(mappedTab);
      }
    };
    
    chrome.tabs.onCreated.addListener(listener);
    return () => {
      chrome.tabs.onCreated.removeListener(listener);
    };
  }

  // 监听标签页更新
  onTabUpdated(callback: (tabId: number, changeInfo: chrome.tabs.TabChangeInfo, tab: Tab) => void): () => void {
    const listener = (tabId: number, changeInfo: chrome.tabs.TabChangeInfo, tab: chrome.tabs.Tab) => {
      const mappedTab = this.mapChromeTabToTab(tab);
      if (mappedTab) {
        callback(tabId, changeInfo, mappedTab);
      }
    };
    
    chrome.tabs.onUpdated.addListener(listener);
    return () => {
      chrome.tabs.onUpdated.removeListener(listener);
    };
  }

  // 监听标签页关闭
  onTabRemoved(callback: (tabId: number) => void): () => void {
    const listener = (tabId: number) => {
      callback(tabId);
    };
    
    chrome.tabs.onRemoved.addListener(listener);
    return () => {
      chrome.tabs.onRemoved.removeListener(listener);
    };
  }

  // 映射 Chrome 标签页到自定义类型
  private mapChromeTabToTab(tab: chrome.tabs.Tab): Tab | null {
    if (!tab.id || !tab.url || !tab.title || tab.windowId === undefined) {
      return null;
    }
    
    return {
      id: tab.id,
      url: tab.url,
      title: tab.title,
      favIconUrl: tab.favIconUrl,
      windowId: tab.windowId,
      active: tab.active || false,
      pinned: tab.pinned || false,
      groupId: tab.groupId
    };
  }
}

// 导出单例
export const tabService = new TabService();
