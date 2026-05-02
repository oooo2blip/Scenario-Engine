const db = require('./database');

const STRATEGY_TYPES = {
    AGGRESSIVE: '激进型',
    MODERATE: '稳健型',
    CONSERVATIVE: '保守型'
};

const OUTCOME_TYPES = {
    SUCCESS_EXPANSION: { type: 'success_expansion', name: '成功扩张', desc: '成功实现业务扩张，达到战略目标' },
    STABLE_SURVIVAL: { type: 'stable_survival', name: '稳定生存', desc: '保持稳定运营，在竞争中生存下来' },
    RESOURCE_CRASH: { type: 'resource_crash', name: '资源崩溃', desc: '资源耗尽，无法继续运营' },
    HIGH_RISK_FAILURE: { type: 'high_risk_failure', name: '高风险失败', desc: '高风险策略失败，导致严重损失' },
    EARLY_EXIT: { type: 'early_exit', name: '提前退出', desc: '在达到最大回合前主动或被动退出' },
    TIMEOUT: { type: 'timeout', name: '回合结束', desc: '达到最大回合，游戏自然结束' }
};

const STAGE_NAMES = {
    1: '起步阶段',
    2: '发展阶段',
    3: '扩张阶段',
    4: '成熟阶段',
    5: '巅峰阶段'
};

const WEALTH_LEVELS = {
    1: { name: '极度紧张', min: 0, max: 20 },
    2: { name: '较为紧张', min: 21, max: 40 },
    3: { name: '基本稳定', min: 41, max: 60 },
    4: { name: '较为充裕', min: 61, max: 80 },
    5: { name: '非常充裕', min: 81, max: 999 }
};

const STRESS_LEVELS = {
    1: { name: '极度高压', min: 0, max: 20 },
    2: { name: '较高压力', min: 21, max: 40 },
    3: { name: '正常水平', min: 41, max: 60 },
    4: { name: '较低压力', min: 61, max: 80 },
    5: { name: '轻松自如', min: 81, max: 999 }
};

function initGameState(scenario) {
    return {
        current_turn: 0,
        max_turn: scenario.max_turn || 15,
        resources: {
            money: scenario.initial_money || 100,
            time: scenario.initial_time || 100,
            energy: scenario.initial_energy || 100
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
}

function calculateWealthLevel(resources) {
    const avgResource = (resources.money + resources.time + resources.energy) / 3;
    for (let level = 5; level >= 1; level--) {
        const levelInfo = WEALTH_LEVELS[level];
        if (avgResource >= levelInfo.min) {
            return level;
        }
    }
    return 1;
}

function calculateStressLevel(selectedNodes, resources) {
    let stressScore = 50;
    const highRiskCount = selectedNodes.filter(n => n.risk_level === '高').length;
    stressScore -= highRiskCount * 8;
    
    const aggressiveCount = selectedNodes.filter(n => n.tag === '激进').length;
    stressScore -= aggressiveCount * 5;
    
    if (resources.money < 30) stressScore -= 10;
    if (resources.time < 30) stressScore -= 10;
    if (resources.energy < 30) stressScore -= 10;
    
    stressScore = Math.max(1, Math.min(100, stressScore));
    
    for (let level = 5; level >= 1; level--) {
        const levelInfo = STRESS_LEVELS[level];
        if (stressScore >= levelInfo.min) {
            return level;
        }
    }
    return 1;
}

function calculateStage(current_turn, max_turn) {
    const progress = current_turn / max_turn;
    if (progress < 0.2) return 1;
    if (progress < 0.4) return 2;
    if (progress < 0.6) return 3;
    if (progress < 0.8) return 4;
    return 5;
}

function updateGlobalState(gameState, selectedNodes) {
    gameState.global_state.wealth_level = calculateWealthLevel(gameState.resources);
    gameState.global_state.stress_level = calculateStressLevel(selectedNodes, gameState.resources);
    gameState.global_state.stage = calculateStage(gameState.current_turn, gameState.max_turn);
}

function calculateStrategyProfile(gameState, selectedNode) {
    if (!selectedNode || selectedNode.is_root) {
        return gameState.strategy_profile;
    }
    
    const profile = { ...gameState.strategy_profile };
    let strategyType = '平衡';
    
    if (selectedNode.risk_level === '高' || selectedNode.tag === '激进') {
        profile.aggressive_count++;
        strategyType = STRATEGY_TYPES.AGGRESSIVE;
    } else if (selectedNode.risk_level === '低' || selectedNode.tag === '稳定') {
        profile.conservative_count++;
        strategyType = STRATEGY_TYPES.CONSERVATIVE;
    } else {
        profile.moderate_count++;
        strategyType = STRATEGY_TYPES.MODERATE;
    }
    
    profile.history = [...(profile.history || []), {
        turn: gameState.current_turn,
        node_id: selectedNode.id,
        action: selectedNode.action,
        risk_level: selectedNode.risk_level,
        tag: selectedNode.tag,
        strategy_type: strategyType
    }];
    
    const total = profile.aggressive_count + profile.moderate_count + profile.conservative_count;
    if (total > 0) {
        const aggressiveRatio = profile.aggressive_count / total;
        const conservativeRatio = profile.conservative_count / total;
        
        if (aggressiveRatio > 0.5) {
            profile.type = STRATEGY_TYPES.AGGRESSIVE;
            profile.score = Math.round(aggressiveRatio * 100);
        } else if (conservativeRatio > 0.5) {
            profile.type = STRATEGY_TYPES.CONSERVATIVE;
            profile.score = Math.round(conservativeRatio * 100);
        } else {
            profile.type = STRATEGY_TYPES.MODERATE;
            profile.score = Math.round((profile.moderate_count / total) * 100);
        }
    }
    
    return profile;
}

function checkUnlockConditions(node, gameState) {
    if (!node.unlock_conditions) {
        return { unlocked: true, conditions: [] };
    }
    
    let conditions;
    try {
        conditions = JSON.parse(node.unlock_conditions);
    } catch (e) {
        return { unlocked: true, conditions: [] };
    }
    
    const results = [];
    let allUnlocked = true;
    
    if (conditions.min_wealth_level !== undefined) {
        const met = gameState.global_state.wealth_level >= conditions.min_wealth_level;
        results.push({
            type: 'wealth_level',
            required: conditions.min_wealth_level,
            current: gameState.global_state.wealth_level,
            met
        });
        if (!met) allUnlocked = false;
    }
    
    if (conditions.min_stage !== undefined) {
        const met = gameState.global_state.stage >= conditions.min_stage;
        results.push({
            type: 'stage',
            required: conditions.min_stage,
            current: gameState.global_state.stage,
            met
        });
        if (!met) allUnlocked = false;
    }
    
    if (conditions.min_money !== undefined) {
        const met = gameState.resources.money >= conditions.min_money;
        results.push({
            type: 'money',
            required: conditions.min_money,
            current: gameState.resources.money,
            met
        });
        if (!met) allUnlocked = false;
    }
    
    if (conditions.min_time !== undefined) {
        const met = gameState.resources.time >= conditions.min_time;
        results.push({
            type: 'time',
            required: conditions.min_time,
            current: gameState.resources.time,
            met
        });
        if (!met) allUnlocked = false;
    }
    
    if (conditions.min_energy !== undefined) {
        const met = gameState.resources.energy >= conditions.min_energy;
        results.push({
            type: 'energy',
            required: conditions.min_energy,
            current: gameState.resources.energy,
            met
        });
        if (!met) allUnlocked = false;
    }
    
    if (conditions.min_turn !== undefined) {
        const met = gameState.current_turn >= conditions.min_turn;
        results.push({
            type: 'turn',
            required: conditions.min_turn,
            current: gameState.current_turn,
            met
        });
        if (!met) allUnlocked = false;
    }
    
    return {
        unlocked: allUnlocked,
        conditions: results
    };
}

function adjustProbabilityByState(baseProbability, node, gameState) {
    let adjustedProbability = baseProbability;
    
    if (node.risk_level === '高') {
        if (gameState.global_state.stress_level >= 4) {
            adjustedProbability *= 1.2;
        } else if (gameState.global_state.stress_level <= 2) {
            adjustedProbability *= 0.8;
        }
    }
    
    if (node.tag === '激进' && gameState.global_state.wealth_level >= 4) {
        adjustedProbability *= 1.15;
    }
    
    if (node.tag === '稳定' && gameState.global_state.wealth_level <= 2) {
        adjustedProbability *= 1.2;
    }
    
    return Math.max(0, Math.min(1, adjustedProbability));
}

function calculateOutcome(gameState) {
    const { resources, global_state, strategy_profile, current_turn, max_turn, selected_nodes } = gameState;
    
    const totalResources = resources.money + resources.time + resources.energy;
    const avgResource = totalResources / 3;
    
    if (avgResource <= 0) {
        return {
            ...OUTCOME_TYPES.RESOURCE_CRASH,
            score: Math.max(0, current_turn * 5)
        };
    }
    
    if (strategy_profile.type === STRATEGY_TYPES.AGGRESSIVE && avgResource < 30) {
        return {
            ...OUTCOME_TYPES.HIGH_RISK_FAILURE,
            score: Math.max(0, current_turn * 8 + Math.round(avgResource))
        };
    }
    
    if (current_turn >= max_turn) {
        if (global_state.stage >= 4 && avgResource >= 60) {
            return {
                ...OUTCOME_TYPES.SUCCESS_EXPANSION,
                score: Math.round(avgResource * 2 + current_turn * 10)
            };
        } else {
            return {
                ...OUTCOME_TYPES.TIMEOUT,
                score: Math.round(avgResource * 1.5 + current_turn * 5)
            };
        }
    }
    
    if (global_state.stage >= 4 && avgResource >= 70) {
        return {
            ...OUTCOME_TYPES.SUCCESS_EXPANSION,
            score: Math.round(avgResource * 2 + current_turn * 10)
        };
    }
    
    if (global_state.stage >= 2 && avgResource >= 40) {
        return {
            ...OUTCOME_TYPES.STABLE_SURVIVAL,
            score: Math.round(avgResource * 1.5 + current_turn * 8)
        };
    }
    
    return {
        ...OUTCOME_TYPES.EARLY_EXIT,
        score: Math.round(avgResource + current_turn * 5)
    };
}

function checkGameEnd(gameState) {
    const { resources, current_turn, max_turn } = gameState;
    
    if (resources.money <= 0 || resources.time <= 0 || resources.energy <= 0) {
        return {
            ended: true,
            reason: 'resource_depleted',
            message: '资源耗尽，游戏结束'
        };
    }
    
    if (current_turn >= max_turn) {
        return {
            ended: true,
            reason: 'turn_limit',
            message: '达到最大回合数，游戏结束'
        };
    }
    
    return {
        ended: false
    };
}

function advanceTurn(gameState, selectedNode, allNodes) {
    if (gameState.is_completed) {
        return {
            success: false,
            message: '游戏已结束'
        };
    }
    
    const lastNodeId = gameState.selected_nodes.length > 0 
        ? gameState.selected_nodes[gameState.selected_nodes.length - 1].id 
        : null;
    
    if (lastNodeId === null) {
        if (!selectedNode.is_root && selectedNode.level !== 0) {
            return {
                success: false,
                message: '首次选择必须是根节点'
            };
        }
    } else {
        const lastNode = allNodes.find(n => n.id === lastNodeId);
        if (!lastNode || !lastNode.children?.some(c => c.id === selectedNode.id)) {
            return {
                success: false,
                message: '选择的节点不是上一节点的子节点'
            };
        }
    }
    
    const unlockResult = checkUnlockConditions(selectedNode, gameState);
    if (!unlockResult.unlocked) {
        return {
            success: false,
            message: '节点未解锁',
            unlock_conditions: unlockResult.conditions
        };
    }
    
    if (!selectedNode.is_root) {
        if (gameState.resources.money < (selectedNode.cost_money || 0) ||
            gameState.resources.time < (selectedNode.cost_time || 0) ||
            gameState.resources.energy < (selectedNode.cost_energy || 0)) {
            return {
                success: false,
                message: '资源不足'
            };
        }
    }
    
    const snapshot = createStateSnapshot(gameState, selectedNode);
    gameState.history_stack.push(snapshot);
    
    if (!selectedNode.is_root) {
        gameState.resources.money -= (selectedNode.cost_money || 0);
        gameState.resources.time -= (selectedNode.cost_time || 0);
        gameState.resources.energy -= (selectedNode.cost_energy || 0);
    }
    
    gameState.current_turn++;
    
    const nodeCopy = { ...selectedNode };
    delete nodeCopy.children;
    gameState.selected_nodes.push(nodeCopy);
    
    gameState.strategy_profile = calculateStrategyProfile(gameState, selectedNode);
    
    updateGlobalState(gameState, gameState.selected_nodes);
    
    const endCheck = checkGameEnd(gameState);
    if (endCheck.ended) {
        gameState.is_completed = true;
        gameState.outcome = calculateOutcome(gameState);
        
        return {
            success: true,
            game_ended: true,
            end_reason: endCheck.reason,
            end_message: endCheck.message,
            outcome: gameState.outcome,
            game_state: { ...gameState }
        };
    }
    
    return {
        success: true,
        game_ended: false,
        game_state: { ...gameState }
    };
}

function createStateSnapshot(gameState, selectedNode) {
    return {
        turn: gameState.current_turn,
        resources: JSON.parse(JSON.stringify(gameState.resources)),
        global_state: JSON.parse(JSON.stringify(gameState.global_state)),
        strategy_profile: JSON.parse(JSON.stringify(gameState.strategy_profile)),
        selected_nodes_count: gameState.selected_nodes.length,
        events_triggered_count: gameState.events_triggered.length,
        selected_node: selectedNode ? {
            id: selectedNode.id,
            action: selectedNode.action,
            risk_level: selectedNode.risk_level,
            tag: selectedNode.tag,
            cost_money: selectedNode.cost_money,
            cost_time: selectedNode.cost_time,
            cost_energy: selectedNode.cost_energy
        } : null
    };
}

function canUndo(gameState) {
    if (gameState.is_completed) {
        return {
            can_undo: false,
            reason: '游戏已结束，无法撤销'
        };
    }
    
    if (!gameState.history_stack || gameState.history_stack.length === 0) {
        return {
            can_undo: false,
            reason: '没有可撤销的操作'
        };
    }
    
    if (gameState.current_turn === 0) {
        return {
            can_undo: false,
            reason: '游戏尚未开始任何操作'
        };
    }
    
    return {
        can_undo: true,
        reason: null,
        previous_state: gameState.history_stack[gameState.history_stack.length - 1]
    };
}

function undoTurn(gameState, allNodes) {
    const undoCheck = canUndo(gameState);
    if (!undoCheck.can_undo) {
        return {
            success: false,
            message: undoCheck.reason
        };
    }
    
    const snapshot = gameState.history_stack.pop();
    
    gameState.current_turn = snapshot.turn;
    gameState.resources = JSON.parse(JSON.stringify(snapshot.resources));
    gameState.global_state = JSON.parse(JSON.stringify(snapshot.global_state));
    gameState.strategy_profile = JSON.parse(JSON.stringify(snapshot.strategy_profile));
    
    gameState.selected_nodes = gameState.selected_nodes.slice(0, snapshot.selected_nodes_count);
    gameState.events_triggered = gameState.events_triggered.slice(0, snapshot.events_triggered_count);
    
    gameState.is_completed = false;
    gameState.outcome = null;
    
    return {
        success: true,
        game_state: { ...gameState },
        undone_node: snapshot.selected_node,
        previous_turn: snapshot.turn
    };
}

async function saveGameSession(gameState, scenarioId) {
    const sessionData = {
        scenario_id: scenarioId,
        current_turn: gameState.current_turn,
        max_turn: gameState.max_turn,
        node_ids: JSON.stringify(gameState.selected_nodes.map(n => n.id)),
        resources: JSON.stringify(gameState.resources),
        global_state: JSON.stringify(gameState.global_state),
        strategy_profile: JSON.stringify(gameState.strategy_profile),
        events_triggered: JSON.stringify(gameState.events_triggered),
        history_stack: JSON.stringify(gameState.history_stack),
        is_completed: gameState.is_completed ? 1 : 0,
        outcome_type: gameState.outcome?.type || null,
        outcome_name: gameState.outcome?.name || null
    };
    
    return new Promise((resolve, reject) => {
        db.run(`
            INSERT INTO game_sessions (
                scenario_id, current_turn, max_turn, node_ids, resources,
                global_state, strategy_profile, events_triggered, history_stack,
                is_completed, outcome_type, outcome_name, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        `, [
            sessionData.scenario_id,
            sessionData.current_turn,
            sessionData.max_turn,
            sessionData.node_ids,
            sessionData.resources,
            sessionData.global_state,
            sessionData.strategy_profile,
            sessionData.events_triggered,
            sessionData.history_stack,
            sessionData.is_completed,
            sessionData.outcome_type,
            sessionData.outcome_name
        ], function(err) {
            if (err) {
                reject(err);
                return;
            }
            resolve({ session_id: this.lastID, ...sessionData });
        });
    });
}

async function loadGameSession(sessionId) {
    return new Promise((resolve, reject) => {
        db.get('SELECT * FROM game_sessions WHERE id = ?', [sessionId], (err, session) => {
            if (err) {
                reject(err);
                return;
            }
            
            if (!session) {
                resolve(null);
                return;
            }
            
            const gameState = {
                current_turn: session.current_turn,
                max_turn: session.max_turn,
                resources: JSON.parse(session.resources || '{}'),
                global_state: JSON.parse(session.global_state || '{}'),
                strategy_profile: JSON.parse(session.strategy_profile || '{}'),
                selected_nodes: JSON.parse(session.node_ids || '[]'),
                events_triggered: JSON.parse(session.events_triggered || '[]'),
                history_stack: JSON.parse(session.history_stack || '[]'),
                is_completed: session.is_completed === 1,
                outcome: session.outcome_type ? {
                    type: session.outcome_type,
                    name: session.outcome_name
                } : null
            };
            
            resolve({
                session_id: session.id,
                scenario_id: session.scenario_id,
                game_state: gameState,
                created_at: session.created_at,
                updated_at: session.updated_at
            });
        });
    });
}

async function getLatestSession(scenarioId) {
    return new Promise((resolve, reject) => {
        db.get(`
            SELECT * FROM game_sessions 
            WHERE scenario_id = ? AND is_completed = 0
            ORDER BY updated_at DESC 
            LIMIT 1
        `, [scenarioId], (err, session) => {
            if (err) {
                reject(err);
                return;
            }
            resolve(session);
        });
    });
}

async function updateGameSession(sessionId, gameState) {
    const sessionData = {
        current_turn: gameState.current_turn,
        max_turn: gameState.max_turn,
        node_ids: JSON.stringify(gameState.selected_nodes.map(n => n.id)),
        resources: JSON.stringify(gameState.resources),
        global_state: JSON.stringify(gameState.global_state),
        strategy_profile: JSON.stringify(gameState.strategy_profile),
        events_triggered: JSON.stringify(gameState.events_triggered),
        history_stack: JSON.stringify(gameState.history_stack),
        is_completed: gameState.is_completed ? 1 : 0,
        outcome_type: gameState.outcome?.type || null,
        outcome_name: gameState.outcome?.name || null
    };
    
    return new Promise((resolve, reject) => {
        db.run(`
            UPDATE game_sessions SET
                current_turn = ?, max_turn = ?, node_ids = ?, resources = ?,
                global_state = ?, strategy_profile = ?, events_triggered = ?, history_stack = ?,
                is_completed = ?, outcome_type = ?, outcome_name = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        `, [
            sessionData.current_turn,
            sessionData.max_turn,
            sessionData.node_ids,
            sessionData.resources,
            sessionData.global_state,
            sessionData.strategy_profile,
            sessionData.events_triggered,
            sessionData.history_stack,
            sessionData.is_completed,
            sessionData.outcome_type,
            sessionData.outcome_name,
            sessionId
        ], function(err) {
            if (err) {
                reject(err);
                return;
            }
            resolve({ success: this.changes > 0 });
        });
    });
}

async function deleteGameSession(sessionId) {
    return new Promise((resolve, reject) => {
        db.run(`
            DELETE FROM game_sessions WHERE id = ?
        `, [sessionId], function(err) {
            if (err) {
                reject(err);
                return;
            }
            resolve({ success: this.changes > 0 });
        });
    });
}

async function saveOutcome(pathId, scenarioId, gameState) {
    const outcome = gameState.outcome || calculateOutcome(gameState);
    
    const outcomeData = {
        scenario_id: scenarioId,
        path_id: pathId,
        outcome_type: outcome.type,
        outcome_name: outcome.name,
        outcome_description: outcome.desc,
        final_score: outcome.score,
        final_resources: JSON.stringify(gameState.resources),
        final_state: JSON.stringify(gameState.global_state),
        strategy_type: gameState.strategy_profile.type,
        turns_survived: gameState.current_turn
    };
    
    return new Promise((resolve, reject) => {
        db.run(`
            INSERT INTO outcomes (
                scenario_id, path_id, outcome_type, outcome_name, outcome_description,
                final_score, final_resources, final_state, strategy_type, turns_survived
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            outcomeData.scenario_id,
            outcomeData.path_id,
            outcomeData.outcome_type,
            outcomeData.outcome_name,
            outcomeData.outcome_description,
            outcomeData.final_score,
            outcomeData.final_resources,
            outcomeData.final_state,
            outcomeData.strategy_type,
            outcomeData.turns_survived
        ], function(err) {
            if (err) {
                reject(err);
                return;
            }
            resolve({ outcome_id: this.lastID, ...outcomeData });
        });
    });
}

async function updateLeaderboard(pathId, scenarioId, gameState) {
    const totalResources = gameState.resources.money + gameState.resources.time + gameState.resources.energy;
    const outcome = gameState.outcome || calculateOutcome(gameState);
    
    const leaderboardData = {
        scenario_id: scenarioId,
        path_id: pathId,
        final_score: outcome.score,
        turns_survived: gameState.current_turn,
        total_resources: totalResources,
        outcome_type: outcome.type,
        strategy_type: gameState.strategy_profile.type
    };
    
    return new Promise((resolve, reject) => {
        db.run(`
            INSERT INTO leaderboard (
                scenario_id, path_id, final_score, turns_survived,
                total_resources, outcome_type, strategy_type
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
        `, [
            leaderboardData.scenario_id,
            leaderboardData.path_id,
            leaderboardData.final_score,
            leaderboardData.turns_survived,
            leaderboardData.total_resources,
            leaderboardData.outcome_type,
            leaderboardData.strategy_type
        ], function(err) {
            if (err) {
                reject(err);
                return;
            }
            resolve({ leaderboard_id: this.lastID, ...leaderboardData });
        });
    });
}

async function getLeaderboard(scenarioId, sortBy = 'final_score', limit = 20) {
    const validSortFields = ['final_score', 'turns_survived', 'total_resources'];
    const sortField = validSortFields.includes(sortBy) ? sortBy : 'final_score';
    
    return new Promise((resolve, reject) => {
        db.all(`
            SELECT * FROM leaderboard 
            WHERE scenario_id = ?
            ORDER BY ${sortField} DESC
            LIMIT ?
        `, [scenarioId, limit], (err, rows) => {
            if (err) {
                reject(err);
                return;
            }
            resolve(rows.map((row, index) => ({
                ...row,
                rank: index + 1
            })));
        });
    });
}

function getStrategyAnalysis(strategyProfile) {
    const { type, score, aggressive_count, moderate_count, conservative_count, history } = strategyProfile;
    const total = aggressive_count + moderate_count + conservative_count;
    
    let description = '';
    let recommendations = [];
    
    if (type === STRATEGY_TYPES.AGGRESSIVE) {
        description = `您是一位激进型决策者，在已选择的${total}个节点中，有${aggressive_count}个选择倾向于高风险高收益。`;
        recommendations = [
            '当前策略具有较高的收益潜力，但风险也相对较大',
            '建议关注资源状况，避免因风险事件导致资源耗尽',
            '可以考虑在适当的时候选择一些稳健型选项来平衡风险'
        ];
    } else if (type === STRATEGY_TYPES.CONSERVATIVE) {
        description = `您是一位保守型决策者，在已选择的${total}个节点中，有${conservative_count}个选择倾向于低风险稳定收益。`;
        recommendations = [
            '当前策略风险较低，资源消耗相对稳定',
            '如果希望获得更高收益，可以考虑适当尝试一些中等风险的选项',
            '保守策略在资源紧张时是非常明智的选择'
        ];
    } else {
        description = `您是一位稳健型决策者，在已选择的${total}个节点中，策略选择相对均衡。`;
        recommendations = [
            '平衡的策略风格有助于应对各种情况',
            '可以根据当前资源和状态适当调整策略偏向',
            '这种策略风格通常能获得稳定但不错的收益'
        ];
    }
    
    return {
        type,
        score,
        counts: {
            aggressive: aggressive_count,
            moderate: moderate_count,
            conservative: conservative_count
        },
        description,
        recommendations,
        recent_history: history?.slice(-5) || []
    };
}

function getStateDisplay(globalState) {
    return {
        wealth_level: {
            value: globalState.wealth_level,
            name: WEALTH_LEVELS[globalState.wealth_level]?.name || '未知',
            description: `财富水平反映整体资源充裕程度`
        },
        stress_level: {
            value: globalState.stress_level,
            name: STRESS_LEVELS[globalState.stress_level]?.name || '未知',
            description: `压力水平受风险选择和资源状况影响`
        },
        stage: {
            value: globalState.stage,
            name: STAGE_NAMES[globalState.stage] || '未知',
            description: `发展阶段随回合推进自动提升`
        }
    };
}

module.exports = {
    STRATEGY_TYPES,
    OUTCOME_TYPES,
    STAGE_NAMES,
    WEALTH_LEVELS,
    STRESS_LEVELS,
    
    initGameState,
    calculateWealthLevel,
    calculateStressLevel,
    calculateStage,
    updateGlobalState,
    calculateStrategyProfile,
    checkUnlockConditions,
    adjustProbabilityByState,
    calculateOutcome,
    checkGameEnd,
    advanceTurn,
    createStateSnapshot,
    canUndo,
    undoTurn,
    
    saveGameSession,
    loadGameSession,
    getLatestSession,
    updateGameSession,
    deleteGameSession,
    
    saveOutcome,
    updateLeaderboard,
    getLeaderboard,
    
    getStrategyAnalysis,
    getStateDisplay
};
