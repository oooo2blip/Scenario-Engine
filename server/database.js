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
            is_root INTEGER DEFAULT 0
        )
    `);

    dbInstance.run(`
        CREATE TABLE IF NOT EXISTS paths (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            scenario_id INTEGER NOT NULL,
            node_ids TEXT NOT NULL,
            final_result TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);
    
    saveDatabase();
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
