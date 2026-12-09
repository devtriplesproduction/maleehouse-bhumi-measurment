import fs from 'fs';
import path from 'path';

const dir = 'supabase/migrations';
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();

const tables = new Map();

function mapType(pgType) {
  const t = pgType.toLowerCase().trim();
  if (t.includes('int') || t.includes('serial') || t.includes('bool')) return 'INTEGER';
  if (t.includes('numeric') || t.includes('decimal') || t.includes('real') || t.includes('double') || t.includes('float')) return 'REAL';
  return 'TEXT';
}

function cleanDefault(def) {
  if (!def) return null;
  const d = def.trim();
  if (/gen_random_uuid|uuid_generate_v4/i.test(d)) return null;
  if (/now\(\)|current_timestamp/i.test(d)) return "(datetime('now'))";
  if (/current_date/i.test(d)) return "(date('now'))";
  if (/^true$/i.test(d)) return '1';
  if (/^false$/i.test(d)) return '0';
  if (/^'\[\]'::jsonb$/i.test(d)) return "'[]'";
  if (/^'\{\}'::jsonb$/i.test(d)) return "'{}'";
  if (/^'\{\}'::text\[\]$/i.test(d) || /^ARRAY\[\]::text\[\]$/i.test(d)) return "'[]'";
  const m = d.match(/^('[^']*')::[a-z0-9_\[\]]+$/i);
  if (m) return m[1];
  const n = d.match(/^(-?\d+(\.\d+)?)(::[a-z0-9_]+)?$/i);
  if (n) return n[1];
  if (/^'[^']*'$/.test(d)) return d;
  return null;
}

function splitTopLevelCommas(str) {
  const parts = [];
  let depth = 0;
  let inStr = false;
  let cur = '';
  for (let i = 0; i < str.length; i++) {
    const c = str[i];
    if (c === "'" && str[i - 1] !== '\\') inStr = !inStr;
    if (!inStr) {
      if (c === '(') depth++;
      else if (c === ')') depth--;
      else if (c === ',' && depth === 0) {
        parts.push(cur.trim());
        cur = '';
        continue;
      }
    }
    cur += c;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

for (const f of files) {
  let sql = fs.readFileSync(path.join(dir, f), 'utf8');
  sql = sql.replace(/--.*$/gm, '');

  const createRe = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:public\.)?([a-zA-Z0-9_]+)\s*\(([\s\S]*?)\)\s*;/gi;
  let m;
  while ((m = createRe.exec(sql)) !== null) {
    const tName = m[1].toLowerCase();
    if (tName === 'to') continue;
    if (!tables.has(tName)) tables.set(tName, new Map());
    const cols = tables.get(tName);
    const items = splitTopLevelCommas(m[2]);
    for (const item of items) {
      if (/^(PRIMARY\s+KEY|UNIQUE|CONSTRAINT|FOREIGN\s+KEY|CHECK)\b/i.test(item)) continue;
      const cm = item.match(/^"?([a-zA-Z0-9_]+)"?\s+([a-zA-Z0-9_\[\]\.]+(?:\s*\([^)]*\))?(?:\s+[a-zA-Z]+)*?)(?:\s+(PRIMARY\s+KEY|NOT\s+NULL|NULL|DEFAULT|UNIQUE|REFERENCES|CHECK|GENERATED)[\s\S]*)?$/i);
      if (!cm) continue;
      const colName = cm[1].toLowerCase();
      const rawType = cm[2].trim();
      const pk = /PRIMARY\s+KEY/i.test(item);
      const defMatch = item.match(/DEFAULT\s+([\s\S]+?)(?:\s+(?:NOT\s+NULL|NULL|PRIMARY\s+KEY|UNIQUE|REFERENCES|CHECK)|$)/i);
      cols.set(colName, {
        type: mapType(rawType),
        pk,
        def: defMatch ? cleanDefault(defMatch[1]) : null,
      });
    }
  }

  const alterRe = /ALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:ONLY\s+)?(?:public\.)?([a-zA-Z0-9_]+)\s+([\s\S]*?);/gi;
  while ((m = alterRe.exec(sql)) !== null) {
    const tName = m[1].toLowerCase();
    const cols = tables.get(tName);
    if (!cols) continue;
    const clauses = splitTopLevelCommas(m[2]);
    for (const cl of clauses) {
      const addM = cl.match(/^ADD\s+(?:COLUMN\s+)?(?:IF\s+NOT\s+EXISTS\s+)?"?([a-zA-Z0-9_]+)"?\s+([a-zA-Z0-9_\[\]\.]+(?:\s*\([^)]*\))?(?:\s+[a-zA-Z]+)*?)(?:\s+(PRIMARY\s+KEY|NOT\s+NULL|NULL|DEFAULT|UNIQUE|REFERENCES|CHECK|GENERATED)[\s\S]*)?$/i);
      if (addM) {
        const colName = addM[1].toLowerCase();
        const rawType = addM[2].trim();
        const defMatch = cl.match(/DEFAULT\s+([\s\S]+?)(?:\s+(?:NOT\s+NULL|NULL|PRIMARY\s+KEY|UNIQUE|REFERENCES|CHECK)|$)/i);
        cols.set(colName, {
          type: mapType(rawType),
          pk: /PRIMARY\s+KEY/i.test(cl),
          def: defMatch ? cleanDefault(defMatch[1]) : null,
        });
      }
      const dropM = cl.match(/^DROP\s+COLUMN\s+(?:IF\s+EXISTS\s+)?"?([a-zA-Z0-9_]+)"?/i);
      if (dropM) cols.delete(dropM[1].toLowerCase());
    }
  }
}

if (tables.has('profiles')) {
  tables.get('profiles').set('password_hash', { type: 'TEXT', pk: false, def: null });
}

let out = '-- Auto-generated SQLite schema from supabase/migrations\n\n';
for (const [tName, cols] of [...tables.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
  out += `CREATE TABLE IF NOT EXISTS "${tName}" (\n`;
  const lines = [];
  for (const [cName, info] of cols.entries()) {
    let line = `  "${cName}" ${info.type}`;
    if (info.pk) line += ' PRIMARY KEY';
    if (info.def !== null) line += ` DEFAULT ${info.def}`;
    lines.push(line);
  }
  out += lines.join(',\n') + '\n);\n\n';
}

fs.mkdirSync('src/lib/local-db', { recursive: true });
fs.writeFileSync('src/lib/local-db/schema.sql', out);
console.log('Generated src/lib/local-db/schema.sql with', tables.size, 'tables');
