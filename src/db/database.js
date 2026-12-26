const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

function ensureColumn(db, tableName, columnName, columnDef) {
  const cols = db.prepare(`PRAGMA table_info(${tableName})`).all();
  if (!cols.some((c) => c.name === columnName)) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDef}`);
  }
}

function createDatabase(dbPath) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  const schemaPath = path.resolve(__dirname, '..', '..', 'db', 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  db.exec(schemaSql);

  // Migrate databases created by the earlier culinary-only schema.
  ensureColumn(db, 'umkm_profiles', 'kategori_usaha', "TEXT NOT NULL DEFAULT 'kuliner'");
  ensureColumn(db, 'konten_sesi', 'kategori_usaha', "TEXT NOT NULL DEFAULT 'kuliner'");

  return db;
}

module.exports = { createDatabase };
