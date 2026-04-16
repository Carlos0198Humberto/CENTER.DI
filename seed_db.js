process.env.NODE_ENV = 'development';

const db = require('./server/database');
const bcrypt = require('bcryptjs');
const XLSX = require('xlsx');
const path = require('path');

// ─── TUTORES ─────────────────────────────────────────────────────────────────
const tutores = [
  { name: 'Esperanza Marisol Escalante de Acevedo', username: 'esperanza', password: 'esperanza2026', email: 'esperanza@cdi.sv', hoja: 'Esperanza', grupo: '3-8 años' },
  { name: 'William Fernando Flores Pereira',         username: 'william',   password: 'william2026',   email: 'william@cdi.sv',   hoja: 'William',   grupo: '9-11 años' },
  { name: 'Alisson Dinora Bermudez Luna',            username: 'alisson',   password: 'alisson2026',   email: 'alisson@cdi.sv',   hoja: 'Alisson',   grupo: '9-11 años' },
  { name: 'Maria Eunice Flores Lopez',               username: 'eunice',    password: 'eunice2026',    email: 'eunice@cdi.sv',    hoja: 'Eunice',    grupo: '15-18 años' },
];

const hojaIds = {};

console.log('\n=== CREANDO CUENTAS DE TUTORES ===\n');

for (const t of tutores) {
  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(t.username);
  if (existing) {
    // Actualizar contraseña por si acaso
    const hash = bcrypt.hashSync(t.password, 10);
    db.prepare('UPDATE users SET password_hash=?, name=?, email=?, role=?, status=? WHERE username=?')
      .run(hash, t.name, t.email, 'tutor', 'activo', t.username);
    hojaIds[t.hoja] = { id: existing.id, grupo: t.grupo };
    console.log(`  [ACTUALIZADO] ${t.username} → id:${existing.id}`);
  } else {
    const hash = bcrypt.hashSync(t.password, 10);
    const r = db.prepare('INSERT INTO users (name, email, username, password_hash, role, status) VALUES (?,?,?,?,?,?)')
      .run(t.name, t.email, t.username, hash, 'tutor', 'activo');
    hojaIds[t.hoja] = { id: r.lastInsertRowid, grupo: t.grupo };
    console.log(`  [CREADO]     ${t.username} → id:${r.lastInsertRowid}`);
  }
}

// ─── IMPORTAR BENEFICIARIOS ───────────────────────────────────────────────────
console.log('\n=== IMPORTANDO BENEFICIARIOS ===\n');

const EXCEL_PATH = path.join(__dirname, 'Administrativo/Benefiarios/Listados tutores 2026.xlsx');
const wb = XLSX.readFile(EXCEL_PATH);

function separar(nombre) {
  const partes = nombre.trim().split(/\s+/);
  if (partes.length <= 2) return [partes[0], partes[1] || partes[0]];
  const mid = Math.ceil(partes.length / 2);
  return [partes.slice(0, mid).join(' '), partes.slice(mid).join(' ')];
}

let totalCreados = 0, totalOmitidos = 0, totalErr = 0;

for (const sheetName of wb.SheetNames) {
  const info = hojaIds[sheetName];
  if (!info) { console.log(`  SKIP ${sheetName}`); continue; }

  const ws = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null });

  let creados = 0, omitidos = 0;

  for (const row of rows) {
    const cod = row[1], nom = row[2];
    if (!cod || !nom) continue;
    const codStr = String(cod).trim();
    const nomStr = String(nom).trim();
    if (codStr.toLowerCase().includes('codigo') || codStr.toLowerCase().includes('código')) continue;
    if (nomStr.toLowerCase() === 'nombre') continue;

    const existing = db.prepare('SELECT id FROM beneficiaries WHERE code=?').get(codStr);
    if (existing) { omitidos++; continue; }

    const [fn, ln] = separar(nomStr);
    try {
      db.prepare(`INSERT INTO beneficiaries (code, first_name, last_name, birth_date, gender, tutor_id, grupo_edad, status)
                  VALUES (?,?,?,'2015-01-01',NULL,?,?,'activo')`)
        .run(codStr, fn, ln, info.id, info.grupo);
      creados++;
    } catch(e) {
      console.log(`    ERROR ${codStr}: ${e.message}`);
      totalErr++;
    }
  }

  console.log(`  Hoja "${sheetName}": ${creados} creados, ${omitidos} ya existían`);
  totalCreados += creados;
  totalOmitidos += omitidos;
}

console.log(`\n✅ TOTAL: ${totalCreados} beneficiarios creados, ${totalOmitidos} omitidos, ${totalErr} errores\n`);

// ─── RESUMEN FINAL ────────────────────────────────────────────────────────────
console.log('=== CREDENCIALES DE ACCESO ===\n');
const allUsers = db.prepare("SELECT id, username, name, role FROM users ORDER BY id").all();
for (const u of allUsers) {
  const pwd = u.username === 'admin' ? 'admin123'
    : u.username === 'esperanza' ? 'esperanza2026'
    : u.username === 'william'   ? 'william2026'
    : u.username === 'alisson'   ? 'alisson2026'
    : u.username === 'eunice'    ? 'eunice2026'
    : '(desconocida)';
  console.log(`  ${u.role.padEnd(12)} | usuario: ${u.username.padEnd(12)} | contraseña: ${pwd}`);
}
console.log('');

