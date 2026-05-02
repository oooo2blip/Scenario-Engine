<template>
  <div class="leaderboard-view">
    <div class="page-header">
      <div class="header-left">
        <h2>🏆 排行榜</h2>
        <p v-if="scenario" class="scenario-info">推演: {{ scenario.title }}</p>
      </div>
      <div class="header-actions">
        <button class="btn btn-secondary" @click="$router.back()">
          返回
        </button>
        <button class="btn btn-primary" @click="goToSimulation">
          去推演
        </button>
      </div>
    </div>
    
    <div v-if="loading" class="loading">加载中...</div>
    
    <div v-else-if="noData" class="empty-state">
      <div class="empty-icon">📊</div>
      <h3>暂无排行数据</h3>
      <p>完成一次推演后，您的成绩将被记录到排行榜中。</p>
      <button class="btn btn-primary" @click="goToSimulation">
        开始推演
      </button>
    </div>
    
    <div v-else>
      <div v-if="summary" class="summary-section">
        <h3>📈 统计摘要</h3>
        <div class="summary-grid">
          <div class="summary-card">
            <div class="card-icon">🎮</div>
            <div class="card-content">
              <span class="card-label">总推演次数</span>
              <span class="card-value">{{ summary.total_runs }}</span>
            </div>
          </div>
          <div class="summary-card best">
            <div class="card-icon">🏆</div>
            <div class="card-content">
              <span class="card-label">最高评分</span>
              <span class="card-value">{{ summary.best_score }}</span>
            </div>
          </div>
          <div class="summary-card">
            <div class="card-icon">📊</div>
            <div class="card-content">
              <span class="card-label">平均评分</span>
              <span class="card-value">{{ summary.avg_score }}</span>
            </div>
          </div>
          <div class="summary-card">
            <div class="card-icon">⏱️</div>
            <div class="card-content">
              <span class="card-label">平均存活回合</span>
              <span class="card-value">{{ summary.avg_turns }}</span>
            </div>
          </div>
        </div>
      </div>
      
      <div class="distribution-section" v-if="outcomeDistribution || strategyDistribution">
        <div class="distribution-column" v-if="outcomeDistribution && outcomeDistribution.length > 0">
          <h4>📋 结局分布</h4>
          <div class="distribution-list">
            <div 
              v-for="(item, idx) in outcomeDistribution" 
              :key="idx"
              class="distribution-item"
            >
              <div class="item-header">
                <span class="item-icon">{{ getOutcomeIcon(item.type) }}</span>
                <span class="item-name">{{ item.name || item.type }}</span>
              </div>
              <div class="item-stats">
                <span class="item-count">{{ item.count }} 次</span>
                <span class="item-avg">平均: {{ item.avg_score }} 分</span>
              </div>
              <div class="item-bar">
                <div 
                  class="bar-fill" 
                  :style="{ width: getBarWidth(item.count, maxOutcomeCount) + '%' }"
                  :class="getOutcomeBarClass(item.type)"
                ></div>
              </div>
            </div>
          </div>
        </div>
        
        <div class="distribution-column" v-if="strategyDistribution && strategyDistribution.length > 0">
          <h4>🎯 策略分布</h4>
          <div class="distribution-list">
            <div 
              v-for="(item, idx) in strategyDistribution" 
              :key="idx"
              class="distribution-item"
            >
              <div class="item-header">
                <span class="item-icon">{{ getStrategyIcon(item.type) }}</span>
                <span class="item-name">{{ item.type || '未知' }}</span>
              </div>
              <div class="item-stats">
                <span class="item-count">{{ item.count }} 次</span>
                <span class="item-avg">平均: {{ item.avg_score }} 分</span>
              </div>
              <div class="item-bar">
                <div 
                  class="bar-fill" 
                  :style="{ width: getBarWidth(item.count, maxStrategyCount) + '%' }"
                  :class="getStrategyBarClass(item.type)"
                ></div>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      <div class="leaderboard-section">
        <div class="section-header">
          <h3>🥇 排行榜</h3>
          <div class="sort-controls">
            <span class="sort-label">排序:</span>
            <button 
              v-for="sort in sortOptions" 
              :key="sort.value"
              class="sort-btn"
              :class="{ active: currentSort === sort.value }"
              @click="changeSort(sort.value)"
            >
              {{ sort.label }}
            </button>
          </div>
        </div>
        
        <div v-if="leaderboard.length === 0" class="empty-leaderboard">
          <p>暂无排行数据</p>
        </div>
        
        <div v-else class="leaderboard-table">
          <div class="table-header">
            <span class="col-rank">排名</span>
            <span class="col-score">最终评分</span>
            <span class="col-turns">存活回合</span>
            <span class="col-resources">资源总量</span>
            <span class="col-outcome">结局</span>
            <span class="col-strategy">策略</span>
          </div>
          
          <div 
            v-for="(item, idx) in leaderboard" 
            :key="item.id"
            class="table-row"
            :class="{ 'top-three': item.rank <= 3 }"
          >
            <span class="col-rank">
              <span class="rank-badge" :class="'rank-' + item.rank">
                {{ item.rank <= 3 ? getMedalIcon(item.rank) : item.rank }}
              </span>
            </span>
            <span class="col-score highlight">{{ item.final_score }}</span>
            <span class="col-turns">{{ item.turns_survived }}</span>
            <span class="col-resources">{{ item.total_resources }}</span>
            <span class="col-outcome">
              <span class="outcome-tag" :class="'outcome-' + getOutcomeTagClass(item.outcome_type)">
                {{ getOutcomeIcon(item.outcome_type) }} {{ getOutcomeName(item.outcome_type) }}
              </span>
            </span>
            <span class="col-strategy">
              <span class="strategy-tag" :class="'strategy-' + getStrategyTagClass(item.strategy_type)">
                {{ getStrategyIcon(item.strategy_type) }} {{ item.strategy_type || '平衡' }}
              </span>
            </span>
          </div>
        </div>
      </div>
      
      <div class="legend-section">
        <div class="legend-column">
          <h5>结局类型说明</h5>
          <div class="legend-items">
            <div v-for="ot in outcomeTypes" :key="ot.key" class="legend-item">
              <span class="legend-icon">{{ getOutcomeIcon(ot.type) }}</span>
              <div class="legend-text">
                <span class="legend-name">{{ ot.name }}</span>
                <span class="legend-desc">{{ ot.description }}</span>
              </div>
            </div>
          </div>
        </div>
        <div class="legend-column">
          <h5>策略类型说明</h5>
          <div class="legend-items">
            <div v-for="st in strategyTypes" :key="st.key" class="legend-item">
              <span class="legend-icon">{{ getStrategyIcon(st.name) }}</span>
              <div class="legend-text">
                <span class="legend-name">{{ st.name }}</span>
                <span class="legend-desc">{{ st.description }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { scenarioApi, leaderboardApi } from '../services/api';

export default {
  name: 'LeaderboardView',
  data() {
    return {
      loading: true,
      scenario: null,
      leaderboard: [],
      summary: null,
      outcomeDistribution: [],
      strategyDistribution: [],
      outcomeTypes: [],
      strategyTypes: [],
      currentSort: 'final_score',
      sortOptions: [
        { label: '最终评分', value: 'final_score' },
        { label: '存活回合', value: 'turns_survived' },
        { label: '资源总量', value: 'total_resources' }
      ]
    };
  },
  computed: {
    noData() {
      return this.leaderboard.length === 0 && (!this.summary || this.summary.total_runs === 0);
    },
    maxOutcomeCount() {
      if (!this.outcomeDistribution || this.outcomeDistribution.length === 0) return 1;
      return Math.max(...this.outcomeDistribution.map(o => o.count));
    },
    maxStrategyCount() {
      if (!this.strategyDistribution || this.strategyDistribution.length === 0) return 1;
      return Math.max(...this.strategyDistribution.map(s => s.count));
    }
  },
  async mounted() {
    await this.loadData();
  },
  methods: {
    async loadData() {
      const scenarioId = this.$route.params.scenarioId;
      
      try {
        const [scenarioResponse, summaryResponse, leaderboardResponse, typesResponse] = await Promise.all([
          scenarioApi.getById(scenarioId),
          leaderboardApi.getSummary(scenarioId),
          leaderboardApi.get(scenarioId, this.currentSort, 50),
          Promise.all([
            leaderboardApi.getOutcomeTypes(),
            leaderboardApi.getStrategyTypes()
          ])
        ]);
        
        this.scenario = scenarioResponse.data;
        this.summary = summaryResponse.data.summary;
        this.outcomeDistribution = summaryResponse.data.outcome_distribution || [];
        this.strategyDistribution = summaryResponse.data.strategy_distribution || [];
        this.leaderboard = leaderboardResponse.data.leaderboard || [];
        this.outcomeTypes = typesResponse[0].data.outcome_types || [];
        this.strategyTypes = typesResponse[1].data.strategy_types || [];
      } catch (error) {
        console.error('加载排行榜数据失败:', error);
      } finally {
        this.loading = false;
      }
    },
    async changeSort(sortBy) {
      this.currentSort = sortBy;
      const scenarioId = this.$route.params.scenarioId;
      
      try {
        const response = await leaderboardApi.get(scenarioId, sortBy, 50);
        this.leaderboard = response.data.leaderboard || [];
      } catch (error) {
        console.error('加载排行榜失败:', error);
      }
    },
    goToSimulation() {
      this.$router.push(`/simulation/${this.$route.params.scenarioId}`);
    },
    getMedalIcon(rank) {
      if (rank === 1) return '🥇';
      if (rank === 2) return '🥈';
      if (rank === 3) return '🥉';
      return rank;
    },
    getOutcomeIcon(type) {
      if (!type) return '🎮';
      const lowerType = type.toLowerCase();
      if (lowerType === 'success_expansion') return '🏆';
      if (lowerType === 'stable_survival') return '🛡️';
      if (lowerType === 'resource_crash') return '💥';
      if (lowerType === 'high_risk_failure') return '📉';
      if (lowerType === 'timeout') return '⏰';
      if (lowerType === 'early_exit') return '🚪';
      return '🎮';
    },
    getOutcomeName(type) {
      if (!type) return '未知';
      const ot = this.outcomeTypes.find(o => o.type === type || o.key === type.toLowerCase());
      if (ot) return ot.name;
      return type.replace(/_/g, ' ');
    },
    getOutcomeTagClass(type) {
      if (!type) return 'neutral';
      const lowerType = type.toLowerCase();
      if (lowerType.includes('success') || lowerType === 'stable_survival') return 'success';
      if (lowerType.includes('crash') || lowerType.includes('failure')) return 'danger';
      return 'neutral';
    },
    getOutcomeBarClass(type) {
      if (!type) return 'bar-neutral';
      const lowerType = type.toLowerCase();
      if (lowerType === 'success_expansion') return 'bar-success';
      if (lowerType === 'stable_survival') return 'bar-info';
      if (lowerType.includes('crash') || lowerType.includes('failure')) return 'bar-danger';
      return 'bar-neutral';
    },
    getStrategyIcon(type) {
      if (!type) return '⚖️';
      if (type.includes('激进') || type.toLowerCase().includes('aggressive')) return '🔥';
      if (type.includes('保守') || type.toLowerCase().includes('conservative')) return '🛡️';
      if (type.includes('稳健') || type.toLowerCase().includes('moderate')) return '⚖️';
      return '⚖️';
    },
    getStrategyTagClass(type) {
      if (!type) return 'neutral';
      if (type.includes('激进') || type.toLowerCase().includes('aggressive')) return 'aggressive';
      if (type.includes('保守') || type.toLowerCase().includes('conservative')) return 'conservative';
      return 'moderate';
    },
    getStrategyBarClass(type) {
      if (!type) return 'bar-neutral';
      if (type.includes('激进') || type.toLowerCase().includes('aggressive')) return 'bar-aggressive';
      if (type.includes('保守') || type.toLowerCase().includes('conservative')) return 'bar-conservative';
      return 'bar-moderate';
    },
    getBarWidth(count, max) {
      if (max === 0) return 0;
      return Math.round((count / max) * 100);
    }
  }
};
</script>

<style scoped>
.leaderboard-view {
  max-width: 1400px;
  margin: 0 auto;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 1.5rem;
  flex-wrap: wrap;
  gap: 1rem;
}

.header-left h2 {
  margin: 0 0 0.5rem 0;
  color: #333;
  font-size: 1.5rem;
}

.scenario-info {
  margin: 0;
  color: #666;
  font-size: 0.95rem;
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

.loading,
.empty-state {
  text-align: center;
  padding: 3rem;
  color: #666;
}

.empty-state .empty-icon {
  font-size: 4rem;
  margin-bottom: 1rem;
}

.empty-state h3 {
  margin: 0 0 0.5rem 0;
  color: #333;
}

.empty-state p {
  margin: 0 0 1.5rem 0;
  color: #666;
}

.summary-section {
  background: white;
  border-radius: 12px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
  padding: 1.5rem;
  margin-bottom: 1.5rem;
}

.summary-section h3 {
  margin: 0 0 1.25rem 0;
  color: #333;
  font-size: 1.1rem;
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
}

.summary-card {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1rem;
  background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);
  border-radius: 8px;
  transition: transform 0.3s, box-shadow 0.3s;
}

.summary-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.summary-card.best {
  background: linear-gradient(135deg, #fff8e1 0%, #ffecb3 100%);
  border: 1px solid #ffd54f;
}

.card-icon {
  font-size: 2rem;
}

.card-content {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.card-label {
  font-size: 0.85rem;
  color: #666;
}

.card-value {
  font-size: 1.5rem;
  font-weight: 700;
  color: #333;
}

.distribution-section {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
  gap: 1.5rem;
  margin-bottom: 1.5rem;
}

.distribution-column {
  background: white;
  border-radius: 12px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
  padding: 1.5rem;
}

.distribution-column h4 {
  margin: 0 0 1rem 0;
  color: #333;
  font-size: 1rem;
}

.distribution-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.distribution-item {
  padding: 0.75rem;
  background: #fafafa;
  border-radius: 8px;
}

.item-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.25rem;
}

.item-icon {
  font-size: 1.1rem;
}

.item-name {
  font-weight: 600;
  color: #333;
}

.item-stats {
  display: flex;
  gap: 1rem;
  margin-bottom: 0.5rem;
}

.item-count {
  font-size: 0.85rem;
  color: #666;
}

.item-avg {
  font-size: 0.85rem;
  color: #667eea;
  font-weight: 500;
}

.item-bar {
  height: 8px;
  background: #e9ecef;
  border-radius: 4px;
  overflow: hidden;
}

.bar-fill {
  height: 100%;
  border-radius: 4px;
  transition: width 0.5s ease;
}

.bar-success { background: linear-gradient(90deg, #4caf50, #81c784); }
.bar-info { background: linear-gradient(90deg, #2196f3, #64b5f6); }
.bar-danger { background: linear-gradient(90deg, #f44336, #e57373); }
.bar-neutral { background: linear-gradient(90deg, #9e9e9e, #bdbdbd); }
.bar-aggressive { background: linear-gradient(90deg, #ff9800, #ffb74d); }
.bar-conservative { background: linear-gradient(90deg, #2196f3, #64b5f6); }
.bar-moderate { background: linear-gradient(90deg, #4caf50, #81c784); }

.leaderboard-section {
  background: white;
  border-radius: 12px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
  padding: 1.5rem;
  margin-bottom: 1.5rem;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
  flex-wrap: wrap;
  gap: 1rem;
}

.section-header h3 {
  margin: 0;
  color: #333;
  font-size: 1.1rem;
}

.sort-controls {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.sort-label {
  font-size: 0.85rem;
  color: #666;
}

.sort-btn {
  padding: 0.4rem 0.8rem;
  border: 1px solid #ddd;
  background: white;
  border-radius: 4px;
  font-size: 0.85rem;
  cursor: pointer;
  transition: all 0.2s;
}

.sort-btn:hover {
  border-color: #667eea;
  color: #667eea;
}

.sort-btn.active {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border-color: transparent;
}

.empty-leaderboard {
  text-align: center;
  padding: 2rem;
  color: #999;
}

.leaderboard-table {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.table-header {
  display: grid;
  grid-template-columns: 80px 1fr 100px 120px 140px 120px;
  gap: 1rem;
  padding: 0.75rem 1rem;
  background: #f8f9fa;
  border-radius: 8px 8px 0 0;
  font-weight: 600;
  color: #555;
  font-size: 0.85rem;
}

.table-row {
  display: grid;
  grid-template-columns: 80px 1fr 100px 120px 140px 120px;
  gap: 1rem;
  padding: 0.875rem 1rem;
  border-bottom: 1px solid #eee;
  align-items: center;
  transition: background 0.2s;
}

.table-row:hover {
  background: #fafafa;
}

.table-row.top-three {
  background: linear-gradient(90deg, #fff8e1 0%, transparent 100%);
}

.table-row.top-three:hover {
  background: linear-gradient(90deg, #ffecb3 0%, #fff8e1 100%);
}

.col-rank {
  text-align: center;
}

.rank-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  font-weight: 700;
  font-size: 1rem;
}

.rank-badge.rank-1 { background: linear-gradient(135deg, #ffd700, #ffb700); color: #8b4513; }
.rank-badge.rank-2 { background: linear-gradient(135deg, #c0c0c0, #a8a8a8); color: #444; }
.rank-badge.rank-3 { background: linear-gradient(135deg, #cd7f32, #a0522d); color: white; }

.highlight {
  font-weight: 700;
  color: #667eea;
}

.outcome-tag,
.strategy-tag {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.25rem 0.6rem;
  border-radius: 4px;
  font-size: 0.8rem;
  font-weight: 500;
}

.outcome-tag.outcome-success { background: #e8f5e9; color: #2e7d32; }
.outcome-tag.outcome-danger { background: #ffebee; color: #c62828; }
.outcome-tag.outcome-neutral { background: #f5f5f5; color: #666; }

.strategy-tag.strategy-aggressive { background: #fff3e0; color: #ef6c00; }
.strategy-tag.strategy-conservative { background: #e3f2fd; color: #1565c0; }
.strategy-tag.strategy-moderate { background: #e8f5e9; color: #2e7d32; }
.strategy-tag.strategy-neutral { background: #f5f5f5; color: #666; }

.legend-section {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
  gap: 1.5rem;
}

.legend-column {
  background: white;
  border-radius: 12px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
  padding: 1.5rem;
}

.legend-column h5 {
  margin: 0 0 1rem 0;
  color: #555;
  font-size: 0.95rem;
}

.legend-items {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.legend-item {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
}

.legend-icon {
  font-size: 1.2rem;
  margin-top: 0.1rem;
}

.legend-text {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.legend-name {
  font-weight: 600;
  color: #333;
  font-size: 0.9rem;
}

.legend-desc {
  color: #666;
  font-size: 0.8rem;
  line-height: 1.4;
}
</style>
