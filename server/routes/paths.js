const express = require('express');
const router = express.Router();
const db = require('../database');
const simulationEngine = require('../simulationEngine');

function getScenario(scenarioId) {
    return new Promise((resolve, reject) => {
        db.get('SELECT * FROM scenarios WHERE id = ?', [scenarioId], (err, scenario) => {
            if (err) reject(err);
            else resolve(scenario);
        });
    });
}

router.get('/scenario/:scenarioId', (req, res) => {
    const scenarioId = req.params.scenarioId;
    
    db.all(`
        SELECT * FROM paths 
        WHERE scenario_id = ? 
        ORDER BY created_at DESC
    `, [scenarioId], (err, paths) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        
        res.json(paths);
    });
});

router.get('/:id', (req, res) => {
    const pathId = req.params.id;
    
    db.get('SELECT * FROM paths WHERE id = ?', [pathId], (err, path) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        
        if (!path) {
            res.status(404).json({ error: 'Path not found' });
            return;
        }
        
        const nodeIds = JSON.parse(path.node_ids);
        simulationEngine.getPathNodes(nodeIds, (err, nodes) => {
            if (err) {
                res.status(500).json({ error: err.message });
                return;
            }
            
            let eventsTriggered = [];
            try {
                eventsTriggered = path.events_triggered ? JSON.parse(path.events_triggered) : [];
            } catch (e) {}
            
            res.json({
                ...path,
                nodes,
                events_triggered: eventsTriggered
            });
        });
    });
});

router.post('/check-resources', (req, res) => {
    const { resources, node_costs } = req.body;
    
    if (!resources || !node_costs) {
        res.status(400).json({ error: 'Resources and node_costs are required' });
        return;
    }
    
    const availability = simulationEngine.checkResourceAvailability(resources, node_costs);
    res.json(availability);
});

router.post('/trigger-event', async (req, res) => {
    const { level, resources } = req.body;
    
    if (resources === undefined) {
        res.status(400).json({ error: 'Resources are required' });
        return;
    }
    
    try {
        const eventsCache = await simulationEngine.getAllEvents();
        const event = await simulationEngine.triggerRandomEvent(level, resources, eventsCache);
        
        if (event) {
            res.json({
                triggered: true,
                event: event.event,
                effect: event.effect,
                new_resources: event.affected_resources
            });
        } else {
            res.json({
                triggered: false,
                message: 'No event triggered'
            });
        }
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.post('/calculate-final', (req, res) => {
    const pathData = req.body;
    
    if (!pathData) {
        res.status(400).json({ error: 'Path data is required' });
        return;
    }
    
    const result = simulationEngine.calculateFinalScore(pathData);
    res.json(result);
});

router.post('/', async (req, res) => {
    const { scenario_id, node_ids, final_result, events_triggered } = req.body;
    
    if (!scenario_id || !node_ids || !Array.isArray(node_ids) || node_ids.length === 0) {
        res.status(400).json({ error: 'Scenario ID and node IDs array are required' });
        return;
    }
    
    try {
        const scenario = await getScenario(scenario_id);
        
        const nodeIds = [...node_ids];
        const nodes = await new Promise((resolve, reject) => {
            simulationEngine.getPathNodes(nodeIds, (err, n) => {
                if (err) reject(err);
                else resolve(n);
            });
        });
        
        let total_reward = 0;
        let total_cost_money = 0;
        let total_cost_time = 0;
        let total_cost_energy = 0;
        let remaining_money = scenario.initial_money || 100;
        let remaining_time = scenario.initial_time || 100;
        let remaining_energy = scenario.initial_energy || 100;
        
        const riskDistribution = { '低': 0, '中': 0, '高': 0 };
        
        nodes.forEach(node => {
            total_reward += node.reward_score || 0;
            total_cost_money += node.cost_money || 0;
            total_cost_time += node.cost_time || 0;
            total_cost_energy += node.cost_energy || 0;
            remaining_money -= node.cost_money || 0;
            remaining_time -= node.cost_time || 0;
            remaining_energy -= node.cost_energy || 0;
            if (node.risk_level) {
                riskDistribution[node.risk_level] = (riskDistribution[node.risk_level] || 0) + 1;
            }
        });
        
        let adjustedEvents = events_triggered || [];
        if (adjustedEvents.length > 0) {
            adjustedEvents.forEach(evt => {
                if (evt.effect && evt.effect.resources) {
                    remaining_money = evt.effect.resources.money !== undefined ? evt.effect.resources.money : remaining_money;
                    remaining_time = evt.effect.resources.time !== undefined ? evt.effect.resources.time : remaining_time;
                    remaining_energy = evt.effect.resources.energy !== undefined ? evt.effect.resources.energy : remaining_energy;
                }
                if (evt.effect_type === 'reward' && evt.effect_value) {
                    total_reward += evt.effect_value;
                }
            });
        }
        
        remaining_money = Math.max(0, remaining_money);
        remaining_time = Math.max(0, remaining_time);
        remaining_energy = Math.max(0, remaining_energy);
        
        const finalResult = simulationEngine.calculateFinalScore({
            total_reward,
            total_cost_money,
            total_cost_time,
            total_cost_energy,
            remaining_money,
            remaining_time,
            remaining_energy,
            riskDistribution
        });
        
        const eventsJson = adjustedEvents.length > 0 ? JSON.stringify(adjustedEvents) : null;
        
        db.run(`
            INSERT INTO paths (
                scenario_id, node_ids, final_result, total_reward, 
                total_cost_money, total_cost_time, total_cost_energy,
                remaining_money, remaining_time, remaining_energy,
                final_score, final_rating, events_triggered
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            scenario_id, JSON.stringify(node_ids), final_result || '',
            total_reward, total_cost_money, total_cost_time, total_cost_energy,
            remaining_money, remaining_time, remaining_energy,
            finalResult.final_score, finalResult.final_rating, eventsJson
        ], function(err) {
            if (err) {
                res.status(500).json({ error: err.message });
                return;
            }
            
            res.status(201).json({
                id: this.lastID,
                scenario_id,
                node_ids,
                final_result,
                total_reward,
                total_cost_money,
                total_cost_time,
                total_cost_energy,
                remaining_money,
                remaining_time,
                remaining_energy,
                final_score: finalResult.final_score,
                final_rating: finalResult.final_rating,
                events_triggered: adjustedEvents,
                message: 'Path saved successfully'
            });
        });
        
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.get('/compare/:scenarioId', (req, res) => {
    const scenarioId = req.params.scenarioId;
    
    db.all(`
        SELECT * FROM paths 
        WHERE scenario_id = ? 
        ORDER BY created_at DESC
    `, [scenarioId], (err, paths) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        
        if (paths.length === 0) {
            res.json([]);
            return;
        }
        
        let completed = 0;
        const pathsWithDetails = [];
        
        paths.forEach(path => {
            const nodeIds = JSON.parse(path.node_ids);
            simulationEngine.getPathNodes(nodeIds, (err, nodes) => {
                if (err) {
                    res.status(500).json({ error: err.message });
                    return;
                }
                
                const riskDistribution = {
                    '低': 0,
                    '中': 0,
                    '高': 0
                };
                
                nodes.forEach(node => {
                    riskDistribution[node.risk_level]++;
                });
                
                let eventsTriggered = [];
                try {
                    eventsTriggered = path.events_triggered ? JSON.parse(path.events_triggered) : [];
                } catch (e) {}
                
                pathsWithDetails.push({
                    ...path,
                    nodes,
                    riskDistribution,
                    pathLength: nodes.length,
                    events_triggered: eventsTriggered
                });
                
                completed++;
                if (completed === paths.length) {
                    res.json(pathsWithDetails);
                }
            });
        });
    });
});

router.delete('/:id', (req, res) => {
    const pathId = req.params.id;
    
    db.run('DELETE FROM paths WHERE id = ?', [pathId], function(err) {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        
        if (this.changes === 0) {
            res.status(404).json({ error: 'Path not found' });
            return;
        }
        
        res.json({ message: 'Path deleted successfully' });
    });
});

module.exports = router;
