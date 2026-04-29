import type { SearchResult, Tab, TabGroup, Category } from '@/types';

class SearchService {
  // 搜索标签页
  searchTabs(tabs: Tab[], query: string): SearchResult[] {
    if (!query.trim()) {
      return [];
    }

    const lowerQuery = query.toLowerCase();
    
    return tabs
      .filter(tab => 
        tab.title.toLowerCase().includes(lowerQuery) ||
        tab.url.toLowerCase().includes(lowerQuery)
      )
      .map(tab => ({
        type: 'tab' as const,
        id: tab.id,
        title: tab.title,
        subtitle: tab.url,
        icon: tab.favIconUrl
      }));
  }

  // 搜索标签页组
  searchTabGroups(groups: TabGroup[], query: string): SearchResult[] {
    if (!query.trim()) {
      return [];
    }

    const lowerQuery = query.toLowerCase();
    
    return groups
      .filter(group => 
        group.name.toLowerCase().includes(lowerQuery) ||
        (group.description && group.description.toLowerCase().includes(lowerQuery)) ||
        group.tabs.some(tab => 
          tab.title.toLowerCase().includes(lowerQuery) ||
          tab.url.toLowerCase().includes(lowerQuery)
        )
      )
      .map(group => ({
        type: 'group' as const,
        id: group.id,
        title: group.name,
        subtitle: `${group.tabs.length} 个标签页`,
        categoryId: group.categoryId
      }));
  }

  // 搜索分类
  searchCategories(categories: Category[], query: string): SearchResult[] {
    if (!query.trim()) {
      return [];
    }

    const lowerQuery = query.toLowerCase();
    
    return categories
      .filter(category => 
        category.name.toLowerCase().includes(lowerQuery)
      )
      .map(category => ({
        type: 'category' as const,
        id: category.id,
        title: category.name,
        subtitle: '分类'
      }));
  }

  // 综合搜索（标签页、标签页组、分类）
  searchAll(
    tabs: Tab[],
    groups: TabGroup[],
    categories: Category[],
    query: string
  ): SearchResult[] {
    if (!query.trim()) {
      return [];
    }

    const tabResults = this.searchTabs(tabs, query);
    const groupResults = this.searchTabGroups(groups, query);
    const categoryResults = this.searchCategories(categories, query);

    // 合并并按相关度排序
    const allResults = [
      ...categoryResults,
      ...groupResults,
      ...tabResults
    ];

    return this.sortByRelevance(allResults, query);
  }

  // 按相关度排序
  private sortByRelevance(results: SearchResult[], query: string): SearchResult[] {
    const lowerQuery = query.toLowerCase();
    
    return results.sort((a, b) => {
      // 完全匹配优先
      const aExactMatch = a.title.toLowerCase() === lowerQuery ? 1 : 0;
      const bExactMatch = b.title.toLowerCase() === lowerQuery ? 1 : 0;
      
      if (aExactMatch !== bExactMatch) {
        return bExactMatch - aExactMatch;
      }

      // 开头匹配次之
      const aStartsWith = a.title.toLowerCase().startsWith(lowerQuery) ? 1 : 0;
      const bStartsWith = b.title.toLowerCase().startsWith(lowerQuery) ? 1 : 0;
      
      if (aStartsWith !== bStartsWith) {
        return bStartsWith - aStartsWith;
      }

      // 包含匹配
      const aContains = a.title.toLowerCase().indexOf(lowerQuery);
      const bContains = b.title.toLowerCase().indexOf(lowerQuery);
      
      if (aContains !== bContains) {
        return aContains - bContains;
      }

      // 按类型优先级：分类 > 标签页组 > 标签页
      const typePriority: Record<string, number> = {
        category: 3,
        group: 2,
        tab: 1
      };
      
      return (typePriority[b.type] || 0) - (typePriority[a.type] || 0);
    });
  }

  // 高亮匹配的文本
  highlightMatch(text: string, query: string): string {
    if (!query.trim()) {
      return text;
    }

    const lowerQuery = query.toLowerCase();
    const lowerText = text.toLowerCase();
    const index = lowerText.indexOf(lowerQuery);
    
    if (index === -1) {
      return text;
    }

    // 插入高亮标记
    const before = text.substring(0, index);
    const match = text.substring(index, index + query.length);
    const after = text.substring(index + query.length);
    
    return `${before}<mark>${match}</mark>${after}`;
  }

  // 批量高亮
  highlightResults(results: SearchResult[], query: string): (SearchResult & { highlightedTitle: string; highlightedSubtitle?: string })[] {
    return results.map(result => ({
      ...result,
      highlightedTitle: this.highlightMatch(result.title, query),
      highlightedSubtitle: result.subtitle ? this.highlightMatch(result.subtitle, query) : undefined
    }));
  }
}

// 导出单例
export const searchService = new SearchService();
