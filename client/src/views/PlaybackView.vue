<template>
  <div class="playback-view">
    <div class="page-header">
      <div class="header-left">
        <h2>路径回放</h2>
        <p v-if="pathData" class="path-info">
          路径长度: {{ pathData.nodes?.length || 0 }} 层 | 
          最终评分: {{ pathData.final_score || 0 }} | 
          评级: <span :class="getRatingClass(pathData.final_rating)">{{ pathData.final_rating || '未评级' }}</span>
        </p>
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
    
    <div v-else-if="!pathData" class="empty-state">
      <p>路径不存在或已被删除</p>
      <button class="btn btn-secondary" @click="$router.back()">
        返回
      </button>
    </div>
    
    <div v-else class="playback-container">
      <div class="playback-controls">
        <button class="btn btn-outline" @click="resetPlayback" :disabled="currentStep === 0">
          从头开始
        </button>
        <button class="btn btn-outline" @click="prevStep" :disabled="currentStep === 0">
          ← 上一步
        </button>
        <button class="btn btn-primary" @click="playAll" :disabled="isPlaying">
          {{ isPlaying ? '播放中...' : '▶ 自动播放' }}
        </button>
        <button class="btn btn-outline" @click="nextStep" :disabled="currentStep >= totalSteps - 1">
          下一步 →
        </button>
        <button class="btn btn-outline" @click="goToEnd" :disabled="currentStep >= totalSteps - 1">
          跳到最后
        </button>
      </div>
      
      <div class="step-indicator">
        <span>步骤 {{ currentStep + 1 }} / {{ totalSteps }}</span>
        <div class="progress-bar">
          <div 
            class="progress-fill" 
            :style="{ width: ((currentStep + 1) / totalSteps * 100) + '%' }"
          ></div>
        </div>
      </div>
      
      <div class="playback-content">
        <div class="left-panel">
          <div class="panel-header">
            <h4>当前步骤</h4>
          </div>
          
          <div v-if="currentNode" class="step-detail">
            <div class="step-header">
              <span class="step-badge">第 {{ currentStep + 1 }} 层</span>
              <span v-if="currentNode.is_root" class="root-badge">起点</span>
              <span v-else-if="currentNode.probability" class="prob-badge" :class="getProbabilityClass(currentNode.probability)">
                {{ Math.round((currentNode.probability || 0) * 100) }}% 概率
              </span>
            </div>
            
            <div class="detail-item">
              <label>行动</label>
              <p class="action-text">{{ currentNode.action }}</p>
            </div>
            
            <div class="detail-item">
              <label>结果</label>
              <p class="result-text">{{ currentNode.result }}</p>
            </div>
            
            <div class="detail-row">
              <div class="detail-item">
                <label>风险等级</label>
                <span class="risk-badge" :class="'risk-' + getRiskClass(currentNode.risk_level)">
                  {{ currentNode.risk_level }}
                </span>
              </div>
              <div class="detail-item">
                <label>策略标签</label>
                <span class="tag-badge" :class="'tag-' + getTagClass(currentNode.tag)">
                  {{ currentNode.tag }}
                </span>
              </div>
            </div>
            
            <div v-if="!currentNode.is_root" class="cost-section">
              <label>本步骤消耗</label>
              <div class="cost-display">
                <div class="cost-block reward">
                  <span class="cost-icon">📈</span>
                  <span class="cost-label">收益</span>
                  <span class="cost-value">+{{ currentNode.reward_score || 0 }}</span>
                </div>
                <div class="cost-block">
                  <span class="cost-icon">💰</span>
                  <span class="cost-label">金钱</span>
                  <span class="cost-value">-{{ currentNode.cost_money || 0 }}</span>
                </div>
                <div class="cost-block">
                  <span class="cost-icon">⏱</span>
                  <span class="cost-label">时间</span>
                  <span class="cost-value">-{{ currentNode.cost_time || 0 }}</span>
                </div>
                <div class="cost-block">
                  <span class="cost-icon">⚡</span>
                  <span class="cost-label">精力</span>
                  <span class="cost-value">-{{ currentNode.cost_energy || 0 }}</span>
                </div>
              </div>
            </div>
            
            <div v-if="currentEvent" class="event-section" :class="currentEvent.effect?.event_type">
              <div class="event-header">
                <span class="event-icon">{{ getEventIcon(currentEvent.effect?.event_type) }}</span>
                <span class="event-title">触发事件: {{ currentEvent.event?.title }}</span>
              </div>
              <p class="event-desc">{{ currentEvent.event?.description }}</p>
              <div v-if="currentEvent.effect?.details" class="event-effects">
                <span v-for="(detail, idx) in currentEvent.effect.details" :key="idx" class="effect-item">
                  {{ detail }}
                </span>
              </div>
            </div>
          </div>
        </div>
        
        <div class="right-panel">
          <div class="panel-header">
            <h4>资源变化</h4>
          </div>
          
          <div class="resources-current">
            <div class="resource-item" :class="{'low': currentResources.money < 30}">
              <span class="resource-icon">💰</span>
              <span class="resource-label">金钱</span>
              <span class="resource-value">{{ currentResources.money }}</span>
            </div>
            <div class="resource-item" :class="{'low': currentResources.time < 30}">
              <span class="resource-icon">⏱</span>
              <span class="resource-label">时间</span>
              <span class="resource-value">{{ currentResources.time }}</span>
            </div>
            <div class="resource-item" :class="{'low': currentResources.energy < 30}">
              <span class="resource-icon">⚡</span>
              <span class="resource-label">精力</span>
              <span class="resource-value">{{ currentResources.energy }}</span>
            </div>
          </div>
          
          <div class="resource-chart-section">
            <h5>资源变化趋势</h5>
            <div class="chart-container">
              <div class="chart-y-axis">
                <span>100</span>
                <span>75</span>
                <span>50</span>
                <span>25</span>
                <span>0</span>
              </div>
              <div class="chart-area">
                <svg :width="chartWidth" :height="chartHeight" class="line-chart">
                  <line :x1="0" :y1="chartHeight" :x2="chartWidth" :y2="chartHeight" stroke="#ddd" stroke-width="1" />
                  <line :x1="0" :y1="chartHeight * 0.75" :x2="chartWidth" :y2="chartHeight * 0.75" stroke="#f0f0f0" stroke-width="1" stroke-dasharray="4" />
                  <line :x1="0" :y1="chartHeight * 0.5" :x2="chartWidth" :y2="chartHeight * 0.5" stroke="#f0f0f0" stroke-width="1" stroke-dasharray="4" />
                  <line :x1="0" :y1="chartHeight * 0.25" :x2="chartWidth" :y2="chartHeight * 0.25" stroke="#f0f0f0" stroke-width="1" stroke-dasharray="4" />
                  
                  <polyline 
                    :points="moneyLinePoints" 
                    fill="none" 
                    stroke="#ffb74d" 
                    stroke-width="2"
                  />
                  <polyline 
                    :points="timeLinePoints" 
                    fill="none" 
                    stroke="#64b5f6" 
                    stroke-width="2"
                  />
                  <polyline 
                    :points="energyLinePoints" 
                    fill="none" 
                    stroke="#ba68c8" 
                    stroke-width="2"
                  />
                  
                  <circle 
                    v-for="(point, idx) in moneyPoints" 
                    :key="'m-' + idx"
                    :cx="point.x" 
                    :cy="point.y" 
                    r="4" 
                    fill="#ffb74d"
                    :class="{ 'active': idx === currentStep }"
                  />
                  <circle 
                    v-for="(point, idx) in timePoints" 
                    :key="'t-' + idx"
                    :cx="point.x" 
                    :cy="point.y" 
                    r="4" 
                    fill="#64b5f6"
                    :class="{ 'active': idx === currentStep }"
                  />
                  <circle 
                    v-for="(point, idx) in energyPoints" 
                    :key="'e-' + idx"
                    :cx="point.x" 
                    :cy="point.y" 
                    r="4" 
                    fill="#ba68c8"
                    :class="{ 'active': idx === currentStep }"
                  />
                </svg>
              </div>
              <div class="chart-x-labels">
                <span v-for="(node, idx) in pathData.nodes" :key="idx">
                  L{{ idx + 1 }}
                </span>
              </div>
            </div>
            <div class="chart-legend">
              <span class="legend-item"><span class="legend-dot money"></span>金钱</span>
              <span class="legend-item"><span class="legend-dot time"></span>时间</span>
              <span class="legend-item"><span class="legend-dot energy"></span>精力</span>
            </div>
          </div>
          
          <div class="stats-section">
            <h5>累计统计</h5>
            <div class="stats-grid">
              <div class="stat-card">
                <label>累计收益</label>
                <span class="stat-value positive">+{{ cumulativeReward }}</span>
              </div>
              <div class="stat-card">
                <label>累计消耗</label>
                <span class="stat-value">
                  💰{{ cumulativeCostMoney }} ⏱{{ cumulativeCostTime }} ⚡{{ cumulativeCostEnergy }}
                </span>
              </div>
            </div>
          </div>
          
          <div v-if="isLastStep" class="final-score-section">
            <div class="final-score-card" :class="getRatingClass(pathData.final_rating)">
              <div class="score-left">
                <div class="score-label">最终评分</div>
                <div class="score-value">{{ pathData.final_score || 0 }}</div>
              </div>
              <div class="score-right">
                <div class="rating-badge">{{ pathData.final_rating || '未评级' }}</div>
              </div>
            </div>
            
            <div class="final-resources">
              <div class="resource-item">
                <span>剩余金钱</span>
                <span class="resource-highlight">{{ pathData.remaining_money || 0 }}</span>
              </div>
              <div class="resource-item">
                <span>剩余时间</span>
                <span class="resource-highlight">{{ pathData.remaining_time || 0 }}</span>
              </div>
              <div class="resource-item">
                <span>剩余精力</span>
                <span class="resource-highlight">{{ pathData.remaining_energy || 0 }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      <div class="path-overview">
        <div class="panel-header">
          <h4>完整路径概览</h4>
        </div>
        <div class="path-flow">
          <div 
            v-for="(node, idx) in pathData.nodes" 
            :key="node.id"
            class="path-node-item"
            :class="{ 
              'active': idx === currentStep,
              'passed': idx < currentStep 
            }"
            @click="goToStep(idx)"
          >
            <div class="node-label">{{ node.action }}</div>
            <div class="node-meta">
              <span v-if="node.probability && !node.is_root" class="prob">
                {{ Math.round((node.probability || 0) * 100) }}%
              </span>
              <span class="tag" :class="'tag-' + getTagClass(node.tag)">
                {{ node.tag }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { pathApi, scenarioApi } from '../services/api';

export default {
  name: 'PlaybackView',
  data() {
    return {
      loading: true,
      pathData: null,
      scenarioId: null,
      currentStep: 0,
      isPlaying: false,
      playInterval: null,
      chartWidth: 400,
      chartHeight: 200,
      resourceHistory: []
    };
  },
  computed: {
    totalSteps() {
      return this.pathData?.nodes?.length || 0;
    },
    currentNode() {
      return this.pathData?.nodes?.[this.currentStep] || null;
    },
    isLastStep() {
      return this.currentStep >= this.totalSteps - 1;
    },
    currentEvent() {
      if (!this.pathData?.events_triggered) return null;
      return this.pathData.events_triggered.find(e => e.level === this.currentStep) || null;
    },
    currentResources() {
      return this.resourceHistory[this.currentStep] || { money: 100, time: 100, energy: 100 };
    },
    cumulativeReward() {
      if (!this.pathData?.nodes) return 0;
      return this.pathData.nodes
        .slice(0, this.currentStep + 1)
        .reduce((sum, n) => sum + (n.reward_score || 0), 0);
    },
    cumulativeCostMoney() {
      if (!this.pathData?.nodes) return 0;
      return this.pathData.nodes
        .slice(0, this.currentStep + 1)
        .reduce((sum, n) => sum + (n.cost_money || 0), 0);
    },
    cumulativeCostTime() {
      if (!this.pathData?.nodes) return 0;
      return this.pathData.nodes
        .slice(0, this.currentStep + 1)
        .reduce((sum, n) => sum + (n.cost_time || 0), 0);
    },
    cumulativeCostEnergy() {
      if (!this.pathData?.nodes) return 0;
      return this.pathData.nodes
        .slice(0, this.currentStep + 1)
        .reduce((sum, n) => sum + (n.cost_energy || 0), 0);
    },
    moneyPoints() {
      return this.getChartPoints('money');
    },
    timePoints() {
      return this.getChartPoints('time');
    },
    energyPoints() {
      return this.getChartPoints('energy');
    },
    moneyLinePoints() {
      return this.moneyPoints.map(p => `${p.x},${p.y}`).join(' ');
    },
    timeLinePoints() {
      return this.timePoints.map(p => `${p.x},${p.y}`).join(' ');
    },
    energyLinePoints() {
      return this.energyPoints.map(p => `${p.x},${p.y}`).join(' ');
    }
  },
  mounted() {
    this.loadPathData();
  },
  beforeDestroy() {
    if (this.playInterval) {
      clearInterval(this.playInterval);
    }
  },
  methods: {
    async loadPathData() {
      const pathId = this.$route.params.pathId;
      
      try {
        const response = await pathApi.getById(pathId);
        this.pathData = response.data;
        
        if (this.pathData.nodes && this.pathData.nodes.length > 0) {
          const firstNode = this.pathData.nodes[0];
          if (firstNode.scenario_id !== undefined) {
            this.scenarioId = firstNode.scenario_id;
          }
        }
        
        this.buildResourceHistory();
        
      } catch (error) {
        console.error('加载路径数据失败:', error);
      } finally {
        this.loading = false;
      }
    },
    buildResourceHistory() {
      if (!this.pathData?.nodes) return;
      
      const history = [];
      let money = 100;
      let time = 100;
      let energy = 100;
      
      this.pathData.nodes.forEach((node, idx) => {
        if (idx === 0) {
          history.push({ money, time, energy });
        } else {
          money -= node.cost_money || 0;
          time -= node.cost_time || 0;
          energy -= node.cost_energy || 0;
          
          if (this.pathData.events_triggered) {
            const event = this.pathData.events_triggered.find(e => e.level === idx);
            if (event && event.effect?.resources) {
              money = event.effect.resources.money !== undefined ? event.effect.resources.money : money;
              time = event.effect.resources.time !== undefined ? event.effect.resources.time : time;
              energy = event.effect.resources.energy !== undefined ? event.effect.resources.energy : energy;
            }
          }
          
          history.push({ money, time, energy });
        }
      });
      
      this.resourceHistory = history;
    },
    getChartPoints(resourceType) {
      const points = [];
      const count = this.resourceHistory.length;
      
      if (count === 0) return points;
      
      const xStep = count > 1 ? (this.chartWidth - 20) / (count - 1) : 0;
      
      this.resourceHistory.forEach((item, idx) => {
        const value = item[resourceType] || 0;
        const x = idx === 0 ? 10 : 10 + idx * xStep;
        const y = this.chartHeight - 10 - (value / 100) * (this.chartHeight - 20);
        points.push({ x, y, value });
      });
      
      return points;
    },
    resetPlayback() {
      this.currentStep = 0;
      this.stopPlay();
    },
    prevStep() {
      if (this.currentStep > 0) {
        this.currentStep--;
      }
    },
    nextStep() {
      if (this.currentStep < this.totalSteps - 1) {
        this.currentStep++;
      }
    },
    goToEnd() {
      this.currentStep = this.totalSteps - 1;
      this.stopPlay();
    },
    goToStep(idx) {
      this.currentStep = idx;
      this.stopPlay();
    },
    playAll() {
      if (this.isPlaying) return;
      
      this.isPlaying = true;
      
      this.playInterval = setInterval(() => {
        if (this.currentStep < this.totalSteps - 1) {
          this.currentStep++;
        } else {
          this.stopPlay();
        }
      }, 1500);
    },
    stopPlay() {
      this.isPlaying = false;
      if (this.playInterval) {
        clearInterval(this.playInterval);
        this.playInterval = null;
      }
    },
    goToSimulation() {
      if (this.scenarioId) {
        this.$router.push(`/simulation/${this.scenarioId}`);
      } else {
        this.$router.back();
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
    getProbabilityClass(probability) {
      const prob = probability || 0;
      if (prob >= 0.4) return 'prob-high';
      if (prob >= 0.25) return 'prob-medium';
      return 'prob-low';
    },
    getRatingClass(rating) {
      if (rating === '成功') return 'success';
      if (rating === '失败') return 'failure';
      return 'neutral';
    },
    getEventIcon(eventType) {
      if (eventType === 'positive') return '🎉';
      if (eventType === 'negative') return '⚠️';
      return '📢';
    }
  }
};
</script>

<style scoped>
.playback-view {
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
}

.path-info {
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

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-primary {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
}

.btn-primary:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
}

.btn-secondary {
  background-color: #f5f5f5;
  color: #333;
}

.btn-secondary:hover:not(:disabled) {
  background-color: #e0e0e0;
}

.btn-outline {
  background: white;
  border: 2px solid #667eea;
  color: #667eea;
  padding: 0.6rem 1.2rem;
}

.btn-outline:hover:not(:disabled) {
  background: #667eea;
  color: white;
}

.loading,
.empty-state {
  text-align: center;
  padding: 3rem;
  color: #666;
}

.playback-container {
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  overflow: hidden;
}

.playback-controls {
  display: flex;
  justify-content: center;
  gap: 0.75rem;
  padding: 1.5rem;
  background: #f8f9fa;
  border-bottom: 1px solid #eee;
  flex-wrap: wrap;
}

.step-indicator {
  padding: 1rem 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  border-bottom: 1px solid #eee;
}

.step-indicator span {
  color: #666;
  font-size: 0.9rem;
  text-align: center;
}

.progress-bar {
  height: 8px;
  background: #e0e0e0;
  border-radius: 4px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #667eea 0%, #764ba2 100%);
  transition: width 0.3s;
}

.playback-content {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0;
  border-bottom: 1px solid #eee;
}

.left-panel,
.right-panel {
  display: flex;
  flex-direction: column;
}

.left-panel {
  border-right: 1px solid #eee;
}

.panel-header {
  padding: 1rem 1.5rem;
  border-bottom: 1px solid #eee;
  background: #fafafa;
}

.panel-header h4 {
  margin: 0;
  color: #333;
  font-size: 1rem;
}

.step-detail {
  padding: 1.5rem;
  overflow-y: auto;
  flex: 1;
}

.step-header {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 1.5rem;
}

.step-badge {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  padding: 0.25rem 0.75rem;
  border-radius: 20px;
  font-size: 0.85rem;
  font-weight: 600;
}

.root-badge {
  background: #e3f2fd;
  color: #1565c0;
  padding: 0.25rem 0.75rem;
  border-radius: 4px;
  font-size: 0.85rem;
}

.prob-badge {
  padding: 0.25rem 0.75rem;
  border-radius: 4px;
  font-size: 0.85rem;
  font-weight: 600;
}

.prob-badge.prob-high {
  background: #e8f5e9;
  color: #2e7d32;
}

.prob-badge.prob-medium {
  background: #fff3e0;
  color: #ef6c00;
}

.prob-badge.prob-low {
  background: #ffebee;
  color: #c62828;
}

.detail-item {
  margin-bottom: 1.25rem;
}

.detail-item label {
  display: block;
  font-weight: 600;
  color: #555;
  margin-bottom: 0.5rem;
  font-size: 0.9rem;
}

.action-text,
.result-text {
  margin: 0;
  color: #333;
  line-height: 1.6;
  padding: 0.75rem 1rem;
  background: #f8f9fa;
  border-radius: 6px;
  border-left: 3px solid #667eea;
}

.detail-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.5rem;
}

.risk-badge,
.tag-badge {
  display: inline-block;
  padding: 0.4rem 0.8rem;
  border-radius: 4px;
  font-size: 0.9rem;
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

.cost-section,
.event-section {
  margin-top: 1.5rem;
  padding-top: 1.5rem;
  border-top: 1px solid #eee;
}

.cost-section label {
  display: block;
  font-weight: 600;
  color: #555;
  margin-bottom: 1rem;
  font-size: 0.9rem;
}

.cost-display {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.75rem;
}

.cost-block {
  background: #f8f9fa;
  padding: 0.75rem;
  border-radius: 8px;
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.cost-block.reward {
  background: #e8f5e9;
}

.cost-icon {
  font-size: 1.1rem;
}

.cost-label {
  font-size: 0.75rem;
  color: #666;
}

.cost-value {
  font-weight: 600;
  color: #333;
}

.event-section {
  padding: 1rem;
  border-radius: 8px;
}

.event-section.positive {
  background: #e8f5e9;
  border: 1px solid #c8e6c9;
}

.event-section.negative {
  background: #ffebee;
  border: 1px solid #ffcdd2;
}

.event-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
}

.event-icon {
  font-size: 1.2rem;
}

.event-title {
  font-weight: 600;
  color: #333;
}

.event-desc {
  margin: 0 0 0.75rem 0;
  color: #666;
  font-size: 0.9rem;
}

.event-effects {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.effect-item {
  background: rgba(255, 255, 255, 0.8);
  padding: 0.25rem 0.5rem;
  border-radius: 4px;
  font-size: 0.85rem;
  font-weight: 600;
}

.resources-current {
  display: flex;
  justify-content: space-around;
  padding: 1.5rem;
  border-bottom: 1px solid #eee;
}

.resources-current .resource-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
}

.resources-current .resource-item.low {
  color: #c62828;
}

.resources-current .resource-icon {
  font-size: 1.5rem;
}

.resources-current .resource-label {
  font-size: 0.85rem;
  color: #666;
}

.resources-current .resource-value {
  font-size: 1.5rem;
  font-weight: 700;
  color: #333;
}

.resource-chart-section {
  padding: 1.5rem;
  border-bottom: 1px solid #eee;
}

.resource-chart-section h5 {
  margin: 0 0 1rem 0;
  color: #555;
  font-size: 0.95rem;
}

.chart-container {
  display: flex;
}

.chart-y-axis {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 10px 5px;
  width: 30px;
  font-size: 0.7rem;
  color: #999;
}

.chart-area {
  flex: 1;
  position: relative;
}

.line-chart {
  width: 100%;
}

.line-chart circle.active {
  r: 6;
  stroke: #333;
  stroke-width: 2;
}

.chart-x-labels {
  display: flex;
  justify-content: space-between;
  padding: 0 20px;
  margin-top: 0.5rem;
  font-size: 0.75rem;
  color: #999;
}

.chart-legend {
  display: flex;
  justify-content: center;
  gap: 1.5rem;
  margin-top: 1rem;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.85rem;
  color: #666;
}

.legend-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
}

.legend-dot.money { background: #ffb74d; }
.legend-dot.time { background: #64b5f6; }
.legend-dot.energy { background: #ba68c8; }

.stats-section {
  padding: 1.5rem;
  border-bottom: 1px solid #eee;
}

.stats-section h5 {
  margin: 0 0 1rem 0;
  color: #555;
  font-size: 0.95rem;
}

.stats-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
}

.stat-card {
  background: #f8f9fa;
  padding: 1rem;
  border-radius: 6px;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.stat-card label {
  font-size: 0.85rem;
  color: #666;
}

.stat-value {
  font-weight: 600;
  color: #333;
  font-size: 0.95rem;
}

.stat-value.positive {
  color: #2e7d32;
}

.final-score-section {
  padding: 1.5rem;
}

.final-score-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem 1.5rem;
  border-radius: 8px;
  margin-bottom: 1rem;
  background: linear-gradient(135deg, #f5f7fa 0%, #e8f0fe 100%);
}

.final-score-card.success {
  background: linear-gradient(135deg, #e8f5e9 0%, #c8e6c9 100%);
}

.final-score-card.failure {
  background: linear-gradient(135deg, #ffebee 0%, #ffcdd2 100%);
}

.score-left .score-label {
  font-size: 0.85rem;
  color: #666;
}

.score-left .score-value {
  font-size: 2rem;
  font-weight: 700;
  color: #667eea;
}

.success .score-value {
  color: #2e7d32;
}

.failure .score-value {
  color: #c62828;
}

.rating-badge {
  padding: 0.5rem 1rem;
  border-radius: 20px;
  font-weight: 600;
  background: white;
  color: #667eea;
}

.success .rating-badge {
  color: #2e7d32;
}

.failure .rating-badge {
  color: #c62828;
}

.final-resources {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1rem;
}

.final-resources .resource-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #f8f9fa;
  padding: 0.75rem 1rem;
  border-radius: 6px;
  font-size: 0.9rem;
  color: #666;
}

.resource-highlight {
  font-weight: 700;
  color: #667eea;
}

.path-overview {
  background: white;
}

.path-flow {
  display: flex;
  overflow-x: auto;
  padding: 1.5rem;
  gap: 0.5rem;
}

.path-node-item {
  flex: 0 0 auto;
  min-width: 120px;
  padding: 0.75rem;
  background: #f5f5f5;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
  border: 2px solid transparent;
}

.path-node-item:hover {
  background: #e8f0fe;
}

.path-node-item.active {
  background: #e8f0fe;
  border-color: #667eea;
}

.path-node-item.passed {
  background: #e8f5e9;
  opacity: 0.7;
}

.node-label {
  font-size: 0.85rem;
  color: #333;
  margin-bottom: 0.5rem;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.node-meta {
  display: flex;
  gap: 0.25rem;
  flex-wrap: wrap;
}

.node-meta .prob {
  font-size: 0.7rem;
  padding: 0.1rem 0.3rem;
  border-radius: 3px;
  background: #e3f2fd;
  color: #1565c0;
}

.node-meta .tag {
  font-size: 0.7rem;
  padding: 0.1rem 0.3rem;
  border-radius: 3px;
}
</style>
