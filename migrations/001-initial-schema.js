/**
 * 迁移: 001-initial-schema
 * 版本: 1
 * 描述: 初始化数据库表结构
 */

module.exports = {
  up: (db) => {
    // 创建 patients 表
    db.exec(`
      CREATE TABLE IF NOT EXISTS patients (
        id TEXT PRIMARY KEY,
        name TEXT,
        id_card TEXT,
        gender TEXT DEFAULT 'male',
        age INTEGER DEFAULT 0,
        visit_card_no TEXT,
        department TEXT,
        admission_date TEXT,
        attending_doctor TEXT,
        main_diagnosis TEXT,
        diagnosis_codes TEXT,
        procedure_codes TEXT,
        total_fee REAL DEFAULT 0,
        standard_fee REAL DEFAULT 5000,
        risk_level TEXT DEFAULT 'safe',
        order_count INTEGER DEFAULT 0,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 创建 orders 表
    db.exec(`
      CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY,
        patient_id TEXT NOT NULL,
        order_name TEXT NOT NULL,
        order_type TEXT DEFAULT 'other',
        fee REAL DEFAULT 0,
        unit TEXT,
        quantity INTEGER DEFAULT 1,
        department TEXT,
        doctor TEXT,
        order_time TEXT DEFAULT CURRENT_TIMESTAMP,
        executed INTEGER DEFAULT 0,
        executed_time TEXT,
        FOREIGN KEY (patient_id) REFERENCES patients(id)
      )
    `);

    // 创建 alerts 表
    db.exec(`
      CREATE TABLE IF NOT EXISTS alerts (
        id TEXT PRIMARY KEY,
        patient_id TEXT NOT NULL,
        risk_level TEXT NOT NULL,
        current_fee REAL NOT NULL,
        standard_fee REAL NOT NULL,
        message TEXT,
        advice TEXT,
        read INTEGER DEFAULT 0,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (patient_id) REFERENCES patients(id)
      )
    `);

    // 创建 rules_log 表
    db.exec(`
      CREATE TABLE IF NOT EXISTS rules_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        action TEXT NOT NULL,
        rule_id TEXT,
        rule_type TEXT,
        old_value TEXT,
        new_value TEXT,
        operator TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 创建 sessions 表
    db.exec(`
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        patient_id TEXT NOT NULL,
        total_fee REAL DEFAULT 0,
        risk_level TEXT DEFAULT 'safe',
        orders_json TEXT,
        risk_trend_json TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (patient_id) REFERENCES patients(id)
      )
    `);

    // 创建 config 表
    db.exec(`
      CREATE TABLE IF NOT EXISTS config (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        description TEXT,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 插入默认配置
    const defaults = [
      { key: 'risk.safe_threshold', value: '0.6', description: '安全档位阈值' },
      { key: 'risk.attention_threshold', value: '0.8', description: '关注档位阈值' },
      { key: 'risk.warning_threshold', value: '1.0', description: '警告档位阈值' },
      { key: 'risk.critical_threshold', value: '1.2', description: '严重档位阈值' },
      { key: 'alert.sound_enabled', value: 'true', description: '是否启用预警声音' },
      { key: 'alert.refresh_interval', value: '10000', description: '前端刷新间隔' }
    ];

    const insert = db.prepare(`INSERT OR IGNORE INTO config (key, value, description) VALUES (?, ?, ?)`);
    for (const config of defaults) {
      insert.run(config.key, config.value, config.description);
    }
  },
  down: (db) => {
    // 回滚时不删除表，保留数据
  }
};