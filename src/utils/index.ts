// 防抖函数
export function debounce<T extends (...args: unknown[]) => unknown>(
  fn: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timeoutId: number | null = null;
  
  const debouncedFn = (...args: Parameters<T>) => {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
    }
    timeoutId = window.setTimeout(() => {
      fn(...args);
      timeoutId = null;
    }, delay);
  };
  
  // 添加取消方法
  (debouncedFn as { cancel: () => void }).cancel = () => {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
  };
  
  return debouncedFn;
}

// 节流函数
export function throttle<T extends (...args: unknown[]) => unknown>(
  fn: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle = false;
  let lastArgs: Parameters<T> | null = null;
  
  const throttledFn = (...args: Parameters<T>) => {
    if (!inThrottle) {
      fn(...args);
      inThrottle = true;
      
      setTimeout(() => {
        inThrottle = false;
        if (lastArgs) {
          const finalArgs = lastArgs;
          lastArgs = null;
          throttledFn(...finalArgs);
        }
      }, limit);
    } else {
      lastArgs = args;
    }
  };
  
  return throttledFn;
}

// 延迟执行（用于操作反馈）
export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// 带超时的 Promise
export function withTimeout<T>(
  promise: Promise<T>,
  timeout: number,
  timeoutError?: Error
): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      setTimeout(() => {
        reject(timeoutError || new Error('Operation timeout'));
      }, timeout);
    })
  ]);
}

// 创建一个可取消的操作包装器
export function createCancellableOperation<T>(
  operation: () => Promise<T>
): { 
  execute: () => Promise<T | null>; 
  cancel: () => void;
  isCancelled: () => boolean;
} {
  let cancelled = false;
  
  return {
    execute: async (): Promise<T | null> => {
      try {
        const result = await operation();
        return cancelled ? null : result;
      } catch (error) {
        if (cancelled) {
          return null;
        }
        throw error;
      }
    },
    cancel: () => {
      cancelled = true;
    },
    isCancelled: () => cancelled
  };
}

// 创建一个防止重复执行的包装器
export function createSingletonOperation<T extends (...args: unknown[]) => Promise<unknown>>(
  operation: T
): T & { isRunning: () => boolean } {
  let isRunning = false;
  
  const wrappedFn = (async (...args: Parameters<T>) => {
    if (isRunning) {
      console.warn('Operation is already running, skipping');
      return;
    }
    
    isRunning = true;
    try {
      return await operation(...args);
    } finally {
      isRunning = false;
    }
  }) as T & { isRunning: () => boolean };
  
  (wrappedFn as { isRunning: () => boolean }).isRunning = () => isRunning;
  
  return wrappedFn;
}
