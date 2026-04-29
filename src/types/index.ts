// 标签页信息
export interface Tab {
  id: number;
  url: string;
  title: string;
  favIconUrl?: string;
  windowId: number;
  active: boolean;
  pinned: boolean;
  groupId?: number;
}

// 标签页组（用于批量保存）
export interface TabGroup {
  id: string;
  name: string;
  categoryId: string;
  tabs: Tab[];
  createdAt: number;
  updatedAt: number;
  description?: string;
}

// 分类
export interface Category {
  id: string;
  name: string;
  color: string;
  createdAt: number;
  updatedAt: number;
  order: number;
}

// 存储数据结构
export interface StorageData {
  tabGroups: TabGroup[];
  categories: Category[];
  settings: ExtensionSettings;
  lastSyncAt?: number;
}

// 扩展设置
export interface ExtensionSettings {
  autoSync: boolean;
  syncInterval: number;
  defaultCategoryId?: string;
  theme: 'light' | 'dark' | 'auto';
}

// 消息类型
export type MessageType = 
  | 'SAVE_TABS'
  | 'GET_TAB_GROUPS'
  | 'RESTORE_TAB_GROUP'
  | 'DELETE_TAB_GROUP'
  | 'UPDATE_TAB_GROUP'
  | 'CREATE_CATEGORY'
  | 'GET_CATEGORIES'
  | 'UPDATE_CATEGORY'
  | 'DELETE_CATEGORY'
  | 'SEARCH_TABS'
  | 'CLOSE_TABS'
  | 'SYNC_DATA'
  | 'GET_SETTINGS'
  | 'UPDATE_SETTINGS';

// 消息请求
export interface MessageRequest {
  type: MessageType;
  payload?: Record<string, unknown>;
}

// 消息响应
export interface MessageResponse {
  success: boolean;
  data?: unknown;
  error?: string;
}

// 同步事件
export interface SyncEvent {
  type: 'TAB_GROUPS_UPDATED' | 'CATEGORIES_UPDATED' | 'SETTINGS_UPDATED';
  timestamp: number;
}

// 右键菜单类型
export type ContextMenuType = 
  | 'save_current_tab'
  | 'save_all_tabs'
  | 'save_tabs_to_group'
  | 'create_new_group'
  | 'manage_groups';

// 右键菜单信息
export interface ContextMenuInfo {
  id: ContextMenuType;
  title: string;
  contexts: chrome.contextMenus.ContextType[];
  parentId?: string;
}

// 弹窗配置
export interface ModalConfig {
  title: string;
  content?: string;
  component?: string;
  props?: Record<string, unknown>;
  confirmText?: string;
  cancelText?: string;
  onConfirm?: () => void;
  onCancel?: () => void;
}

// 搜索结果
export interface SearchResult {
  type: 'tab' | 'group' | 'category';
  id: string | number;
  title: string;
  subtitle?: string;
  icon?: string;
  categoryId?: string;
}
