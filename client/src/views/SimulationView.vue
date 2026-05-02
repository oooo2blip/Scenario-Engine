<template>
  <div class="simulation-view">
    <div v-if="loading" class="loading">加载中...</div>
    
    <div v-else class="simulation-container">
      <!-- 顶部路径显示 -->
      <div class="path-bar">
        <div class="path-info">
          <h3 class="scenario-title">{{ scenario?.title }}</h3>
          <div class="current-path">
            <span class="path-label">当前路径:</span>
            <div v-if="selectedPathNodes.length > 0" class="path-nodes">
              <span 
                v-for="(node, index) in selectedPathNodes" 
                :key="node.id"
                class="path-node"
              >
                <span class="path-node-text">{{ node.action }}</span>
                <span v-if="index < selectedPathNodes.length - 1" class="path-separator">→</span>
              </span>
            </div>
            <span v-else class="path-empty">尚未选择路径</span>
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
      
      <!-- 主体内容区 -->
      <div class="main-content">
        <!-- 左侧树结构 -->
        <div class="tree-panel">
          <div class="panel-header">
            <h4>推演树</h4>
          </div>
          <div class="tree-container" v-if="treeData.length > 0">
            <TreeNode 
              v-for="node in treeData" 
              :key="node.id" 
              :node="node"
              :selected-node-id="selectedNode?.id"
              :selected-path="selectedPath"
              @select="handleNodeSelect"
            />
          </div>
          <div v-else class="empty-tree">
            暂无推演节点
          </div>
        </div>
        
        <!-- 右侧详情面板 -->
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
            
            <div class="detail-row">
              <div class="detail-item">
                <label>节点层级</label>
                <span>第 {{ selectedNode.level }} 层</span>
              </div>
              
              <div class="detail-item">
                <label>子节点数量</label>
                <span>{{ selectedNode.children?.length || 0 }} 个</span>
              </div>
            </div>
            
            <!-- 选择操作 -->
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
              </div>
              <div class="action-buttons">
                <button 
                  v-if="canSelectThisNode && !isNodeInPath"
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
      saving: false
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
    selectNodeForPath() {
      if (!this.selectedNode) return;
      
      if (this.selectedPath.length === 0) {
        if (this.selectedNode.is_root === 1 || this.selectedNode.level === 0) {
          this.selectedPath = [this.selectedNode.id];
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
          this.selectedPath.push(this.selectedNode.id);
        }
      }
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
    },
    resetPath() {
      if (this.selectedPath.length === 0) return;
      
      const confirmed = confirm(
        '确定要重置路径吗？\n' +
        `这将清空当前选择的 ${this.selectedPath.length} 个节点。`
      );
      if (!confirmed) return;
      
      this.selectedPath = [];
    },
    async savePath() {
      if (!this.canSavePath) return;
      
      this.saving = true;
      
      const finalNode = this.selectedPathNodes[this.selectedPathNodes.length - 1];
      
      try {
        await pathApi.create({
          scenario_id: this.scenario.id,
          node_ids: this.selectedPath,
          final_result: finalNode?.result || ''
        });
        
        alert('路径保存成功！');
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
}

.path-bar {
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  padding: 1rem 1.5rem;
  margin-bottom: 1rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 1rem;
}

.path-info {
  flex: 1;
}

.scenario-title {
  margin: 0 0 0.5rem 0;
  color: #333;
  font-size: 1.2rem;
}

.current-path {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.path-label {
  font-weight: 600;
  color: #555;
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
  font-size: 0.9rem;
}

.path-separator {
  color: #666;
}

.path-empty {
  color: #999;
  font-style: italic;
}

.path-actions {
  display: flex;
  gap: 0.75rem;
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
}

.panel-header h4 {
  margin: 0;
  color: #333;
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
  margin-bottom: 1.5rem;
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

.selection-actions {
  margin-top: 2rem;
  padding-top: 1.5rem;
  border-top: 1px solid #eee;
}

.action-info p {
  color: #666;
  font-size: 0.9rem;
  line-height: 1.5;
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
