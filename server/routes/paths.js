const express = require('express');
const router = express.Router();
const db = require('../database');
const simulationEngine = require('../simulationEngine');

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
            
            res.json({
                ...path,
                nodes
            });
        });
    });
});

router.post('/', (req, res) => {
    const { scenario_id, node_ids, final_result } = req.body;
    
    if (!scenario_id || !node_ids || !Array.isArray(node_ids) || node_ids.length === 0) {
        res.status(400).json({ error: 'Scenario ID and node IDs array are required' });
        return;
    }

    db.run(`
        INSERT INTO paths (scenario_id, node_ids, final_result)
        VALUES (?, ?, ?)
    `, [scenario_id, JSON.stringify(node_ids), final_result], function(err) {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        
        res.status(201).json({
            id: this.lastID,
            scenario_id,
            node_ids,
            final_result,
            message: 'Path saved successfully'
        });
    });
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
                
                pathsWithDetails.push({
                    ...path,
                    nodes,
                    riskDistribution,
                    pathLength: nodes.length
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
