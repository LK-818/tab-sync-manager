import { storageService, tabService, syncService } from '@/services';
import type { 
  MessageRequest, 
  MessageResponse, 
  TabGroup, 
  Category, 
  ExtensionSettings,
  ContextMenuType
} from '@/types';

// 右键菜单定义
const contextMenus: { id: ContextMenuType; title: string; contexts: chrome.contextMenus.ContextType[] }[] = [
  { id: 'save_current_tab', title: '保存当前标签页', contexts: ['page_action', 'browser_action'] },
  { id: 'save_all_tabs', title: '保存当前窗口所有标签页', contexts: ['page_action', 'browser_action'] },
  { id: 'separator', title: '', contexts: ['page_action', 'browser_action'] },
  { id: 'create_new_group', title: '创建新标签页组', contexts: ['page_action', 'browser_action'] },
  { id: 'manage_groups', title: '管理标签页组', contexts: ['page_action', 'browser_action'] }
];

// 初始化扩展
async function initialize(): Promise<void> {
  // 初始化存储
  await storageService.initialize();
  
  // 初始化同步服务
  syncService.initialize();
  
  // 创建右键菜单
  createContextMenus();
  
  // 监听消息
  chrome.runtime.onMessage.addListener(handleMessage);
  
  // 监听右键菜单点击
  chrome.contextMenus.onClicked.addListener(handleContextMenuClick);
  
  // 监听扩展安装
  chrome.runtime.onInstalled.addListener(handleInstalled);
  
  console.log('Tab Sync Manager background initialized');
}

// 处理扩展安装
function handleInstalled(details: chrome.runtime.InstalledDetails): void {
  if (details.reason === 'install') {
    // 首次安装时显示欢迎页面或提示
    console.log('Tab Sync Manager installed for the first time');
  } else if (details.reason === 'update') {
    // 更新时的处理
    console.log('Tab Sync Manager updated from version', details.previousVersion);
  }
}

// 创建右键菜单
function createContextMenus(): void {
  // 先移除所有已存在的菜单
  chrome.contextMenus.removeAll(() => {
    // 创建新菜单
    contextMenus.forEach(menu => {
      if (menu.id === 'separator') {
        // 创建分隔线
        chrome.contextMenus.create({
          id: `separator_${Date.now()}`,
          type: 'separator',
          contexts: ['page_action', 'browser_action']
        });
      } else {
        chrome.contextMenus.create({
          id: menu.id,
          title: menu.title,
          contexts: menu.contexts
        });
      }
    });
  });
}

// 处理右键菜单点击
async function handleContextMenuClick(
  info: chrome.contextMenus.OnClickData,
  tab?: chrome.tabs.Tab
): Promise<void> {
  try {
    switch (info.menuItemId as ContextMenuType) {
      case 'save_current_tab':
        if (tab) {
          await saveCurrentTab(tab);
        }
        break;
      case 'save_all_tabs':
        await saveAllTabs();
        break;
      case 'create_new_group':
        await createNewGroup();
        break;
      case 'manage_groups':
        // 打开 popup 或者 options 页面
        chrome.action.openPopup();
        break;
    }
  } catch (error) {
    console.error('Context menu click error:', error);
  }
}

// 保存当前标签页
async function saveCurrentTab(tab: chrome.tabs.Tab): Promise<void> {
  const tabs = tabService.getAllTabs();
  const mappedTab = {
    id: tab.id || 0,
    url: tab.url || '',
    title: tab.title || '',
    favIconUrl: tab.favIconUrl,
    windowId: tab.windowId || 0,
    active: tab.active || false,
    pinned: tab.pinned || false,
    groupId: tab.groupId
  };
  
  const groupName = `保存于 ${new Date().toLocaleString()}`;
  const tabGroup = await tabService.saveTabsAsGroup([mappedTab], groupName);
  
  await storageService.saveTabGroup(tabGroup);
  
  // 广播同步事件
  syncService.broadcastEvent({
    type: 'TAB_GROUPS_UPDATED',
    timestamp: Date.now()
  });
}

// 保存所有标签页
async function saveAllTabs(): Promise<void> {
  const tabs = await tabService.getCurrentWindowTabs();
  
  if (tabs.length === 0) {
    return;
  }
  
  const groupName = `保存于 ${new Date().toLocaleString()}`;
  const tabGroup = await tabService.saveTabsAsGroup(tabs, groupName);
  
  await storageService.saveTabGroup(tabGroup);
  
  // 广播同步事件
  syncService.broadcastEvent({
    type: 'TAB_GROUPS_UPDATED',
    timestamp: Date.now()
  });
}

// 创建新标签页组
async function createNewGroup(): Promise<void> {
  const tabs = await tabService.getCurrentWindowTabs();
  
  if (tabs.length === 0) {
    // 如果没有标签页，创建空组
    const tabGroup = await tabService.saveTabsAsGroup([], '新标签页组');
    await storageService.saveTabGroup(tabGroup);
  } else {
    // 否则使用当前标签页创建
    const groupName = `新标签页组 ${new Date().toLocaleTimeString()}`;
    const tabGroup = await tabService.saveTabsAsGroup(tabs, groupName);
    await storageService.saveTabGroup(tabGroup);
  }
  
  // 广播同步事件
  syncService.broadcastEvent({
    type: 'TAB_GROUPS_UPDATED',
    timestamp: Date.now()
  });
}

// 处理消息
function handleMessage(
  request: unknown,
  sender: unknown,
  sendResponse: (response: MessageResponse) => void
): boolean {
  const msg = request as MessageRequest;
  
  // 异步处理消息
  (async () => {
    try {
      const response = await processMessage(msg);
      sendResponse(response);
    } catch (error) {
      console.error('Message processing error:', error);
      sendResponse({
        success: false,
        error: error instanceof Error ? error.message : String(error)
      });
    }
  })();
  
  // 返回 true 表示异步响应
  return true;
}

// 处理具体的消息类型
async function processMessage(msg: MessageRequest): Promise<MessageResponse> {
  const { type, payload } = msg;
  
  switch (type) {
    // 标签页组相关
    case 'SAVE_TABS': {
      const { tabs, name, categoryId, description } = payload as {
        tabs: Parameters<typeof tabService.saveTabsAsGroup>[0];
        name: string;
        categoryId?: string;
        description?: string;
      };
      const tabGroup = await tabService.saveTabsAsGroup(tabs, name, categoryId, description);
      await storageService.saveTabGroup(tabGroup);
      syncService.broadcastEvent({ type: 'TAB_GROUPS_UPDATED', timestamp: Date.now() });
      return { success: true, data: tabGroup };
    }
    
    case 'GET_TAB_GROUPS': {
      const tabGroups = await storageService.getTabGroups();
      return { success: true, data: tabGroups };
    }
    
    case 'RESTORE_TAB_GROUP': {
      const { groupId } = payload as { groupId: string };
      const tabGroups = await storageService.getTabGroups();
      const tabGroup = tabGroups.find(g => g.id === groupId);
      if (!tabGroup) {
        return { success: false, error: 'Tab group not found' };
      }
      const restoredTabs = await tabService.restoreTabGroup(tabGroup);
      return { success: true, data: restoredTabs };
    }
    
    case 'DELETE_TAB_GROUP': {
      const { groupId } = payload as { groupId: string };
      await storageService.deleteTabGroup(groupId);
      syncService.broadcastEvent({ type: 'TAB_GROUPS_UPDATED', timestamp: Date.now() });
      return { success: true };
    }
    
    case 'UPDATE_TAB_GROUP': {
      const { tabGroup } = payload as { tabGroup: TabGroup };
      await storageService.saveTabGroup(tabGroup);
      syncService.broadcastEvent({ type: 'TAB_GROUPS_UPDATED', timestamp: Date.now() });
      return { success: true, data: tabGroup };
    }
    
    // 分类相关
    case 'CREATE_CATEGORY': {
      const { category } = payload as { category: Category };
      await storageService.saveCategory(category);
      syncService.broadcastEvent({ type: 'CATEGORIES_UPDATED', timestamp: Date.now() });
      return { success: true, data: category };
    }
    
    case 'GET_CATEGORIES': {
      const categories = await storageService.getCategories();
      return { success: true, data: categories };
    }
    
    case 'UPDATE_CATEGORY': {
      const { category } = payload as { category: Category };
      await storageService.saveCategory(category);
      syncService.broadcastEvent({ type: 'CATEGORIES_UPDATED', timestamp: Date.now() });
      return { success: true, data: category };
    }
    
    case 'DELETE_CATEGORY': {
      const { categoryId } = payload as { categoryId: string };
      await storageService.deleteCategory(categoryId);
      syncService.broadcastEvent({ type: 'CATEGORIES_UPDATED', timestamp: Date.now() });
      return { success: true };
    }
    
    // 搜索相关
    case 'SEARCH_TABS': {
      const { query } = payload as { query: string };
      const tabs = await tabService.getAllTabs();
      const tabGroups = await storageService.getTabGroups();
      const categories = await storageService.getCategories();
      // 这里返回原始数据，让前端进行搜索
      return { success: true, data: { tabs, tabGroups, categories } };
    }
    
    // 关闭标签页
    case 'CLOSE_TABS': {
      const { tabIds } = payload as { tabIds: number[] };
      await tabService.closeTabs(tabIds);
      return { success: true };
    }
    
    // 同步数据
    case 'SYNC_DATA': {
      // 触发同步事件
      syncService.broadcastEvent({ type: 'TAB_GROUPS_UPDATED', timestamp: Date.now() });
      syncService.broadcastEvent({ type: 'CATEGORIES_UPDATED', timestamp: Date.now() });
      const data = await storageService.get();
      return { success: true, data };
    }
    
    // 设置相关
    case 'GET_SETTINGS': {
      const settings = await storageService.getSettings();
      return { success: true, data: settings };
    }
    
    case 'UPDATE_SETTINGS': {
      const { settings } = payload as { settings: Partial<ExtensionSettings> };
      await storageService.updateSettings(settings);
      syncService.broadcastEvent({ type: 'SETTINGS_UPDATED', timestamp: Date.now() });
      const updatedSettings = await storageService.getSettings();
      return { success: true, data: updatedSettings };
    }
    
    default:
      return { success: false, error: `Unknown message type: ${type}` };
  }
}

// 启动初始化
initialize().catch(error => {
  console.error('Background initialization error:', error);
});
