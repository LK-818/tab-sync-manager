<template>
  <div class="app">
    <!-- 头部 -->
    <header class="header">
      <h1 class="title">标签页同步管理器</h1>
      <div class="header-actions">
        <button 
          class="btn btn-icon" 
          @click="showCreateModal" 
          title="创建新标签页组"
          :disabled="isPerformingAction"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="12" y1="5" x2="12" y2="19"></line>
            <line x1="5" y1="12" x2="19" y2="12"></line>
          </svg>
        </button>
        <button 
          class="btn btn-icon" 
          @click="refreshData" 
          title="刷新"
          :disabled="isLoading"
          :class="{ spinning: isLoading }"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="23 4 23 10 17 10"></polyline>
            <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
          </svg>
        </button>
      </div>
    </header>

    <!-- 搜索框 -->
    <div class="search-container" v-if="!searchQuery">
      <input
        type="text"
        class="search-input"
        placeholder="搜索标签页、标签页组、分类..."
        v-model="searchQuery"
        @input="debouncedHandleSearch"
        :disabled="isPerformingAction"
      />
    </div>

    <!-- 搜索结果 -->
    <div class="search-results" v-else-if="searchResults.length > 0">
      <div 
        class="search-result-item" 
        v-for="result in searchResults" 
        :key="`${result.type}-${result.id}`" 
        @click="handleSearchResultClick(result)"
        :class="{ disabled: isPerformingAction }"
      >
        <div class="result-icon" :class="result.type">
          <template v-if="result.type === 'tab'">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="12" y1="8" x2="12" y2="12"></line>
              <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
          </template>
          <template v-else-if="result.type === 'group'">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
              <polyline points="14 2 14 8 20 8"></polyline>
            </svg>
          </template>
          <template v-else>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
            </svg>
          </template>
        </div>
        <div class="result-content">
          <div class="result-title" v-html="result.highlightedTitle"></div>
          <div class="result-subtitle" v-html="result.highlightedSubtitle" v-if="result.highlightedSubtitle"></div>
        </div>
      </div>
    </div>

    <!-- 无搜索结果 -->
    <div class="no-results" v-else-if="searchQuery">
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
        <circle cx="11" cy="11" r="8"></circle>
        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
      </svg>
      <p>未找到匹配的结果</p>
    </div>

    <!-- 主内容区域 -->
    <div class="main-content" v-else>
      <!-- 加载状态提示 -->
      <div class="loading-overlay" v-if="isLoading && !isInitialLoad">
        <div class="loading-spinner"></div>
        <span class="loading-text">加载中...</span>
      </div>

      <!-- 分类标签 -->
      <div class="categories">
        <button
          class="category-btn"
          :class="{ active: selectedCategoryId === category.id }"
          v-for="category in categories"
          :key="category.id"
          @click="selectCategory(category.id)"
          :style="{ '--category-color': category.color }"
          :disabled="isPerformingAction"
        >
          {{ category.name }}
          <span class="category-count">
            {{ getCategoryGroupCount(category.id) }}
          </span>
        </button>
      </div>

      <!-- 当前窗口标签页 -->
      <div class="section">
        <div class="section-header">
          <h2 class="section-title">当前窗口标签页</h2>
          <div class="section-actions">
            <button 
              class="btn btn-sm" 
              @click="saveCurrentWindowTabs"
              :disabled="isPerformingAction || currentWindowTabs.length === 0"
            >
              保存全部
            </button>
            <button 
              class="btn btn-sm btn-danger" 
              @click="closeCurrentWindowTabs"
              :disabled="isPerformingAction || currentWindowTabs.length === 0"
            >
              全部关闭
            </button>
          </div>
        </div>
        <div class="tabs-list">
          <div class="tab-item" v-for="tab in currentWindowTabs" :key="tab.id">
            <div class="tab-info" @click="!isPerformingAction && focusTab(tab.id)">
              <img class="tab-favicon" :src="tab.favIconUrl || defaultFavicon" alt="" @error="handleFaviconError($event)" />
              <div class="tab-details">
                <div class="tab-title">{{ tab.title }}</div>
                <div class="tab-url">{{ tab.url }}</div>
              </div>
            </div>
            <div class="tab-actions">
              <button 
                class="btn btn-icon btn-sm" 
                @click="closeTab(tab.id)" 
                title="关闭"
                :disabled="isPerformingAction"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- 已保存的标签页组 -->
      <div class="section">
        <div class="section-header">
          <h2 class="section-title">已保存的标签页组</h2>
        </div>
        <div class="tab-groups-list">
          <div class="tab-group-item" v-for="group in filteredTabGroups" :key="group.id">
            <div class="group-header">
              <div class="group-info" @click="toggleGroupExpand(group.id)">
                <div class="group-expand-icon" :class="{ expanded: expandedGroupIds.includes(group.id) }">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="9 18 15 12 9 6"></polyline>
                  </svg>
                </div>
                <div class="group-details">
                  <div class="group-name">{{ group.name }}</div>
                  <div class="group-meta">
                    <span class="group-tab-count">{{ group.tabs.length }} 个标签页</span>
                    <span class="group-date">
                      {{ formatDate(group.createdAt) }}
                    </span>
                  </div>
                </div>
              </div>
              <div class="group-actions">
                <button 
                  class="btn btn-icon btn-sm" 
                  @click="showEditModal(group)" 
                  title="编辑"
                  :disabled="isPerformingAction"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                  </svg>
                </button>
                <button 
                  class="btn btn-icon btn-sm" 
                  @click="restoreTabGroup(group)" 
                  title="恢复"
                  :disabled="isPerformingAction"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="17 8 21 12 17 16"></polyline>
                    <path d="M3 12V9a4 4 0 0 1 4-4h10"></path>
                  </svg>
                </button>
                <button 
                  class="btn btn-icon btn-sm btn-danger" 
                  @click="deleteTabGroup(group.id)" 
                  title="删除"
                  :disabled="isPerformingAction"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="3 6 5 6 21 6"></polyline>
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                  </svg>
                </button>
              </div>
            </div>
            <div class="group-tabs" v-if="expandedGroupIds.includes(group.id)">
              <div class="group-tab-item" v-for="tab in group.tabs" :key="tab.id">
                <div class="group-tab-info">
                  <img class="group-tab-favicon" :src="tab.favIconUrl || defaultFavicon" alt="" @error="handleFaviconError($event)" />
                  <div class="group-tab-details">
                    <div class="group-tab-title">{{ tab.title }}</div>
                    <div class="group-tab-url">{{ tab.url }}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- 空状态 -->
          <div class="empty-state" v-if="filteredTabGroups.length === 0 && !isLoading">
            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
              <polyline points="14 2 14 8 20 8"></polyline>
            </svg>
            <p>暂无保存的标签页组</p>
            <button 
              class="btn" 
              @click="showCreateModal"
              :disabled="isPerformingAction"
            >
              创建第一个标签页组
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 创建/编辑弹窗 -->
    <Modal
      v-if="showModal"
      :title="editingGroup ? '编辑标签页组' : '创建标签页组'"
      @close="hideModal"
      @confirm="handleModalConfirm"
    >
      <div class="modal-form">
        <div class="form-group">
          <label class="form-label">名称</label>
          <input
            type="text"
            class="form-input"
            v-model="modalForm.name"
            placeholder="输入标签页组名称"
            :disabled="isPerformingAction"
            maxlength="100"
          />
        </div>
        <div class="form-group">
          <label class="form-label">分类</label>
          <select 
            class="form-select" 
            v-model="modalForm.categoryId"
            :disabled="isPerformingAction"
          >
            <option v-for="category in categories.filter(c => c.id !== 'all')" :key="category.id" :value="category.id">
              {{ category.name }}
            </option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">描述 (可选)</label>
          <textarea
            class="form-textarea"
            v-model="modalForm.description"
            placeholder="输入描述信息"
            rows="3"
            :disabled="isPerformingAction"
            maxlength="500"
          ></textarea>
        </div>
      </div>
    </Modal>

    <!-- Toast 消息组件 -->
    <Toast ref="toastRef" />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { syncService, searchService, tabService } from '@/services';
import { debounce, createSingletonOperation } from '@/utils';
import type { Tab, TabGroup, Category, SearchResult } from '@/types';
import Modal from '@/components/Modal.vue';
import Toast from '@/components/Toast.vue';

// Toast 组件引用
const toastRef = ref<InstanceType<typeof Toast> | null>(null);

// 状态标志
const isLoading = ref(false);
const isInitialLoad = ref(true);
const isPerformingAction = ref(false);

// 数据状态
const currentWindowTabs = ref<Tab[]>([]);
const tabGroups = ref<TabGroup[]>([]);
const categories = ref<Category[]>([]);
const selectedCategoryId = ref<string>('default');
const expandedGroupIds = ref<string[]>([]);

// 搜索状态
const searchQuery = ref<string>('');
const searchResults = ref<(SearchResult & { highlightedTitle: string; highlightedSubtitle?: string })[]>([]);

// 弹窗状态
const showModal = ref(false);
const editingGroup = ref<TabGroup | null>(null);
const modalForm = ref({
  name: '',
  categoryId: 'default',
  description: ''
});

// 清理函数集合
const cleanupFunctions: Array<() => void> = [];

// 默认图标
const defaultFavicon = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxNiIgaGVpZ2h0PSIxNiIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiBzdHJva2U9IiM2NjYiIHN0cm9rZS13aWR0aD0iMiI+PGNpcmNsZSBjeD0iMTIiIGN5PSIxMiIgcj0iMTAiPjwvY2lyY2xlPjxsaW5lIHgxPSIxMiIgeTE9IjgiIHgyPSIxMiIgeTI9IjEyIj48L2xpbmU+PGxpbmUgeDE9IjEyIiB5MT0iMTYiIHgyPSIxMi4wMSIgeTI9IjE2Ij48L2xpbmU+PC9zdmc+';

// 计算属性
const filteredTabGroups = computed(() => {
  if (selectedCategoryId.value === 'all') {
    return tabGroups.value;
  }
  return tabGroups.value.filter(g => g.categoryId === selectedCategoryId.value);
});

// 获取分类下的标签页组数量
const getCategoryGroupCount = (categoryId: string): number => {
  if (categoryId === 'all') {
    return tabGroups.value.length;
  }
  return tabGroups.value.filter(g => g.categoryId === categoryId).length;
};

// Toast 辅助方法
function showToast(message: string, type: 'success' | 'error' | 'warning' | 'info' = 'info'): void {
  if (toastRef.value) {
    switch (type) {
      case 'success':
        toastRef.value.success(message);
        break;
      case 'error':
        toastRef.value.error(message);
        break;
      case 'warning':
        toastRef.value.warning(message);
        break;
      default:
        toastRef.value.info(message);
    }
  } else {
    console.log(`Toast [${type}]:`, message);
  }
}

// 加载数据（使用单例模式防止重复执行）
const loadDataInternal = async (): Promise<void> => {
  if (isLoading.value && !isInitialLoad.value) {
    console.log('Data already loading, skipping');
    return;
  }

  isLoading.value = true;
  
  try {
    // 并行获取数据以提高性能
    const [tabs, groups, cats] = await Promise.all([
      // 获取当前窗口标签页
      tabService.getCurrentWindowTabs().catch(err => {
        console.error('Failed to get current window tabs:', err);
        return [] as Tab[];
      }),
      // 获取已保存的标签页组
      syncService.sendMessage<TabGroup[]>('GET_TAB_GROUPS').catch(err => {
        console.error('Failed to get tab groups:', err);
        return [] as TabGroup[];
      }),
      // 获取分类
      syncService.sendMessage<Category[]>('GET_CATEGORIES').catch(err => {
        console.error('Failed to get categories:', err);
        return [] as Category[];
      })
    ]);
    
    // 更新数据
    currentWindowTabs.value = tabs;
    tabGroups.value = groups;
    
    // 处理分类数据
    if (cats && cats.length > 0) {
      categories.value = cats;
    }
    
    // 添加"全部"选项（如果不存在）
    if (!categories.value.find(c => c.id === 'all')) {
      categories.value.unshift({
        id: 'all',
        name: '全部',
        color: '#6b7280',
        createdAt: 0,
        updatedAt: 0,
        order: -1
      });
    }

    isInitialLoad.value = false;
  } catch (error) {
    console.error('Load data error:', error);
    showToast('加载数据失败', 'error');
    
    // 即使出错也确保基本数据结构存在
    if (categories.value.length === 0) {
      categories.value = [
        {
          id: 'all',
          name: '全部',
          color: '#6b7280',
          createdAt: 0,
          updatedAt: 0,
          order: -1
        }
      ];
    }
  } finally {
    isLoading.value = false;
  }
};

// 使用单例包装器
const loadData = createSingletonOperation(loadDataInternal);

// 防抖的 loadData 版本（用于事件回调）
const debouncedLoadData = debounce(() => {
  loadData();
}, 300);

// 刷新数据
function refreshData(): void {
  if (isLoading.value) {
    showToast('正在加载中...', 'info');
    return;
  }
  
  isInitialLoad.value = false;
  loadData();
}

// 选择分类
function selectCategory(categoryId: string): void {
  selectedCategoryId.value = categoryId;
}

// 切换标签页组展开
function toggleGroupExpand(groupId: string): void {
  const index = expandedGroupIds.value.indexOf(groupId);
  if (index > -1) {
    expandedGroupIds.value.splice(index, 1);
  } else {
    expandedGroupIds.value.push(groupId);
  }
}

// 聚焦标签页
async function focusTab(tabId: number): Promise<void> {
  try {
    await tabService.focusTab(tabId);
  } catch (error) {
    console.error('Focus tab error:', error);
    showToast('无法聚焦标签页', 'error');
  }
}

// 关闭单个标签页
async function closeTab(tabId: number): Promise<void> {
  if (isPerformingAction.value) return;
  
  isPerformingAction.value = true;
  
  try {
    await tabService.closeTabs([tabId]);
    currentWindowTabs.value = currentWindowTabs.value.filter(t => t.id !== tabId);
    showToast('标签页已关闭', 'success');
  } catch (error) {
    console.error('Close tab error:', error);
    showToast('关闭标签页失败', 'error');
  } finally {
    isPerformingAction.value = false;
  }
}

// 保存当前窗口所有标签页
async function saveCurrentWindowTabs(): Promise<void> {
  if (isPerformingAction.value || currentWindowTabs.value.length === 0) return;
  
  isPerformingAction.value = true;
  
  try {
    const defaultName = `保存于 ${new Date().toLocaleString()}`;
    await syncService.sendMessage('SAVE_TABS', {
      tabs: currentWindowTabs.value,
      name: defaultName,
      categoryId: selectedCategoryId.value === 'all' ? 'default' : selectedCategoryId.value
    });
    
    showToast(`已保存 ${currentWindowTabs.value.length} 个标签页`, 'success');
    await loadData();
  } catch (error) {
    console.error('Save tabs error:', error);
    showToast('保存标签页失败', 'error');
  } finally {
    isPerformingAction.value = false;
  }
}

// 关闭当前窗口所有标签页
async function closeCurrentWindowTabs(): Promise<void> {
  if (isPerformingAction.value || currentWindowTabs.value.length === 0) return;
  
  // 使用 confirm 替代原生 alert，保持一致性
  const shouldClose = confirm(`确定要关闭当前窗口的 ${currentWindowTabs.value.length} 个标签页吗？`);
  if (!shouldClose) return;
  
  isPerformingAction.value = true;
  
  try {
    const tabIds = currentWindowTabs.value.map(t => t.id);
    await tabService.closeTabs(tabIds);
    currentWindowTabs.value = [];
    showToast('已关闭所有标签页', 'success');
  } catch (error) {
    console.error('Close tabs error:', error);
    showToast('关闭标签页失败', 'error');
  } finally {
    isPerformingAction.value = false;
  }
}

// 恢复标签页组
async function restoreTabGroup(group: TabGroup): Promise<void> {
  if (isPerformingAction.value) return;
  
  isPerformingAction.value = true;
  
  try {
    await syncService.sendMessage('RESTORE_TAB_GROUP', { groupId: group.id });
    showToast(`已恢复 ${group.tabs.length} 个标签页`, 'success');
  } catch (error) {
    console.error('Restore tab group error:', error);
    showToast('恢复标签页组失败', 'error');
  } finally {
    isPerformingAction.value = false;
  }
}

// 删除标签页组
async function deleteTabGroup(groupId: string): Promise<void> {
  if (isPerformingAction.value) return;
  
  const group = tabGroups.value.find(g => g.id === groupId);
  const shouldDelete = confirm(`确定要删除标签页组"${group?.name || '未知'}"吗？`);
  if (!shouldDelete) return;
  
  isPerformingAction.value = true;
  
  try {
    await syncService.sendMessage('DELETE_TAB_GROUP', { groupId });
    showToast('标签页组已删除', 'success');
    await loadData();
  } catch (error) {
    console.error('Delete tab group error:', error);
    showToast('删除标签页组失败', 'error');
  } finally {
    isPerformingAction.value = false;
  }
}

// 显示创建弹窗
function showCreateModal(): void {
  if (isPerformingAction.value) return;
  
  editingGroup.value = null;
  modalForm.value = {
    name: '',
    categoryId: selectedCategoryId.value === 'all' ? 'default' : selectedCategoryId.value,
    description: ''
  };
  showModal.value = true;
}

// 显示编辑弹窗
function showEditModal(group: TabGroup): void {
  if (isPerformingAction.value) return;
  
  editingGroup.value = group;
  modalForm.value = {
    name: group.name,
    categoryId: group.categoryId,
    description: group.description || ''
  };
  showModal.value = true;
}

// 隐藏弹窗
function hideModal(): void {
  showModal.value = false;
  editingGroup.value = null;
}

// 处理弹窗确认
async function handleModalConfirm(): Promise<void> {
  if (!modalForm.value.name.trim()) {
    showToast('请输入标签页组名称', 'warning');
    return;
  }
  
  if (isPerformingAction.value) return;
  
  isPerformingAction.value = true;
  
  try {
    if (editingGroup.value) {
      // 编辑模式
      const updatedGroup = {
        ...editingGroup.value,
        name: modalForm.value.name,
        categoryId: modalForm.value.categoryId,
        description: modalForm.value.description,
        updatedAt: Date.now()
      };
      
      await syncService.sendMessage('UPDATE_TAB_GROUP', { tabGroup: updatedGroup });
      showToast('标签页组已更新', 'success');
    } else {
      // 创建模式
      await syncService.sendMessage('SAVE_TABS', {
        tabs: currentWindowTabs.value,
        name: modalForm.value.name,
        categoryId: modalForm.value.categoryId,
        description: modalForm.value.description
      });
      showToast('标签页组已创建', 'success');
    }
    
    hideModal();
    await loadData();
  } catch (error) {
    console.error('Modal confirm error:', error);
    showToast('操作失败', 'error');
  } finally {
    isPerformingAction.value = false;
  }
}

// 处理搜索
function handleSearch(): void {
  try {
    if (!searchQuery.value.trim()) {
      searchResults.value = [];
      return;
    }
    
    // 安全检查：确保查询字符串不会过长
    const query = searchQuery.value.trim();
    if (query.length > 100) {
      searchResults.value = [];
      return;
    }
    
    const results = searchService.searchAll(
      currentWindowTabs.value,
      tabGroups.value,
      categories.value.filter(c => c.id !== 'all'), // 排除"全部"虚拟分类
      query
    );
    
    // 限制结果数量，避免性能问题
    const limitedResults = results.slice(0, 50);
    
    searchResults.value = searchService.highlightResults(limitedResults, query);
  } catch (error) {
    console.error('Search error:', error);
    searchResults.value = [];
  }
}

// 防抖的搜索处理
const debouncedHandleSearch = debounce(handleSearch, 200);

// 处理搜索结果点击
async function handleSearchResultClick(result: SearchResult): Promise<void> {
  if (isPerformingAction.value) return;
  
  searchQuery.value = '';
  searchResults.value = [];
  
  try {
    if (result.type === 'tab') {
      await focusTab(result.id as number);
    } else if (result.type === 'group') {
      const group = tabGroups.value.find(g => g.id === result.id);
      if (group) {
        await restoreTabGroup(group);
      }
    } else if (result.type === 'category') {
      selectCategory(result.id as string);
    }
  } catch (error) {
    console.error('Search result click error:', error);
    showToast('操作失败', 'error');
  }
}

// 处理图标加载错误
function handleFaviconError(event: Event): void {
  try {
    const img = event.target as HTMLImageElement;
    img.src = defaultFavicon;
  } catch (error) {
    console.error('Favicon error handler error:', error);
  }
}

// 格式化日期
function formatDate(timestamp: number): string {
  try {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    
    // 小于24小时
    if (diff < 24 * 60 * 60 * 1000) {
      return date.toLocaleTimeString();
    }
    
    // 小于7天
    if (diff < 7 * 24 * 60 * 60 * 1000) {
      const days = Math.floor(diff / (24 * 60 * 60 * 1000));
      return `${days}天前`;
    }
    
    // 其他情况
    return date.toLocaleDateString();
  } catch (error) {
    console.error('Date formatting error:', error);
    return '未知';
  }
}

// 生命周期
onMounted(async () => {
  try {
    await loadData();
    
    // 订阅同步事件 - 使用防抖避免频繁刷新
    const unsub1 = syncService.on('TAB_GROUPS_UPDATED', debouncedLoadData);
    const unsub2 = syncService.on('CATEGORIES_UPDATED', debouncedLoadData);
    
    // 注册清理函数
    cleanupFunctions.push(unsub1, unsub2);
  } catch (error) {
    console.error('Mount error:', error);
    showToast('初始化失败', 'error');
  }
});

// 清理阶段
onUnmounted(() => {
  // 执行所有清理函数
  try {
    cleanupFunctions.forEach(fn => {
      try {
        fn();
      } catch (e) {
        console.error('Cleanup function error:', e);
      }
    });
    cleanupFunctions.length = 0;
    
    // 清理防抖函数
    if (typeof (debouncedLoadData as { cancel?: () => void }).cancel === 'function') {
      (debouncedLoadData as { cancel: () => void }).cancel();
    }
    if (typeof (debouncedHandleSearch as { cancel?: () => void }).cancel === 'function') {
      (debouncedHandleSearch as { cancel: () => void }).cancel();
    }
  } catch (error) {
    console.error('Unmount error:', error);
  }
});
</script>

<style scoped>
* {
  box-sizing: border-box;
}

.app {
  width: 100%;
  min-height: 100vh;
  background-color: #f5f5f5;
  position: relative;
}

/* 加载遮罩 */
.loading-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(255, 255, 255, 0.8);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  z-index: 100;
  backdrop-filter: blur(2px);
}

.loading-spinner {
  width: 32px;
  height: 32px;
  border: 3px solid #e5e7eb;
  border-top-color: #667eea;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

.loading-text {
  margin-top: 12px;
  font-size: 13px;
  color: #6b7280;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

/* 头部 */
.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
}

.title {
  font-size: 16px;
  font-weight: 600;
  margin: 0;
}

.header-actions {
  display: flex;
  gap: 8px;
}

/* 按钮禁用状态 */
button:disabled {
  opacity: 0.5;
  cursor: not-allowed !important;
}

/* 旋转动画 */
.spinning svg {
  animation: spin 1s linear infinite;
}

/* 搜索框 */
.search-container {
  padding: 12px 16px;
  background-color: white;
  border-bottom: 1px solid #e5e7eb;
}

.search-input {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid #d1d5db;
  border-radius: 8px;
  font-size: 14px;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.search-input:focus {
  outline: none;
  border-color: #667eea;
  box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
}

.search-input:disabled {
  background-color: #f9fafb;
  cursor: not-allowed;
}

/* 搜索结果 */
.search-results {
  max-height: 400px;
  overflow-y: auto;
}

.search-result-item {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.search-result-item:hover:not(.disabled) {
  background-color: #f3f4f6;
}

.search-result-item.disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.result-icon {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  margin-right: 12px;
  flex-shrink: 0;
}

.result-icon.tab {
  background-color: #dbeafe;
  color: #1d4ed8;
}

.result-icon.group {
  background-color: #fce7f3;
  color: #db2777;
}

.result-icon.category {
  background-color: #d1fae5;
  color: #059669;
}

.result-content {
  flex: 1;
  min-width: 0;
}

.result-title {
  font-size: 14px;
  font-weight: 500;
  color: #111827;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.result-title mark {
  background-color: #fef08a;
  padding: 0 2px;
  border-radius: 2px;
}

.result-subtitle {
  font-size: 12px;
  color: #6b7280;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-top: 2px;
}

.result-subtitle mark {
  background-color: #fef08a;
  padding: 0 2px;
  border-radius: 2px;
}

/* 无搜索结果 */
.no-results {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48px 16px;
  color: #6b7280;
}

.no-results svg {
  margin-bottom: 16px;
  opacity: 0.5;
}

/* 主内容区域 */
.main-content {
  padding: 0;
  position: relative;
}

/* 分类标签 */
.categories {
  display: flex;
  padding: 12px 16px;
  gap: 8px;
  overflow-x: auto;
  background-color: white;
  border-bottom: 1px solid #e5e7eb;
}

.category-btn {
  flex-shrink: 0;
  padding: 6px 12px;
  border: 1px solid #d1d5db;
  border-radius: 16px;
  background-color: white;
  font-size: 13px;
  color: #374151;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  gap: 6px;
}

.category-btn:hover:not(:disabled) {
  border-color: #9ca3af;
}

.category-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.category-btn.active {
  background-color: var(--category-color, #667eea);
  border-color: var(--category-color, #667eea);
  color: white;
}

.category-count {
  background-color: rgba(0, 0, 0, 0.1);
  padding: 1px 6px;
  border-radius: 10px;
  font-size: 11px;
}

.category-btn.active .category-count {
  background-color: rgba(255, 255, 255, 0.2);
}

/* 区域 */
.section {
  background-color: white;
  margin-bottom: 8px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid #f3f4f6;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: #111827;
  margin: 0;
}

.section-actions {
  display: flex;
  gap: 8px;
}

/* 按钮 */
.btn {
  padding: 6px 12px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  background-color: white;
  font-size: 13px;
  color: #374151;
  cursor: pointer;
  transition: all 0.2s;
}

.btn:hover:not(:disabled) {
  background-color: #f9fafb;
  border-color: #9ca3af;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-sm {
  padding: 4px 8px;
  font-size: 12px;
}

.btn-icon {
  width: 32px;
  height: 32px;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: transparent;
  border: none;
  color: #6b7280;
}

.btn-icon:hover:not(:disabled) {
  background-color: #f3f4f6;
  color: #374151;
}

.btn-icon.btn-sm {
  width: 24px;
  height: 24px;
}

.btn-danger {
  color: #dc2626;
  border-color: #fecaca;
}

.btn-danger:hover:not(:disabled) {
  background-color: #fef2f2;
  border-color: #fca5a5;
}

/* 标签页列表 */
.tabs-list {
  max-height: 200px;
  overflow-y: auto;
}

.tab-item {
  display: flex;
  align-items: center;
  padding: 10px 16px;
  border-bottom: 1px solid #f3f4f6;
}

.tab-item:last-child {
  border-bottom: none;
}

.tab-info {
  flex: 1;
  display: flex;
  align-items: center;
  min-width: 0;
  cursor: pointer;
}

.tab-favicon {
  width: 16px;
  height: 16px;
  margin-right: 10px;
  flex-shrink: 0;
}

.tab-details {
  min-width: 0;
}

.tab-title {
  font-size: 13px;
  color: #111827;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tab-url {
  font-size: 11px;
  color: #6b7280;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-top: 1px;
}

.tab-actions {
  flex-shrink: 0;
}

/* 标签页组列表 */
.tab-groups-list {
  max-height: 300px;
  overflow-y: auto;
}

.tab-group-item {
  border-bottom: 1px solid #f3f4f6;
}

.tab-group-item:last-child {
  border-bottom: none;
}

.group-header {
  display: flex;
  align-items: center;
  padding: 10px 16px;
}

.group-info {
  flex: 1;
  display: flex;
  align-items: center;
  min-width: 0;
  cursor: pointer;
}

.group-expand-icon {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #9ca3af;
  transition: transform 0.2s;
  flex-shrink: 0;
}

.group-expand-icon.expanded {
  transform: rotate(90deg);
}

.group-details {
  min-width: 0;
}

.group-name {
  font-size: 14px;
  font-weight: 500;
  color: #111827;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.group-meta {
  display: flex;
  gap: 12px;
  margin-top: 2px;
}

.group-tab-count {
  font-size: 11px;
  color: #6b7280;
}

.group-date {
  font-size: 11px;
  color: #9ca3af;
}

.group-actions {
  display: flex;
  gap: 4px;
  flex-shrink: 0;
}

.group-tabs {
  background-color: #f9fafb;
  border-top: 1px solid #e5e7eb;
  padding: 8px 0;
}

.group-tab-item {
  display: flex;
  align-items: center;
  padding: 8px 16px 8px 48px;
}

.group-tab-info {
  display: flex;
  align-items: center;
  min-width: 0;
}

.group-tab-favicon {
  width: 14px;
  height: 14px;
  margin-right: 8px;
  flex-shrink: 0;
}

.group-tab-details {
  min-width: 0;
}

.group-tab-title {
  font-size: 12px;
  color: #374151;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.group-tab-url {
  font-size: 10px;
  color: #9ca3af;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-top: 1px;
}

/* 空状态 */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48px 16px;
  color: #6b7280;
}

.empty-state svg {
  margin-bottom: 16px;
  opacity: 0.3;
}

.empty-state p {
  margin-bottom: 16px;
}

/* 弹窗表单 */
.modal-form {
  padding: 8px 0;
}

.form-group {
  margin-bottom: 16px;
}

.form-group:last-child {
  margin-bottom: 0;
}

.form-label {
  display: block;
  font-size: 13px;
  font-weight: 500;
  color: #374151;
  margin-bottom: 6px;
}

.form-input,
.form-select,
.form-textarea {
  width: 100%;
  padding: 8px 12px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 14px;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.form-input:focus,
.form-select:focus,
.form-textarea:focus {
  outline: none;
  border-color: #667eea;
  box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
}

.form-input:disabled,
.form-select:disabled,
.form-textarea:disabled {
  background-color: #f9fafb;
  cursor: not-allowed;
}

.form-textarea {
  resize: vertical;
  min-height: 80px;
}
</style>
