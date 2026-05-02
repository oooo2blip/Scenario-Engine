const express = require('express');
const router = express.Router();
const db = require('../database');
const simulationEngine = require('../simulationEngine');
const coreEngine = require('../coreEngine');

function getScenario(scenarioId) {
    return new Promise((resolve, reject) => {
        db.get('SELECT * FROM scenarios WHERE id = ?', [scenarioId], (err, scenario) => {
            if (err) reject(err);
            else resolve(scenario);
        });
    });
}

function getTreeAsFlatList(scenarioId) {
    return new Promise((resolve, reject) => {
        simulationEngine.getTreeByScenarioId(scenarioId, (err, tree) => {
            if (err) {
                reject(err);
                return;
            }
            
            const flatList = [];
            const flatten = (nodes) => {
                nodes.forEach(node => {
                    flatList.push(node);
                    if (node.children && node.children.length > 0) {
                        flatten(node.children);
                    }
                });
            };
            flatten(tree);
            
            resolve(flatList);
        });
    });
}

router.post('/start', async (req, res) => {
    const { scenario_id, max_turn } = req.body;
    
    if (!scenario_id) {
        res.status(400).json({ error: 'scenario_id is required' });
        return;
    }
    
    try {
        const scenario = await getScenario(scenario_id);
        if (!scenario) {
            res.status(404).json({ error: 'Scenario not found' });
            return;
        }
        
        const effectiveMaxTurn = max_turn || scenario.max_turn || 15;
        scenario.max_turn = effectiveMaxTurn;
        
        const gameState = coreEngine.initGameState(scenario);
        
        const session = await coreEngine.saveGameSession(gameState, scenario_id);
        
        res.json({
            session_id: session.session_id,
            scenario_id,
            game_state: {
                current_turn: gameState.current_turn,
                max_turn: gameState.max_turn,
                resources: gameState.resources,
                global_state: gameState.global_state,
                strategy_profile: gameState.strategy_profile,
                selected_nodes: gameState.selected_nodes,
                is_completed: gameState.is_completed
            },
            state_display: coreEngine.getStateDisplay(gameState.global_state)
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.get('/session/:sessionId', async (req, res) => {
    const { sessionId } = req.params;
    
    try {
        const session = await coreEngine.loadGameSession(sessionId);
        
        if (!session) {
            res.status(404).json({ error: 'Session not found' });
            return;
        }
        
        res.json({
            session_id: session.session_id,
            scenario_id: session.scenario_id,
            game_state: session.game_state,
            state_display: coreEngine.getStateDisplay(session.game_state.global_state),
            strategy_analysis: session.game_state.strategy_profile.type !== '平衡' || 
                              session.game_state.strategy_profile.aggressive_count + 
                              session.game_state.strategy_profile.moderate_count + 
                              session.game_state.strategy_profile.conservative_count > 0
                ? coreEngine.getStrategyAnalysis(session.game_state.strategy_profile)
                : null,
            created_at: session.created_at,
            updated_at: session.updated_at
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.get('/latest/:scenarioId', async (req, res) => {
    const { scenarioId } = req.params;
    
    try {
        const latestSession = await coreEngine.getLatestSession(scenarioId);
        
        if (!latestSession) {
            res.json({ has_active_session: false });
            return;
        }
        
        const session = await coreEngine.loadGameSession(latestSession.id);
        
        const strategyType = session.game_state.strategy_profile?.type || '平衡';
        const totalChoices = (session.game_state.strategy_profile?.aggressive_count || 0) + 
                             (session.game_state.strategy_profile?.moderate_count || 0) + 
                             (session.game_state.strategy_profile?.conservative_count || 0);
        
        res.json({
            has_active_session: true,
            session_id: session.session_id,
            scenario_id: session.scenario_id,
            game_state: session.game_state,
            state_display: coreEngine.getStateDisplay(session.game_state.global_state),
            session_info: {
                current_turn: session.game_state.current_turn,
                max_turn: session.game_state.max_turn,
                strategy_type: strategyType,
                total_choices: totalChoices,
                resources: session.game_state.resources,
                global_state: session.game_state.global_state
            },
            created_at: session.created_at,
            updated_at: session.updated_at
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.post('/advance', async (req, res) => {
    const { session_id, node_id } = req.body;
    
    if (!session_id || node_id === undefined) {
        res.status(400).json({ error: 'session_id and node_id are required' });
        return;
    }
    
    try {
        const session = await coreEngine.loadGameSession(session_id);
        
        if (!session) {
            res.status(404).json({ error: 'Session not found' });
            return;
        }
        
        if (session.game_state.is_completed) {
            res.status(400).json({ error: 'Game already completed' });
            return;
        }
        
        const allNodes = await getTreeAsFlatList(session.scenario_id);
        const selectedNode = allNodes.find(n => n.id === node_id);
        
        if (!selectedNode) {
            res.status(404).json({ error: 'Node not found' });
            return;
        }
        
        const unlockResult = coreEngine.checkUnlockConditions(selectedNode, session.game_state);
        
        const result = coreEngine.advanceTurn(session.game_state, selectedNode, allNodes);
        
        if (!result.success) {
            res.status(400).json({
                error: result.message,
                unlock_conditions: result.unlock_conditions
            });
            return;
        }
        
        await coreEngine.updateGameSession(session_id, result.game_state);
        
        let triggeredEvent = null;
        try {
            const eventsCache = await simulationEngine.getAllEvents();
            const event = await simulationEngine.triggerRandomEvent(
                result.game_state.current_turn,
                result.game_state.resources,
                eventsCache
            );
            
            if (event) {
                triggeredEvent = event;
                result.game_state.events_triggered.push({
                    ...event,
                    level: result.game_state.current_turn,
                    nodeId: node_id
                });
                
                if (event.affected_resources) {
                    result.game_state.resources = { ...event.affected_resources };
                }
                
                await coreEngine.updateGameSession(session_id, result.game_state);
            }
        } catch (eventErr) {
            console.error('Event trigger error:', eventErr);
        }
        
        const response = {
            success: true,
            game_ended: result.game_ended,
            session_id,
            game_state: {
                current_turn: result.game_state.current_turn,
                max_turn: result.game_state.max_turn,
                resources: result.game_state.resources,
                global_state: result.game_state.global_state,
                strategy_profile: result.game_state.strategy_profile,
                selected_nodes: result.game_state.selected_nodes,
                is_completed: result.game_state.is_completed,
                events_triggered: result.game_state.events_triggered
            },
            state_display: coreEngine.getStateDisplay(result.game_state.global_state),
            strategy_analysis: coreEngine.getStrategyAnalysis(result.game_state.strategy_profile),
            unlock_check: unlockResult,
            triggered_event: triggeredEvent
        };
        
        if (result.game_ended) {
            response.end_reason = result.end_reason;
            response.end_message = result.end_message;
            response.outcome = result.outcome;
        }
        
        res.json(response);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.post('/check-unlock', async (req, res) => {
    const { session_id, node_id } = req.body;
    
    if (!session_id || node_id === undefined) {
        res.status(400).json({ error: 'session_id and node_id are required' });
        return;
    }
    
    try {
        const session = await coreEngine.loadGameSession(session_id);
        
        if (!session) {
            res.status(404).json({ error: 'Session not found' });
            return;
        }
        
        const allNodes = await getTreeAsFlatList(session.scenario_id);
        const node = allNodes.find(n => n.id === node_id);
        
        if (!node) {
            res.status(404).json({ error: 'Node not found' });
            return;
        }
        
        const unlockResult = coreEngine.checkUnlockConditions(node, session.game_state);
        
        let resourceAvailable = true;
        if (!node.is_root) {
            resourceAvailable = session.game_state.resources.money >= (node.cost_money || 0) &&
                                 session.game_state.resources.time >= (node.cost_time || 0) &&
                                 session.game_state.resources.energy >= (node.cost_energy || 0);
        }
        
        res.json({
            node_id,
            unlocked: unlockResult.unlocked && resourceAvailable,
            unlock_conditions: unlockResult.conditions,
            resource_check: {
                money: {
                    required: node.cost_money || 0,
                    current: session.game_state.resources.money,
                    available: session.game_state.resources.money >= (node.cost_money || 0)
                },
                time: {
                    required: node.cost_time || 0,
                    current: session.game_state.resources.time,
                    available: session.game_state.resources.time >= (node.cost_time || 0)
                },
                energy: {
                    required: node.cost_energy || 0,
                    current: session.game_state.resources.energy,
                    available: session.game_state.resources.energy >= (node.cost_energy || 0)
                }
            }
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.post('/complete', async (req, res) => {
    const { session_id, path_id } = req.body;
    
    if (!session_id) {
        res.status(400).json({ error: 'session_id is required' });
        return;
    }
    
    try {
        const session = await coreEngine.loadGameSession(session_id);
        
        if (!session) {
            res.status(404).json({ error: 'Session not found' });
            return;
        }
        
        if (!session.game_state.outcome) {
            session.game_state.outcome = coreEngine.calculateOutcome(session.game_state);
        }
        
        session.game_state.is_completed = true;
        await coreEngine.updateGameSession(session_id, session.game_state);
        
        let outcomeRecord = null;
        let leaderboardRecord = null;
        
        if (path_id) {
            outcomeRecord = await coreEngine.saveOutcome(path_id, session.scenario_id, session.game_state);
            leaderboardRecord = await coreEngine.updateLeaderboard(path_id, session.scenario_id, session.game_state);
        }
        
        res.json({
            success: true,
            session_id,
            game_state: session.game_state,
            outcome: session.game_state.outcome,
            outcome_record: outcomeRecord,
            leaderboard_record: leaderboardRecord
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.get('/strategy-analysis/:sessionId', async (req, res) => {
    const { sessionId } = req.params;
    
    try {
        const session = await coreEngine.loadGameSession(sessionId);
        
        if (!session) {
            res.status(404).json({ error: 'Session not found' });
            return;
        }
        
        const analysis = coreEngine.getStrategyAnalysis(session.game_state.strategy_profile);
        
        res.json({
            session_id: sessionId,
            strategy_analysis: analysis
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.get('/state-display/:sessionId', async (req, res) => {
    const { sessionId } = req.params;
    
    try {
        const session = await coreEngine.loadGameSession(sessionId);
        
        if (!session) {
            res.status(404).json({ error: 'Session not found' });
            return;
        }
        
        const stateDisplay = coreEngine.getStateDisplay(session.game_state.global_state);
        
        res.json({
            session_id: sessionId,
            state_display: stateDisplay,
            raw_state: session.game_state.global_state
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.get('/can-undo/:sessionId', async (req, res) => {
    const { sessionId } = req.params;
    
    try {
        const session = await coreEngine.loadGameSession(sessionId);
        
        if (!session) {
            res.status(404).json({ error: 'Session not found' });
            return;
        }
        
        const undoCheck = coreEngine.canUndo(session.game_state);
        
        res.json({
            session_id: sessionId,
            can_undo: undoCheck.can_undo,
            reason: undoCheck.reason,
            previous_state: undoCheck.previous_state
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.post('/undo', async (req, res) => {
    const { session_id } = req.body;
    
    if (!session_id) {
        res.status(400).json({ error: 'session_id is required' });
        return;
    }
    
    try {
        const session = await coreEngine.loadGameSession(session_id);
        
        if (!session) {
            res.status(404).json({ error: 'Session not found' });
            return;
        }
        
        const allNodes = await getTreeAsFlatList(session.scenario_id);
        
        const result = coreEngine.undoTurn(session.game_state, allNodes);
        
        if (!result.success) {
            res.status(400).json({
                error: result.message,
                can_undo: false
            });
            return;
        }
        
        await coreEngine.updateGameSession(session_id, result.game_state);
        
        res.json({
            success: true,
            session_id,
            game_state: result.game_state,
            undone_node: result.undone_node,
            previous_turn: result.previous_turn,
            state_display: coreEngine.getStateDisplay(result.game_state.global_state),
            strategy_analysis: result.game_state.strategy_profile.type !== '平衡' || 
                              result.game_state.strategy_profile.aggressive_count + 
                              result.game_state.strategy_profile.moderate_count + 
                              result.game_state.strategy_profile.conservative_count > 0
                ? coreEngine.getStrategyAnalysis(result.game_state.strategy_profile)
                : null
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.delete('/session/:sessionId', async (req, res) => {
    const { sessionId } = req.params;
    
    try {
        const result = await coreEngine.deleteGameSession(sessionId);
        
        if (!result.success) {
            res.status(404).json({ error: 'Session not found or already deleted' });
            return;
        }
        
        res.json({
            success: true,
            message: 'Session deleted successfully'
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
