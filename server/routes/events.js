const express = require('express');
const router = express.Router();
const db = require('../database');

router.get('/', (req, res) => {
    try {
        const { event_type, effect_type } = req.query;
        
        let sql = 'SELECT * FROM events WHERE 1=1';
        const params = [];
        
        if (event_type) {
            sql += ' AND event_type = ?';
            params.push(event_type);
        }
        
        if (effect_type) {
            sql += ' AND effect_type = ?';
            params.push(effect_type);
        }
        
        sql += ' ORDER BY event_type DESC, trigger_probability DESC';
        
        const events = db.all(sql, params);
        res.json(events);
    } catch (error) {
        console.error('获取事件列表失败:', error);
        res.status(500).json({ error: '获取事件列表失败' });
    }
});

router.get('/:id', (req, res) => {
    try {
        const event = db.get('SELECT * FROM events WHERE id = ?', [req.params.id]);
        
        if (!event) {
            return res.status(404).json({ error: '事件不存在' });
        }
        
        res.json(event);
    } catch (error) {
        console.error('获取事件详情失败:', error);
        res.status(500).json({ error: '获取事件详情失败' });
    }
});

router.post('/', (req, res) => {
    try {
        const { title, description, trigger_probability, effect_type, effect_target, effect_value, event_type } = req.body;
        
        if (!title || !description) {
            return res.status(400).json({ error: '事件标题和描述不能为空' });
        }
        
        if (!effect_type || !effect_target || effect_value === undefined) {
            return res.status(400).json({ error: '事件效果参数不完整' });
        }
        
        const result = db.run(`
            INSERT INTO events (title, description, trigger_probability, effect_type, effect_target, effect_value, event_type)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `, [
            title,
            description,
            trigger_probability || 0.1,
            effect_type,
            effect_target,
            effect_value,
            event_type || 'neutral'
        ]);
        
        const newEvent = db.get('SELECT * FROM events WHERE id = ?', [result.lastID]);
        res.status(201).json(newEvent);
    } catch (error) {
        console.error('创建事件失败:', error);
        res.status(500).json({ error: '创建事件失败' });
    }
});

router.put('/:id', (req, res) => {
    try {
        const { title, description, trigger_probability, effect_type, effect_target, effect_value, event_type } = req.body;
        
        const existingEvent = db.get('SELECT * FROM events WHERE id = ?', [req.params.id]);
        
        if (!existingEvent) {
            return res.status(404).json({ error: '事件不存在' });
        }
        
        db.run(`
            UPDATE events 
            SET title = ?, description = ?, trigger_probability = ?, 
                effect_type = ?, effect_target = ?, effect_value = ?, event_type = ?
            WHERE id = ?
        `, [
            title || existingEvent.title,
            description || existingEvent.description,
            trigger_probability !== undefined ? trigger_probability : existingEvent.trigger_probability,
            effect_type || existingEvent.effect_type,
            effect_target || existingEvent.effect_target,
            effect_value !== undefined ? effect_value : existingEvent.effect_value,
            event_type || existingEvent.event_type,
            req.params.id
        ]);
        
        const updatedEvent = db.get('SELECT * FROM events WHERE id = ?', [req.params.id]);
        res.json(updatedEvent);
    } catch (error) {
        console.error('更新事件失败:', error);
        res.status(500).json({ error: '更新事件失败' });
    }
});

router.delete('/:id', (req, res) => {
    try {
        const existingEvent = db.get('SELECT * FROM events WHERE id = ?', [req.params.id]);
        
        if (!existingEvent) {
            return res.status(404).json({ error: '事件不存在' });
        }
        
        db.run('DELETE FROM events WHERE id = ?', [req.params.id]);
        
        res.json({ success: true, message: '事件已删除' });
    } catch (error) {
        console.error('删除事件失败:', error);
        res.status(500).json({ error: '删除事件失败' });
    }
});

router.post('/batch', (req, res) => {
    try {
        const events = req.body;
        
        if (!Array.isArray(events)) {
            return res.status(400).json({ error: '请求格式错误，需要数组' });
        }
        
        const results = [];
        
        events.forEach(event => {
            const result = db.run(`
                INSERT INTO events (title, description, trigger_probability, effect_type, effect_target, effect_value, event_type)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            `, [
                event.title,
                event.description,
                event.trigger_probability || 0.1,
                event.effect_type,
                event.effect_target,
                event.effect_value,
                event.event_type || 'neutral'
            ]);
            results.push({ id: result.lastID, title: event.title });
        });
        
        res.status(201).json({ success: true, created: results });
    } catch (error) {
        console.error('批量创建事件失败:', error);
        res.status(500).json({ error: '批量创建事件失败' });
    }
});

module.exports = router;
