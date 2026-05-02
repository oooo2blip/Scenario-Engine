<template>
  <div class="home-view">
    <div class="page-header">
      <h2>推演起点列表</h2>
      <button class="btn btn-primary" @click="$router.push('/create')">
        + 创建新推演
      </button>
    </div>
    
    <div v-if="loading" class="loading">加载中...</div>
    
    <div v-else-if="scenarios.length === 0" class="empty-state">
      <p>暂无推演起点</p>
      <button class="btn btn-primary" @click="$router.push('/create')">
        创建第一个推演
      </button>
    </div>
    
    <div v-else class="scenario-list">
      <div 
        v-for="scenario in scenarios" 
        :key="scenario.id" 
        class="scenario-card"
      >
        <div class="card-header">
          <h3 class="card-title">{{ scenario.title }}</h3>
          <div class="card-actions">
            <button class="btn btn-secondary" @click="goToSimulation(scenario.id)">
              开始推演
            </button>
            <button class="btn btn-compare" @click="goToCompare(scenario.id)">
              路径对比
            </button>
            <button class="btn btn-danger" @click="deleteScenario(scenario)">
              删除
            </button>
          </div>
        </div>
        <div class="card-body">
          <p v-if="scenario.description" class="description">
            {{ scenario.description }}
          </p>
          <div class="scenario-meta">
            <span class="meta-item">
              <strong>推演深度:</strong> {{ scenario.depth }} 层
            </span>
            <span class="meta-item">
              <strong>创建时间:</strong> {{ formatDate(scenario.created_at) }}
            </span>
          </div>
          <div v-if="scenario.initial_money !== undefined" class="resource-meta">
            <span class="resource-tag resource-money">
              💰 {{ scenario.initial_money }}
            </span>
            <span class="resource-tag resource-time">
              ⏱ {{ scenario.initial_time }}
            </span>
            <span class="resource-tag resource-energy">
              ⚡ {{ scenario.initial_energy }}
            </span>
          </div>
          <div v-if="scenario.initial_state" class="initial-state">
            <strong>初始条件:</strong>
            <p>{{ scenario.initial_state }}</p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { scenarioApi } from '../services/api';

export default {
  name: 'HomeView',
  data() {
    return {
      scenarios: [],
      loading: true
    };
  },
  mounted() {
    this.loadScenarios();
  },
  methods: {
    async loadScenarios() {
      try {
        const response = await scenarioApi.getAll();
        this.scenarios = response.data;
      } catch (error) {
        console.error('加载列表失败:', error);
        alert('加载列表失败，请稍后重试');
      } finally {
        this.loading = false;
      }
    },
    goToSimulation(scenarioId) {
      this.$router.push(`/simulation/${scenarioId}`);
    },
    goToCompare(scenarioId) {
      this.$router.push(`/compare/${scenarioId}`);
    },
    async deleteScenario(scenario) {
      if (!confirm(`确定要删除推演起点"${scenario.title}"吗？`)) {
        return;
      }
      
      try {
        await scenarioApi.delete(scenario.id);
        this.scenarios = this.scenarios.filter(s => s.id !== scenario.id);
      } catch (error) {
        console.error('删除失败:', error);
        alert('删除失败，请稍后重试');
      }
    },
    formatDate(dateString) {
      const date = new Date(dateString);
      return date.toLocaleString('zh-CN');
    }
  }
};
</script>

<style scoped>
.home-view {
  max-width: 1200px;
  margin: 0 auto;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2rem;
}

.page-header h2 {
  margin: 0;
  color: #333;
}

.btn {
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.9rem;
  transition: all 0.3s;
}

.btn-primary {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
}

.btn-primary:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
}

.btn-secondary {
  background-color: #e8f5e9;
  color: #2e7d32;
}

.btn-secondary:hover {
  background-color: #c8e6c9;
}

.btn-compare {
  background-color: #fff3e0;
  color: #ef6c00;
}

.btn-compare:hover {
  background-color: #ffe0b2;
}

.btn-danger {
  background-color: #ffebee;
  color: #c62828;
}

.btn-danger:hover {
  background-color: #ffcdd2;
}

.loading,
.empty-state {
  text-align: center;
  padding: 3rem;
  color: #666;
}

.scenario-list {
  display: grid;
  gap: 1.5rem;
}

.scenario-card {
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  overflow: hidden;
  transition: transform 0.3s, box-shadow 0.3s;
}

.scenario-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}

.card-header {
  padding: 1rem 1.5rem;
  background: linear-gradient(135deg, #f5f7fa 0%, #e4e8ec 100%);
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 1rem;
}

.card-title {
  margin: 0;
  color: #333;
  font-size: 1.2rem;
}

.card-actions {
  display: flex;
  gap: 0.5rem;
}

.card-actions .btn {
  padding: 0.5rem 1rem;
  font-size: 0.85rem;
}

.card-body {
  padding: 1.5rem;
}

.description {
  color: #666;
  margin-bottom: 1rem;
  line-height: 1.6;
}

.scenario-meta {
  display: flex;
  gap: 2rem;
  margin-bottom: 1rem;
  color: #555;
}

.meta-item {
  font-size: 0.9rem;
}

.resource-meta {
  display: flex;
  gap: 0.75rem;
  margin-bottom: 1rem;
}

.resource-tag {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.35rem 0.75rem;
  border-radius: 20px;
  font-size: 0.85rem;
  font-weight: 500;
}

.resource-money {
  background-color: #e8f5e9;
  color: #2e7d32;
}

.resource-time {
  background-color: #e3f2fd;
  color: #1565c0;
}

.resource-energy {
  background-color: #fff3e0;
  color: #e65100;
}

.initial-state {
  background-color: #f8f9fa;
  padding: 1rem;
  border-radius: 6px;
  border-left: 3px solid #667eea;
}

.initial-state p {
  margin: 0.5rem 0 0;
  color: #555;
  line-height: 1.5;
}
</style>
