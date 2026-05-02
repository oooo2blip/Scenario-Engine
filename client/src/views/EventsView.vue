<template>
  <div class="events-view">
    <div class="page-header">
      <h2>事件管理</h2>
      <button class="btn btn-primary" @click="openCreateModal">
        + 新增事件
      </button>
    </div>
    
    <div class="filter-bar">
      <div class="filter-item">
        <label>事件类型:</label>
        <select v-model="filters.event_type" class="form-select filter-select" @change="loadEvents">
          <option value="">全部</option>
          <option value="positive">正面事件</option>
          <option value="negative">负面事件</option>
          <option value="neutral">中性事件</option>
        </select>
      </div>
      <div class="filter-item">
        <label>效果类型:</label>
        <select v-model="filters.effect_type" class="form-select filter-select" @change="loadEvents">
          <option value="">全部</option>
          <option value="resource">资源</option>
          <option value="reward">收益</option>
          <option value="probability">概率</option>
          <option value="multi">多重</option>
        </select>
      </div>
    </div>
    
    <div v-if="loading" class="loading">加载中...</div>
    
    <div v-else-if="events.length === 0" class="empty-state">
      <p>暂无事件定义</p>
      <button class="btn btn-primary" @click="openCreateModal">
        创建第一个事件
      </button>
    </div>
    
    <div v-else class="events-list">
      <div 
        v-for="event in events" 
        :key="event.id" 
        class="event-card"
        :class="`event-type-${event.event_type}`"
      >
        <div class="card-header">
          <div class="event-title-row">
            <span class="event-badge" :class="`badge-${event.event_type}`">
              {{ eventTypeText(event.event_type) }}
            </span>
            <h3 class="event-title">{{ event.title }}</h3>
          </div>
          <div class="card-actions">
            <button class="btn btn-sm btn-edit" @click="openEditModal(event)">
              编辑
            </button>
            <button class="btn btn-sm btn-danger" @click="confirmDelete(event)">
              删除
            </button>
          </div>
        </div>
        
        <div class="card-body">
          <p class="event-description">{{ event.description }}</p>
          
          <div class="event-details">
            <div class="detail-item">
              <span class="detail-label">触发概率:</span>
              <span class="detail-value">{{ (event.trigger_probability * 100).toFixed(0) }}%</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">效果类型:</span>
              <span class="detail-value">{{ effectTypeText(event.effect_type) }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">影响目标:</span>
              <span class="detail-value">{{ effectTargetText(event.effect_target) }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">效果值:</span>
              <span class="detail-value" :class="event.effect_value >= 0 ? 'positive' : 'negative'">
                {{ event.effect_value >= 0 ? '+' : '' }}{{ event.effect_value }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
    
    <div v-if="showModal" class="modal-overlay" @click.self="closeModal">
      <div class="modal-content">
        <div class="modal-header">
          <h3>{{ isEditMode ? '编辑事件' : '新增事件' }}</h3>
          <button class="btn-close" @click="closeModal">×</button>
        </div>
        
        <form @submit.prevent="submitForm" class="modal-form">
          <div class="form-row">
            <div class="form-group full-width">
              <label class="form-label">事件标题 *</label>
              <input 
                type="text" 
                v-model="form.title" 
                class="form-input"
                placeholder="请输入事件标题"
                required
              />
            </div>
          </div>
          
          <div class="form-group">
            <label class="form-label">事件描述 *</label>
            <textarea 
              v-model="form.description" 
              class="form-textarea"
              placeholder="请输入事件描述"
              rows="2"
              required
            ></textarea>
          </div>
          
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">触发概率 (%)</label>
              <input 
                type="number" 
                v-model.number="triggerProbabilityPercent" 
                class="form-input"
                min="0"
                max="100"
              />
            </div>
            <div class="form-group">
              <label class="form-label">事件类型</label>
              <select v-model="form.event_type" class="form-select">
                <option value="positive">正面事件</option>
                <option value="negative">负面事件</option>
                <option value="neutral">中性事件</option>
              </select>
            </div>
          </div>
          
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">效果类型</label>
              <select v-model="form.effect_type" class="form-select">
                <option value="resource">资源</option>
                <option value="reward">收益</option>
                <option value="probability">概率</option>
                <option value="multi">多重</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">影响目标</label>
              <select v-model="form.effect_target" class="form-select">
                <optgroup label="资源目标">
                  <option value="money">金钱</option>
                  <option value="time">时间</option>
                  <option value="energy">精力</option>
                </optgroup>
                <optgroup label="收益目标">
                  <option value="reward_score">收益分</option>
                </optgroup>
                <optgroup label="概率目标">
                  <option value="reduce_best_probability">降低最优概率</option>
                  <option value="increase_worst_probability">增加最差概率</option>
                </optgroup>
                <optgroup label="多重目标">
                  <option value="all_resources">全部资源</option>
                </optgroup>
              </select>
            </div>
          </div>
          
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">效果值</label>
              <input 
                type="number" 
                v-model.number="form.effect_value" 
                class="form-input"
                placeholder="正数为增益，负数为减益"
              />
              <p class="form-hint">
                资源类型填写具体数值（如30或-20），概率类型填写小数（如0.15或-0.1）
              </p>
            </div>
          </div>
          
          <div class="form-actions">
            <button type="button" class="btn btn-secondary" @click="closeModal">
              取消
            </button>
            <button type="submit" class="btn btn-primary" :disabled="submitting">
              {{ submitting ? '保存中...' : (isEditMode ? '保存修改' : '创建事件') }}
            </button>
          </div>
        </form>
      </div>
    </div>
    
    <div v-if="showDeleteModal" class="modal-overlay" @click.self="closeDeleteModal">
      <div class="modal-content modal-sm">
        <div class="modal-header">
          <h3>确认删除</h3>
          <button class="btn-close" @click="closeDeleteModal">×</button>
        </div>
        <div class="modal-body">
          <p>确定要删除事件 <strong>"{{ eventToDelete?.title }}"</strong> 吗？</p>
          <p class="warning-text">此操作无法撤销。</p>
        </div>
        <div class="form-actions">
          <button class="btn btn-secondary" @click="closeDeleteModal">
            取消
          </button>
          <button class="btn btn-danger" @click="deleteEvent" :disabled="deleting">
            {{ deleting ? '删除中...' : '确认删除' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { eventApi } from '../services/api';

export default {
  name: 'EventsView',
  data() {
    return {
      events: [],
      loading: true,
      submitting: false,
      deleting: false,
      filters: {
        event_type: '',
        effect_type: ''
      },
      showModal: false,
      isEditMode: false,
      editingEvent: null,
      form: {
        title: '',
        description: '',
        trigger_probability: 0.1,
        effect_type: 'resource',
        effect_target: 'money',
        effect_value: 10,
        event_type: 'positive'
      },
      showDeleteModal: false,
      eventToDelete: null
    };
  },
  computed: {
    triggerProbabilityPercent: {
      get() {
        return Math.round(this.form.trigger_probability * 100);
      },
      set(value) {
        this.form.trigger_probability = value / 100;
      }
    }
  },
  mounted() {
    this.loadEvents();
  },
  methods: {
    async loadEvents() {
      this.loading = true;
      try {
        const filters = {};
        if (this.filters.event_type) {
          filters.event_type = this.filters.event_type;
        }
        if (this.filters.effect_type) {
          filters.effect_type = this.filters.effect_type;
        }
        
        const response = await eventApi.getAll(filters);
        this.events = response.data;
      } catch (error) {
        console.error('加载事件失败:', error);
        alert('加载事件失败，请刷新重试');
      } finally {
        this.loading = false;
      }
    },
    
    eventTypeText(type) {
      const map = {
        positive: '正面',
        negative: '负面',
        neutral: '中性'
      };
      return map[type] || type;
    },
    
    effectTypeText(type) {
      const map = {
        resource: '资源',
        reward: '收益',
        probability: '概率',
        multi: '多重'
      };
      return map[type] || type;
    },
    
    effectTargetText(target) {
      const map = {
        money: '金钱',
        time: '时间',
        energy: '精力',
        reward_score: '收益分',
        reduce_best_probability: '降低最优概率',
        increase_worst_probability: '增加最差概率',
        all_resources: '全部资源'
      };
      return map[target] || target;
    },
    
    openCreateModal() {
      this.isEditMode = false;
      this.editingEvent = null;
      this.form = {
        title: '',
        description: '',
        trigger_probability: 0.1,
        effect_type: 'resource',
        effect_target: 'money',
        effect_value: 10,
        event_type: 'positive'
      };
      this.showModal = true;
    },
    
    openEditModal(event) {
      this.isEditMode = true;
      this.editingEvent = event;
      this.form = { ...event };
      this.showModal = true;
    },
    
    closeModal() {
      this.showModal = false;
      this.form = {
        title: '',
        description: '',
        trigger_probability: 0.1,
        effect_type: 'resource',
        effect_target: 'money',
        effect_value: 10,
        event_type: 'positive'
      };
    },
    
    async submitForm() {
      if (!this.form.title.trim() || !this.form.description.trim()) {
        alert('请填写完整的事件信息');
        return;
      }
      
      this.submitting = true;
      
      try {
        if (this.isEditMode) {
          await eventApi.update(this.editingEvent.id, this.form);
          alert('事件更新成功！');
        } else {
          await eventApi.create(this.form);
          alert('事件创建成功！');
        }
        
        this.closeModal();
        this.loadEvents();
      } catch (error) {
        console.error('保存失败:', error);
        alert('保存失败，请稍后重试');
      } finally {
        this.submitting = false;
      }
    },
    
    confirmDelete(event) {
      this.eventToDelete = event;
      this.showDeleteModal = true;
    },
    
    closeDeleteModal() {
      this.showDeleteModal = false;
      this.eventToDelete = null;
    },
    
    async deleteEvent() {
      this.deleting = true;
      
      try {
        await eventApi.delete(this.eventToDelete.id);
        alert('事件已删除');
        this.closeDeleteModal();
        this.loadEvents();
      } catch (error) {
        console.error('删除失败:', error);
        alert('删除失败，请稍后重试');
      } finally {
        this.deleting = false;
      }
    }
  }
};
</script>

<style scoped>
.events-view {
  max-width: 1200px;
  margin: 0 auto;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1.5rem;
}

.page-header h2 {
  margin: 0;
  color: #333;
}

.filter-bar {
  display: flex;
  gap: 1.5rem;
  margin-bottom: 1.5rem;
  padding: 1rem;
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
}

.filter-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.filter-item label {
  font-size: 0.9rem;
  color: #666;
}

.filter-select {
  padding: 0.5rem 0.75rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 0.9rem;
  background: white;
  cursor: pointer;
}

.loading,
.empty-state {
  text-align: center;
  padding: 3rem;
  color: #666;
}

.events-list {
  display: grid;
  gap: 1rem;
}

.event-card {
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  overflow: hidden;
  border-left: 4px solid #ddd;
  transition: transform 0.2s, box-shadow 0.2s;
}

.event-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
}

.event-card.event-type-positive {
  border-left-color: #4caf50;
}

.event-card.event-type-negative {
  border-left-color: #f44336;
}

.event-card.event-type-neutral {
  border-left-color: #9e9e9e;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 1rem 1.25rem;
  background: linear-gradient(135deg, #f5f7fa 0%, #e4e8ec 100%);
}

.event-title-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.event-badge {
  padding: 0.25rem 0.75rem;
  border-radius: 20px;
  font-size: 0.75rem;
  font-weight: 600;
}

.badge-positive {
  background-color: #e8f5e9;
  color: #2e7d32;
}

.badge-negative {
  background-color: #ffebee;
  color: #c62828;
}

.badge-neutral {
  background-color: #f5f5f5;
  color: #616161;
}

.event-title {
  margin: 0;
  font-size: 1.1rem;
  color: #333;
}

.card-actions {
  display: flex;
  gap: 0.5rem;
}

.btn {
  padding: 0.5rem 1rem;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.85rem;
  transition: all 0.3s;
}

.btn-sm {
  padding: 0.35rem 0.75rem;
  font-size: 0.8rem;
}

.btn-primary {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
}

.btn-primary:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 4px 8px rgba(102, 126, 234, 0.3);
}

.btn-secondary {
  background-color: #f5f5f5;
  color: #333;
}

.btn-secondary:hover {
  background-color: #e0e0e0;
}

.btn-edit {
  background-color: #e3f2fd;
  color: #1565c0;
}

.btn-edit:hover {
  background-color: #bbdefb;
}

.btn-danger {
  background-color: #ffebee;
  color: #c62828;
}

.btn-danger:hover:not(:disabled) {
  background-color: #ffcdd2;
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.card-body {
  padding: 1rem 1.25rem;
}

.event-description {
  color: #666;
  margin: 0 0 1rem 0;
  line-height: 1.5;
}

.event-details {
  display: flex;
  flex-wrap: wrap;
  gap: 1.5rem;
}

.detail-item {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.detail-label {
  font-size: 0.8rem;
  color: #888;
}

.detail-value {
  font-weight: 600;
  color: #333;
}

.detail-value.positive {
  color: #2e7d32;
}

.detail-value.negative {
  color: #c62828;
}

.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
  padding: 1rem;
}

.modal-content {
  background: white;
  border-radius: 8px;
  width: 100%;
  max-width: 600px;
  max-height: 90vh;
  overflow-y: auto;
}

.modal-sm {
  max-width: 400px;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem 1.5rem;
  border-bottom: 1px solid #eee;
}

.modal-header h3 {
  margin: 0;
  color: #333;
}

.btn-close {
  background: none;
  border: none;
  font-size: 1.5rem;
  color: #999;
  cursor: pointer;
  padding: 0;
  width: 30px;
  height: 30px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  transition: background-color 0.2s;
}

.btn-close:hover {
  background-color: #f5f5f5;
}

.modal-form {
  padding: 1.5rem;
}

.modal-body {
  padding: 1.5rem;
}

.modal-body p {
  margin: 0 0 0.5rem 0;
  color: #333;
  line-height: 1.5;
}

.warning-text {
  color: #c62828;
  font-size: 0.9rem;
}

.form-row {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 1rem;
  margin-bottom: 1rem;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.form-group.full-width {
  grid-column: 1 / -1;
}

.form-label {
  font-weight: 600;
  color: #333;
  font-size: 0.9rem;
}

.form-input,
.form-textarea,
.form-select {
  padding: 0.75rem 1rem;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-size: 0.95rem;
  transition: border-color 0.3s, box-shadow 0.3s;
}

.form-input:focus,
.form-textarea:focus,
.form-select:focus {
  outline: none;
  border-color: #667eea;
  box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
}

.form-textarea {
  resize: vertical;
  min-height: 60px;
}

.form-hint {
  margin: 0;
  font-size: 0.8rem;
  color: #888;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 1rem;
  margin-top: 1.5rem;
  padding-top: 1rem;
  border-top: 1px solid #eee;
}
</style>
