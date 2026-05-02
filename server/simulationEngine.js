const db = require('./database');

const riskLevels = ['低', '中', '高'];
const tags = ['收益', '稳定', '激进'];

const actionTemplates = [
    '采取激进的扩张策略',
    '选择保守的稳健路线',
    '尝试创新的解决方案',
    '维持现状静观其变',
    '寻找合作伙伴共同发展',
    '加大投入加速推进',
    '收缩战线降低风险',
    '多元化投资分散风险',
    '聚焦核心业务深耕细作',
    '探索新的市场机会'
];

const resultTemplates = [
    '策略执行顺利，达到预期目标',
    '遇到意外阻力，需要调整计划',
    '市场反应积极，取得超额收益',
    '竞争加剧，利润空间受到挤压',
    '技术突破，打开新局面',
    '政策变化，带来新的机遇',
    '资金链紧张，运营面临挑战',
    '团队协作高效，项目进展顺利',
    '外部环境恶化，需要谨慎应对',
    '创新获得认可，品牌价值提升'
];

function getRandomItem(array) {
    return array[Math.floor(Math.random() * array.length)];
}

function getRandomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function runSqlAsync(sql, params) {
    return new Promise((resolve, reject) => {
        const result = db.run(sql, params);
        resolve(result);
    });
}

function allSqlAsync(sql, params) {
    return new Promise((resolve, reject) => {
        const result = db.all(sql, params);
        resolve(result);
    });
}

async function generateNodesAsync(scenarioId, parentId, level, maxDepth) {
    if (level > maxDepth) {
        return;
    }

    const childCount = getRandomInt(2, 4);
    
    for (let i = 0; i < childCount; i++) {
        const nodeData = {
            scenario_id: scenarioId,
            parent_id: parentId,
            level: level,
            action: getRandomItem(actionTemplates),
            result: getRandomItem(resultTemplates),
            risk_level: getRandomItem(riskLevels),
            tag: getRandomItem(tags)
        };

        const result = await runSqlAsync(`
            INSERT INTO nodes (scenario_id, parent_id, level, action, result, risk_level, tag)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `, [nodeData.scenario_id, nodeData.parent_id, nodeData.level, 
            nodeData.action, nodeData.result, nodeData.risk_level, nodeData.tag]);
        
        const newNodeId = result.lastID;
        await generateNodesAsync(scenarioId, newNodeId, level + 1, maxDepth);
    }
}

async function createSimulationTreeAsync(scenarioId, depth) {
    const rootResult = await runSqlAsync(`
        INSERT INTO nodes (scenario_id, parent_id, level, action, result, risk_level, tag, is_root)
        VALUES (?, NULL, 0, '初始起点', '推演开始，选择方向', '低', '稳定', 1)
    `, [scenarioId]);
    
    const rootNodeId = rootResult.lastID;
    await generateNodesAsync(scenarioId, rootNodeId, 1, depth);
}

function createSimulationTree(scenarioId, depth, callback) {
    createSimulationTreeAsync(scenarioId, depth)
        .then(() => callback(null))
        .catch(err => callback(err));
}

function getTreeByScenarioId(scenarioId, callback) {
    db.all(`
        SELECT * FROM nodes WHERE scenario_id = ? ORDER BY level, id
    `, [scenarioId], (err, nodes) => {
        if (err) {
            callback(err, null);
            return;
        }

        const nodeMap = new Map();
        const rootNodes = [];

        nodes.forEach(node => {
            nodeMap.set(node.id, { ...node, children: [] });
        });

        nodes.forEach(node => {
            const currentNode = nodeMap.get(node.id);
            if (node.parent_id === null || node.parent_id === 'null' || node.parent_id === 0) {
                rootNodes.push(currentNode);
            } else {
                const parentNode = nodeMap.get(node.parent_id);
                if (parentNode) {
                    parentNode.children.push(currentNode);
                }
            }
        });

        callback(null, rootNodes);
    });
}

function getPathNodes(nodeIds, callback) {
    if (!nodeIds || nodeIds.length === 0) {
        callback(null, []);
        return;
    }

    const placeholders = nodeIds.map(() => '?').join(',');
    db.all(`
        SELECT * FROM nodes WHERE id IN (${placeholders})
    `, nodeIds, (err, nodes) => {
        if (err) {
            callback(err, null);
            return;
        }
        
        const sortedNodes = nodeIds.map(id => nodes.find(n => n.id === id)).filter(n => n);
        callback(null, sortedNodes);
    });
}

module.exports = {
    createSimulationTree,
    getTreeByScenarioId,
    getPathNodes
};
