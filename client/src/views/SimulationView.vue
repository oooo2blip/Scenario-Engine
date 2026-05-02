<template>
  <div class="simulation-view">
    <div v-if="loading" class="loading">加载中...</div>
    
    <div v-else class="simulation-container">
      <div v-if="showOutcomePanel" class="outcome-overlay" @click="closeOutcomePanel">
        <div class="outcome-panel" @click.stop>
          <div class="outcome-header" :class="outcomeTypeClass">
            <span class="outcome-icon">{{ outcomeIcon }}</span>
            <h2 class="outcome-title">{{ gameState.outcome?.name || '游戏结束' }}</h2>
          </div>
          <div class="outcome-content">
            <p class="outcome-desc">{{ gameState.outcome?.desc || '本次推演已结束' }}</p>
            
            <div class="outcome-stats">
              <div class="outcome-stat">
                <span class="stat-label">最终评分</span>
                <span class="stat-value highlight">{{ gameState.outcome?.score || finalScore }}</span>
              </div>
              <div class="outcome-stat">
                <span class="stat-label">存活回合</span>
                <span class="stat-value">{{ gameState.current_turn }} / {{ gameState.max_turn }}</span>
              </div>
              <div class="outcome-stat">
                <span class="stat-label">策略类型</span>
                <span class="stat-value">{{ gameState.strategy_profile?.type || '平衡' }}</span>
              </div>
            </div>
            
            <div class="outcome-resources">
              <h4>最终资源</h4>
              <div class="resource-summary">
                <span class="resource-item">💰 {{ gameState.resources?.money || 0 }}</span>
                <span class="resource-item">⏱ {{ gameState.resources?.time || 0 }}</span>
                <span class="resource-item">⚡ {{ gameState.resources?.energy || 0 }}</span>
              </div>
            </div>
          </div>
          <div class="outcome-actions">
            <button class="btn btn-primary" @click="goToLeaderboard">查看排行榜</button>
            <button class="btn btn-secondary" @click="restartGame">重新开始</button>
          </div>
        </div>
      </div>
      
      <div v-if="showSessionConfirm" class="session-overlay">
        <div class="session-dialog">
          <div class="session-header">
            <span class="session-icon">📂</span>
            <h3>检测到未完成的存档</h3>
          </div>
          
          <div v-if="pendingSession" class="session-info">
            <div class="info-row">
              <span class="info-label">当前回合</span>
              <span class="info-value">
                {{ pendingSession.session_info?.current_turn || 0 }} / {{ pendingSession.session_info?.max_turn || 15 }}
              </span>
            </div>
            <div class="info-row">
              <span class="info-label">策略类型</span>
              <span class="info-value">
                <span class="strategy-badge" :class="getStrategyClass(pendingSession.session_info?.strategy_type)">
                  {{ pendingSession.session_info?.strategy_type || '平衡' }}
                </span>
              </span>
            </div>
            <div class="info-row">
              <span class="info-label">已选择节点</span>
              <span class="info-value">{{ pendingSession.session_info?.total_choices || 0 }} 个</span>
            </div>
            
            <div v-if="pendingSession.session_info?.resources" class="resource-preview">
              <h4>当前资源</h4>
              <div class="resource-summary-small">
                <span class="resource-item">💰 {{ pendingSession.session_info.resources.money }}</span>
                <span class="resource-item">⏱ {{ pendingSession.session_info.resources.time }}</span>
                <span class="resource-item">⚡ {{ pendingSession.session_info.resources.energy }}</span>
              </div>
            </div>
            
            <div v-if="pendingSession.session_info?.global_state" class="state-preview">
              <h4>当前状态</h4>
              <div class="state-items">
                <span class="state-item">
                  <span class="state-icon">💰</span>
                  <span>{{ getWealthLevelName(pendingSession.session_info.global_state.wealth_level) }}</span>
                </span>
                <span class="state-item">
                  <span class="state-icon">💆</span>
                  <span>{{ getStressLevelName(pendingSession.session_info.global_state.stress_level) }}</span>
                </span>
                <span class="state-item">
                  <span class="state-icon">📈</span>
                  <span>{{ getStageName(pendingSession.session_info.global_state.stage) }}</span>
                </span>
              </div>
            </div>
            
            <p class="session-hint">您可以继续上次的游戏，或开始新游戏（将覆盖原存档）</p>
          </div>
          
          <div class="session-actions">
            <button class="btn btn-secondary" @click="startNewAndDiscard">
              开始新游戏
            </button>
            <button class="btn btn-primary" @click="continueSession">
              继续上次
            </button>
          </div>
        </div>
      </div>
      
      <div v-if="showUndoConfirm" class="confirm-overlay" @click="showUndoConfirm = false">
        <div class="confirm-dialog undo-dialog" @click.stop>
          <div class="confirm-header">
            <span class="confirm-icon">↩️</span>
            <h3>确认撤销上一步？</h3>
          </div>
          
          <div v-if="lastUndoNode" class="undo-info">
            <p>将撤销选择的节点:</p>
            <div class="undo-node-preview">
              <span class="node-action">"{{ lastUndoNode.action }}"</span>
              <span class="node-risk" :class="'risk-' + getRiskClass(lastUndoNode.risk_level)">
                {{ lastUndoNode.risk_level }}风险
              </span>
              <span class="node-tag" :class="'tag-' + getTagClass(lastUndoNode.tag)">
                {{ lastUndoNode.tag }}
              </span>
            </div>
            <div v-if="lastUndoNode.cost_money || lastUndoNode.cost_time || lastUndoNode.cost_energy" class="undo-cost">
              <span class="cost-label">消耗将返还:</span>
              <span class="cost-item" v-if="lastUndoNode.cost_money">💰 +{{ lastUndoNode.cost_money }}</span>
              <span class="cost-item" v-if="lastUndoNode.cost_time">⏱ +{{ lastUndoNode.cost_time }}</span>
              <span class="cost-item" v-if="lastUndoNode.cost_energy">⚡ +{{ lastUndoNode.cost_energy }}</span>
            </div>
          </div>
          
          <div class="confirm-buttons">
            <button class="btn btn-secondary" @click="showUndoConfirm = false">取消</button>
            <button class="btn btn-warning" @click="executeUndo">确认撤销</button>
          </div>
        </div>
      </div>
      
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
      
      <div class="top-bar">
        <div class="turn-info">
          <span class="turn-label">回合</span>
          <span class="turn-value">{{ gameState.current_turn }} / {{ gameState.max_turn }}</span>
          <div class="turn-progress">
            <div class="turn-progress-bar" :style="{ width: turnProgressPercent + '%' }"></div>
          </div>
        </div>
        
        <div class="state-info" v-if="stateDisplay">
          <div class="state-item" :title="stateDisplay.wealth_level.description">
            <span class="state-icon">💰</span>
            <span class="state-value">{{ stateDisplay.wealth_level.name }}</span>
          </div>
          <div class="state-item" :title="stateDisplay.stress_level.description">
            <span class="state-icon">💆</span>
            <span class="state-value">{{ stateDisplay.stress_level.name }}</span>
          </div>
          <div class="state-item" :title="stateDisplay.stage.description">
            <span class="state-icon">📈</span>
            <span class="state-value">{{ stateDisplay.stage.name }}</span>
          </div>
        </div>
        
        <div class="strategy-info" v-if="strategyAnalysis">
          <span class="strategy-label">策略:</span>
          <span class="strategy-type" :class="strategyTypeClass">
            {{ strategyAnalysis.type }}
          </span>
          <span class="strategy-score">({{ strategyAnalysis.score }}分)</span>
        </div>
        
        <button 
          class="btn btn-undo"
          :class="{ 'disabled': !canUndo || undoing }"
          :disabled="!canUndo || undoing"
          @click="confirmUndo"
          :title="canUndo ? '撤销上一步选择' : (gameState.is_completed ? '游戏已结束' : '第1步无法撤销')"
        >
          <span class="undo-icon">↩️</span>
          <span>撤销</span>
        </button>
      </div>
      
      <div class="resource-bar">
        <div class="resource-info">
          <h3 class="scenario-title">{{ scenario?.title }}</h3>
          <div class="resource-display">
            <div class="resource-item">
              <span class="resource-icon">💰</span>
              <span class="resource-label">金钱</span>
              <span class="resource-value" :class="{'resource-low': gameState.resources?.money < 30}">
                {{ gameState.resources?.money || 0 }}
              </span>
            </div>
            <div class="resource-item">
              <span class="resource-icon">⏱</span>
              <span class="resource-label">时间</span>
              <span class="resource-value" :class="{'resource-low': gameState.resources?.time < 30}">
                {{ gameState.resources?.time || 0 }}
              </span>
            </div>
            <div class="resource-item">
              <span class="resource-icon">⚡</span>
              <span class="resource-label">精力</span>
              <span class="resource-value" :class="{'resource-low': gameState.resources?.energy < 30}">
                {{ gameState.resources?.energy || 0 }}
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
            v-if="selectedPathNodes.length > 0 && !gameState.is_completed" 
            class="btn btn-secondary"
            @click="showResetConfirm = true"
          >
            重置路径
          </button>
          <button 
            v-if="canSavePath && !gameState.is_completed" 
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
          <button 
            class="btn btn-leaderboard"
            @click="goToLeaderboard"
          >
            排行榜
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
              红色 = 资源不足 | 灰色 = 未解锁
            </div>
          </div>
          <div class="tree-container" v-if="treeData.length > 0">
            <TreeNode 
              v-for="node in treeData" 
              :key="node.id" 
              :node="node"
              :selected-node-id="selectedNode?.id"
              :selected-path="selectedPath"
              :current-resources="gameState.resources"
              :unlock-checks="unlockChecks"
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
                <div class="cost-block" :class="{'blocked': !canAffordNode(selectedNode)}">
                  <span class="cost-icon">💰</span>
                  <span class="cost-label">金钱</span>
                  <span class="cost-value">-{{ selectedNode.cost_money || 0 }}</span>
                </div>
                <div class="cost-block" :class="{'blocked': gameState.resources?.time < (selectedNode.cost_time || 0)}">
                  <span class="cost-icon">⏱</span>
                  <span class="cost-label">时间</span>
                  <span class="cost-value">-{{ selectedNode.cost_time || 0 }}</span>
                </div>
                <div class="cost-block" :class="{'blocked': gameState.resources?.energy < (selectedNode.cost_energy || 0)}">
                  <span class="cost-icon">⚡</span>
                  <span class="cost-label">精力</span>
                  <span class="cost-value">-{{ selectedNode.cost_energy || 0 }}</span>
                </div>
              </div>
            </div>
            
            <div class="unlock-check" v-if="!selectedNode.is_root && currentUnlockCheck">
              <label>解锁条件</label>
              <div v-if="currentUnlockCheck.conditions && currentUnlockCheck.conditions.length > 0">
                <div 
                  v-for="(cond, idx) in currentUnlockCheck.conditions" 
                  :key="idx"
                  class="check-item" 
                  :class="{'passed': cond.met}"
                >
                  {{ getConditionLabel(cond) }}
                  <span class="check-icon">{{ cond.met ? '✓' : '✗' }}</span>
                </div>
              </div>
              <div v-else class="no-conditions">
                此节点无需特殊解锁条件
              </div>
            </div>
            
            <div class="resource-check" v-if="!selectedNode.is_root && !isNodeInPath">
              <div class="check-item" :class="{'passed': gameState.resources?.money >= (selectedNode.cost_money || 0)}">
                金钱: {{ gameState.resources?.money || 0 }} >= {{ selectedNode.cost_money || 0 }}
                <span class="check-icon">{{ gameState.resources?.money >= (selectedNode.cost_money || 0) ? '✓' : '✗' }}</span>
              </div>
              <div class="check-item" :class="{'passed': gameState.resources?.time >= (selectedNode.cost_time || 0)}">
                时间: {{ gameState.resources?.time || 0 }} >= {{ selectedNode.cost_time || 0 }}
                <span class="check-icon">{{ gameState.resources?.time >= (selectedNode.cost_time || 0) ? '✓' : '✗' }}</span>
              </div>
              <div class="check-item" :class="{'passed': gameState.resources?.energy >= (selectedNode.cost_energy || 0)}">
                精力: {{ gameState.resources?.energy || 0 }} >= {{ selectedNode.cost_energy || 0 }}
                <span class="check-icon">{{ gameState.resources?.energy >= (selectedNode.cost_energy || 0) ? '✓' : '✗' }}</span>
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
                <p v-if="!isNodeUnlocked && !selectedNode.is_root && !isNodeInPath" class="warning">
                  🔒 节点未解锁，请查看解锁条件
                </p>
              </div>
              <div class="action-buttons">
                <button 
                  v-if="canSelectThisNode && !isNodeInPath && canAffordSelectedNode && isNodeUnlocked && !gameState.is_completed"
                  class="btn btn-primary btn-select"
                  @click="selectNodeForPath"
                >
                  选择此节点 (下一回合)
                </button>
                <button 
                  v-if="canTruncateToThisNode && !gameState.is_completed"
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
      
      <div v-if="strategyAnalysis && strategyAnalysis.recommendations && strategyAnalysis.recommendations.length > 0" class="strategy-tip-panel">
        <div class="tip-header">
          <span class="tip-icon">💡</span>
          <span class="tip-title">策略分析</span>
        </div>
        <div class="tip-content">
          <p class="tip-desc">{{ strategyAnalysis.description }}</p>
          <ul class="tip-recommendations">
            <li v-for="(rec, idx) in strategyAnalysis.recommendations" :key="idx">
              {{ rec }}
            </li>
          </ul>
        </div>
      </div>
      
      <div v-if="showResetConfirm" class="confirm-overlay" @click="showResetConfirm = false">
        <div class="confirm-dialog" @click.stop>
          <h3>确认重置？</h3>
          <p>这将清空当前选择的 {{ selectedPath.length }} 个节点，并回到初始状态。</p>
          <div class="confirm-buttons">
            <button class="btn btn-secondary" @click="showResetConfirm = false">取消</button>
            <button class="btn btn-danger" @click="resetPath">确认重置</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { scenarioApi, pathApi, gameApi } from '../services/api';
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
      undoing: false,
      sessionId: null,
      hasActiveSession: false,
      
      showSessionConfirm: false,
      pendingSession: null,
      
      showUndoConfirm: false,
      lastUndoNode: null,
      
      gameState: {
        current_turn: 0,
        max_turn: 15,
        resources: {
          money: 100,
          time: 100,
          energy: 100
        },
        global_state: {
          wealth_level: 3,
          stress_level: 3,
          stage: 1
        },
        strategy_profile: {
          type: '平衡',
          score: 0,
          aggressive_count: 0,
          moderate_count: 0,
          conservative_count: 0,
          history: []
        },
        selected_nodes: [],
        events_triggered: [],
        history_stack: [],
        is_completed: false,
        outcome: null
      },
      
      initialGameState: null,
      triggeredEvent: null,
      showOutcomePanel: false,
      showResetConfirm: false,
      stateDisplay: null,
      strategyAnalysis: null,
      unlockChecks: {},
      currentUnlockCheck: null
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
    turnProgressPercent() {
      return Math.round((this.gameState.current_turn / this.gameState.max_turn) * 100);
    },
    finalScore() {
      const totalResources = (this.gameState.resources?.money || 0) + 
                            (this.gameState.resources?.time || 0) + 
                            (this.gameState.resources?.energy || 0);
      return Math.round(totalResources / 3 + this.gameState.current_turn * 10 + this.totalReward * 2);
    },
    outcomeTypeClass() {
      const type = this.gameState.outcome?.type;
      if (!type) return 'neutral';
      if (type.includes('success') || type.includes('stable')) return 'success';
      if (type.includes('crash') || type.includes('failure')) return 'danger';
      return 'neutral';
    },
    outcomeIcon() {
      const type = this.gameState.outcome?.type;
      if (!type) return '🎮';
      if (type === 'success_expansion') return '🏆';
      if (type === 'stable_survival') return '🛡️';
      if (type === 'resource_crash') return '💥';
      if (type === 'high_risk_failure') return '📉';
      if (type === 'timeout') return '⏰';
      return '🎮';
    },
    strategyTypeClass() {
      const type = this.strategyAnalysis?.type;
      if (type === '激进型') return 'aggressive';
      if (type === '保守型') return 'conservative';
      return 'moderate';
    },
    canUndo() {
      if (this.gameState.is_completed) return false;
      if (this.gameState.current_turn === 0) return false;
      if (!this.gameState.history_stack || this.gameState.history_stack.length === 0) return false;
      return true;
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
      return this.canAffordNode(this.selectedNode);
    },
    isNodeUnlocked() {
      if (!this.selectedNode || this.selectedNode.is_root) return true;
      const check = this.unlockChecks[this.selectedNode.id];
      return !check || check.unlocked;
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
  async mounted() {
    await this.loadScenario();
  },
  methods: {
    canAffordNode(node) {
      if (!node || node.is_root) return true;
      return (
        this.gameState.resources?.money >= (node.cost_money || 0) &&
        this.gameState.resources?.time >= (node.cost_time || 0) &&
        this.gameState.resources?.energy >= (node.cost_energy || 0)
      );
    },
    getConditionLabel(cond) {
      const labels = {
        wealth_level: `财富水平 >= 等级${cond.required}`,
        stage: `发展阶段 >= 等级${cond.required}`,
        money: `金钱 >= ${cond.required}`,
        time: `时间 >= ${cond.required}`,
        energy: `精力 >= ${cond.required}`,
        turn: `回合 >= ${cond.required}`
      };
      return labels[cond.type] || `${cond.type}: ${cond.current} / ${cond.required}`;
    },
    async loadScenario() {
      const scenarioId = this.$route.params.id;
      
      try {
        const [scenarioResponse, treeResponse] = await Promise.all([
          scenarioApi.getById(scenarioId),
          scenarioApi.getTree(scenarioId)
        ]);
        
        this.scenario = scenarioResponse.data;
        this.treeData = treeResponse.data;
        
        const latestSession = await gameApi.getLatest(scenarioId);
        if (latestSession.data && latestSession.data.has_active_session) {
          this.hasActiveSession = true;
          this.pendingSession = latestSession.data;
          this.showSessionConfirm = true;
        } else {
          await this.startNewGame();
        }
        
      } catch (error) {
        console.error('加载场景失败:', error);
        alert('加载场景失败，请稍后重试');
      } finally {
        this.loading = false;
      }
    },
    async continueSession() {
      if (!this.pendingSession) return;
      
      this.showSessionConfirm = false;
      this.sessionId = this.pendingSession.session_id;
      this.gameState = this.pendingSession.game_state;
      this.selectedPath = this.gameState.selected_nodes?.map(n => n.id) || [];
      this.stateDisplay = this.pendingSession.state_display;
      this.updateStrategyAnalysis();
      this.pendingSession = null;
    },
    async startNewAndDiscard() {
      this.showSessionConfirm = false;
      
      if (this.pendingSession && this.pendingSession.session_id) {
        try {
          await gameApi.deleteSession(this.pendingSession.session_id);
        } catch (error) {
          console.error('删除旧会话失败:', error);
        }
      }
      
      this.pendingSession = null;
      await this.startNewGame();
    },
    async startNewGame() {
      const scenarioId = this.$route.params.id;
      
      try {
        const response = await gameApi.start(scenarioId, this.scenario?.max_turn || 15);
        this.sessionId = response.data.session_id;
        this.gameState = response.data.game_state;
        this.stateDisplay = response.data.state_display;
        this.selectedPath = [];
        
        this.initialGameState = JSON.parse(JSON.stringify(this.gameState));
      } catch (error) {
        console.error('开始新游戏失败:', error);
        this.initializeDefaultGameState();
      }
    },
    initializeDefaultGameState() {
      this.gameState = {
        current_turn: 0,
        max_turn: this.scenario?.max_turn || 15,
        resources: {
          money: this.scenario?.initial_money || 100,
          time: this.scenario?.initial_time || 100,
          energy: this.scenario?.initial_energy || 100
        },
        global_state: {
          wealth_level: 3,
          stress_level: 3,
          stage: 1
        },
        strategy_profile: {
          type: '平衡',
          score: 0,
          aggressive_count: 0,
          moderate_count: 0,
          conservative_count: 0,
          history: []
        },
        selected_nodes: [],
        events_triggered: [],
        history_stack: [],
        is_completed: false,
        outcome: null
      };
      this.initialGameState = JSON.parse(JSON.stringify(this.gameState));
    },
    confirmUndo() {
      if (!this.canUndo) return;
      
      const historyStack = this.gameState.history_stack;
      if (historyStack && historyStack.length > 0) {
        const lastState = historyStack[historyStack.length - 1];
        this.lastUndoNode = lastState.selected_node;
      }
      
      this.showUndoConfirm = true;
    },
    async executeUndo() {
      if (!this.canUndo || this.undoing) return;
      
      this.undoing = true;
      this.showUndoConfirm = false;
      
      try {
        const response = await gameApi.undo(this.sessionId);
        
        if (response.data.success) {
          this.gameState = response.data.game_state;
          this.selectedPath = this.gameState.selected_nodes?.map(n => n.id) || [];
          this.stateDisplay = response.data.state_display;
          this.strategyAnalysis = response.data.strategy_analysis;
        }
      } catch (error) {
        console.error('撤销失败:', error);
        if (error.response?.data?.error) {
          alert(error.response.data.error);
        } else {
          alert('撤销失败，请稍后重试');
        }
      } finally {
        this.undoing = false;
        this.lastUndoNode = null;
      }
    },
    getWealthLevelName(level) {
      const names = {
        1: '极度紧张',
        2: '较为紧张',
        3: '基本稳定',
        4: '较为充裕',
        5: '非常充裕'
      };
      return names[level] || '未知';
    },
    getStressLevelName(level) {
      const names = {
        1: '极度高压',
        2: '较高压力',
        3: '正常水平',
        4: '较低压力',
        5: '轻松自如'
      };
      return names[level] || '未知';
    },
    getStageName(level) {
      const names = {
        1: '起步阶段',
        2: '发展阶段',
        3: '扩张阶段',
        4: '成熟阶段',
        5: '巅峰阶段'
      };
      return names[level] || '未知';
    },
    getStrategyClass(type) {
      if (type === '激进型') return 'aggressive';
      if (type === '保守型') return 'conservative';
      return 'moderate';
    },
    handleNodeSelect(node) {
      this.selectedNode = node;
      this.checkNodeUnlock(node);
    },
    async checkNodeUnlock(node) {
      if (!node || node.is_root || !this.sessionId) {
        this.currentUnlockCheck = null;
        return;
      }
      
      try {
        const response = await gameApi.checkUnlock(this.sessionId, node.id);
        this.currentUnlockCheck = response.data;
        this.unlockChecks = {
          ...this.unlockChecks,
          [node.id]: response.data
        };
      } catch (error) {
        console.error('检查解锁条件失败:', error);
        this.currentUnlockCheck = null;
      }
    },
    async selectNodeForPath() {
      if (!this.selectedNode || !this.sessionId) return;
      
      if (this.gameState.is_completed) {
        alert('游戏已结束，请重新开始');
        return;
      }
      
      try {
        const response = await gameApi.advance(this.sessionId, this.selectedNode.id);
        
        if (response.data.success) {
          this.gameState = response.data.game_state;
          this.selectedPath = this.gameState.selected_nodes?.map(n => n.id) || [];
          this.stateDisplay = response.data.state_display;
          this.strategyAnalysis = response.data.strategy_analysis;
          
          if (response.data.triggered_event) {
            this.triggeredEvent = response.data.triggered_event;
          }
          
          if (response.data.game_ended) {
            this.gameState.is_completed = true;
            this.gameState.outcome = response.data.outcome;
            this.showOutcomePanel = true;
          }
        }
      } catch (error) {
        console.error('推进回合失败:', error);
        if (error.response?.data?.error) {
          alert(error.response.data.error);
        } else {
          alert('操作失败，请稍后重试');
        }
      }
    },
    updateStrategyAnalysis() {
      const profile = this.gameState.strategy_profile;
      if (!profile) return;
      
      const total = profile.aggressive_count + profile.moderate_count + profile.conservative_count;
      if (total === 0) return;
      
      this.strategyAnalysis = {
        type: profile.type,
        score: profile.score,
        counts: {
          aggressive: profile.aggressive_count,
          moderate: profile.moderate_count,
          conservative: profile.conservative_count
        },
        description: '',
        recommendations: [],
        recent_history: profile.history?.slice(-5) || []
      };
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
          `当前选择的节点: "${this.selectedNode.action}"\n\n` +
          `注意：这将重新开始一个新游戏会话。`
        );
        if (!confirmed) return;
      }
      
      this.selectedPath = this.selectedPath.slice(0, index + 1);
      this.restartGame();
    },
    resetPath() {
      this.showResetConfirm = false;
      this.restartGame();
    },
    async restartGame() {
      this.selectedPath = [];
      this.selectedNode = null;
      this.showOutcomePanel = false;
      this.triggeredEvent = null;
      await this.startNewGame();
    },
    async savePath() {
      if (!this.canSavePath) return;
      
      this.saving = true;
      
      const finalNode = this.selectedPathNodes[this.selectedPathNodes.length - 1];
      
      try {
        const pathResponse = await pathApi.create({
          scenario_id: this.scenario.id,
          node_ids: this.selectedPath,
          final_result: finalNode?.result || '',
          events_triggered: this.gameState.events_triggered,
          current_turn: this.gameState.current_turn,
          max_turn: this.gameState.max_turn,
          wealth_level: this.gameState.global_state?.wealth_level,
          stress_level: this.gameState.global_state?.stress_level,
          stage: this.gameState.global_state?.stage,
          strategy_type: this.gameState.strategy_profile?.type,
          strategy_score: this.gameState.strategy_profile?.score
        });
        
        if (this.sessionId) {
          await gameApi.complete(this.sessionId, pathResponse.data.id);
        }
        
        alert(
          `路径保存成功！\n` +
          `最终评分: ${pathResponse.data.final_score}\n` +
          `结果评级: ${pathResponse.data.final_rating}\n` +
          `存活回合: ${this.gameState.current_turn}`
        );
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
    goToLeaderboard() {
      this.$router.push(`/leaderboard/${this.scenario.id}`);
    },
    closeOutcomePanel() {
      this.showOutcomePanel = false;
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

.outcome-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  animation: fadeIn 0.3s ease;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

.outcome-panel {
  background: white;
  border-radius: 16px;
  max-width: 500px;
  width: 90%;
  overflow: hidden;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
  animation: slideUp 0.4s ease;
}

@keyframes slideUp {
  from {
    opacity: 0;
    transform: translateY(30px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.outcome-header {
  padding: 2rem;
  text-align: center;
}

.outcome-header.success {
  background: linear-gradient(135deg, #4caf50 0%, #2e7d32 100%);
}

.outcome-header.danger {
  background: linear-gradient(135deg, #f44336 0%, #c62828 100%);
}

.outcome-header.neutral {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.outcome-icon {
  font-size: 4rem;
  display: block;
  margin-bottom: 1rem;
}

.outcome-title {
  margin: 0;
  color: white;
  font-size: 1.8rem;
}

.outcome-content {
  padding: 2rem;
}

.outcome-desc {
  color: #666;
  font-size: 1.05rem;
  margin: 0 0 1.5rem 0;
  text-align: center;
}

.outcome-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.outcome-stat {
  text-align: center;
  padding: 1rem;
  background: #f8f9fa;
  border-radius: 8px;
}

.outcome-stat .stat-label {
  display: block;
  color: #666;
  font-size: 0.85rem;
  margin-bottom: 0.25rem;
}

.outcome-stat .stat-value {
  font-size: 1.3rem;
  font-weight: 700;
  color: #333;
}

.outcome-stat .stat-value.highlight {
  color: #667eea;
  font-size: 1.6rem;
}

.outcome-resources {
  background: #f5f7fa;
  padding: 1rem 1.5rem;
  border-radius: 8px;
}

.outcome-resources h4 {
  margin: 0 0 0.75rem 0;
  color: #555;
  font-size: 0.95rem;
}

.resource-summary {
  display: flex;
  justify-content: space-around;
}

.resource-summary .resource-item {
  font-size: 1.1rem;
  font-weight: 600;
  color: #333;
}

.outcome-actions {
  padding: 1.5rem 2rem 2rem;
  display: flex;
  gap: 1rem;
}

.outcome-actions .btn {
  flex: 1;
  padding: 0.875rem;
  font-size: 1rem;
}

.top-bar {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 8px;
  padding: 0.75rem 1.5rem;
  margin-bottom: 0.75rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 1rem;
}

.turn-info {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  color: white;
}

.turn-label {
  font-weight: 500;
  opacity: 0.9;
}

.turn-value {
  font-weight: 700;
  font-size: 1.2rem;
}

.turn-progress {
  width: 100px;
  height: 6px;
  background: rgba(255, 255, 255, 0.3);
  border-radius: 3px;
  overflow: hidden;
}

.turn-progress-bar {
  height: 100%;
  background: white;
  border-radius: 3px;
  transition: width 0.3s ease;
}

.state-info {
  display: flex;
  gap: 1rem;
}

.state-item {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  color: white;
  font-size: 0.9rem;
  background: rgba(255, 255, 255, 0.15);
  padding: 0.35rem 0.75rem;
  border-radius: 4px;
  cursor: help;
}

.state-icon {
  font-size: 1rem;
}

.state-value {
  font-weight: 500;
}

.strategy-info {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  color: white;
}

.strategy-label {
  opacity: 0.9;
  font-size: 0.9rem;
}

.strategy-type {
  padding: 0.25rem 0.75rem;
  border-radius: 4px;
  font-weight: 600;
  font-size: 0.9rem;
}

.strategy-type.aggressive {
  background: #ff9800;
}

.strategy-type.conservative {
  background: #2196f3;
}

.strategy-type.moderate {
  background: #4caf50;
}

.strategy-score {
  font-size: 0.85rem;
  opacity: 0.8;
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

.unlock-check {
  background: #fafafa;
  padding: 1rem;
  border-radius: 8px;
  margin-bottom: 1.25rem;
}

.unlock-check label {
  display: block;
  font-weight: 600;
  color: #555;
  margin-bottom: 0.5rem;
  font-size: 0.9rem;
}

.no-conditions {
  color: #666;
  font-size: 0.9rem;
  padding: 0.5rem 0;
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

.btn-leaderboard {
  background-color: #e3f2fd;
  color: #1565c0;
}

.btn-leaderboard:hover {
  background-color: #bbdefb;
}

.btn-warning {
  background-color: #fff3cd;
  color: #856404;
}

.btn-warning:hover {
  background-color: #ffeeba;
}

.btn-danger {
  background-color: #f44336;
  color: white;
}

.btn-danger:hover {
  background-color: #d32f2f;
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

.strategy-tip-panel {
  background: linear-gradient(135deg, #fff8e1 0%, #ffecb3 100%);
  border-radius: 8px;
  padding: 1rem 1.5rem;
  margin-top: 0.75rem;
}

.tip-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
}

.tip-icon {
  font-size: 1.2rem;
}

.tip-title {
  font-weight: 600;
  color: #e65100;
}

.tip-desc {
  color: #666;
  font-size: 0.9rem;
  margin: 0 0 0.5rem 0;
}

.tip-recommendations {
  margin: 0;
  padding-left: 1.25rem;
}

.tip-recommendations li {
  color: #555;
  font-size: 0.85rem;
  line-height: 1.5;
}

.confirm-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 999;
}

.confirm-dialog {
  background: white;
  border-radius: 12px;
  padding: 2rem;
  max-width: 400px;
  width: 90%;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
}

.confirm-dialog h3 {
  margin: 0 0 1rem 0;
  color: #333;
}

.confirm-dialog p {
  color: #666;
  line-height: 1.5;
  margin: 0 0 1.5rem 0;
}

.confirm-buttons {
  display: flex;
  gap: 1rem;
  justify-content: flex-end;
}

.btn-undo {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  background: linear-gradient(135deg, #ff9800 0%, #f57c00 100%);
  color: white;
}

.btn-undo:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(255, 152, 0, 0.4);
}

.btn-undo.disabled,
.btn-undo:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  background: #e0e0e0;
  transform: none;
  box-shadow: none;
}

.undo-icon {
  font-size: 1rem;
}

.session-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1001;
  animation: fadeIn 0.3s ease;
}

.session-dialog {
  background: white;
  border-radius: 16px;
  max-width: 480px;
  width: 90%;
  overflow: hidden;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
  animation: slideUp 0.4s ease;
}

.session-header {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 1.5rem 1.5rem 0 1.5rem;
}

.session-icon {
  font-size: 2rem;
}

.session-header h3 {
  margin: 0;
  color: #333;
  font-size: 1.25rem;
}

.session-info {
  padding: 1.5rem;
}

.info-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.5rem 0;
  border-bottom: 1px solid #eee;
}

.info-row:last-of-type {
  border-bottom: none;
}

.info-label {
  color: #666;
  font-size: 0.9rem;
}

.info-value {
  font-weight: 600;
  color: #333;
}

.strategy-badge {
  display: inline-block;
  padding: 0.25rem 0.75rem;
  border-radius: 4px;
  font-size: 0.85rem;
  font-weight: 500;
}

.strategy-badge.aggressive {
  background: #fff3e0;
  color: #ef6c00;
}

.strategy-badge.conservative {
  background: #e3f2fd;
  color: #1565c0;
}

.strategy-badge.moderate {
  background: #e8f5e9;
  color: #2e7d32;
}

.resource-preview,
.state-preview {
  margin-top: 1rem;
  padding: 1rem;
  background: #fafafa;
  border-radius: 8px;
}

.resource-preview h4,
.state-preview h4 {
  margin: 0 0 0.75rem 0;
  color: #555;
  font-size: 0.9rem;
}

.resource-summary-small {
  display: flex;
  gap: 1rem;
}

.resource-summary-small .resource-item {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  font-weight: 500;
  font-size: 0.9rem;
}

.state-items {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
}

.state-items .state-item {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.85rem;
  color: #555;
}

.session-hint {
  margin: 1rem 0 0 0;
  padding: 0.75rem;
  background: #fff3cd;
  border-radius: 6px;
  color: #856404;
  font-size: 0.85rem;
  line-height: 1.5;
}

.session-actions {
  display: flex;
  gap: 1rem;
  padding: 1rem 1.5rem 1.5rem;
}

.session-actions .btn {
  flex: 1;
  padding: 0.875rem 1.5rem;
  font-size: 0.95rem;
}

.undo-dialog {
  max-width: 420px;
}

.undo-dialog .confirm-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 1rem;
}

.undo-dialog .confirm-icon {
  font-size: 1.5rem;
}

.undo-dialog h3 {
  margin: 0;
}

.undo-info {
  background: #fafafa;
  padding: 1rem;
  border-radius: 8px;
  margin-bottom: 1.5rem;
}

.undo-info p {
  margin: 0 0 0.75rem 0;
  color: #666;
  font-size: 0.9rem;
}

.undo-node-preview {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.75rem;
}

.node-action {
  font-weight: 600;
  color: #333;
}

.node-risk,
.node-tag {
  font-size: 0.75rem;
  padding: 0.15rem 0.5rem;
  border-radius: 3px;
}

.node-risk.risk-low,
.node-tag.tag-stable {
  background: #e8f5e9;
  color: #2e7d32;
}

.node-risk.risk-medium,
.node-tag.tag-profit {
  background: #fff3e0;
  color: #ef6c00;
}

.node-risk.risk-high,
.node-tag.tag-aggressive {
  background: #ffebee;
  color: #c62828;
}

.undo-cost {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
  padding: 0.5rem;
  background: #e8f5e9;
  border-radius: 4px;
}

.cost-label {
  font-size: 0.85rem;
  color: #2e7d32;
  font-weight: 500;
}

.cost-item {
  font-size: 0.85rem;
  font-weight: 600;
  color: #2e7d32;
}
</style>
