const db = require('./database');

const riskLevels = ['低', '中', '高'];
const tags = ['收益', '稳定', '激进'];

function calculateNodeScores(action, riskLevel, tag) {
    const baseReward = 10;
    const baseCost = 10;
    
    let rewardMultiplier = 1;
    let costMultiplier = 1;
    let moneyCost = baseCost;
    let timeCost = baseCost;
    let energyCost = baseCost;
    
    if (tag === '激进') {
        rewardMultiplier = 1.8;
        costMultiplier = 1.5;
    } else if (tag === '收益') {
        rewardMultiplier = 1.4;
        costMultiplier = 1.2;
    } else {
        rewardMultiplier = 1.0;
        costMultiplier = 0.8;
    }
    
    if (riskLevel === '高') {
        rewardMultiplier *= 1.5;
        moneyCost = Math.round(moneyCost * 1.8);
        energyCost = Math.round(energyCost * 1.6);
    } else if (riskLevel === '中') {
        rewardMultiplier *= 1.2;
        moneyCost = Math.round(moneyCost * 1.3);
        timeCost = Math.round(timeCost * 1.2);
    } else {
        moneyCost = Math.round(moneyCost * 0.7);
        timeCost = Math.round(timeCost * 0.6);
        energyCost = Math.round(energyCost * 0.7);
    }
    
    if (action.includes('投资') || action.includes('并购') || action.includes('扩张')) {
        moneyCost = Math.round(moneyCost * 2);
    }
    if (action.includes('研发') || action.includes('创新') || action.includes('技术')) {
        timeCost = Math.round(timeCost * 1.8);
        energyCost = Math.round(energyCost * 1.5);
    }
    if (action.includes('优化') || action.includes('精简') || action.includes('效率')) {
        timeCost = Math.round(timeCost * 0.6);
        energyCost = Math.round(energyCost * 0.8);
    }
    
    return {
        reward_score: Math.round(baseReward * rewardMultiplier),
        cost_money: Math.max(1, moneyCost),
        cost_time: Math.max(1, timeCost),
        cost_energy: Math.max(1, energyCost)
    };
}

function distributeProbabilities(nodes) {
    if (!nodes || nodes.length === 0) return [];
    
    const count = nodes.length;
    let probabilities = [];
    
    const highRiskNodes = nodes.filter(n => n.risk_level === '高');
    const mediumRiskNodes = nodes.filter(n => n.risk_level === '中');
    const lowRiskNodes = nodes.filter(n => n.risk_level === '低');
    
    const baseProb = 1 / count;
    let totalAllocated = 0;
    
    const resultNodes = nodes.map((node, index) => {
        let prob = baseProb;
        
        if (node.tag === '激进') {
            prob *= 0.7;
        } else if (node.tag === '稳定') {
            prob *= 1.3;
        }
        
        if (node.risk_level === '高') {
            prob *= 0.6;
        } else if (node.risk_level === '低') {
            prob *= 1.4;
        }
        
        totalAllocated += prob;
        
        return { ...node, _tempProb: prob };
    });
    
    const normalizedNodes = resultNodes.map(node => ({
        ...node,
        probability: Math.round((node._tempProb / totalAllocated) * 1000) / 1000
    }));
    
    let sum = normalizedNodes.reduce((acc, n) => acc + n.probability, 0);
    if (Math.abs(sum - 1) > 0.001) {
        const diff = 1 - sum;
        normalizedNodes[0].probability = Math.round((normalizedNodes[0].probability + diff) * 1000) / 1000;
    }
    
    return normalizedNodes;
}

function getAllEvents() {
    return new Promise((resolve, reject) => {
        db.all('SELECT * FROM events', (err, events) => {
            if (err) {
                reject(err);
                return;
            }
            resolve(events);
        });
    });
}

async function triggerRandomEvent(level, resources, eventsCache) {
    const events = eventsCache || await getAllEvents();
    
    for (const event of events) {
        if (Math.random() < event.trigger_probability) {
            const effect = applyEventEffect(event, resources);
            return {
                event,
                effect,
                affected_resources: effect.resources
            };
        }
    }
    
    return null;
}

function applyEventEffect(event, resources) {
    const newResources = { ...resources };
    const details = [];
    
    switch (event.effect_type) {
        case 'resource':
            if (event.effect_target === 'money') {
                newResources.money = Math.max(0, newResources.money + event.effect_value);
                details.push(`金钱 ${event.effect_value > 0 ? '+' : ''}${event.effect_value}`);
            } else if (event.effect_target === 'time') {
                newResources.time = Math.max(0, newResources.time + event.effect_value);
                details.push(`时间 ${event.effect_value > 0 ? '+' : ''}${event.effect_value}`);
            } else if (event.effect_target === 'energy') {
                newResources.energy = Math.max(0, newResources.energy + event.effect_value);
                details.push(`精力 ${event.effect_value > 0 ? '+' : ''}${event.effect_value}`);
            }
            break;
            
        case 'reward':
            details.push(`收益 ${event.effect_value > 0 ? '+' : ''}${event.effect_value}`);
            break;
            
        case 'probability':
            details.push(`概率影响 ${event.effect_value}`);
            break;
            
        case 'multi':
            if (event.effect_target === 'all_resources') {
                newResources.money = Math.max(0, newResources.money + event.effect_value);
                newResources.time = Math.max(0, newResources.time + event.effect_value);
                newResources.energy = Math.max(0, newResources.energy + event.effect_value);
                details.push(`所有资源 +${event.effect_value}`);
            }
            break;
    }
    
    return {
        resources: newResources,
        details,
        event_type: event.event_type
    };
}

function checkResourceAvailability(resources, nodeCosts) {
    return {
        money: resources.money >= nodeCosts.cost_money,
        time: resources.time >= nodeCosts.cost_time,
        energy: resources.energy >= nodeCosts.cost_energy,
        canSelect: resources.money >= nodeCosts.cost_money &&
                   resources.time >= nodeCosts.cost_time &&
                   resources.energy >= nodeCosts.cost_energy
    };
}

function deductResources(resources, nodeCosts) {
    return {
        money: resources.money - nodeCosts.cost_money,
        time: resources.time - nodeCosts.cost_time,
        energy: resources.energy - nodeCosts.cost_energy
    };
}

function calculateFinalScore(pathData) {
    const {
        total_reward,
        total_cost_money,
        total_cost_time,
        total_cost_energy,
        remaining_money,
        remaining_time,
        remaining_energy,
        riskDistribution
    } = pathData;
    
    const resourceScore = (remaining_money + remaining_time + remaining_energy) / 3;
    const costScore = (total_cost_money + total_cost_time + total_cost_energy) / 3;
    const efficiencyScore = costScore > 0 ? (total_reward / costScore) * 50 : 0;
    
    let riskPenalty = 0;
    if (riskDistribution) {
        riskPenalty = (riskDistribution['高'] || 0) * 15 + (riskDistribution['中'] || 0) * 5;
    }
    
    const finalScore = Math.round(
        total_reward * 2 +
        resourceScore * 1.5 +
        efficiencyScore -
        riskPenalty
    );
    
    let finalRating = '平衡';
    if (finalScore >= 150) {
        finalRating = '成功';
    } else if (finalScore >= 80) {
        finalRating = '平衡';
    } else {
        finalRating = '失败';
    }
    
    return {
        final_score: Math.max(0, finalScore),
        final_rating: finalRating
    };
}

const scenarioTypes = {
    business: {
        name: '企业战略',
        keywords: ['企业', '公司', '战略', '业务', '市场', '产品', '销售', '利润', '营收', '扩张', '并购'],
        actionTemplates: [
            '加大产品研发投入，提升核心竞争力',
            '拓展新市场区域，寻求增长机会',
            '优化供应链管理，降低运营成本',
            '收购竞争对手，扩大市场份额',
            '推出创新产品系列，满足客户需求',
            '加强品牌建设，提升市场认知度',
            '精简组织架构，提高运营效率',
            '拓展线上渠道，数字化转型',
            '与关键供应商建立战略合作',
            '进入高端市场，提升利润空间'
        ],
        resultTemplates: [
            '产品研发取得突破，获得关键技术专利',
            '新市场拓展顺利，获得首批重要客户',
            '供应链优化效果显著，成本下降15%',
            '并购整合完成，协同效应开始显现',
            '新产品市场反响热烈，销售额超预期',
            '品牌认知度提升，客户复购率增加',
            '组织效率提高，决策流程更加顺畅',
            '线上渠道业绩亮眼，用户增长迅速',
            '供应商合作深化，原材料供应稳定',
            '高端市场突破，利润率显著提升'
        ]
    },
    investment: {
        name: '投资决策',
        keywords: ['投资', '股票', '基金', '债券', '理财', '资产', '配置', '风险', '收益', '回报', '组合'],
        actionTemplates: [
            '增加权益类资产配置比例',
            '投资高成长行业主题基金',
            '配置优质蓝筹股获取稳定分红',
            '购买国债增强资产安全性',
            '构建多元化投资组合分散风险',
            '加仓被低估的价值股',
            '配置海外资产进行全球配置',
            '投资新兴市场寻求高回报',
            '增加另类投资配置',
            '调整资产久期应对利率变化'
        ],
        resultTemplates: [
            '权益类资产表现强劲，组合收益提升',
            '主题基金涨幅显著，超出市场预期',
            '蓝筹股分红稳定，提供持续现金流',
            '国债配置有效对冲市场波动',
            '多元化配置降低组合波动率',
            '价值股估值修复，获得超额收益',
            '海外配置对冲单一市场风险',
            '新兴市场复苏，投资回报亮眼',
            '另类投资与传统资产相关性低',
            '久期调整有效应对利率环境变化'
        ]
    },
    project: {
        name: '项目管理',
        keywords: ['项目', '进度', '成本', '质量', '风险', '团队', '交付', '里程碑', '需求', '范围'],
        actionTemplates: [
            '优化项目进度计划，压缩关键路径',
            '增加项目资源投入，加速开发进度',
            '加强质量管控，建立严格的测试流程',
            '识别并管理关键项目风险',
            '优化团队协作流程，提升沟通效率',
            '细化需求分析，减少后期变更',
            '分阶段交付，提前获取用户反馈',
            '建立项目激励机制，提升团队士气',
            '加强与利益相关者的沟通协调',
            '引入敏捷开发方法，快速响应变化'
        ],
        resultTemplates: [
            '进度优化有效，项目有望提前交付',
            '资源投入见效，开发进度明显加快',
            '质量管控到位，缺陷率显著下降',
            '风险管控有效，未发生重大风险事件',
            '团队协作效率提升，沟通成本降低',
            '需求分析充分，后期变更大幅减少',
            '分阶段交付顺利，用户反馈积极',
            '激励机制见效，团队士气高涨',
            '利益相关者沟通顺畅，支持力度增强',
            '敏捷开发适应变化，客户满意度提升'
        ]
    },
    marketing: {
        name: '市场营销',
        keywords: ['营销', '推广', '品牌', '广告', '流量', '转化', '用户', '客户', '渠道', '促销'],
        actionTemplates: [
            '加大数字广告投放，精准引流',
            '开展内容营销，建立品牌认知',
            '优化用户转化漏斗，提升转化率',
            '开展促销活动，刺激短期销售',
            '拓展社交媒体渠道，扩大影响力',
            '建立会员体系，提升用户粘性',
            '开展KOL合作，扩大品牌曝光',
            '优化SEO策略，获取自然流量',
            '开展邮件营销，触达存量用户',
            '举办线下活动，增强用户互动'
        ],
        resultTemplates: [
            '广告投放ROI提升，获客成本下降',
            '内容传播广泛，品牌搜索量上升',
            '转化漏斗优化，注册转化率提升',
            '促销活动效果显著，销量大幅增长',
            '社交媒体粉丝增长，互动率提升',
            '会员体系见效，用户复购率增加',
            'KOL合作出圈，品牌曝光量翻倍',
            'SEO优化见效，自然流量持续增长',
            '邮件营销打开率提升，激活沉睡用户',
            '线下活动参与热烈，品牌口碑提升'
        ]
    },
    general: {
        name: '通用决策',
        keywords: [],
        actionTemplates: [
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
        ],
        resultTemplates: [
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
        ]
    }
};

function detectScenarioType(scenarioInfo) {
    const text = `${scenarioInfo.title || ''} ${scenarioInfo.description || ''} ${scenarioInfo.initial_state || ''}`.toLowerCase();
    
    for (const [typeKey, typeInfo] of Object.entries(scenarioTypes)) {
        if (typeKey === 'general') continue;
        
        for (const keyword of typeInfo.keywords) {
            if (text.includes(keyword.toLowerCase())) {
                return typeKey;
            }
        }
    }
    
    return 'general';
}

function getActionTemplates(type, parentAction, parentResult) {
    const baseTemplates = scenarioTypes[type].actionTemplates;
    const resultTemplates = scenarioTypes[type].resultTemplates;
    
    if (!parentAction || !parentResult) {
        return baseTemplates;
    }
    
    const derivedActions = [];
    
    if (parentAction.includes('研发') || parentAction.includes('产品') || parentAction.includes('创新')) {
        derivedActions.push('将研发成果商业化，推向市场');
        derivedActions.push('扩大生产规模，满足市场需求');
        derivedActions.push('申请专利保护，建立技术壁垒');
    }
    
    if (parentAction.includes('市场') || parentAction.includes('拓展') || parentAction.includes('销售')) {
        derivedActions.push('根据市场反馈调整策略');
        derivedActions.push('加大市场投入，扩大战果');
        derivedActions.push('优化销售流程，提升转化效率');
    }
    
    if (parentAction.includes('成本') || parentAction.includes('优化') || parentAction.includes('效率')) {
        derivedActions.push('将优化经验推广到其他部门');
        derivedActions.push('进一步挖掘成本节约空间');
        derivedActions.push('建立持续优化机制');
    }
    
    if (parentResult.includes('超出预期') || parentResult.includes('超预期') || parentResult.includes('超额')) {
        derivedActions.push('乘胜追击，加大投入');
        derivedActions.push('总结成功经验，复制到其他领域');
        derivedActions.push('设定更高目标，挑战自我');
    }
    
    if (parentResult.includes('阻力') || parentResult.includes('挑战') || parentResult.includes('困难')) {
        derivedActions.push('调整策略，重新评估方案');
        derivedActions.push('寻找替代方案，规避风险');
        derivedActions.push('收缩战线，保存实力');
    }
    
    if (derivedActions.length > 0) {
        const shuffled = [...baseTemplates].sort(() => Math.random() - 0.5);
        return [...derivedActions, ...shuffled].slice(0, baseTemplates.length);
    }
    
    return baseTemplates;
}

function getResultTemplates(type, action) {
    const baseTemplates = scenarioTypes[type].resultTemplates;
    
    if (!action) {
        return baseTemplates;
    }
    
    const actionSpecificResults = {
        '研发': [
            '研发取得重大突破，获得关键技术',
            '研发进度超出预期，提前完成',
            '研发遇到技术瓶颈，需要更多资源',
            '研发成果超出预期，市场前景广阔'
        ],
        '市场': [
            '市场反应热烈，销量远超预期',
            '市场竞争激烈，需要调整策略',
            '新市场拓展顺利，获得重要客户',
            '市场培育期较长，需要持续投入'
        ],
        '成本': [
            '成本控制效果显著，超出目标',
            '成本下降空间有限，达到瓶颈',
            '成本优化带来质量隐忧，需要平衡',
            '成本节约转化为竞争优势'
        ],
        '扩张': [
            '扩张进展顺利，市场份额提升',
            '扩张过快导致管理跟不上',
            '扩张遇到阻力，竞争对手反击',
            '新业务整合成功，协同效应显现'
        ],
        '创新': [
            '创新获得市场认可，引领行业趋势',
            '创新过于超前，市场教育成本高',
            '创新被竞争对手快速模仿',
            '创新形成差异化竞争优势'
        ],
        '投资': [
            '投资回报超预期，资产增值明显',
            '市场波动导致投资组合调整',
            '投资标的表现分化，需要调仓',
            '长期投资价值逐步显现'
        ]
    };
    
    for (const [key, results] of Object.entries(actionSpecificResults)) {
        if (action.includes(key)) {
            const shuffled = [...baseTemplates].sort(() => Math.random() - 0.5);
            return [...results, ...shuffled].slice(0, baseTemplates.length);
        }
    }
    
    return baseTemplates;
}

function getRiskLevelByAction(action) {
    const highRiskKeywords = ['扩张', '激进', '创新', '并购', '新兴', '高成长', '激进'];
    const mediumRiskKeywords = ['优化', '调整', '拓展', '投资', '研发'];
    const lowRiskKeywords = ['稳定', '保守', '维持', '优化', '精简', '收缩'];
    
    for (const keyword of highRiskKeywords) {
        if (action.includes(keyword)) {
            return '高';
        }
    }
    
    for (const keyword of mediumRiskKeywords) {
        if (action.includes(keyword)) {
            return '中';
        }
    }
    
    for (const keyword of lowRiskKeywords) {
        if (action.includes(keyword)) {
            return '低';
        }
    }
    
    return riskLevels[Math.floor(Math.random() * riskLevels.length)];
}

function getTagByAction(action, riskLevel) {
    if (riskLevel === '高') {
        return '激进';
    }
    
    const profitKeywords = ['扩张', '投资', '创新', '研发', '市场', '增长'];
    const stableKeywords = ['优化', '稳定', '维持', '精简', '成本'];
    
    for (const keyword of profitKeywords) {
        if (action.includes(keyword)) {
            return '收益';
        }
    }
    
    for (const keyword of stableKeywords) {
        if (action.includes(keyword)) {
            return '稳定';
        }
    }
    
    return tags[Math.floor(Math.random() * tags.length)];
}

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

let scenarioInfoCache = new Map();
let scenarioTypeCache = new Map();

async function getScenarioInfo(scenarioId) {
    if (scenarioInfoCache.has(scenarioId)) {
        return scenarioInfoCache.get(scenarioId);
    }
    
    return new Promise((resolve, reject) => {
        db.get('SELECT * FROM scenarios WHERE id = ?', [scenarioId], (err, row) => {
            if (err) {
                reject(err);
                return;
            }
            scenarioInfoCache.set(scenarioId, row);
            resolve(row);
        });
    });
}

async function getParentNode(nodeId) {
    return new Promise((resolve, reject) => {
        db.get('SELECT * FROM nodes WHERE id = ?', [nodeId], (err, row) => {
            if (err) {
                reject(err);
                return;
            }
            resolve(row);
        });
    });
}

async function generateNodesAsync(scenarioId, parentId, level, maxDepth) {
    if (level > maxDepth) {
        return;
    }

    const childCount = getRandomInt(2, 4);
    const scenarioInfo = await getScenarioInfo(scenarioId);
    const scenarioType = scenarioTypeCache.get(scenarioId) || detectScenarioType(scenarioInfo);
    scenarioTypeCache.set(scenarioId, scenarioType);
    
    const parentNode = parentId ? await getParentNode(parentId) : null;
    
    const actionTemplates = getActionTemplates(
        scenarioType, 
        parentNode?.action, 
        parentNode?.result
    );
    
    const usedActions = new Set();
    const generatedNodes = [];
    
    for (let i = 0; i < childCount; i++) {
        let action = getRandomItem(actionTemplates);
        while (usedActions.has(action) && usedActions.size < actionTemplates.length) {
            action = getRandomItem(actionTemplates);
        }
        usedActions.add(action);
        
        const resultTemplates = getResultTemplates(scenarioType, action);
        const result = getRandomItem(resultTemplates);
        const riskLevel = getRiskLevelByAction(action);
        const tag = getTagByAction(action, riskLevel);
        
        const scores = calculateNodeScores(action, riskLevel, tag);

        const nodeData = {
            scenario_id: scenarioId,
            parent_id: parentId,
            level: level,
            action: action,
            result: result,
            risk_level: riskLevel,
            tag: tag,
            reward_score: scores.reward_score,
            cost_money: scores.cost_money,
            cost_time: scores.cost_time,
            cost_energy: scores.cost_energy,
            probability: 0
        };

        const resultSql = await runSqlAsync(`
            INSERT INTO nodes (scenario_id, parent_id, level, action, result, risk_level, tag, reward_score, cost_money, cost_time, cost_energy)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [nodeData.scenario_id, nodeData.parent_id, nodeData.level, 
            nodeData.action, nodeData.result, nodeData.risk_level, nodeData.tag,
            nodeData.reward_score, nodeData.cost_money, nodeData.cost_time, nodeData.cost_energy]);
        
        const newNodeId = resultSql.lastID;
        generatedNodes.push({
            id: newNodeId,
            ...nodeData
        });
    }
    
    const nodesWithProbability = distributeProbabilities(generatedNodes);
    
    for (const node of nodesWithProbability) {
        await runSqlAsync(`
            UPDATE nodes SET probability = ? WHERE id = ?
        `, [node.probability, node.id]);
        
        await generateNodesAsync(scenarioId, node.id, level + 1, maxDepth);
    }
}

async function createSimulationTreeAsync(scenarioId, depth) {
    scenarioInfoCache.clear();
    scenarioTypeCache.clear();
    
    const scenarioInfo = await getScenarioInfo(scenarioId);
    const scenarioType = detectScenarioType(scenarioInfo);
    
    const rootAction = scenarioType === 'general' 
        ? '初始起点' 
        : `${scenarioTypes[scenarioType].name}推演开始`;
    
    const rootResultText = scenarioType === 'general'
        ? '推演开始，选择方向'
        : `基于场景信息，${scenarioTypes[scenarioType].name}推演已准备就绪`;

    const rootResult = await runSqlAsync(`
        INSERT INTO nodes (scenario_id, parent_id, level, action, result, risk_level, tag, is_root, probability, reward_score, cost_money, cost_time, cost_energy)
        VALUES (?, NULL, 0, ?, ?, '低', '稳定', 1, 1.0, 0, 0, 0, 0)
    `, [scenarioId, rootAction, rootResultText]);
    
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
    getPathNodes,
    detectScenarioType,
    scenarioTypes,
    calculateNodeScores,
    distributeProbabilities,
    getAllEvents,
    triggerRandomEvent,
    checkResourceAvailability,
    deductResources,
    calculateFinalScore,
    applyEventEffect
};
