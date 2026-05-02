<template>
  <div class="compare-view">
    <div class="page-header">
      <div class="header-left">
        <h2>路径对比</h2>
        <p v-if="scenario" class="scenario-info">推演起点: {{ scenario.title }}</p>
      </div>
      <div class="header-actions">
        <button class="btn btn-secondary" @click="$router.back()">
          返回
        </button>
        <button class="btn btn-primary" @click="goToSimulation">
          继续推演
        </button>
      </div>
    </div>
    
    <div v-if="loading" class="loading">加载中...</div>
    
    <div v-else-if="paths.length === 0" class="empty-state">
      <p>暂无保存的路径记录</p>
      <button class="btn btn-primary" @click="goToSimulation">
        去推演并保存路径
      </button>
    </div>
    
    <div v-else>
      <!-- 对比摘要 -->
      <div class="comparison-summary">
        <h3>对比摘要</h3>
        <div class="summary-grid">
          <div class="summary-card">
            <label>总路径数</label>
            <span class="summary-value">{{ paths.length }}</span>
          </div>
          <div class="summary-card">
            <label>平均路径长度</label>
            <span class="summary-value">{{ averagePathLength.toFixed(1) }} 层</span>
          </div>
          <div class="summary-card">
            <label>最高风险</label>
            <span class="summary-value">{{ highestRisk }}</span>
          </div>
        </div>
      </div>
      
      <!-- 路径卡片列表 -->
      <div class="paths-container">
        <div 
          v-for="(path, index) in paths" 
          :key="path.id" 
          class="path-card"
        >
          <div class="card-header">
            <h4>路径 {{ index + 1 }}</h4>
            <div class="card-actions">
              <span class="path-date">{{ formatDate(path.created_at) }}</span>
              <button class="btn btn-danger btn-sm" @click="deletePath(path)">
                删除
              </button>
            </div>
          </div>
          
          <!-- 路径节点 -->
          <div class="path-nodes-section">
            <h5>路径节点</h5>
            <div class="path-nodes-flow">
              <div 
                v-for="(node, nodeIndex) in path.nodes" 
                :key="node.id"
                class="path-node-item"
              >
                <div class="node-content">
                  <div class="node-action">{{ node.action }}</div>
                  <div class="node-tags">
                    <span class="tag" :class="'tag-' + getTagClass(node.tag)">
                      {{ node.tag }}
                    </span>
                    <span class="risk" :class="'risk-' + getRiskClass(node.risk_level)">
                      {{ node.risk_level }}风险
                    </span>
                  </div>
                </div>
                <div v-if="nodeIndex < path.nodes.length - 1" class="node-arrow">
                  →
                </div>
              </div>
            </div>
          </div>
          
          <!-- 风险分布 -->
          <div class="risk-section">
            <h5>风险分布</h5>
            <div class="risk-bars">
              <div class="risk-bar-item">
                <div class="bar-label">低风险</div>
                <div class="bar-container">
                  <div 
                    class="bar bar-low" 
                    :style="{ width: getRiskPercentage(path.riskDistribution, '低') + '%' }"
                  ></div>
                </div>
                <div class="bar-count">{{ path.riskDistribution['低'] || 0 }}</div>
              </div>
              <div class="risk-bar-item">
                <div class="bar-label">中风险</div>
                <div class="bar-container">
                  <div 
                    class="bar bar-medium" 
                    :style="{ width: getRiskPercentage(path.riskDistribution, '中') + '%' }"
                  ></div>
                </div>
                <div class="bar-count">{{ path.riskDistribution['中'] || 0 }}</div>
              </div>
              <div class="risk-bar-item">
                <div class="bar-label">高风险</div>
                <div class="bar-container">
                  <div 
                    class="bar bar-high" 
                    :style="{ width: getRiskPercentage(path.riskDistribution, '高') + '%' }"
                  ></div>
                </div>
                <div class="bar-count">{{ path.riskDistribution['高'] || 0 }}</div>
              </div>
            </div>
          </div>
          
          <!-- 最终结果 -->
          <div class="result-section">
            <h5>最终结果</h5>
            <p class="final-result">{{ path.final_result || '无最终结果描述' }}</p>
          </div>
          
          <!-- 路径信息 -->
          <div class="path-info-section">
            <div class="info-item">
              <label>路径长度</label>
              <span>{{ path.pathLength }} 层</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { scenarioApi, pathApi } from '../services/api';

export default {
  name: 'CompareView',
  data() {
    return {
      loading: true,
      scenario: null,
      paths: []
    };
  },
  computed: {
    averagePathLength() {
      if (this.paths.length === 0) return 0;
      const total = this.paths.reduce((sum, path) => sum + path.pathLength, 0);
      return total / this.paths.length;
    },
    highestRisk() {
      let hasHigh = false;
      let hasMedium = false;
      
      this.paths.forEach(path => {
        if (path.riskDistribution['高'] > 0) hasHigh = true;
        if (path.riskDistribution['中'] > 0) hasMedium = true;
      });
      
      if (hasHigh) return '高风险';
      if (hasMedium) return '中风险';
      return '低风险';
    }
  },
  mounted() {
    this.loadData();
  },
  methods: {
    async loadData() {
      const scenarioId = this.$route.params.scenarioId;
      
      try {
        const [scenarioResponse, compareResponse] = await Promise.all([
          scenarioApi.getById(scenarioId),
          pathApi.compare(scenarioId)
        ]);
        
        this.scenario = scenarioResponse.data;
        this.paths = compareResponse.data;
      } catch (error) {
        console.error('加载对比数据失败:', error);
        alert('加载对比数据失败，请稍后重试');
      } finally {
        this.loading = false;
      }
    },
    goToSimulation() {
      this.$router.push(`/simulation/${this.$route.params.scenarioId}`);
    },
    async deletePath(path) {
      if (!confirm('确定要删除此路径记录吗？')) {
        return;
      }
      
      try {
        await pathApi.delete(path.id);
        this.paths = this.paths.filter(p => p.id !== path.id);
      } catch (error) {
        console.error('删除路径失败:', error);
        alert('删除路径失败，请稍后重试');
      }
    },
    getTagClass(tag) {
      const tagMap = {
        '收益': 'profit',
        '稳定': 'stable',
        '激进': 'aggressive'
      };
      return tagMap[tag] || 'stable';
    },
    getRiskClass(risk) {
      const riskMap = {
        '低': 'low',
        '中': 'medium',
        '高': 'high'
      };
      return riskMap[risk] || 'low';
    },
    getRiskPercentage(riskDistribution, level) {
      const total = Object.values(riskDistribution).reduce((sum, v) => sum + v, 0);
      if (total === 0) return 0;
      return (riskDistribution[level] || 0) / total * 100;
    },
    formatDate(dateString) {
      const date = new Date(dateString);
      return date.toLocaleString('zh-CN');
    }
  }
};
</script>

<style scoped>
.compare-view {
  max-width: 1400px;
  margin: 0 auto;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 2rem;
  flex-wrap: wrap;
  gap: 1rem;
}

.header-left h2 {
  margin: 0 0 0.5rem 0;
  color: #333;
}

.scenario-info {
  margin: 0;
  color: #666;
}

.header-actions {
  display: flex;
  gap: 0.75rem;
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
  background-color: #f5f5f5;
  color: #333;
}

.btn-secondary:hover {
  background-color: #e0e0e0;
}

.btn-danger {
  background-color: #ffebee;
  color: #c62828;
}

.btn-danger:hover {
  background-color: #ffcdd2;
}

.btn-sm {
  padding: 0.4rem 0.8rem;
  font-size: 0.8rem;
}

.loading,
.empty-state {
  text-align: center;
  padding: 3rem;
  color: #666;
}

.comparison-summary {
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  padding: 1.5rem;
  margin-bottom: 1.5rem;
}

.comparison-summary h3 {
  margin: 0 0 1rem 0;
  color: #333;
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1.5rem;
}

.summary-card {
  text-align: center;
  padding: 1rem;
  background-color: #f8f9fa;
  border-radius: 6px;
}

.summary-card label {
  display: block;
  color: #666;
  font-size: 0.9rem;
  margin-bottom: 0.5rem;
}

.summary-value {
  font-size: 1.5rem;
  font-weight: 700;
  color: #667eea;
}

.paths-container {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
  gap: 1.5rem;
}

.path-card {
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  overflow: hidden;
}

.path-card .card-header {
  padding: 1rem 1.5rem;
  background: linear-gradient(135deg, #f5f7fa 0%, #e4e8ec 100%);
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.path-card .card-header h4 {
  margin: 0;
  color: #333;
}

.path-card .card-actions {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.path-date {
  color: #666;
  font-size: 0.85rem;
}

.path-nodes-section,
.risk-section,
.result-section,
.path-info-section {
  padding: 1rem 1.5rem;
  border-bottom: 1px solid #eee;
}

.path-nodes-section:last-child,
.risk-section:last-child,
.result-section:last-child,
.path-info-section:last-child {
  border-bottom: none;
}

.path-nodes-section h5,
.risk-section h5,
.result-section h5 {
  margin: 0 0 1rem 0;
  color: #555;
  font-size: 0.95rem;
}

.path-nodes-flow {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.path-node-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.node-content {
  flex: 1;
  background-color: #f8f9fa;
  padding: 0.75rem 1rem;
  border-radius: 6px;
  border-left: 3px solid #667eea;
}

.node-action {
  font-weight: 500;
  color: #333;
  margin-bottom: 0.5rem;
}

.node-tags {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.node-tags .tag,
.node-tags .risk {
  font-size: 0.75rem;
  padding: 0.15rem 0.5rem;
  border-radius: 4px;
}

.tag-profit {
  background-color: #e8f5e9;
  color: #2e7d32;
}

.tag-stable {
  background-color: #e3f2fd;
  color: #1565c0;
}

.tag-aggressive {
  background-color: #fff3e0;
  color: #ef6c00;
}

.risk-low {
  background-color: #e8f5e9;
  color: #2e7d32;
}

.risk-medium {
  background-color: #fff3e0;
  color: #ef6c00;
}

.risk-high {
  background-color: #ffebee;
  color: #c62828;
}

.node-arrow {
  color: #666;
  font-size: 1.2rem;
  width: 2rem;
  text-align: center;
}

.risk-bars {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.risk-bar-item {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.bar-label {
  width: 60px;
  font-size: 0.9rem;
  color: #555;
}

.bar-container {
  flex: 1;
  height: 20px;
  background-color: #f0f0f0;
  border-radius: 10px;
  overflow: hidden;
}

.bar {
  height: 100%;
  transition: width 0.3s;
}

.bar-low {
  background-color: #4caf50;
}

.bar-medium {
  background-color: #ff9800;
}

.bar-high {
  background-color: #f44336;
}

.bar-count {
  width: 30px;
  text-align: center;
  font-size: 0.9rem;
  color: #666;
}

.final-result {
  margin: 0;
  color: #333;
  line-height: 1.6;
  padding: 0.75rem 1rem;
  background-color: #f8f9fa;
  border-radius: 6px;
  border-left: 3px solid #764ba2;
}

.path-info-section {
  display: flex;
  justify-content: flex-end;
}

.info-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.info-item label {
  color: #666;
  font-size: 0.9rem;
}

.info-item span {
  font-weight: 600;
  color: #667eea;
}
</style>
