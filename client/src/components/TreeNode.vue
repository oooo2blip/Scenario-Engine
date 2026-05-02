<template>
  <div class="tree-node">
    <div 
      class="node-header"
      :class="{
        'selected': isSelected,
        'in-path': isInPath,
        'has-children': node.children && node.children.length > 0,
        'resource-blocked': isResourceBlocked
      }"
      @click="handleNodeClick"
    >
      <span 
        v-if="node.children && node.children.length > 0" 
        class="expand-icon"
        @click.stop="toggleExpand"
      >
        {{ expanded ? '▼' : '▶' }}
      </span>
      <span v-else class="expand-icon placeholder"></span>
      
      <div class="node-content">
        <span class="node-action">{{ node.action }}</span>
        
        <span v-if="node.probability !== undefined && !node.is_root" class="node-probability" :class="getProbabilityClass(node.probability)">
          {{ Math.round(node.probability * 100) }}%
        </span>
        
        <span class="node-tag" :class="'tag-' + getTagClass(node.tag)">
          {{ node.tag }}
        </span>
        <span class="node-risk" :class="'risk-' + getRiskClass(node.risk_level)">
          {{ node.risk_level }}风险
        </span>
      </div>
      
      <div v-if="!node.is_root" class="node-costs">
        <span v-if="node.reward_score > 0" class="cost-item reward">
          +{{ node.reward_score }}
        </span>
        <span v-if="node.cost_money > 0" class="cost-item money">
          💰{{ node.cost_money }}
        </span>
        <span v-if="node.cost_time > 0" class="cost-item time">
          ⏱{{ node.cost_time }}
        </span>
        <span v-if="node.cost_energy > 0" class="cost-item energy">
          ⚡{{ node.cost_energy }}
        </span>
      </div>
    </div>
    
    <div 
      v-if="node.children && node.children.length > 0 && expanded" 
      class="node-children"
    >
      <TreeNode 
        v-for="child in node.children" 
        :key="child.id" 
        :node="child"
        :selected-node-id="selectedNodeId"
        :selected-path="selectedPath"
        :current-resources="currentResources"
        @select="handleChildSelect"
      />
    </div>
  </div>
</template>

<script>
export default {
  name: 'TreeNode',
  props: {
    node: {
      type: Object,
      required: true
    },
    selectedNodeId: {
      type: Number,
      default: null
    },
    selectedPath: {
      type: Array,
      default: () => []
    },
    currentResources: {
      type: Object,
      default: null
    }
  },
  data() {
    return {
      expanded: this.node.is_root || this.node.level <= 1
    };
  },
  computed: {
    isSelected() {
      return this.node.id === this.selectedNodeId;
    },
    isInPath() {
      return this.selectedPath.includes(this.node.id);
    },
    isResourceBlocked() {
      if (!this.currentResources || this.node.is_root) return false;
      
      return (
        this.currentResources.money < (this.node.cost_money || 0) ||
        this.currentResources.time < (this.node.cost_time || 0) ||
        this.currentResources.energy < (this.node.cost_energy || 0)
      );
    }
  },
  methods: {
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
      if (probability >= 0.4) return 'prob-high';
      if (probability >= 0.25) return 'prob-medium';
      return 'prob-low';
    },
    toggleExpand() {
      this.expanded = !this.expanded;
    },
    handleNodeClick() {
      this.$emit('select', this.node);
    },
    handleChildSelect(node) {
      this.$emit('select', node);
    }
  }
};
</script>

<style scoped>
.tree-node {
  margin-left: 1.5rem;
}

.node-header {
  display: flex;
  align-items: center;
  padding: 0.5rem;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
  margin: 0.25rem 0;
}

.node-header:hover {
  background-color: #f5f7fa;
}

.node-header.selected {
  background-color: #e8f0fe;
  border: 1px solid #667eea;
}

.node-header.in-path:not(.selected) {
  background-color: #f0f4ff;
  border-left: 3px solid #667eea;
}

.node-header.resource-blocked {
  opacity: 0.5;
  background-color: #ffebee;
  cursor: not-allowed;
}

.node-header.resource-blocked:hover {
  background-color: #ffcdd2;
}

.expand-icon {
  width: 1.5rem;
  font-size: 0.7rem;
  color: #666;
  display: flex;
  align-items: center;
  justify-content: center;
}

.expand-icon.placeholder {
  visibility: hidden;
}

.node-content {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex: 1;
  flex-wrap: wrap;
}

.node-action {
  font-weight: 500;
  color: #333;
}

.node-probability {
  font-size: 0.7rem;
  padding: 0.1rem 0.4rem;
  border-radius: 3px;
  font-weight: 600;
}

.prob-high {
  background-color: #e8f5e9;
  color: #2e7d32;
}

.prob-medium {
  background-color: #fff3e0;
  color: #ef6c00;
}

.prob-low {
  background-color: #ffebee;
  color: #c62828;
}

.node-tag,
.node-risk {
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

.node-costs {
  display: flex;
  gap: 0.25rem;
  align-items: center;
  margin-left: 0.5rem;
}

.cost-item {
  font-size: 0.7rem;
  padding: 0.1rem 0.3rem;
  border-radius: 3px;
  font-weight: 500;
}

.cost-item.reward {
  background-color: #e8f5e9;
  color: #2e7d32;
}

.cost-item.money {
  background-color: #fff8e1;
  color: #f57f17;
}

.cost-item.time {
  background-color: #e3f2fd;
  color: #1565c0;
}

.cost-item.energy {
  background-color: #f3e5f5;
  color: #7b1fa2;
}

.node-children {
  margin-top: 0.25rem;
}
</style>
