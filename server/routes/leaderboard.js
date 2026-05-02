const express = require('express');
const router = express.Router();
const db = require('../database');
const coreEngine = require('../coreEngine');

router.get('/:scenarioId', async (req, res) => {
    const { scenarioId } = req.params;
    const { sort_by, limit } = req.query;
    
    try {
        const sortBy = sort_by || 'final_score';
        const limitNum = limit ? parseInt(limit) : 20;
        
        const leaderboard = await coreEngine.getLeaderboard(scenarioId, sortBy, limitNum);
        
        res.json({
            scenario_id: scenarioId,
            sort_by: sortBy,
            count: leaderboard.length,
            leaderboard
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.get('/:scenarioId/summary', async (req, res) => {
    const { scenarioId } = req.params;
    
    try {
        const stats = await new Promise((resolve, reject) => {
            db.get(`
                SELECT 
                    COUNT(*) as total_runs,
                    AVG(final_score) as avg_score,
                    MAX(final_score) as best_score,
                    AVG(turns_survived) as avg_turns,
                    MAX(turns_survived) as max_turns
                FROM leaderboard 
                WHERE scenario_id = ?
            `, [scenarioId], (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
        
        const outcomeDistribution = await new Promise((resolve, reject) => {
            db.all(`
                SELECT 
                    outcome_type,
                    COUNT(*) as count,
                    AVG(final_score) as avg_score
                FROM leaderboard 
                WHERE scenario_id = ?
                GROUP BY outcome_type
                ORDER BY count DESC
            `, [scenarioId], (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });
        
        const strategyDistribution = await new Promise((resolve, reject) => {
            db.all(`
                SELECT 
                    strategy_type,
                    COUNT(*) as count,
                    AVG(final_score) as avg_score
                FROM leaderboard 
                WHERE scenario_id = ?
                GROUP BY strategy_type
                ORDER BY count DESC
            `, [scenarioId], (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });
        
        res.json({
            scenario_id: scenarioId,
            summary: {
                total_runs: stats.total_runs || 0,
                avg_score: Math.round(stats.avg_score || 0),
                best_score: stats.best_score || 0,
                avg_turns: Math.round(stats.avg_turns || 0),
                max_turns: stats.max_turns || 0
            },
            outcome_distribution: outcomeDistribution.map(row => ({
                type: row.outcome_type,
                name: coreEngine.OUTCOME_TYPES[row.outcome_type?.toUpperCase()]?.name || row.outcome_type,
                count: row.count,
                avg_score: Math.round(row.avg_score || 0)
            })),
            strategy_distribution: strategyDistribution.map(row => ({
                type: row.strategy_type,
                count: row.count,
                avg_score: Math.round(row.avg_score || 0)
            }))
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.get('/:scenarioId/outcomes', async (req, res) => {
    const { scenarioId } = req.params;
    
    try {
        const outcomes = await new Promise((resolve, reject) => {
            db.all(`
                SELECT * FROM outcomes 
                WHERE scenario_id = ?
                ORDER BY final_score DESC
            `, [scenarioId], (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });
        
        res.json({
            scenario_id: scenarioId,
            count: outcomes.length,
            outcomes: outcomes.map(o => ({
                ...o,
                final_resources: o.final_resources ? JSON.parse(o.final_resources) : null,
                final_state: o.final_state ? JSON.parse(o.final_state) : null
            }))
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.get('/outcome-types', (req, res) => {
    const outcomeTypes = Object.entries(coreEngine.OUTCOME_TYPES).map(([key, value]) => ({
        key: key.toLowerCase(),
        type: value.type,
        name: value.name,
        description: value.desc
    }));
    
    res.json({
        outcome_types: outcomeTypes
    });
});

router.get('/strategy-types', (req, res) => {
    const strategyTypes = Object.entries(coreEngine.STRATEGY_TYPES).map(([key, value]) => ({
        key: key.toLowerCase(),
        name: value,
        description: getStrategyDescription(key)
    }));
    
    res.json({
        strategy_types: strategyTypes
    });
});

function getStrategyDescription(key) {
    const descriptions = {
        AGGRESSIVE: '高风险高收益策略，倾向于选择风险等级高的选项，追求最大收益',
        MODERATE: '稳健平衡策略，在风险和收益之间寻求平衡',
        CONSERVATIVE: '保守稳健策略，倾向于选择低风险选项，追求稳定收益'
    };
    return descriptions[key] || '';
}

module.exports = router;
