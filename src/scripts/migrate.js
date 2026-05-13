/**
 * 数据库迁移脚本
 * 实现 SQLite 数据库的版本化管理与迁移
 */

const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

const DB_PATH = process.env.DB_PATH || './data/medicare.db';
const MIGRATIONS_DIR = path.join(__dirname, '../../migrations');

let db = null;

/**
 * 初始化数据库连接
 */
function initDb() {
  if (!db) {
    // 确保目录存在
    const dbDir = path.dirname(DB_PATH);
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
    }
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
  }
  return db;
}

/**
 * 关闭数据库连接
 */
function closeDb() {
  if (db) {
    db.close();
    db = null;
  }
}

/**
 * 创建 migrations 表（如果不存在）
 */
function createMigrationsTable() {
  const sql = `
    CREATE TABLE IF NOT EXISTS migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      version INTEGER UNIQUE NOT NULL,
      name TEXT NOT NULL,
      applied_at TEXT DEFAULT CURRENT_TIMESTAMP,
      rollback_sql TEXT
    )
  `;
  db.exec(sql);
}

/**
 * 创建 patients 表
 */
function createPatientsTable() {
  const sql = `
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
  `;
  db.exec(sql);
}

/**
 * 创建 orders 表
 */
function createOrdersTable() {
  const sql = `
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
  `;
  db.exec(sql);
}

/**
 * 创建 alerts 表
 */
function createAlertsTable() {
  const sql = `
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
  `;
  db.exec(sql);
}

/**
 * 创建 rules_log 表
 */
function createRulesLogTable() {
  const sql = `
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
  `;
  db.exec(sql);
}

/**
 * 创建会话表（用于实时费用追踪）
 */
function createSessionsTable() {
  const sql = `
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
  `;
  db.exec(sql);
}

/**
 * 创建预警阈值配置表
 */
function createConfigTable() {
  const sql = `
    CREATE TABLE IF NOT EXISTS config (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      description TEXT,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `;
  db.exec(sql);
}

/**
 * 创建所有必要的表
 */
function createTables() {
  console.log('[Migration] 开始创建数据库表...');

  createMigrationsTable();
  console.log('[Migration] ✓ migrations 表已创建');

  createPatientsTable();
  console.log('[Migration] ✓ patients 表已创建');

  createOrdersTable();
  console.log('[Migration] ✓ orders 表已创建');

  createAlertsTable();
  console.log('[Migration] ✓ alerts 表已创建');

  createRulesLogTable();
  console.log('[Migration] ✓ rules_log 表已创建');

  createSessionsTable();
  console.log('[Migration] ✓ sessions 表已创建');

  createConfigTable();
  console.log('[Migration] ✓ config 表已创建');

  // 插入默认配置
  insertDefaultConfig();

  console.log('[Migration] 所有表创建完成');
}

/**
 * 插入默认配置
 */
function insertDefaultConfig() {
  const defaults = [
    { key: 'risk.safe_threshold', value: '0.6', description: '安全档位阈值（标准费用的百分比）' },
    { key: 'risk.attention_threshold', value: '0.8', description: '关注档位阈值' },
    { key: 'risk.warning_threshold', value: '1.0', description: '警告档位阈值' },
    { key: 'risk.critical_threshold', value: '1.2', description: '严重档位阈值' },
    { key: 'alert.sound_enabled', value: 'true', description: '是否启用预警声音' },
    { key: 'alert.refresh_interval', value: '10000', description: '前端刷新间隔（毫秒）' }
  ];

  const insert = db.prepare(`
    INSERT OR IGNORE INTO config (key, value, description) VALUES (?, ?, ?)
  `);

  for (const config of defaults) {
    insert.run(config.key, config.value, config.description);
  }
}

/**
 * 获取当前数据库版本
 * @returns {number} 当前版本号，0 表示未初始化
 */
function getCurrentVersion() {
  try {
    const result = db.prepare('SELECT MAX(version) as version FROM migrations').get();
    return result.version || 0;
  } catch (error) {
    // 如果表不存在，返回 0
    return 0;
  }
}

/**
 * 获取所有已应用的迁移
 * @returns {Array} 已应用迁移列表
 */
function getAppliedMigrations() {
  try {
    return db.prepare('SELECT * FROM migrations ORDER BY version').all();
  } catch (error) {
    return [];
  }
}

/**
 * 获取迁移文件列表
 * @returns {Array} 迁移文件列表
 */
function getMigrationFiles() {
  if (!fs.existsSync(MIGRATIONS_DIR)) {
    fs.mkdirSync(MIGRATIONS_DIR, { recursive: true });
  }

  const files = fs.readdirSync(MIGRATIONS_DIR)
    .filter(f => f.endsWith('.js'))
    .sort();

  return files.map(f => ({
    name: f,
    path: path.join(MIGRATIONS_DIR, f),
    version: parseInt(f.split('-')[0]),
    description: f.replace(/^\d+-/, '').replace('.js', '')
  }));
}

/**
 * 注册迁移记录
 * @param {number} version - 版本号
 * @param {string} name - 迁移名称
 * @param {string} rollbackSql - 回滚 SQL
 */
function registerMigration(version, name, rollbackSql = null) {
  const stmt = db.prepare(`
    INSERT INTO migrations (version, name, rollback_sql) VALUES (?, ?, ?)
  `);
  stmt.run(version, name, rollbackSql);
}

/**
 * 运行所有未应用的迁移
 * @returns {Object} 迁移结果
 */
function runMigrations() {
  initDb();

  // 确保 migrations 表存在
  createMigrationsTable();

  const currentVersion = getCurrentVersion();

  // 如果是全新数据库（版本为0），先创建所有基础表
  if (currentVersion === 0) {
    console.log('[Migration] 检测到全新数据库，开始创建基础表...');
    createTables();
  }

  console.log(`[Migration] 当前数据库版本: ${currentVersion}`);

  const migrationFiles = getMigrationFiles();
  console.log(`[Migration] 发现 ${migrationFiles.length} 个迁移文件`);

  const applied = [];
  const skipped = [];

  for (const migration of migrationFiles) {
    if (migration.version <= currentVersion) {
      skipped.push(migration);
      continue;
    }

    console.log(`[Migration] 应用迁移 v${migration.version}: ${migration.description}`);

    try {
      // 动态导入迁移模块
      const migrationModule = require(migration.path);

      // 执行迁移
      if (typeof migrationModule.up === 'function') {
        migrationModule.up(db);
      }

      // 注册迁移记录
      registerMigration(
        migration.version,
        migration.description,
        migrationModule.down ? migrationModule.down.toString() : null
      );

      applied.push(migration);
      console.log(`[Migration] ✓ 迁移 v${migration.version} 应用成功`);
    } catch (error) {
      console.error(`[Migration] ✗ 迁移 v${migration.version} 失败:`, error.message);
      throw error;
    }
  }

  if (applied.length === 0) {
    console.log('[Migration] 没有新的迁移需要应用');
  } else {
    console.log(`[Migration] 成功应用 ${applied.length} 个迁移`);
  }

  return {
    currentVersion: getCurrentVersion(),
    applied,
    skipped
  };
}

/**
 * 回滚到指定版本
 * @param {number} targetVersion - 目标版本
 * @returns {Object} 回滚结果
 */
function rollback(targetVersion) {
  initDb();

  const currentVersion = getCurrentVersion();

  if (targetVersion >= currentVersion) {
    console.log(`[Migration] 目标版本 ${targetVersion} >= 当前版本 ${currentVersion}，无需回滚`);
    return { success: false, message: '目标版本无效' };
  }

  console.log(`[Migration] 开始回滚: ${currentVersion} -> ${targetVersion}`);

  const appliedMigrations = getAppliedMigrations()
    .filter(m => m.version > targetVersion)
    .sort((a, b) => b.version - a.version);

  const rolledBack = [];

  for (const migration of appliedMigrations) {
    console.log(`[Migration] 回滚迁移 v${migration.version}: ${migration.name}`);

    try {
      // 获取迁移文件并执行 down 函数
      const migrationFiles = getMigrationFiles();
      const migrationFile = migrationFiles.find(f => f.version === migration.version);

      if (migrationFile) {
        const migrationModule = require(migrationFile.path);
        if (typeof migrationModule.down === 'function') {
          migrationModule.down(db);
        }
      }

      // 删除迁移记录
      db.prepare('DELETE FROM migrations WHERE version = ?').run(migration.version);

      rolledBack.push(migration);
      console.log(`[Migration] ✓ 回滚 v${migration.version} 成功`);
    } catch (error) {
      console.error(`[Migration] ✗ 回滚 v${migration.version} 失败:`, error.message);
      throw error;
    }
  }

  console.log(`[Migration] 成功回滚 ${rolledBack.length} 个迁移`);
  return {
    success: true,
    rolledBack,
    newVersion: getCurrentVersion()
  };
}

/**
 * 重置数据库（删除所有表并重新创建）
 * @param {boolean} confirm - 是否确认
 */
function resetDatabase(confirm = false) {
  if (!confirm) {
    console.log('[Migration] 请提供 --confirm 参数以确认重置');
    return { success: false, message: '需要确认' };
  }

  initDb();

  console.log('[Migration] 警告：即将删除所有表并重新创建...');

  // 删除所有表
  const tables = ['migrations', 'sessions', 'alerts', 'orders', 'patients', 'rules_log', 'config'];
  for (const table of tables) {
    try {
      db.exec(`DROP TABLE IF EXISTS ${table}`);
      console.log(`[Migration] ✓ 表 ${table} 已删除`);
    } catch (error) {
      console.error(`[Migration] ✗ 删除表 ${table} 失败:`, error.message);
    }
  }

  // 重新创建表
  createTables();

  console.log('[Migration] 数据库重置完成');
  return { success: true };
}

/**
 * 显示数据库状态
 */
function showStatus() {
  initDb();

  const currentVersion = getCurrentVersion();
  const appliedMigrations = getAppliedMigrations();
  const pendingMigrations = getMigrationFiles().filter(f => f.version > currentVersion);

  console.log('\n========== 数据库迁移状态 ==========');
  console.log(`当前版本: ${currentVersion}`);
  console.log(`已应用: ${appliedMigrations.length} 个迁移`);
  console.log(`待应用: ${pendingMigrations.length} 个迁移`);

  if (appliedMigrations.length > 0) {
    console.log('\n已应用的迁移:');
    for (const m of appliedMigrations) {
      console.log(`  v${m.version}: ${m.name} (${m.applied_at})`);
    }
  }

  if (pendingMigrations.length > 0) {
    console.log('\n待应用的迁移:');
    for (const m of pendingMigrations) {
      console.log(`  v${m.version}: ${m.description}`);
    }
  }

  // 显示表信息
  try {
    const tables = db.prepare(`
      SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'
    `).all();

    console.log('\n数据库表:');
    for (const t of tables) {
      const count = db.prepare(`SELECT COUNT(*) as count FROM ${t.name}`).get();
      console.log(`  ${t.name}: ${count.count} 条记录`);
    }
  } catch (error) {
    // 表可能不存在
  }

  console.log('====================================\n');
}

// 迁移 v001: 初始版本
const migration001 = {
  up: (db) => {
    // 初始表结构已由 createTables() 创建
    // 这个迁移主要用于版本记录
  },
  down: (db) => {
    // 回滚时不删除表（保留数据）
  }
};

module.exports = {
  initDb,
  closeDb,
  createTables,
  getCurrentVersion,
  getAppliedMigrations,
  runMigrations,
  rollback,
  resetDatabase,
  showStatus
};

// CLI 入口
if (require.main === module) {
  const args = process.argv.slice(2);
  const command = args[0];

  switch (command) {
    case 'up':
      try {
        const result = runMigrations();
        console.log('\n迁移完成!');
        console.log(`最终版本: ${result.currentVersion}`);
        closeDb();
        process.exit(0);
      } catch (error) {
        console.error('迁移失败:', error);
        closeDb();
        process.exit(1);
      }
      break;

    case 'down':
      const targetVersion = parseInt(args[1]) || 0;
      try {
        const result = rollback(targetVersion);
        console.log('\n回滚完成!');
        console.log(`当前版本: ${result.newVersion}`);
        closeDb();
        process.exit(0);
      } catch (error) {
        console.error('回滚失败:', error);
        closeDb();
        process.exit(1);
      }
      break;

    case 'reset':
      try {
        const confirm = args.includes('--confirm');
        resetDatabase(confirm);
        closeDb();
        process.exit(0);
      } catch (error) {
        console.error('重置失败:', error);
        closeDb();
        process.exit(1);
      }
      break;

    case 'status':
      showStatus();
      closeDb();
      process.exit(0);
      break;

    case 'create':
      // 创建新的迁移文件
      const name = args.slice(1).join('_') || 'new_migration';
      const version = Date.now();
      const filename = path.join(MIGRATIONS_DIR, `${version}-${name}.js`);

      const template = `/**
 * 迁移: ${name}
 * 版本: ${version}
 */

module.exports = {
  up: (db) => {
    // 执行迁移
  },
  down: (db) => {
    // 回滚迁移
  }
};
`;

      fs.writeFileSync(filename, template);
      console.log(`已创建迁移文件: ${path.basename(filename)}`);
      process.exit(0);
      break;

    default:
      console.log(`
数据库迁移工具

用法:
  npm run migrate up        - 运行所有未应用的迁移
  npm run migrate down [v]  - 回滚到指定版本（默认回滚到最后一次）
  npm run migrate status    - 显示迁移状态
  npm run migrate reset     - 重置数据库（需确认）
  npm run migrate create <name> - 创建新的迁移文件
`);
      process.exit(0);
  }
}