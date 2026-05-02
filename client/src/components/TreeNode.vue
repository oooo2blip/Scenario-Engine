<template>
  <div class="tree-node">
    <div 
      class="node-header"
      :class="{
        'selected': isSelected,
        'in-path': isInPath,
        'has-children': node.children && node.children.length > 0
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
        <span class="node-tag" :class="'tag-' + getTagClass(node.tag)">
          {{ node.tag }}
        </span>
        <span class="node-risk" :class="'risk-' + getRiskClass(node.risk_level)">
          {{ node.risk_level }}风险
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
  transition: background-color 0.2s;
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
  gap: 0.75rem;
  flex: 1;
  flex-wrap: wrap;
}

.node-action {
  font-weight: 500;
  color: #333;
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

.node-children {
  margin-top: 0.25rem;
}
</style>
