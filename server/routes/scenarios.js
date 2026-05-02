const express = require('express');
const router = express.Router();
const db = require('../database');
const simulationEngine = require('../simulationEngine');

router.get('/', (req, res) => {
    db.all('SELECT * FROM scenarios ORDER BY created_at DESC', (err, rows) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json(rows);
    });
});

router.get('/:id', (req, res) => {
    const scenarioId = req.params.id;
    
    db.get('SELECT * FROM scenarios WHERE id = ?', [scenarioId], (err, scenario) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        
        if (!scenario) {
            res.status(404).json({ error: 'Scenario not found' });
            return;
        }
        
        res.json(scenario);
    });
});

router.post('/', (req, res) => {
    const { title, description, initial_state, depth, initial_money, initial_time, initial_energy } = req.body;
    
    if (!title || !depth || depth < 1 || depth > 5) {
        res.status(400).json({ error: 'Title and valid depth (1-5) are required' });
        return;
    }

    const money = initial_money !== undefined ? initial_money : 100;
    const time = initial_time !== undefined ? initial_time : 100;
    const energy = initial_energy !== undefined ? initial_energy : 100;

    db.run(`
        INSERT INTO scenarios (title, description, initial_state, depth, initial_money, initial_time, initial_energy)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [title, description, initial_state, depth, money, time, energy], function(err) {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }

        const scenarioId = this.lastID;
        
        simulationEngine.createSimulationTree(scenarioId, depth, (err) => {
            if (err) {
                res.status(500).json({ error: err.message });
                return;
            }
            
            res.status(201).json({ 
                id: scenarioId, 
                title, 
                description, 
                initial_state, 
                depth,
                initial_money: money,
                initial_time: time,
                initial_energy: energy,
                message: 'Scenario created successfully with simulation tree'
            });
        });
    });
});

router.get('/:id/tree', (req, res) => {
    const scenarioId = req.params.id;
    
    simulationEngine.getTreeByScenarioId(scenarioId, (err, tree) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        
        res.json(tree);
    });
});

router.delete('/:id', (req, res) => {
    const scenarioId = req.params.id;
    
    db.serialize(() => {
        db.run('DELETE FROM paths WHERE scenario_id = ?', [scenarioId], (err) => {
            if (err) {
                res.status(500).json({ error: err.message });
                return;
            }
        });
        
        db.run('DELETE FROM nodes WHERE scenario_id = ?', [scenarioId], (err) => {
            if (err) {
                res.status(500).json({ error: err.message });
                return;
            }
        });
        
        db.run('DELETE FROM scenarios WHERE id = ?', [scenarioId], function(err) {
            if (err) {
                res.status(500).json({ error: err.message });
                return;
            }
            
            if (this.changes === 0) {
                res.status(404).json({ error: 'Scenario not found' });
                return;
            }
            
            res.json({ message: 'Scenario deleted successfully' });
        });
    });
});

module.exports = router;
