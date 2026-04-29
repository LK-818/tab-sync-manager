<template>
  <Teleport to="body">
    <div class="modal-overlay" @click="handleOverlayClick">
      <div class="modal" @click.stop>
        <!-- 头部 -->
        <div class="modal-header">
          <h3 class="modal-title">{{ title }}</h3>
          <button class="modal-close" @click="handleClose">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        <!-- 内容区域 -->
        <div class="modal-body">
          <slot></slot>
        </div>

        <!-- 底部按钮 -->
        <div class="modal-footer" v-if="showFooter">
          <button class="btn btn-secondary" @click="handleCancel" v-if="showCancel">
            {{ cancelText }}
          </button>
          <button class="btn btn-primary" @click="handleConfirm">
            {{ confirmText }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';

const props = defineProps({
  title: {
    type: String,
    default: '弹窗'
  },
  confirmText: {
    type: String,
    default: '确定'
  },
  cancelText: {
    type: String,
    default: '取消'
  },
  showFooter: {
    type: Boolean,
    default: true
  },
  showCancel: {
    type: Boolean,
    default: true
  },
  closeOnOverlayClick: {
    type: Boolean,
    default: true
  }
});

const emit = defineEmits(['close', 'confirm', 'cancel']);

// 保存之前的滚动位置和 body 样式
const savedOverflow = ref<string>('');
const savedPaddingRight = ref<string>('');
const isLocked = ref(false);

function handleClose(): void {
  emit('close');
}

function handleConfirm(): void {
  emit('confirm');
}

function handleCancel(): void {
  emit('cancel');
  emit('close');
}

function handleOverlayClick(): void {
  try {
    if (props.closeOnOverlayClick) {
      handleClose();
    }
  } catch (error) {
    console.error('Overlay click error:', error);
  }
}

// ESC 键关闭
function handleKeydown(event: KeyboardEvent): void {
  try {
    if (event.key === 'Escape') {
      event.preventDefault();
      handleClose();
    }
  } catch (error) {
    console.error('Keydown handler error:', error);
  }
}

// 锁定 body 滚动
function lockBody(): void {
  try {
    if (isLocked.value) return;
    
    const scrollBarWidth = window.innerWidth - document.documentElement.clientWidth;
    
    savedOverflow.value = document.body.style.overflow;
    savedPaddingRight.value = document.body.style.paddingRight;
    
    document.body.style.overflow = 'hidden';
    if (scrollBarWidth > 0) {
      document.body.style.paddingRight = `${scrollBarWidth}px`;
    }
    
    isLocked.value = true;
  } catch (error) {
    console.error('Lock body error:', error);
  }
}

// 解锁 body 滚动
function unlockBody(): void {
  try {
    if (!isLocked.value) return;
    
    document.body.style.overflow = savedOverflow.value;
    document.body.style.paddingRight = savedPaddingRight.value;
    
    isLocked.value = false;
  } catch (error) {
    console.error('Unlock body error:', error);
  }
}

onMounted(() => {
  try {
    document.addEventListener('keydown', handleKeydown);
    lockBody();
  } catch (error) {
    console.error('Modal mount error:', error);
  }
});

onUnmounted(() => {
  try {
    document.removeEventListener('keydown', handleKeydown);
    unlockBody();
  } catch (error) {
    console.error('Modal unmount error:', error);
  }
});
</script>

<style scoped>
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9999;
  animation: fadeIn 0.2s ease-out;
}

.modal {
  width: 90%;
  max-width: 400px;
  max-height: 90vh;
  background-color: white;
  border-radius: 12px;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  animation: slideUp 0.3s ease-out;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid #e5e7eb;
  flex-shrink: 0;
}

.modal-title {
  font-size: 16px;
  font-weight: 600;
  color: #111827;
  margin: 0;
}

.modal-close {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  background-color: transparent;
  color: #6b7280;
  cursor: pointer;
  border-radius: 8px;
  transition: background-color 0.2s, color 0.2s;
  padding: 0;
}

.modal-close:hover {
  background-color: #f3f4f6;
  color: #374151;
}

.modal-body {
  padding: 16px 20px;
  overflow-y: auto;
  flex: 1;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding: 16px 20px;
  border-top: 1px solid #e5e7eb;
  flex-shrink: 0;
}

/* 按钮样式 */
.btn {
  padding: 8px 16px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
  border: 1px solid transparent;
}

.btn-primary {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border: none;
}

.btn-primary:hover {
  opacity: 0.9;
  transform: translateY(-1px);
}

.btn-secondary {
  background-color: white;
  color: #374151;
  border-color: #d1d5db;
}

.btn-secondary:hover {
  background-color: #f9fafb;
  border-color: #9ca3af;
}

/* 动画 */
@keyframes fadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes slideUp {
  from {
    opacity: 0;
    transform: translateY(20px) scale(0.95);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

/* 响应式设计 */
@media (max-width: 480px) {
  .modal {
    width: 95%;
    max-width: 95%;
    border-radius: 8px;
  }

  .modal-header {
    padding: 12px 16px;
  }

  .modal-body {
    padding: 12px 16px;
  }

  .modal-footer {
    padding: 12px 16px;
  }
}
</style>
