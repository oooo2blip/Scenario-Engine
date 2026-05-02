<template>
  <div class="simulation-view">
    <div v-if="loading" class="loading">加载中...</div>
    
    <div v-else class="simulation-container">
      <div v-if="triggeredEvent" class="event-notification" :class="triggeredEvent.effect?.event_type">
        <div class="event-header">
          <span class="event-icon">{{ getEventIcon(triggeredEvent.effect?.event_type) }}</span>
          <span class="event-title">{{ triggeredEvent.event?.title }}</span>
        </div>
        <p class="event-desc">{{ triggeredEvent.event?.description }}</p>
        <div class="event-effect" v-if="triggeredEvent.effect?.details">
          <span v-for="(detail, idx) in triggeredEvent.effect.details" :key="idx" class="effect-item">
            {{ detail }}
          </span>
        </div>
        <button class="btn btn-close-event" @click="closeEvent">知道了</button>
      </div>
      
      <div class="resource-bar">
        <div class="resource-info">
          <h3 class="scenario-title">{{ scenario?.title }}</h3>
          <div class="resource-display">
            <div class="resource-item">
              <span class="resource-icon">💰</span>
              <span class="resource-label">金钱</span>
              <span class="resource-value" :class="{'resource-low': resources.money < 30}">
                {{ resources.money }}
              </span>
            </div>
            <div class="resource-item">
              <span class="resource-icon">⏱</span>
              <span class="resource-label">时间</span>
              <span class="resource-value" :class="{'resource-low': resources.time < 30}">
                {{ resources.time }}
              </span>
            </div>
            <div class="resource-item">
              <span class="resource-icon">⚡</span>
              <span class="resource-label">精力</span>
              <span class="resource-value" :class="{'resource-low': resources.energy < 30}">
                {{ resources.energy }}
              </span>
            </div>
          </div>
        </div>
        
        <div class="path-stats" v-if="selectedPathNodes.length > 0">
          <div class="stat-item">
            <span class="stat-label">累计收益</span>
            <span class="stat-value positive">+{{ totalReward }}</span>
          </div>
          <div class="stat-item">
            <span class="stat-label">累计消耗</span>
            <span class="stat-value negative">
              💰{{ totalCostMoney }} ⏱{{ totalCostTime }} ⚡{{ totalCostEnergy }}
            </span>
          </div>
        </div>
        
        <div class="path-actions">
          <button 
            v-if="selectedPathNodes.length > 0" 
            class="btn btn-secondary"
            @click="resetPath"
          >
            重置路径
          </button>
          <button 
            v-if="canSavePath" 
            class="btn btn-primary"
            @click="savePath"
            :disabled="saving"
          >
            {{ saving ? '保存中...' : '保存路径' }}
          </button>
          <button 
            class="btn btn-compare"
            @click="goToCompare"
          >
            路径对比
          </button>
        </div>
      </div>
      
      <div class="current-path-bar" v-if="selectedPathNodes.length > 0">
        <span class="path-label">当前路径:</span>
        <div class="path-nodes">
          <span 
            v-for="(node, index) in selectedPathNodes" 
            :key="node.id"
            class="path-node"
          >
            <span class="path-node-text">{{ node.action }}</span>
            <span v-if="node.probability && !node.is_root" class="path-node-prob">
              {{ Math.round(node.probability * 100) }}%
            </span>
            <span v-if="index < selectedPathNodes.length - 1" class="path-separator">→</span>
          </span>
        </div>
      </div>
      
      <div class="main-content">
        <div class="tree-panel">
          <div class="panel-header">
            <h4>推演树</h4>
            <div class="panel-tip">
              红色背景 = 资源不足无法选择
            </div>
          </div>
          <div class="tree-container" v-if="treeData.length > 0">
            <TreeNode 
              v-for="node in treeData" 
              :key="node.id" 
              :node="node"
              :selected-node-id="selectedNode?.id"
              :selected-path="selectedPath"
              :current-resources="resources"
              @select="handleNodeSelect"
            />
          </div>
          <div v-else class="empty-tree">
            暂无推演节点
          </div>
        </div>
        
        <div class="detail-panel">
          <div class="panel-header">
            <h4>节点详情</h4>
          </div>
          
          <div v-if="selectedNode" class="detail-content">
            <div class="detail-item">
              <label>行动描述</label>
              <p>{{ selectedNode.action }}</p>
            </div>
            
            <div class="detail-item">
              <label>结果描述</label>
              <p>{{ selectedNode.result }}</p>
            </div>
            
            <div class="detail-row">
              <div class="detail-item">
                <label>风险等级</label>
                <span class="risk-badge" :class="'risk-' + getRiskClass(selectedNode.risk_level)">
                  {{ selectedNode.risk_level }}
                </span>
              </div>
              
              <div class="detail-item">
                <label>策略标签</label>
                <span class="tag-badge" :class="'tag-' + getTagClass(selectedNode.tag)">
                  {{ selectedNode.tag }}
                </span>
              </div>
            </div>
            
            <div class="detail-row" v-if="!selectedNode.is_root">
              <div class="detail-item">
                <label>选择概率</label>
                <span class="probability-badge" :class="getProbabilityClass(selectedNode.probability)">
                  {{ Math.round((selectedNode.probability || 0) * 100) }}%
                </span>
              </div>
              
              <div class="detail-item">
                <label>节点层级</label>
                <span>第 {{ selectedNode.level }} 层</span>
              </div>
            </div>
            
            <div class="detail-item" v-if="!selectedNode.is_root">
              <label>收益与消耗</label>
              <div class="cost-display">
                <div class="cost-block reward">
                  <span class="cost-icon">📈</span>
                  <span class="cost-label">收益</span>
                  <span class="cost-value">+{{ selectedNode.reward_score || 0 }}</span>
                </div>
                <div class="cost-block" :class="{'blocked': resources.money < (selectedNode.cost_money || 0)}">
                  <span class="cost-icon">💰</span>
                  <span class="cost-label">金钱</span>
                  <span class="cost-value">-{{ selectedNode.cost_money || 0 }}</span>
                </div>
                <div class="cost-block" :class="{'blocked': resources.time < (selectedNode.cost_time || 0)}">
                  <span class="cost-icon">⏱</span>
                  <span class="cost-label">时间</span>
                  <span class="cost-value">-{{ selectedNode.cost_time || 0 }}</span>
                </div>
                <div class="cost-block" :class="{'blocked': resources.energy < (selectedNode.cost_energy || 0)}">
                  <span class="cost-icon">⚡</span>
                  <span class="cost-label">精力</span>
                  <span class="cost-value">-{{ selectedNode.cost_energy || 0 }}</span>
                </div>
              </div>
            </div>
            
            <div class="resource-check" v-if="!selectedNode.is_root && !isNodeInPath">
              <div class="check-item" :class="{'passed': resources.money >= (selectedNode.cost_money || 0)}">
                金钱: {{ resources.money }} >= {{ selectedNode.cost_money || 0 }}
                <span class="check-icon">{{ resources.money >= (selectedNode.cost_money || 0) ? '✓' : '✗' }}</span>
              </div>
              <div class="check-item" :class="{'passed': resources.time >= (selectedNode.cost_time || 0)}">
                时间: {{ resources.time }} >= {{ selectedNode.cost_time || 0 }}
                <span class="check-icon">{{ resources.time >= (selectedNode.cost_time || 0) ? '✓' : '✗' }}</span>
              </div>
              <div class="check-item" :class="{'passed': resources.energy >= (selectedNode.cost_energy || 0)}">
                精力: {{ resources.energy }} >= {{ selectedNode.cost_energy || 0 }}
                <span class="check-icon">{{ resources.energy >= (selectedNode.cost_energy || 0) ? '✓' : '✗' }}</span>
              </div>
            </div>
            
            <div class="selection-actions" v-if="canSelectThisNode || canTruncateToThisNode">
              <div class="action-info">
                <p v-if="canTruncateToThisNode">
                  此节点已在路径中，点击"返回此节点"将截断路径到该位置。
                </p>
                <p v-else-if="selectedNode.children && selectedNode.children.length > 0">
                  选择此节点后，可继续从子节点中选择下一层。
                </p>
                <p v-else>
                  选择此节点后，路径将到达终点。
                </p>
                <p v-if="!canAffordSelectedNode && !selectedNode.is_root && !isNodeInPath" class="warning">
                  ⚠️ 资源不足，无法选择此节点
                </p>
              </div>
              <div class="action-buttons">
                <button 
                  v-if="canSelectThisNode && !isNodeInPath && canAffordSelectedNode"
                  class="btn btn-primary btn-select"
                  @click="selectNodeForPath"
                >
                  选择此节点
                </button>
                <button 
                  v-if="canTruncateToThisNode"
                  class="btn btn-warning btn-select"
                  @click="truncatePathToNode"
                >
                  返回此节点
                </button>
                <button 
                  v-if="isNodeInPath && isLastNodeInPath"
                  class="btn btn-secondary btn-select"
                  disabled
                >
                  当前路径终点
                </button>
              </div>
            </div>
          </div>
          
          <div v-else class="empty-detail">
            <p>请点击左侧树节点查看详情</p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { scenarioApi, pathApi } from '../services/api';
import TreeNode from '../components/TreeNode.vue';

export default {
  name: 'SimulationView',
  components: {
    TreeNode
  },
  data() {
    return {
      loading: true,
      scenario: null,
      treeData: [],
      selectedNode: null,
      selectedPath: [],
      saving: false,
      resources: {
        money: 100,
        time: 100,
        energy: 100
      },
      initialResources: {
        money: 100,
        time: 100,
        energy: 100
      },
      resourceHistory: [],
      eventsTriggered: [],
      triggeredEvent: null
    };
  },
  computed: {
    selectedPathNodes() {
      const nodeMap = new Map();
      const flattenTree = (nodes) => {
        nodes.forEach(node => {
          nodeMap.set(node.id, node);
          if (node.children) {
            flattenTree(node.children);
          }
        });
      };
      flattenTree(this.treeData);
      
      return this.selectedPath.map(id => nodeMap.get(id)).filter(n => n);
    },
    totalReward() {
      return this.selectedPathNodes.reduce((sum, node) => sum + (node.reward_score || 0), 0);
    },
    totalCostMoney() {
      return this.selectedPathNodes.reduce((sum, node) => sum + (node.cost_money || 0), 0);
    },
    totalCostTime() {
      return this.selectedPathNodes.reduce((sum, node) => sum + (node.cost_time || 0), 0);
    },
    totalCostEnergy() {
      return this.selectedPathNodes.reduce((sum, node) => sum + (node.cost_energy || 0), 0);
    },
    canSelectThisNode() {
      if (!this.selectedNode) return false;
      
      if (this.selectedPath.length === 0) {
        return this.selectedNode.is_root === 1 || this.selectedNode.level === 0;
      }
      
      const lastSelectedNodeId = this.selectedPath[this.selectedPath.length - 1];
      const nodeMap = new Map();
      const flattenTree = (nodes) => {
        nodes.forEach(node => {
          nodeMap.set(node.id, node);
          if (node.children) {
            flattenTree(node.children);
          }
        });
      };
      flattenTree(this.treeData);
      
      const lastNode = nodeMap.get(lastSelectedNodeId);
      return lastNode?.children?.some(c => c.id === this.selectedNode.id);
    },
    canAffordSelectedNode() {
      if (!this.selectedNode || this.selectedNode.is_root) return true;
      
      return (
        this.resources.money >= (this.selectedNode.cost_money || 0) &&
        this.resources.time >= (this.selectedNode.cost_time || 0) &&
        this.resources.energy >= (this.selectedNode.cost_energy || 0)
      );
    },
    isNodeInPath() {
      return this.selectedNode && this.selectedPath.includes(this.selectedNode.id);
    },
    isLastNodeInPath() {
      if (!this.selectedNode || this.selectedPath.length === 0) return false;
      return this.selectedPath[this.selectedPath.length - 1] === this.selectedNode.id;
    },
    canTruncateToThisNode() {
      return this.isNodeInPath && !this.isLastNodeInPath;
    },
    canSavePath() {
      return this.selectedPath.length > 0;
    }
  },
  mounted() {
    this.loadScenario();
  },
  methods: {
    async loadScenario() {
      const scenarioId = this.$route.params.id;
      
      try {
        const [scenarioResponse, treeResponse] = await Promise.all([
          scenarioApi.getById(scenarioId),
          scenarioApi.getTree(scenarioId)
        ]);
        
        this.scenario = scenarioResponse.data;
        this.treeData = treeResponse.data;
        
        this.initialResources = {
          money: this.scenario.initial_money || 100,
          time: this.scenario.initial_time || 100,
          energy: this.scenario.initial_energy || 100
        };
        this.resources = { ...this.initialResources };
        this.resourceHistory = [{ ...this.resources }];
        
      } catch (error) {
        console.error('加载场景失败:', error);
        alert('加载场景失败，请稍后重试');
      } finally {
        this.loading = false;
      }
    },
    handleNodeSelect(node) {
      this.selectedNode = node;
    },
    async selectNodeForPath() {
      if (!this.selectedNode) return;
      
      if (!this.canAffordSelectedNode && !this.selectedNode.is_root) {
        alert('资源不足，无法选择此节点！');
        return;
      }
      
      if (this.selectedPath.length === 0) {
        if (this.selectedNode.is_root === 1 || this.selectedNode.level === 0) {
          this.selectedPath = [this.selectedNode.id];
          await this.checkAndTriggerEvent();
        }
      } else {
        const lastNodeId = this.selectedPath[this.selectedPath.length - 1];
        const nodeMap = new Map();
        const flattenTree = (nodes) => {
          nodes.forEach(node => {
            nodeMap.set(node.id, node);
            if (node.children) {
              flattenTree(node.children);
            }
          });
        };
        flattenTree(this.treeData);
        
        const lastNode = nodeMap.get(lastNodeId);
        if (lastNode?.children?.some(c => c.id === this.selectedNode.id)) {
          if (!this.selectedNode.is_root) {
            this.resources.money -= this.selectedNode.cost_money || 0;
            this.resources.time -= this.selectedNode.cost_time || 0;
            this.resources.energy -= this.selectedNode.cost_energy || 0;
          }
          
          this.selectedPath.push(this.selectedNode.id);
          this.resourceHistory.push({ ...this.resources });
          
          await this.checkAndTriggerEvent();
        }
      }
    },
    async checkAndTriggerEvent() {
      const currentLevel = this.selectedPath.length - 1;
      
      try {
        const response = await pathApi.triggerEvent(currentLevel, this.resources);
        
        if (response.data.triggered) {
          this.triggeredEvent = response.data;
          this.eventsTriggered.push({
            ...response.data,
            level: currentLevel,
            nodeId: this.selectedPath[this.selectedPath.length - 1]
          });
          
          if (response.data.new_resources) {
            this.resources = { ...response.data.new_resources };
            this.resourceHistory[this.resourceHistory.length - 1] = { ...this.resources };
          }
        }
      } catch (error) {
        console.error('触发事件失败:', error);
      }
    },
    closeEvent() {
      this.triggeredEvent = null;
    },
    truncatePathToNode() {
      if (!this.selectedNode || !this.isNodeInPath) return;
      
      const index = this.selectedPath.indexOf(this.selectedNode.id);
      if (index === -1) return;
      
      const removedNodes = this.selectedPath.length - index - 1;
      if (removedNodes > 0) {
        const confirmed = confirm(
          `确定要返回此节点吗？\n` +
          `这将移除后面的 ${removedNodes} 个节点选择。\n` +
          `当前选择的节点: "${this.selectedNode.action}"`
        );
        if (!confirmed) return;
      }
      
      this.selectedPath = this.selectedPath.slice(0, index + 1);
      
      this.resources = { ...this.initialResources };
      this.resourceHistory = [{ ...this.resources }];
      this.eventsTriggered = [];
      
      const nodeMap = new Map();
      const flattenTree = (nodes) => {
        nodes.forEach(node => {
          nodeMap.set(node.id, node);
          if (node.children) {
            flattenTree(node.children);
          }
        });
      };
      flattenTree(this.treeData);
      
      for (let i = 1; i < this.selectedPath.length; i++) {
        const node = nodeMap.get(this.selectedPath[i]);
        if (node && !node.is_root) {
          this.resources.money -= node.cost_money || 0;
          this.resources.time -= node.cost_time || 0;
          this.resources.energy -= node.cost_energy || 0;
        }
        this.resourceHistory.push({ ...this.resources });
      }
    },
    resetPath() {
      if (this.selectedPath.length === 0) return;
      
      const confirmed = confirm(
        '确定要重置路径吗？\n' +
        `这将清空当前选择的 ${this.selectedPath.length} 个节点。`
      );
      if (!confirmed) return;
      
      this.selectedPath = [];
      this.selectedNode = null;
      this.resources = { ...this.initialResources };
      this.resourceHistory = [{ ...this.resources }];
      this.eventsTriggered = [];
    },
    async savePath() {
      if (!this.canSavePath) return;
      
      this.saving = true;
      
      const finalNode = this.selectedPathNodes[this.selectedPathNodes.length - 1];
      
      try {
        const response = await pathApi.create({
          scenario_id: this.scenario.id,
          node_ids: this.selectedPath,
          final_result: finalNode?.result || '',
          events_triggered: this.eventsTriggered
        });
        
        alert(`路径保存成功！\n最终评分: ${response.data.final_score}\n结果评级: ${response.data.final_rating}`);
        this.$router.push(`/compare/${this.scenario.id}`);
      } catch (error) {
        console.error('保存路径失败:', error);
        alert('保存路径失败，请稍后重试');
      } finally {
        this.saving = false;
      }
    },
    goToCompare() {
      this.$router.push(`/compare/${this.scenario.id}`);
    },
    getRiskClass(risk) {
      const riskMap = {
        '低': 'low',
        '中': 'medium',
        '高': 'high'
      };
      return riskMap[risk] || 'low';
    },
    getTagClass(tag) {
      const tagMap = {
        '收益': 'profit',
        '稳定': 'stable',
        '激进': 'aggressive'
      };
      return tagMap[tag] || 'stable';
    },
    getProbabilityClass(probability) {
      const prob = probability || 0;
      if (prob >= 0.4) return 'prob-high';
      if (prob >= 0.25) return 'prob-medium';
      return 'prob-low';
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
.simulation-view {
  height: calc(100vh - 140px);
  display: flex;
  flex-direction: column;
}

.loading {
  text-align: center;
  padding: 3rem;
  color: #666;
  font-size: 1.1rem;
}

.simulation-container {
  display: flex;
  flex-direction: column;
  height: 100%;
  position: relative;
}

.event-notification {
  position: absolute;
  top: 0;
  left: 50%;
  transform: translateX(-50%);
  z-index: 100;
  background: white;
  border-radius: 12px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
  padding: 1.5rem;
  min-width: 350px;
  max-width: 450px;
  animation: slideDown 0.3s ease;
}

@keyframes slideDown {
  from {
    opacity: 0;
    transform: translateX(-50%) translateY(-20px);
  }
  to {
    opacity: 1;
    transform: translateX(-50%) translateY(0);
  }
}

.event-notification.positive {
  border-left: 4px solid #4caf50;
}

.event-notification.negative {
  border-left: 4px solid #f44336;
}

.event-header {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 0.75rem;
}

.event-icon {
  font-size: 1.5rem;
}

.event-title {
  font-weight: 600;
  font-size: 1.1rem;
  color: #333;
}

.event-desc {
  color: #666;
  margin: 0 0 1rem 0;
  line-height: 1.5;
}

.event-effect {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 1rem;
}

.effect-item {
  background: #f5f7fa;
  padding: 0.25rem 0.75rem;
  border-radius: 4px;
  font-size: 0.9rem;
  font-weight: 500;
}

.event-notification.positive .effect-item {
  background: #e8f5e9;
  color: #2e7d32;
}

.event-notification.negative .effect-item {
  background: #ffebee;
  color: #c62828;
}

.btn-close-event {
  width: 100%;
  padding: 0.6rem;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-weight: 500;
}

.resource-bar {
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  padding: 1rem 1.5rem;
  margin-bottom: 0.75rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 1rem;
}

.resource-info {
  flex: 1;
}

.scenario-title {
  margin: 0 0 0.75rem 0;
  color: #333;
  font-size: 1.1rem;
}

.resource-display {
  display: flex;
  gap: 1.5rem;
  flex-wrap: wrap;
}

.resource-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  background: #f8f9fa;
  padding: 0.5rem 1rem;
  border-radius: 8px;
}

.resource-icon {
  font-size: 1.2rem;
}

.resource-label {
  color: #666;
  font-size: 0.9rem;
}

.resource-value {
  font-weight: 600;
  color: #333;
  font-size: 1.1rem;
}

.resource-value.resource-low {
  color: #c62828;
}

.path-stats {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0 1.5rem;
  border-left: 1px solid #eee;
  border-right: 1px solid #eee;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.stat-label {
  color: #666;
  font-size: 0.9rem;
}

.stat-value {
  font-weight: 600;
  font-size: 0.95rem;
}

.stat-value.positive {
  color: #2e7d32;
}

.stat-value.negative {
  color: #666;
  font-size: 0.85rem;
}

.path-actions {
  display: flex;
  gap: 0.75rem;
}

.current-path-bar {
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  padding: 0.75rem 1.5rem;
  margin-bottom: 0.75rem;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.path-label {
  font-weight: 600;
  color: #555;
  font-size: 0.9rem;
}

.path-nodes {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.path-node {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.path-node-text {
  background-color: #e8f0fe;
  color: #1a73e8;
  padding: 0.25rem 0.75rem;
  border-radius: 4px;
  font-size: 0.85rem;
}

.path-node-prob {
  font-size: 0.75rem;
  color: #666;
  background: #f5f5f5;
  padding: 0.1rem 0.4rem;
  border-radius: 3px;
}

.path-separator {
  color: #666;
}

.main-content {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  flex: 1;
  min-height: 0;
}

.tree-panel,
.detail-panel {
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.panel-header {
  padding: 1rem 1.5rem;
  border-bottom: 1px solid #eee;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.panel-header h4 {
  margin: 0;
  color: #333;
}

.panel-tip {
  font-size: 0.8rem;
  color: #999;
}

.tree-container {
  padding: 1rem;
  overflow-y: auto;
  flex: 1;
}

.empty-tree,
.empty-detail {
  padding: 3rem;
  text-align: center;
  color: #999;
}

.detail-content {
  padding: 1.5rem;
  overflow-y: auto;
  flex: 1;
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

.detail-item p {
  margin: 0;
  color: #333;
  line-height: 1.6;
}

.detail-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.5rem;
}

.risk-badge,
.tag-badge,
.probability-badge {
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

.probability-badge.prob-high {
  background-color: #e8f5e9;
  color: #2e7d32;
  font-weight: 600;
}

.probability-badge.prob-medium {
  background-color: #fff3e0;
  color: #ef6c00;
  font-weight: 600;
}

.probability-badge.prob-low {
  background-color: #ffebee;
  color: #c62828;
  font-weight: 600;
}

.cost-display {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.75rem;
  margin-top: 0.5rem;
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

.cost-block.blocked {
  background: #ffebee;
  opacity: 0.6;
}

.cost-icon {
  font-size: 1.2rem;
}

.cost-label {
  font-size: 0.75rem;
  color: #666;
}

.cost-value {
  font-weight: 600;
  color: #333;
}

.cost-block.reward .cost-value {
  color: #2e7d32;
}

.resource-check {
  background: #fafafa;
  padding: 1rem;
  border-radius: 8px;
  margin-bottom: 1.25rem;
}

.check-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.5rem 0;
  color: #c62828;
}

.check-item.passed {
  color: #2e7d32;
}

.check-icon {
  font-weight: 600;
}

.selection-actions {
  margin-top: 1.5rem;
  padding-top: 1.5rem;
  border-top: 1px solid #eee;
}

.action-info p {
  color: #666;
  font-size: 0.9rem;
  line-height: 1.5;
  margin: 0.25rem 0;
}

.action-info .warning {
  color: #c62828;
  font-weight: 500;
}

.btn {
  padding: 0.6rem 1.2rem;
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

.btn-compare {
  background-color: #fff3e0;
  color: #ef6c00;
}

.btn-compare:hover {
  background-color: #ffe0b2;
}

.btn-warning {
  background-color: #fff3cd;
  color: #856404;
}

.btn-warning:hover {
  background-color: #ffeeba;
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-select {
  margin-top: 1rem;
  padding: 0.75rem 1.5rem;
  font-size: 1rem;
}

.action-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-top: 1rem;
}

.action-buttons .btn-select {
  margin-top: 0;
}
</style>
