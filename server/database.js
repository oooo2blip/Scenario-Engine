const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, 'scenario.db');

let dbInstance = null;
let SQL = null;
let isInitialized = false;
let lastInsertId = 0;

async function initDatabase() {
    if (isInitialized && dbInstance) return dbInstance;
    
    SQL = await initSqlJs();
    
    if (fs.existsSync(dbPath)) {
        const fileBuffer = fs.readFileSync(dbPath);
        dbInstance = new SQL.Database(fileBuffer);
    } else {
        dbInstance = new SQL.Database();
    }
    
    createTables();
    isInitialized = true;
    
    return dbInstance;
}

function createTables() {
    dbInstance.run(`
        CREATE TABLE IF NOT EXISTS scenarios (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            description TEXT,
            initial_state TEXT,
            depth INTEGER NOT NULL,
            initial_money INTEGER DEFAULT 100,
            initial_time INTEGER DEFAULT 100,
            initial_energy INTEGER DEFAULT 100,
            max_turn INTEGER DEFAULT 15,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    dbInstance.run(`
        CREATE TABLE IF NOT EXISTS nodes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            scenario_id INTEGER NOT NULL,
            parent_id INTEGER,
            level INTEGER NOT NULL,
            action TEXT NOT NULL,
            result TEXT NOT NULL,
            risk_level TEXT NOT NULL,
            tag TEXT NOT NULL,
            is_root INTEGER DEFAULT 0,
            probability REAL DEFAULT 0.25,
            reward_score INTEGER DEFAULT 0,
            cost_money INTEGER DEFAULT 10,
            cost_time INTEGER DEFAULT 10,
            cost_energy INTEGER DEFAULT 10,
            unlock_conditions TEXT,
            required_events TEXT
        )
    `);

    dbInstance.run(`
        CREATE TABLE IF NOT EXISTS paths (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            scenario_id INTEGER NOT NULL,
            node_ids TEXT NOT NULL,
            final_result TEXT,
            total_reward INTEGER DEFAULT 0,
            total_cost_money INTEGER DEFAULT 0,
            total_cost_time INTEGER DEFAULT 0,
            total_cost_energy INTEGER DEFAULT 0,
            remaining_money INTEGER DEFAULT 100,
            remaining_time INTEGER DEFAULT 100,
            remaining_energy INTEGER DEFAULT 100,
            final_score INTEGER DEFAULT 0,
            final_rating TEXT DEFAULT '平衡',
            events_triggered TEXT,
            current_turn INTEGER DEFAULT 0,
            max_turn INTEGER DEFAULT 15,
            wealth_level INTEGER DEFAULT 3,
            stress_level INTEGER DEFAULT 3,
            stage INTEGER DEFAULT 1,
            strategy_type TEXT DEFAULT '平衡',
            strategy_score INTEGER DEFAULT 0,
            outcome_type TEXT,
            outcome_name TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    dbInstance.run(`
        CREATE TABLE IF NOT EXISTS events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            description TEXT NOT NULL,
            trigger_probability REAL DEFAULT 0.15,
            effect_type TEXT NOT NULL,
            effect_target TEXT NOT NULL,
            effect_value INTEGER NOT NULL,
            event_type TEXT DEFAULT 'neutral'
        )
    `);

    dbInstance.run(`
        CREATE TABLE IF NOT EXISTS game_sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            scenario_id INTEGER NOT NULL,
            current_turn INTEGER DEFAULT 0,
            max_turn INTEGER DEFAULT 15,
            node_ids TEXT,
            resources TEXT,
            global_state TEXT,
            strategy_profile TEXT,
            events_triggered TEXT,
            history_stack TEXT,
            is_completed INTEGER DEFAULT 0,
            outcome_type TEXT,
            outcome_name TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    dbInstance.run(`
        CREATE TABLE IF NOT EXISTS outcomes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            scenario_id INTEGER NOT NULL,
            path_id INTEGER,
            outcome_type TEXT NOT NULL,
            outcome_name TEXT NOT NULL,
            outcome_description TEXT,
            final_score INTEGER DEFAULT 0,
            final_resources TEXT,
            final_state TEXT,
            strategy_type TEXT,
            turns_survived INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    dbInstance.run(`
        CREATE TABLE IF NOT EXISTS leaderboard (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            scenario_id INTEGER NOT NULL,
            path_id INTEGER,
            final_score INTEGER DEFAULT 0,
            turns_survived INTEGER DEFAULT 0,
            total_resources INTEGER DEFAULT 0,
            outcome_type TEXT,
            strategy_type TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);
    
    migrateTables();
    seedEvents();
    saveDatabase();
}

function migrateTables() {
    const tables = dbInstance.exec(`
        SELECT name FROM sqlite_master WHERE type='table'
    `);
    const tableNames = tables.length > 0 ? tables[0].values.map(v => v[0]) : [];
    
    if (tableNames.includes('scenarios')) {
        try {
            dbInstance.run(`ALTER TABLE scenarios ADD COLUMN initial_money INTEGER DEFAULT 100`);
        } catch (e) {}
        try {
            dbInstance.run(`ALTER TABLE scenarios ADD COLUMN initial_time INTEGER DEFAULT 100`);
        } catch (e) {}
        try {
            dbInstance.run(`ALTER TABLE scenarios ADD COLUMN initial_energy INTEGER DEFAULT 100`);
        } catch (e) {}
        try {
            dbInstance.run(`ALTER TABLE scenarios ADD COLUMN max_turn INTEGER DEFAULT 15`);
        } catch (e) {}
    }
    
    if (tableNames.includes('nodes')) {
        try {
            dbInstance.run(`ALTER TABLE nodes ADD COLUMN probability REAL DEFAULT 0.25`);
        } catch (e) {}
        try {
            dbInstance.run(`ALTER TABLE nodes ADD COLUMN reward_score INTEGER DEFAULT 0`);
        } catch (e) {}
        try {
            dbInstance.run(`ALTER TABLE nodes ADD COLUMN cost_money INTEGER DEFAULT 10`);
        } catch (e) {}
        try {
            dbInstance.run(`ALTER TABLE nodes ADD COLUMN cost_time INTEGER DEFAULT 10`);
        } catch (e) {}
        try {
            dbInstance.run(`ALTER TABLE nodes ADD COLUMN cost_energy INTEGER DEFAULT 10`);
        } catch (e) {}
        try {
            dbInstance.run(`ALTER TABLE nodes ADD COLUMN unlock_conditions TEXT`);
        } catch (e) {}
        try {
            dbInstance.run(`ALTER TABLE nodes ADD COLUMN required_events TEXT`);
        } catch (e) {}
    }
    
    if (tableNames.includes('paths')) {
        try {
            dbInstance.run(`ALTER TABLE paths ADD COLUMN total_reward INTEGER DEFAULT 0`);
        } catch (e) {}
        try {
            dbInstance.run(`ALTER TABLE paths ADD COLUMN total_cost_money INTEGER DEFAULT 0`);
        } catch (e) {}
        try {
            dbInstance.run(`ALTER TABLE paths ADD COLUMN total_cost_time INTEGER DEFAULT 0`);
        } catch (e) {}
        try {
            dbInstance.run(`ALTER TABLE paths ADD COLUMN total_cost_energy INTEGER DEFAULT 0`);
        } catch (e) {}
        try {
            dbInstance.run(`ALTER TABLE paths ADD COLUMN remaining_money INTEGER DEFAULT 100`);
        } catch (e) {}
        try {
            dbInstance.run(`ALTER TABLE paths ADD COLUMN remaining_time INTEGER DEFAULT 100`);
        } catch (e) {}
        try {
            dbInstance.run(`ALTER TABLE paths ADD COLUMN remaining_energy INTEGER DEFAULT 100`);
        } catch (e) {}
        try {
            dbInstance.run(`ALTER TABLE paths ADD COLUMN final_score INTEGER DEFAULT 0`);
        } catch (e) {}
        try {
            dbInstance.run(`ALTER TABLE paths ADD COLUMN final_rating TEXT DEFAULT '平衡'`);
        } catch (e) {}
        try {
            dbInstance.run(`ALTER TABLE paths ADD COLUMN events_triggered TEXT`);
        } catch (e) {}
        try {
            dbInstance.run(`ALTER TABLE paths ADD COLUMN current_turn INTEGER DEFAULT 0`);
        } catch (e) {}
        try {
            dbInstance.run(`ALTER TABLE paths ADD COLUMN max_turn INTEGER DEFAULT 15`);
        } catch (e) {}
        try {
            dbInstance.run(`ALTER TABLE paths ADD COLUMN wealth_level INTEGER DEFAULT 3`);
        } catch (e) {}
        try {
            dbInstance.run(`ALTER TABLE paths ADD COLUMN stress_level INTEGER DEFAULT 3`);
        } catch (e) {}
        try {
            dbInstance.run(`ALTER TABLE paths ADD COLUMN stage INTEGER DEFAULT 1`);
        } catch (e) {}
        try {
            dbInstance.run(`ALTER TABLE paths ADD COLUMN strategy_type TEXT DEFAULT '平衡'`);
        } catch (e) {}
        try {
            dbInstance.run(`ALTER TABLE paths ADD COLUMN strategy_score INTEGER DEFAULT 0`);
        } catch (e) {}
        try {
            dbInstance.run(`ALTER TABLE paths ADD COLUMN outcome_type TEXT`);
        } catch (e) {}
        try {
            dbInstance.run(`ALTER TABLE paths ADD COLUMN outcome_name TEXT`);
        } catch (e) {}
    }
    
    if (tableNames.includes('game_sessions')) {
        try {
            dbInstance.run(`ALTER TABLE game_sessions ADD COLUMN history_stack TEXT`);
        } catch (e) {}
    }
}

function seedEvents() {
    const existingEvents = dbInstance.exec('SELECT COUNT(*) FROM events');
    if (existingEvents.length > 0 && existingEvents[0].values[0][0] > 0) {
        return;
    }
    
    const events = [
        { title: '突发现金流入', description: '意外获得一笔资金支持', trigger_probability: 0.12, effect_type: 'resource', effect_target: 'money', effect_value: 30, event_type: 'positive' },
        { title: '时间充裕', description: '项目进度提前，获得额外时间', trigger_probability: 0.1, effect_type: 'resource', effect_target: 'time', effect_value: 25, event_type: 'positive' },
        { title: '灵感迸发', description: '突然有了好想法，精力充沛', trigger_probability: 0.1, effect_type: 'resource', effect_target: 'energy', effect_value: 20, event_type: 'positive' },
        { title: '意外收获', description: '前期投入获得了额外回报', trigger_probability: 0.08, effect_type: 'reward', effect_target: 'reward_score', effect_value: 15, event_type: 'positive' },
        { title: '现金紧张', description: '突发情况需要额外资金', trigger_probability: 0.12, effect_type: 'resource', effect_target: 'money', effect_value: -25, event_type: 'negative' },
        { title: '时间紧迫', description: '意外情况导致时间不足', trigger_probability: 0.1, effect_type: 'resource', effect_target: 'time', effect_value: -20, event_type: 'negative' },
        { title: '精力损耗', description: '连续作战导致精力下降', trigger_probability: 0.1, effect_type: 'resource', effect_target: 'energy', effect_value: -15, event_type: 'negative' },
        { title: '风险增加', description: '外部环境变化导致风险上升', trigger_probability: 0.08, effect_type: 'probability', effect_target: 'reduce_best_probability', effect_value: -0.15, event_type: 'negative' },
        { title: '贵人相助', description: '获得重要人物的帮助', trigger_probability: 0.06, effect_type: 'multi', effect_target: 'all_resources', effect_value: 15, event_type: 'positive' },
        { title: '市场波动', description: '市场情况发生变化', trigger_probability: 0.08, effect_type: 'reward', effect_target: 'reward_score', effect_value: -10, event_type: 'negative' }
    ];
    
    events.forEach(e => {
        dbInstance.run(`
            INSERT INTO events (title, description, trigger_probability, effect_type, effect_target, effect_value, event_type)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `, [e.title, e.description, e.trigger_probability, e.effect_type, e.effect_target, e.effect_value, e.event_type]);
    });
}

function saveDatabase() {
    if (dbInstance) {
        const data = dbInstance.export();
        const buffer = Buffer.from(data);
        fs.writeFileSync(dbPath, buffer);
    }
}

function checkInitialized() {
    if (!isInitialized || !dbInstance) {
        throw new Error('Database not initialized. Call initDatabase() first.');
    }
}

function getMaxId(tableName) {
    const result = dbInstance.exec(`SELECT MAX(id) as max_id FROM ${tableName}`);
    if (result && result[0] && result[0].values && result[0].values[0] && result[0].values[0][0] !== null) {
        return result[0].values[0][0];
    }
    return 0;
}

function execWithCallback(sql, params, callback) {
    checkInitialized();
    
    try {
        if (typeof params === 'function') {
            callback = params;
            params = [];
        }
        
        const stmt = dbInstance.prepare(sql);
        stmt.bind(params || []);
        
        const rows = [];
        while (stmt.step()) {
            const row = stmt.getAsObject();
            rows.push(row);
        }
        stmt.free();
        
        if (callback) {
            callback(null, rows);
        }
        
        return rows;
    } catch (err) {
        if (callback) {
            callback(err);
        }
        throw err;
    }
}

function getTableNameFromSql(sql) {
    const lowerSql = sql.toLowerCase();
    
    if (lowerSql.includes('insert into')) {
        const match = lowerSql.match(/insert\s+into\s+(\w+)/i);
        if (match) return match[1];
    }
    
    if (lowerSql.includes('update')) {
        const match = lowerSql.match(/update\s+(\w+)/i);
        if (match) return match[1];
    }
    
    if (lowerSql.includes('delete from')) {
        const match = lowerSql.match(/delete\s+from\s+(\w+)/i);
        if (match) return match[1];
    }
    
    return null;
}

const db = {
    all: function(sql, params, callback) {
        return execWithCallback(sql, params, callback);
    },
    
    get: function(sql, params, callback) {
        checkInitialized();
        
        try {
            if (typeof params === 'function') {
                callback = params;
                params = [];
            }
            
            const stmt = dbInstance.prepare(sql);
            stmt.bind(params || []);
            
            let row = null;
            if (stmt.step()) {
                row = stmt.getAsObject();
            }
            stmt.free();
            
            if (callback) {
                callback(null, row);
            }
            
            return row;
        } catch (err) {
            if (callback) {
                callback(err);
            }
            throw err;
        }
    },
    
    run: function(sql, params, callback) {
        checkInitialized();
        
        const self = { lastID: 0, changes: 0 };
        
        try {
            if (typeof params === 'function') {
                callback = params;
                params = [];
            }
            
            const tableName = getTableNameFromSql(sql);
            let maxIdBefore = 0;
            
            if (tableName && sql.toLowerCase().includes('insert')) {
                maxIdBefore = getMaxId(tableName);
            }
            
            dbInstance.run(sql, params || []);
            saveDatabase();
            
            if (tableName && sql.toLowerCase().includes('insert')) {
                const maxIdAfter = getMaxId(tableName);
                if (maxIdAfter > maxIdBefore) {
                    self.lastID = maxIdAfter;
                    lastInsertId = maxIdAfter;
                }
            }
            
            if (callback) {
                callback.call(self, null);
            }
            
            return self;
        } catch (err) {
            if (callback) {
                callback.call(self, err);
            }
            throw err;
        }
    },
    
    serialize: function(callback) {
        if (callback) {
            callback();
        }
    }
};

module.exports = db;
module.exports.initDatabase = initDatabase;
module.exports.saveDatabase = saveDatabase;
