<template>
  <div class="create-view">
    <div class="page-header">
      <h2>创建新推演</h2>
    </div>
    
    <div class="create-form-container">
      <form @submit.prevent="submitForm" class="create-form">
        <div class="form-group">
          <label for="title" class="form-label">标题 *</label>
          <input 
            type="text" 
            id="title" 
            v-model="form.title" 
            class="form-input"
            placeholder="请输入推演标题"
            required
          />
        </div>
        
        <div class="form-group">
          <label for="description" class="form-label">背景描述</label>
          <textarea 
            id="description" 
            v-model="form.description" 
            class="form-textarea"
            placeholder="请输入推演的背景描述"
            rows="3"
          ></textarea>
        </div>
        
        <div class="form-group">
          <label for="initial_state" class="form-label">初始条件</label>
          <textarea 
            id="initial_state" 
            v-model="form.initial_state" 
            class="form-textarea"
            placeholder="请输入推演的初始条件"
            rows="3"
          ></textarea>
        </div>
        
        <div class="form-group">
          <label for="depth" class="form-label">推演深度 *</label>
          <select 
            id="depth" 
            v-model.number="form.depth" 
            class="form-select"
            required
          >
            <option :value="1">1 层（简单推演）</option>
            <option :value="2">2 层（基础推演）</option>
            <option :value="3">3 层（标准推演）</option>
            <option :value="4">4 层（复杂推演）</option>
            <option :value="5">5 层（深度推演）</option>
          </select>
          <p class="form-hint">选择推演的最大深度，每层会自动生成 2-4 个分支节点</p>
        </div>
        
        <div class="form-actions">
          <button type="button" class="btn btn-secondary" @click="goBack">
            取消
          </button>
          <button type="submit" class="btn btn-primary" :disabled="submitting">
            {{ submitting ? '创建中...' : '创建推演' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<script>
import { scenarioApi } from '../services/api';

export default {
  name: 'CreateView',
  data() {
    return {
      form: {
        title: '',
        description: '',
        initial_state: '',
        depth: 3
      },
      submitting: false
    };
  },
  methods: {
    goBack() {
      this.$router.push('/');
    },
    async submitForm() {
      if (!this.form.title.trim()) {
        alert('请输入标题');
        return;
      }
      
      this.submitting = true;
      
      try {
        const response = await scenarioApi.create(this.form);
        alert('推演创建成功！');
        this.$router.push(`/simulation/${response.data.id}`);
      } catch (error) {
        console.error('创建失败:', error);
        alert('创建失败，请稍后重试');
      } finally {
        this.submitting = false;
      }
    }
  }
};
</script>

<style scoped>
.create-view {
  max-width: 800px;
  margin: 0 auto;
}

.page-header {
  margin-bottom: 2rem;
}

.page-header h2 {
  margin: 0;
  color: #333;
}

.create-form-container {
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  padding: 2rem;
}

.create-form {
  display: grid;
  gap: 1.5rem;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.form-label {
  font-weight: 600;
  color: #333;
}

.form-input,
.form-textarea,
.form-select {
  padding: 0.75rem 1rem;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-size: 1rem;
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
  min-height: 80px;
}

.form-select {
  background-color: white;
  cursor: pointer;
}

.form-hint {
  margin: 0;
  font-size: 0.85rem;
  color: #666;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 1rem;
  margin-top: 1rem;
  padding-top: 1rem;
  border-top: 1px solid #eee;
}

.btn {
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.95rem;
  transition: all 0.3s;
}

.btn-primary {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
}

.btn-primary:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-secondary {
  background-color: #f5f5f5;
  color: #333;
}

.btn-secondary:hover {
  background-color: #e0e0e0;
}
</style>
