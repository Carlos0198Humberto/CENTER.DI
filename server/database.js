const { Database: RawDatabase } = require('node-sqlite3-wasm');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');

// ─── RUTA DE LA BASE DE DATOS ─────────────────────────────────────────────────
const isDev = process.env.NODE_ENV === 'development';

function getDbDir() {
  if (isDev) return path.join(__dirname, '../datos');
  try {
    const electron = require('electron');
    const userData = electron.app?.getPath('userData');
    if (userData) return path.join(userData, 'datos');
  } catch { /* no electron en dev */ }
  return path.join(__dirname, '../datos');
}

const dbDir = getDbDir();
if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });
const dbPath = path.join(dbDir, 'centerdi.db');

// ─── WRAPPER DE COMPATIBILIDAD CON better-sqlite3 ────────────────────────────
// node-sqlite3-wasm tiene API similar pero no idéntica.
// Este wrapper expone exactamente la misma API que better-sqlite3 usamos:
//   db.prepare('SQL').run(val1, val2, ...)  → { lastInsertRowid, changes }
//   db.prepare('SQL').get(val1, val2, ...)  → row | undefined
//   db.prepare('SQL').all(val1, val2, ...) → row[]
//   db.exec('...')
//   db.pragma('...')

const raw = new RawDatabase(dbPath);

function toArray(args) {
  if (!args || args.length === 0) return [];
  // Si el primer argumento ya es un array, úsalo directamente
  if (args.length === 1 && Array.isArray(args[0])) return args[0];
  return Array.from(args);
}

const db = {
  // Ejecutar SQL directamente (múltiples sentencias permitidas)
  exec(sql) {
    raw.exec(sql);
  },

  // PRAGMA al estilo better-sqlite3: db.pragma('foreign_keys = ON')
  pragma(stmt) {
    raw.exec(`PRAGMA ${stmt}`);
  },

  // Preparar sentencia → retorna objeto con .run / .get / .all
  prepare(sql) {
    return {
      run(...args) {
        const params = toArray(args);
        raw.run(sql, params.length ? params : undefined);
        // Obtener lastInsertRowid y changes como better-sqlite3
        const lastInsertRowid = raw.get('SELECT last_insert_rowid() as id')?.id ?? 0;
        const changes = raw.get('SELECT changes() as c')?.c ?? 0;
        return { lastInsertRowid, changes };
      },
      get(...args) {
        const params = toArray(args);
        return raw.get(sql, params.length ? params : undefined);
      },
      all(...args) {
        const params = toArray(args);
        return raw.all(sql, params.length ? params : undefined) ?? [];
      },
    };
  },
};

// ─── ACTIVAR PRAGMA DE RENDIMIENTO ───────────────────────────────────────────
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// ─── CREAR TABLAS ─────────────────────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('superadmin','directora','patrocinio','tutor','cocinera')),
    photo_path TEXT,
    phone TEXT,
    dui TEXT,
    birth_date TEXT,
    address TEXT,
    work_start TEXT DEFAULT '08:00',
    work_end TEXT DEFAULT '17:00',
    entry_date TEXT,
    status TEXT DEFAULT 'activo' CHECK(status IN ('activo','inactivo')),
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE IF NOT EXISTS user_courses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_name TEXT NOT NULL,
    institution TEXT,
    date_completed TEXT,
    duration TEXT,
    certificate_path TEXT,
    observations TEXT,
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE IF NOT EXISTS beneficiaries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE NOT NULL,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    birth_date TEXT,
    gender TEXT CHECK(gender IN ('masculino','femenino')),
    phone TEXT,
    guardian_name TEXT,
    guardian_relation TEXT,
    location TEXT,
    education_level TEXT,
    tutor_id INTEGER REFERENCES users(id),
    entry_date TEXT,
    status TEXT DEFAULT 'activo' CHECK(status IN ('activo','egresado','inactivo')),
    photo_path TEXT,
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE IF NOT EXISTS health_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    beneficiary_id INTEGER NOT NULL REFERENCES beneficiaries(id) ON DELETE CASCADE,
    weight REAL,
    height REAL,
    bmi REAL,
    nutritional_status TEXT,
    vaccines_status TEXT CHECK(vaccines_status IN ('si','no','parcial')),
    observations TEXT,
    recorded_at TEXT DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE IF NOT EXISTS plannings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tutor_id INTEGER NOT NULL REFERENCES users(id),
    beneficiary_id INTEGER REFERENCES beneficiaries(id) ON DELETE CASCADE,
    month INTEGER NOT NULL,
    year INTEGER NOT NULL,
    week TEXT,
    theme TEXT,
    objective TEXT,
    activities TEXT,
    materials_json TEXT DEFAULT '[]',
    observations TEXT,
    status TEXT DEFAULT 'borrador' CHECK(status IN ('borrador','enviada')),
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE IF NOT EXISTS documents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    beneficiary_id INTEGER NOT NULL REFERENCES beneficiaries(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    type TEXT,
    file_path TEXT NOT NULL,
    uploaded_by INTEGER REFERENCES users(id),
    uploaded_at TEXT DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE IF NOT EXISTS tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tutor_id INTEGER NOT NULL REFERENCES users(id),
    month INTEGER NOT NULL,
    year INTEGER NOT NULL,
    materials_json TEXT DEFAULT '[]',
    status TEXT DEFAULT 'pendiente' CHECK(status IN ('pendiente','en_revision','aprobado','rechazado')),
    director_observations TEXT,
    created_at TEXT DEFAULT (datetime('now','localtime')),
    updated_at TEXT DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE IF NOT EXISTS employee_documents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    file_path TEXT NOT NULL,
    uploaded_at TEXT DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE IF NOT EXISTS activity_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id),
    action TEXT NOT NULL,
    module TEXT,
    details TEXT,
    timestamp TEXT DEFAULT (datetime('now','localtime'))
  );

  -- Asistencia diaria (2027-2037)
  CREATE TABLE IF NOT EXISTS asistencia (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    beneficiario_id INTEGER NOT NULL REFERENCES beneficiaries(id) ON DELETE CASCADE,
    anio INTEGER NOT NULL,
    mes INTEGER NOT NULL,
    dia INTEGER NOT NULL,
    estado TEXT DEFAULT 'presente' CHECK(estado IN ('presente','ausente','justificada','feriado')),
    observacion TEXT,
    registrado_por INTEGER REFERENCES users(id),
    created_at TEXT DEFAULT (datetime('now','localtime')),
    UNIQUE(beneficiario_id, anio, mes, dia)
  );

  -- Escolaridad
  CREATE TABLE IF NOT EXISTS escolaridad (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    beneficiario_id INTEGER NOT NULL REFERENCES beneficiaries(id) ON DELETE CASCADE,
    periodo TEXT NOT NULL,
    escuela TEXT,
    grado TEXT,
    turno TEXT CHECK(turno IN ('manana','tarde','completo','ninguno')),
    observaciones TEXT,
    registrado_por INTEGER REFERENCES users(id),
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );

  -- Beneficios entregados
  CREATE TABLE IF NOT EXISTS beneficios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    beneficiario_id INTEGER NOT NULL REFERENCES beneficiaries(id) ON DELETE CASCADE,
    tipo TEXT NOT NULL CHECK(tipo IN ('regalo_regular','regalo_extraordinario','medicina','utiles_escolares','ayuda_especial','otro')),
    fecha TEXT NOT NULL,
    descripcion TEXT,
    monto TEXT,
    observaciones TEXT,
    registrado_por INTEGER REFERENCES users(id),
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );

  -- Registro fotográfico de beneficiarios
  CREATE TABLE IF NOT EXISTS fotografias (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    beneficiario_id INTEGER NOT NULL REFERENCES beneficiaries(id) ON DELETE CASCADE,
    foto_path TEXT NOT NULL,
    fecha TEXT NOT NULL,
    tipo TEXT DEFAULT 'actualizacion' CHECK(tipo IN ('actualizacion','evento','identificacion','actividad','regalo_regular','regalo_extraordinario','regalo_navideno')),
    observaciones TEXT,
    registrado_por INTEGER REFERENCES users(id),
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );

  -- Indicadores de salud completos (formulario CDI)
  CREATE TABLE IF NOT EXISTS indicadores_salud (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    beneficiario_id INTEGER NOT NULL REFERENCES beneficiaries(id) ON DELETE CASCADE,
    periodo TEXT,
    fecha_chequeo_medico TEXT,
    grado_nutricion TEXT,
    fecha_desparasitacion TEXT,
    examenes_realizados TEXT,
    fecha_compassion TEXT,
    apoyo_medicinas INTEGER DEFAULT 0,
    apoyo_nutricion INTEGER DEFAULT 0,
    caso_especial TEXT,
    observaciones TEXT,
    registrado_por INTEGER REFERENCES users(id),
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );

  -- Documentos generados (constancias, permisos)
  CREATE TABLE IF NOT EXISTS documentos_generados (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    beneficiario_id INTEGER NOT NULL REFERENCES beneficiaries(id) ON DELETE CASCADE,
    tipo TEXT NOT NULL CHECK(tipo IN ('constancia','permiso','carta','invitacion','otro')),
    motivo TEXT,
    fecha_generacion TEXT DEFAULT (datetime('now','localtime')),
    doc_path TEXT,
    generado_por INTEGER REFERENCES users(id)
  );

  -- Currícula / Planificación CDI
  CREATE TABLE IF NOT EXISTS curricula (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tutor_id INTEGER NOT NULL REFERENCES users(id),
    anio INTEGER NOT NULL,
    mes INTEGER NOT NULL,
    semana INTEGER,
    fecha_ejecucion TEXT,
    area_desarrollo TEXT,
    unidad TEXT,
    leccion_num TEXT,
    nombre_leccion TEXT,
    observaciones TEXT,
    logros TEXT,
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );
`);

// ─── MIGRACIONES: agregar columnas nuevas si la BD ya existía ───────────────
const existingCols = db.prepare("PRAGMA table_info(users)").all().map(c => c.name);
const newUserCols = [
  { name: 'birth_date',     def: 'TEXT' },
  { name: 'address',        def: 'TEXT' },
  { name: 'work_start',     def: "TEXT DEFAULT '08:00'" },
  { name: 'work_end',       def: "TEXT DEFAULT '17:00'" },
  { name: 'password_plain', def: 'TEXT' },
];
for (const col of newUserCols) {
  if (!existingCols.includes(col.name)) {
    db.exec(`ALTER TABLE users ADD COLUMN ${col.name} ${col.def}`);
    console.log(`✅ Columna agregada a users: ${col.name}`);
  }
}

// Migración de employee_documents (doc_type y observations)
const empDocCols = db.prepare("PRAGMA table_info(employee_documents)").all().map(c => c.name);
if (!empDocCols.includes('doc_type'))    db.exec('ALTER TABLE employee_documents ADD COLUMN doc_type TEXT');
if (!empDocCols.includes('observations')) db.exec('ALTER TABLE employee_documents ADD COLUMN observations TEXT');

// Migración de beneficiaries
const benCols = db.prepare("PRAGMA table_info(beneficiaries)").all().map(c => c.name);
if (!benCols.includes('whatsapp'))         db.exec('ALTER TABLE beneficiaries ADD COLUMN whatsapp TEXT');
if (!benCols.includes('grupo_edad'))       db.exec('ALTER TABLE beneficiaries ADD COLUMN grupo_edad TEXT');
if (!benCols.includes('regalo_navideno'))  db.exec("ALTER TABLE beneficiaries ADD COLUMN regalo_navideno TEXT DEFAULT 'sin_seleccionar'");
if (!benCols.includes('regalo_talla'))     db.exec('ALTER TABLE beneficiaries ADD COLUMN regalo_talla TEXT');
if (!benCols.includes('regalo_notas'))     db.exec('ALTER TABLE beneficiaries ADD COLUMN regalo_notas TEXT');

// ── Migración fotografias: CHECK constraint tipo (agregar tipos regalo) ────────
try {
  const fotoSchema = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='fotografias'").get();
  if (fotoSchema && fotoSchema.sql && !fotoSchema.sql.includes('regalo_regular')) {
    console.log('🔧 Migrando tabla fotografias (nuevo constraint tipo)...');
    db.exec(`ALTER TABLE fotografias RENAME TO _fotografias_old`);
    db.exec(`
      CREATE TABLE fotografias (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        beneficiario_id INTEGER NOT NULL REFERENCES beneficiaries(id) ON DELETE CASCADE,
        foto_path TEXT NOT NULL,
        fecha TEXT NOT NULL,
        tipo TEXT DEFAULT 'actualizacion' CHECK(tipo IN (
          'actualizacion','evento','identificacion','actividad',
          'regalo_regular','regalo_extraordinario','regalo_navideno'
        )),
        observaciones TEXT,
        nota TEXT,
        registrado_por INTEGER REFERENCES users(id),
        created_at TEXT DEFAULT (datetime('now','localtime'))
      )
    `);
    db.exec(`
      INSERT INTO fotografias (id,beneficiario_id,foto_path,fecha,tipo,observaciones,registrado_por,created_at)
      SELECT id,beneficiario_id,foto_path,fecha,tipo,observaciones,registrado_por,created_at FROM _fotografias_old
    `);
    db.exec(`DROP TABLE _fotografias_old`);
    console.log('✅ Tabla fotografias migrada correctamente.');
  }
} catch(e) { console.error('Error en migración fotografias:', e.message); }

// ── Migración fotografias: columna nota ────────────────────────────────────────
const fotoCols = db.prepare("PRAGMA table_info(fotografias)").all().map(c => c.name);
if (!fotoCols.includes('nota')) db.exec('ALTER TABLE fotografias ADD COLUMN nota TEXT');

// ── Migración indicadores_salud: peso, talla, medicamentos ────────────────────
const indCols = db.prepare("PRAGMA table_info(indicadores_salud)").all().map(c => c.name);
if (!indCols.includes('peso_libras'))    db.exec('ALTER TABLE indicadores_salud ADD COLUMN peso_libras REAL');
if (!indCols.includes('talla_cm'))       db.exec('ALTER TABLE indicadores_salud ADD COLUMN talla_cm REAL');
if (!indCols.includes('medicamentos'))   db.exec('ALTER TABLE indicadores_salud ADD COLUMN medicamentos TEXT');

// ── Tabla recibos ──────────────────────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS recibos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tipo TEXT DEFAULT 'egreso' CHECK(tipo IN ('egreso','voucher')),
    numero_recibo TEXT,
    monto TEXT,
    concepto TEXT,
    nombre_recibido TEXT,
    dui TEXT,
    telefono TEXT,
    direccion TEXT,
    fecha TEXT,
    dui_frente_path TEXT,
    dui_reverso_path TEXT,
    observaciones TEXT,
    registrado_por INTEGER REFERENCES users(id),
    created_at TEXT DEFAULT (datetime('now','localtime'))
  )
`);

// ── Tabla modulo_documentos (slots de archivos genéricos) ─────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS modulo_documentos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    modulo TEXT NOT NULL,
    slot_id TEXT NOT NULL,
    slot_label TEXT NOT NULL,
    archivo_nombre TEXT,
    archivo_path TEXT,
    tipo_archivo TEXT,
    subido_por INTEGER REFERENCES users(id),
    subido_at TEXT DEFAULT (datetime('now','localtime')),
    UNIQUE(modulo, slot_id)
  )
`);

// ── Tabla ISR (Retención de Renta) ────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS isr_registros (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    mes INTEGER NOT NULL,
    anio INTEGER NOT NULL,
    nombre TEXT NOT NULL,
    dui TEXT,
    telefono TEXT,
    numero_cheque TEXT,
    fecha TEXT,
    monto_base REAL NOT NULL,
    isr REAL,
    liquido REAL,
    detalle TEXT,
    entrego_factura TEXT DEFAULT 'NO',
    cdi TEXT DEFAULT 'CDI ES 0030',
    registrado_por INTEGER REFERENCES users(id),
    created_at TEXT DEFAULT (datetime('now','localtime'))
  )
`);

// ── Migración: nuevos roles (psicologa, nutricionista) + clases_virtuales_activo ─
try {
  // Primero: recovery si una migración anterior quedó a medias (_users_v2 existe pero users no)
  const usersExiste = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='users'").get();
  const backupExiste = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='_users_v2'").get();
  if (!usersExiste && backupExiste) {
    console.log('🔧 Recuperando tabla users desde backup...');
    db.pragma('foreign_keys = OFF');
    db.pragma('legacy_alter_table = ON');
    db.exec(`ALTER TABLE _users_v2 RENAME TO users`);
    db.pragma('legacy_alter_table = OFF');
    db.pragma('foreign_keys = ON');
    console.log('✅ users recuperada desde _users_v2.');
  }

  // Luego: migración normal si falta la columna/rol psicologa
  const usersSchema = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='users'").get();
  if (usersSchema?.sql && !usersSchema.sql.includes('psicologa')) {
    console.log('🔧 Migrando tabla users (nuevos roles profesionales)...');
    db.pragma('foreign_keys = OFF');
    // legacy_alter_table = ON evita que SQLite reescriba las FK de otras tablas al renombrar
    db.pragma('legacy_alter_table = ON');
    db.exec(`ALTER TABLE users RENAME TO _users_v2`);
    db.exec(`
      CREATE TABLE users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('superadmin','directora','patrocinio','tutor','cocinera','psicologa','nutricionista')),
        clases_virtuales_activo INTEGER DEFAULT 0,
        photo_path TEXT,
        phone TEXT,
        dui TEXT,
        birth_date TEXT,
        address TEXT,
        work_start TEXT DEFAULT '08:00',
        work_end TEXT DEFAULT '17:00',
        entry_date TEXT,
        status TEXT DEFAULT 'activo' CHECK(status IN ('activo','inactivo')),
        created_at TEXT DEFAULT (datetime('now','localtime'))
      )
    `);
    db.exec(`
      INSERT INTO users (id,name,email,username,password_hash,role,clases_virtuales_activo,
        photo_path,phone,dui,birth_date,address,work_start,work_end,entry_date,status,created_at)
      SELECT id,name,email,username,password_hash,
        CASE WHEN role IN ('superadmin','directora','patrocinio','tutor','cocinera','psicologa','nutricionista')
             THEN role ELSE 'tutor' END,
        0,
        photo_path,phone,dui,birth_date,address,
        COALESCE(work_start,'08:00'),COALESCE(work_end,'17:00'),
        entry_date,COALESCE(status,'activo'),created_at FROM _users_v2
    `);
    db.exec(`DROP TABLE _users_v2`);
    db.pragma('legacy_alter_table = OFF');
    db.pragma('foreign_keys = ON');
    console.log('✅ Tabla users migrada con roles psicologa/nutricionista.');
  }
} catch(e) {
  console.error('Error migración users roles:', e.message);
  // Intentar recovery si algo falló
  try {
    const backupExiste2 = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='_users_v2'").get();
    const usersExiste2 = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='users'").get();
    if (backupExiste2 && !usersExiste2) {
      db.pragma('foreign_keys = OFF');
      db.exec(`ALTER TABLE _users_v2 RENAME TO users`);
      db.pragma('foreign_keys = ON');
      console.log('✅ Recovery: users restaurada desde _users_v2.');
    }
  } catch(e2) { console.error('Error en recovery:', e2.message); }
}

// Agregar clases_virtuales_activo si falta (BD ya migrada por otra vía)
try {
  const ucols = db.prepare("PRAGMA table_info(users)").all().map(c => c.name);
  if (!ucols.includes('clases_virtuales_activo'))
    db.exec('ALTER TABLE users ADD COLUMN clases_virtuales_activo INTEGER DEFAULT 0');
} catch(e) {}

// ── Migración: UNIQUE constraint en tickets(tutor_id, month, year) ─────────────
// Garantiza que no puedan existir dos tickets del mismo tutor para el mismo mes/año.
// Si ya existen duplicados, conserva solo el más reciente de cada grupo.
try {
  const ticketIdx = db.prepare(
    "SELECT name FROM sqlite_master WHERE type='index' AND name='uq_tickets_tutor_month_year'"
  ).get();
  if (!ticketIdx) {
    // Deduplicar conservando el registro de mayor ID (más reciente)
    db.exec(`
      DELETE FROM tickets WHERE id NOT IN (
        SELECT MAX(id) FROM tickets GROUP BY tutor_id, month, year
      )
    `);
    db.exec(`
      CREATE UNIQUE INDEX uq_tickets_tutor_month_year
      ON tickets(tutor_id, month, year)
    `);
    console.log('✅ UNIQUE index creado en tickets(tutor_id, month, year).');
  }
} catch(e) {
  console.error('Error creando UNIQUE index en tickets:', e.message);
}

// ── Tabla horario semanal (editable desde admin) ──────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS horario_semanal (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dia_semana INTEGER NOT NULL CHECK(dia_semana BETWEEN 1 AND 7),
    hora_inicio TEXT NOT NULL,
    hora_fin TEXT,
    tutores_nombres TEXT NOT NULL,
    titulo TEXT NOT NULL,
    grupo TEXT,
    tipo TEXT DEFAULT 'Clase presencial',
    color TEXT DEFAULT 'blue',
    activo INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now','localtime'))
  )
`);

// Seed horario base si está vacío
const horarioExiste = db.prepare("SELECT id FROM horario_semanal LIMIT 1").get();
if (!horarioExiste) {
  const entries = [
    [1,'08:00','10:30','Alisson & William','Clases Lunes AM','12–14 años','Clase presencial','blue'],
    [1,'13:00','15:30','Alisson & William','Clases Lunes PM','12–14 años','Clase presencial','blue'],
    [3,'08:00','10:30','Esperanza & Eunice','Clases Miércoles AM','3–8 años','Clase presencial','green'],
    [3,'13:00','15:30','Esperanza & Eunice','Clases Miércoles PM','3–8 años','Clase presencial','green'],
    [4,'09:00','11:00','Staff CDI','Taller de Natación','Todos los grupos','Taller','cyan'],
    [5,'09:00','11:00','William & Esperanza','Clases Viernes','Grupos combinados','Clase presencial','purple'],
  ];
  entries.forEach(([dia,hi,hf,tutores,titulo,grupo,tipo,color]) => {
    db.prepare(`INSERT INTO horario_semanal (dia_semana,hora_inicio,hora_fin,tutores_nombres,titulo,grupo,tipo,color)
      VALUES (?,?,?,?,?,?,?,?)`).run(dia,hi,hf,tutores,titulo,grupo,tipo,color);
  });
  console.log('✅ Horario semanal base sembrado.');
}

// ── Tablas Intervenciones Profesionales ───────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS interv_sesiones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    profesional_id INTEGER NOT NULL REFERENCES users(id),
    beneficiario_id INTEGER NOT NULL REFERENCES beneficiaries(id),
    tipo TEXT NOT NULL CHECK(tipo IN ('psicologia','nutricion')),
    fecha TEXT NOT NULL,
    anio INTEGER NOT NULL,
    mes INTEGER NOT NULL,
    observaciones TEXT,
    recomendaciones TEXT,
    indicacion TEXT,
    actividad_asignada TEXT,
    proxima_cita TEXT,
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE IF NOT EXISTS interv_tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sesion_id INTEGER REFERENCES interv_sesiones(id) ON DELETE SET NULL,
    profesional_id INTEGER NOT NULL REFERENCES users(id),
    beneficiario_id INTEGER NOT NULL REFERENCES beneficiaries(id),
    tipo TEXT NOT NULL CHECK(tipo IN ('receta','indicacion','actividad','reporte')),
    titulo TEXT,
    contenido TEXT NOT NULL,
    estado TEXT DEFAULT 'generado' CHECK(estado IN ('generado','entregado','completado')),
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );
`);

// ── Tablas Intervenciones Profesionales (esquema extendido) ───────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS interv_prof_sesiones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    beneficiario_id INTEGER NOT NULL REFERENCES beneficiaries(id),
    profesional_id INTEGER NOT NULL REFERENCES users(id),
    tipo TEXT NOT NULL CHECK(tipo IN ('psicologia','nutricion')),
    fecha TEXT NOT NULL,
    anio INTEGER NOT NULL,
    motivo TEXT,
    observaciones TEXT,
    diagnostico TEXT,
    plan_siguiente TEXT,
    archivo_path TEXT,
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE IF NOT EXISTS interv_prof_tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sesion_id INTEGER REFERENCES interv_prof_sesiones(id) ON DELETE SET NULL,
    beneficiario_id INTEGER NOT NULL REFERENCES beneficiaries(id),
    profesional_id INTEGER NOT NULL REFERENCES users(id),
    tipo_ticket TEXT NOT NULL CHECK(tipo_ticket IN ('receta','indicacion','actividad','reporte','consulta')),
    titulo TEXT,
    contenido TEXT NOT NULL,
    indicaciones TEXT,
    fecha_seguimiento TEXT,
    estado TEXT DEFAULT 'generado' CHECK(estado IN ('generado','entregado','completado')),
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE IF NOT EXISTS interv_prof_actividades (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    profesional_id INTEGER NOT NULL REFERENCES users(id),
    tipo TEXT NOT NULL CHECK(tipo IN ('psicologia','nutricion')),
    anio INTEGER NOT NULL,
    mes INTEGER NOT NULL,
    titulo TEXT NOT NULL,
    descripcion TEXT,
    participantes INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );
`);

// ── Carpetas y documentos de profesionales ────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS prof_carpetas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    nombre TEXT NOT NULL,
    color TEXT DEFAULT 'blue',
    orden INTEGER DEFAULT 0,
    creado_por INTEGER REFERENCES users(id),
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE IF NOT EXISTS prof_documentos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    carpeta_id INTEGER NOT NULL REFERENCES prof_carpetas(id) ON DELETE CASCADE,
    nombre TEXT NOT NULL,
    archivo_path TEXT NOT NULL,
    tipo_archivo TEXT,
    tamano INTEGER,
    subido_por INTEGER REFERENCES users(id),
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );
`);

// ── Seed: carpetas por defecto para cada profesional ──────────────────────────
try {
  const profesionales = db.prepare(
    "SELECT id, name FROM users WHERE role IN ('psicologa','nutricionista') AND status='activo'"
  ).all();

  const CARPETAS_DEFAULT = [
    { nombre: 'Carta de Compromiso',      color: 'indigo', orden: 1 },
    { nombre: 'Contratos y Acuerdos',     color: 'blue',   orden: 2 },
    { nombre: 'Evaluaciones',             color: 'purple', orden: 3 },
    { nombre: 'Planificación Mensual',    color: 'emerald',orden: 4 },
    { nombre: 'Registro de Sesiones',     color: 'cyan',   orden: 5 },
    { nombre: 'Correspondencia',          color: 'orange', orden: 6 },
  ];

  for (const prof of profesionales) {
    const yaTiene = db.prepare(
      "SELECT id FROM prof_carpetas WHERE user_id = ? LIMIT 1"
    ).get(prof.id);
    if (!yaTiene) {
      for (const c of CARPETAS_DEFAULT) {
        db.prepare(`
          INSERT INTO prof_carpetas (user_id, nombre, color, orden)
          VALUES (?, ?, ?, ?)
        `).run(prof.id, c.nombre, c.color, c.orden);
      }
      console.log(`✅ Carpetas creadas para: ${prof.name}`);
    }
  }
} catch(e) { console.error('Error seed carpetas profesionales:', e.message); }

// ── Tabla permisos de empleados ───────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS permisos_empleados (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    solicitante_id INTEGER NOT NULL REFERENCES users(id),
    nombre TEXT NOT NULL,
    puesto TEXT,
    dui TEXT,
    fecha_permiso TEXT NOT NULL,
    motivo TEXT,
    firma_path TEXT,
    estado TEXT DEFAULT 'pendiente' CHECK(estado IN ('pendiente','aprobado','rechazado')),
    observacion_director TEXT,
    created_at TEXT DEFAULT (datetime('now','localtime'))
  )
`);

// ── Intervenciones del programa CDI (por año) ─────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS agenda_intervenciones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    anio INTEGER NOT NULL,
    eje TEXT NOT NULL,
    intervencion TEXT NOT NULL,
    dias_sugeridos TEXT,
    notas TEXT,
    orden INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE IF NOT EXISTS agenda_tareas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    titulo TEXT NOT NULL,
    descripcion TEXT,
    dia_semana INTEGER,
    hora_inicio TEXT,
    hora_fin TEXT,
    categoria TEXT DEFAULT 'tarea',
    completada INTEGER DEFAULT 0,
    semana_iso TEXT,
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE IF NOT EXISTS clases_virtuales (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tutor_id INTEGER NOT NULL REFERENCES users(id),
    co_tutor_id INTEGER REFERENCES users(id),
    titulo TEXT NOT NULL,
    descripcion TEXT,
    fecha TEXT,
    hora TEXT,
    link_clase TEXT,
    plataforma TEXT DEFAULT 'Zoom',
    estado TEXT DEFAULT 'programada' CHECK(estado IN ('programada','realizada','cancelada')),
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE IF NOT EXISTS clase_evidencias (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    clase_id INTEGER NOT NULL REFERENCES clases_virtuales(id) ON DELETE CASCADE,
    foto_path TEXT NOT NULL,
    observaciones TEXT,
    subido_por INTEGER REFERENCES users(id),
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );
`);

// ── Seed intervenciones CDI (si aún no existen) ───────────────────────────────
const interv2025 = db.prepare("SELECT id FROM agenda_intervenciones WHERE anio=2025 LIMIT 1").get();
if (!interv2025) {
  const ejeAlf = 'Alfabetismo';
  [
    [2025, ejeAlf, 'Buen Trato en Familia', 1],
    [2025, ejeAlf, 'Jugando nos Fortalecemos', 2],
    [2025, ejeAlf, 'Lectura y Escritura', 3],
    [2026, 'Salud Sexual y Reproductiva', '', 1],
    [2026, 'Salud Sexual y Reproductiva', '', 2],
    [2027, 'Salud General', '', 1],
    [2027, 'Salud General', '', 2],
  ].forEach(([anio, eje, intervencion, orden]) => {
    db.prepare(`INSERT INTO agenda_intervenciones (anio, eje, intervencion, orden) VALUES (?,?,?,?)`)
      .run(anio, eje, intervencion, orden);
  });
  console.log('✅ Intervenciones CDI sembradas.');
}

// ── Tabla de limpieza (asignación de días por persona) ────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS limpieza_asignaciones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    dia_semana INTEGER NOT NULL CHECK(dia_semana BETWEEN 0 AND 6),
    activo     INTEGER DEFAULT 1,
    notas      TEXT,
    asignado_por INTEGER REFERENCES users(id),
    created_at TEXT DEFAULT (datetime('now','localtime')),
    UNIQUE(user_id)
  );

  CREATE TABLE IF NOT EXISTS limpieza_registro (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER NOT NULL REFERENCES users(id),
    fecha       TEXT NOT NULL,
    completado  INTEGER DEFAULT 0,
    observacion TEXT,
    created_at  TEXT DEFAULT (datetime('now','localtime'))
  );
`);

// ── Tabla de tarjetas de regalo ───────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS tarjetas_regalo (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    beneficiario_id   INTEGER NOT NULL REFERENCES beneficiaries(id),
    tipo              TEXT NOT NULL CHECK(tipo IN ('regular','extraordinario')),
    monto             TEXT NOT NULL,
    dia_presentacion  TEXT,
    mes               INTEGER NOT NULL,
    anio              INTEGER NOT NULL,
    impresa           INTEGER DEFAULT 0,
    generado_por      INTEGER REFERENCES users(id),
    created_at        TEXT DEFAULT (datetime('now','localtime'))
  );
`);

// ── Tablas Módulo Salud ───────────────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS chequeos_medicos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    beneficiario_id INTEGER NOT NULL REFERENCES beneficiaries(id) ON DELETE CASCADE,
    anio INTEGER NOT NULL,
    mes INTEGER NOT NULL,
    examen_sangre INTEGER DEFAULT 0,
    examen_orina INTEGER DEFAULT 0,
    examen_hemoglobina INTEGER DEFAULT 0,
    examen_heces INTEGER DEFAULT 0,
    examen_colesterol INTEGER DEFAULT 0,
    examen_glucosa INTEGER DEFAULT 0,
    examen_otro TEXT,
    observaciones TEXT,
    foto_path TEXT,
    registrado_por INTEGER REFERENCES users(id),
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE IF NOT EXISTS consultas_medicas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    beneficiario_id INTEGER NOT NULL REFERENCES beneficiaries(id) ON DELETE CASCADE,
    fecha TEXT NOT NULL,
    peso_kg REAL,
    talla_cm REAL,
    temperatura REAL,
    presion_arterial TEXT,
    diagnostico TEXT,
    medicamentos TEXT,
    recomendaciones TEXT,
    proxima_consulta TEXT,
    foto_comprobante_path TEXT,
    registrado_por INTEGER REFERENCES users(id),
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );
`);

// ─── SEED: crear superadmin si no existe ─────────────────────────────────────
const adminExists = db.prepare("SELECT id, password_plain FROM users WHERE username = 'admin'").get();
if (!adminExists) {
  const adminPass = 'admin2027';
  const hash = bcrypt.hashSync(adminPass, 10);
  db.prepare(`
    INSERT INTO users (name, email, username, password_hash, password_plain, role, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run('Administrador', 'admin@centerdi.sv', 'admin', hash, adminPass, 'superadmin', 'activo');
  console.log('✅ Usuario admin creado — usuario: admin | contraseña: admin2027');
} else if (!adminExists.password_plain) {
  db.prepare("UPDATE users SET password_plain = 'admin2027' WHERE username = 'admin'").run();
}

// ─── SEED: directora ──────────────────────────────────────────────────────────
const directoraExists = db.prepare("SELECT id, password_plain FROM users WHERE username = 'yessenia'").get();
if (!directoraExists) {
  const dPass = 'yessenia2027';
  const hash = bcrypt.hashSync(dPass, 10);
  db.prepare(`
    INSERT INTO users (name, email, username, password_hash, password_plain, role, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run('Yessenia de los Ángeles Velásquez de Márquez', 'cdies0030@gmail.com', 'yessenia', hash, dPass, 'directora', 'activo');
  console.log('✅ Directora creada — usuario: yessenia | contraseña: yessenia2027');
} else if (!directoraExists.password_plain) {
  db.prepare("UPDATE users SET password_plain = 'yessenia2027' WHERE username = 'yessenia'").run();
}

// ── Semilla: 2 Psicólogas + 2 Nutricionistas ─────────────────────────────────
const profSeed = [
  { name: 'María José Hernández',   email: 'psicologa1@cdi.sv',     username: 'psicologa1',     pass: 'psico2027',  role: 'psicologa'     },
  { name: 'Carmen Sofía Rodríguez', email: 'psicologa2@cdi.sv',     username: 'psicologa2',     pass: 'psico2027',  role: 'psicologa'     },
  { name: 'Ana Beatriz Gutiérrez',  email: 'nutricionista1@cdi.sv', username: 'nutricionista1', pass: 'nutri2027',  role: 'nutricionista' },
  { name: 'Laura Daniela Flores',   email: 'nutricionista2@cdi.sv', username: 'nutricionista2', pass: 'nutri2027',  role: 'nutricionista' },
];
profSeed.forEach(p => {
  const existe = db.prepare("SELECT id, password_plain FROM users WHERE username = ?").get(p.username);
  if (!existe) {
    const h = bcrypt.hashSync(p.pass, 10);
    db.prepare(`
      INSERT INTO users (name, email, username, password_hash, password_plain, role, status)
      VALUES (?, ?, ?, ?, ?, ?, 'activo')
    `).run(p.name, p.email, p.username, h, p.pass, p.role);
    console.log(`✅ ${p.role} creada — usuario: ${p.username} | contraseña: ${p.pass}`);
  } else if (!existe.password_plain) {
    db.prepare('UPDATE users SET password_plain = ? WHERE username = ?').run(p.pass, p.username);
  }
});

// ── Migración: agregar roles doctora y laboratorista ─────────────────────────
try {
  const usersSchema2 = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='users'").get();
  if (usersSchema2?.sql && !usersSchema2.sql.includes('doctora')) {
    console.log('🔧 Migrando tabla users (roles doctora/laboratorista)...');
    db.pragma('foreign_keys = OFF');
    db.pragma('legacy_alter_table = ON');
    db.exec(`ALTER TABLE users RENAME TO _users_v3`);
    db.exec(`
      CREATE TABLE users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        password_plain TEXT,
        role TEXT NOT NULL CHECK(role IN ('superadmin','directora','patrocinio','tutor','cocinera','psicologa','nutricionista','doctora','laboratorista')),
        clases_virtuales_activo INTEGER DEFAULT 0,
        photo_path TEXT,
        phone TEXT,
        dui TEXT,
        birth_date TEXT,
        address TEXT,
        work_start TEXT DEFAULT '08:00',
        work_end TEXT DEFAULT '17:00',
        entry_date TEXT,
        status TEXT DEFAULT 'activo' CHECK(status IN ('activo','inactivo')),
        created_at TEXT DEFAULT (datetime('now','localtime'))
      )
    `);
    db.exec(`
      INSERT INTO users (id, name, email, username, password_hash, password_plain, role,
        clases_virtuales_activo, photo_path, phone, dui, birth_date, address,
        work_start, work_end, entry_date, status, created_at)
      SELECT id, name, email, username, password_hash, password_plain, role,
        clases_virtuales_activo, photo_path, phone, dui, birth_date, address,
        work_start, work_end, entry_date, status, created_at
      FROM _users_v3
    `);
    db.exec(`DROP TABLE _users_v3`);
    db.pragma('legacy_alter_table = OFF');
    db.pragma('foreign_keys = ON');
    console.log('✅ Tabla users migrada con roles doctora/laboratorista.');
  }
} catch(e) {
  console.error('Error migración roles doctora/laboratorista:', e.message);
  try {
    const bk = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='_users_v3'").get();
    const us = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='users'").get();
    if (bk && !us) {
      db.pragma('foreign_keys = OFF');
      db.exec(`ALTER TABLE _users_v3 RENAME TO users`);
      db.pragma('foreign_keys = ON');
      console.log('✅ Recovery: users restaurada desde _users_v3.');
    }
  } catch(e2) { console.error('Error en recovery:', e2.message); }
}

// ── Recuperación: tabla _users_v3 huérfana por fallo en migración ────────────
// Si el INSERT de la migración anterior falló (bug de columnas), _users_v3 queda
// con los datos originales mientras users existe vacía o incompleta.
try {
  const strandedTable = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='_users_v3'").get();
  if (strandedTable) {
    console.log('🔧 Detectada tabla _users_v3 huérfana — recuperando usuarios faltantes...');
    db.pragma('foreign_keys = OFF');
    const oldUsers = db.prepare('SELECT * FROM _users_v3').all();
    const idMap = []; // { oldId, newId } para tutores cuyo ID haya cambiado
    oldUsers.forEach(u => {
      const existe = db.prepare('SELECT id FROM users WHERE username = ?').get(u.username);
      if (!existe) {
        try {
          const res = db.prepare(`
            INSERT INTO users (name, email, username, password_hash, password_plain, role,
              clases_virtuales_activo, photo_path, phone, dui, birth_date, address,
              work_start, work_end, entry_date, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            u.name, u.email, u.username, u.password_hash, u.password_plain || null, u.role,
            u.clases_virtuales_activo || 0, u.photo_path || null, u.phone || null,
            u.dui || null, u.birth_date || null, u.address || null,
            u.work_start || '08:00', u.work_end || '17:00', u.entry_date || null,
            u.status || 'activo', u.created_at || null
          );
          const newId = Number(res.lastInsertRowid);
          if (u.role === 'tutor' && newId !== u.id) {
            idMap.push({ oldId: u.id, newId });
          }
          console.log(`✅ Usuario recuperado: ${u.username} (${u.role})`);
        } catch(e2) { console.error(`  ⚠ No se pudo recuperar ${u.username}:`, e2.message); }
      }
    });
    // Reasignar tutor_id en beneficiarios cuando el ID cambió
    idMap.forEach(({ oldId, newId }) => {
      db.prepare('UPDATE beneficiaries SET tutor_id = ? WHERE tutor_id = ?').run(newId, oldId);
      console.log(`  🔄 beneficiaries: tutor_id ${oldId} → ${newId}`);
    });
    db.exec('DROP TABLE _users_v3');
    db.pragma('foreign_keys = ON');
    console.log('✅ Recuperación completada.');
  }
} catch(eRec) {
  console.error('Error en recuperación de _users_v3:', eRec.message);
  try { db.pragma('foreign_keys = ON'); } catch(_) {}
}

// ── Semilla: Doctora y Laboratorista ─────────────────────────────────────────
const saludSeed = [
  { name: 'Doctora CDI',        email: 'doctora@cdi.sv',        username: 'doctora',        pass: 'doctora2027',      role: 'doctora'        },
  { name: 'Laboratorista CDI',  email: 'laboratorista@cdi.sv',  username: 'laboratorista',  pass: 'laboratorio2027',  role: 'laboratorista'  },
];
saludSeed.forEach(p => {
  const existe = db.prepare("SELECT id, password_plain FROM users WHERE username = ?").get(p.username);
  if (!existe) {
    const h = bcrypt.hashSync(p.pass, 10);
    db.prepare(`
      INSERT INTO users (name, email, username, password_hash, password_plain, role, status)
      VALUES (?, ?, ?, ?, ?, ?, 'activo')
    `).run(p.name, p.email, p.username, h, p.pass, p.role);
    console.log(`✅ ${p.role} creada — usuario: ${p.username} | contraseña: ${p.pass}`);
  } else if (!existe.password_plain) {
    db.prepare('UPDATE users SET password_plain = ? WHERE username = ?').run(p.pass, p.username);
  }
});

// ── Semilla: Tutores ──────────────────────────────────────────────────────────
// Grupos de edad (formato exacto en DB con sufijo " años"): "3-8 años", "9-11 años", etc.
const tutorSeed = [
  { name: 'Esperanza Marisol Escalante de Acevedo', email: 'esperanza@cdi.sv', username: 'esperanza', pass: 'esperanza2026', role: 'tutor', grupos: ['3-8 años'] },
  { name: 'William Fernando Flores Pereira',        email: 'william@cdi.sv',   username: 'william',   pass: 'william2026',   role: 'tutor', grupos: ['9-11 años'] },
  { name: 'Alisson Dinora Bermudez Luna',           email: 'alisson@cdi.sv',   username: 'alisson',   pass: 'alisson2026',   role: 'tutor', grupos: ['12-14 años'] },
  { name: 'Maria Eunice Flores Lopez',              email: 'eunice@cdi.sv',    username: 'eunice',    pass: 'eunice2026',    role: 'tutor', grupos: ['15-18 años','19-22 años'] },
];
tutorSeed.forEach(p => {
  const existe = db.prepare('SELECT id, password_plain FROM users WHERE username = ?').get(p.username);
  if (!existe) {
    const h = bcrypt.hashSync(p.pass, 10);
    db.prepare(`
      INSERT INTO users (name, email, username, password_hash, password_plain, role, status)
      VALUES (?, ?, ?, ?, ?, ?, 'activo')
    `).run(p.name, p.email, p.username, h, p.pass, p.role);
    // Nota: la asignación de beneficiarios se hace manualmente vía el archivo Excel
    // "Listados tutores 2026.xlsx" en Administrativo/Benefiarios/
    console.log(`✅ Tutor creado — usuario: ${p.username} | contraseña: ${p.pass}`);
  } else if (!existe.password_plain) {
    db.prepare('UPDATE users SET password_plain = ? WHERE username = ?').run(p.pass, p.username);
  }
});

// ══════════════════════════════════════════════════════════════════════════════
// MÓDULO COCINA — tablas para gestión de pedidos, menú y fotos de entregas
// ══════════════════════════════════════════════════════════════════════════════
db.exec(`
  -- Catálogo maestro de insumos (granos, aceites, limpieza, etc.)
  CREATE TABLE IF NOT EXISTS cocina_insumos (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre      TEXT NOT NULL,
    categoria   TEXT NOT NULL,
    unidad      TEXT NOT NULL DEFAULT 'libras',
    activo      INTEGER NOT NULL DEFAULT 1,
    created_at  TEXT DEFAULT (datetime('now','localtime'))
  );

  -- Pedidos de insumos (cada ~15 días)
  CREATE TABLE IF NOT EXISTS cocina_pedidos (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    titulo           TEXT,
    fecha_pedido     TEXT NOT NULL DEFAULT (date('now','localtime')),
    fecha_compra     TEXT,
    periodo          TEXT,
    estado           TEXT NOT NULL DEFAULT 'borrador'
                     CHECK(estado IN ('borrador','enviado','aprobado','comprado')),
    observaciones    TEXT,
    registrado_por   INTEGER REFERENCES users(id),
    aprobado_por     INTEGER REFERENCES users(id),
    created_at       TEXT DEFAULT (datetime('now','localtime'))
  );

  -- Ítems de cada pedido
  CREATE TABLE IF NOT EXISTS cocina_pedido_items (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    pedido_id   INTEGER NOT NULL REFERENCES cocina_pedidos(id) ON DELETE CASCADE,
    insumo_id   INTEGER REFERENCES cocina_insumos(id),
    nombre      TEXT NOT NULL,
    categoria   TEXT,
    unidad      TEXT DEFAULT 'libras',
    cantidad    REAL NOT NULL DEFAULT 0,
    observacion TEXT,
    created_at  TEXT DEFAULT (datetime('now','localtime'))
  );

  -- Menú semanal
  CREATE TABLE IF NOT EXISTS cocina_menu (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    semana_inicio   TEXT NOT NULL,
    semana_fin      TEXT,
    dia             TEXT NOT NULL,
    tiempo          TEXT NOT NULL CHECK(tiempo IN ('Desayuno','Almuerzo','Merienda','Cena')),
    descripcion     TEXT NOT NULL,
    registrado_por  INTEGER REFERENCES users(id),
    created_at      TEXT DEFAULT (datetime('now','localtime'))
  );

  -- Fotos de entrega de alimentos (una por compra)
  CREATE TABLE IF NOT EXISTS cocina_fotos (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    pedido_id      INTEGER REFERENCES cocina_pedidos(id) ON DELETE SET NULL,
    foto_path      TEXT NOT NULL,
    fecha          TEXT DEFAULT (date('now','localtime')),
    observaciones  TEXT,
    registrado_por INTEGER REFERENCES users(id),
    created_at     TEXT DEFAULT (datetime('now','localtime'))
  );
`);

// ── Semilla: Catálogo de insumos de cocina ───────────────────────────────────
const totalInsumos = db.prepare('SELECT COUNT(*) as n FROM cocina_insumos').get();
if (totalInsumos.n === 0) {
  const insertInsumo = db.prepare('INSERT INTO cocina_insumos (nombre, categoria, unidad) VALUES (?, ?, ?)');
  const insumosSeed = [
    // Granos básicos
    ['Frijoles',            'Granos básicos', 'libras'],
    ['Arroz',               'Granos básicos', 'libras'],
    ['Maíz',                'Granos básicos', 'libras'],
    ['Maicena',             'Granos básicos', 'libras'],
    // Aceites y grasas
    ['Aceite vegetal',      'Aceites y grasas', 'litros'],
    ['Manteca vegetal',     'Aceites y grasas', 'libras'],
    // Condimentos
    ['Sal',                 'Condimentos', 'libras'],
    ['Azúcar',              'Condimentos', 'libras'],
    ['Chile picante',       'Condimentos', 'unidades'],
    ['Consomé de pollo',    'Condimentos', 'bolsas'],
    ['Vinagre',             'Condimentos', 'litros'],
    ['Salsa de tomate',     'Condimentos', 'botellas'],
    ['Ajo',                 'Condimentos', 'cabezas'],
    // Bebidas e instantáneos
    ['Azúcar para fresco',  'Bebidas', 'libras'],
    ['Pinol',               'Bebidas', 'bolsas'],
    ['Incaparina',          'Bebidas', 'bolsas'],
    ['Café molido',         'Bebidas', 'libras'],
    // Lácteos y huevos
    ['Huevos',              'Lácteos y huevos', 'unidades'],
    ['Queso fresco',        'Lácteos y huevos', 'libras'],
    ['Crema',               'Lácteos y huevos', 'litros'],
    ['Leche',               'Lácteos y huevos', 'litros'],
    // Verduras
    ['Tomate',              'Verduras', 'libras'],
    ['Cebolla',             'Verduras', 'libras'],
    ['Chile verde',         'Verduras', 'libras'],
    ['Papa',                'Verduras', 'libras'],
    ['Zanahoria',           'Verduras', 'libras'],
    ['Güisquil',            'Verduras', 'libras'],
    ['Ejotes',              'Verduras', 'libras'],
    ['Repollo',             'Verduras', 'unidades'],
    ['Güicoy',              'Verduras', 'unidades'],
    // Frutas
    ['Naranja',             'Frutas', 'unidades'],
    ['Plátano',             'Frutas', 'unidades'],
    ['Mango',               'Frutas', 'unidades'],
    ['Sandía',              'Frutas', 'unidades'],
    ['Papaya',              'Frutas', 'unidades'],
    ['Limón',               'Frutas', 'unidades'],
    // Carnes y proteínas
    ['Pollo',               'Carnes', 'libras'],
    ['Carne de res',        'Carnes', 'libras'],
    ['Chorizo',             'Carnes', 'libras'],
    ['Sardinas (lata)',     'Carnes', 'latas'],
    ['Frijoles molidos (lata)', 'Carnes', 'latas'],
    // Pan y tortillas
    ['Masa de tortillas',  'Pan y tortillas', 'libras'],
    ['Pan francés',        'Pan y tortillas', 'unidades'],
    ['Pan dulce',          'Pan y tortillas', 'unidades'],
    // Limpieza
    ['Jabón de lavar ropa', 'Limpieza', 'barras'],
    ['Jabón de trastes',    'Limpieza', 'unidades'],
    ['Cloro',               'Limpieza', 'litros'],
    ['Detergente en polvo', 'Limpieza', 'libras'],
    ['Escoba',              'Limpieza', 'unidades'],
    ['Trapeador',           'Limpieza', 'unidades'],
    ['Bolsas de basura',    'Limpieza', 'bolsas'],
    ['Papel higiénico',     'Limpieza', 'rollos'],
    ['Esponja lavar',       'Limpieza', 'unidades'],
    // Otros
    ['Carbón / Leña',       'Otros', 'libras'],
    ['Gas butano',          'Otros', 'cilindros'],
    ['Fósforos',            'Otros', 'cajas'],
    ['Bolsas plásticas',    'Otros', 'paquetes'],
  ];
  db.exec('BEGIN TRANSACTION');
  try {
    insumosSeed.forEach(([nombre, cat, unidad]) => insertInsumo.run(nombre, cat, unidad));
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
  console.log(`✅ Catálogo de insumos de cocina cargado (${insumosSeed.length} ítems)`);
}

// ── Semilla: Usuario Cocinera — Rosa Estela Pacheco Montano ──────────────────
const cocinaUserSeed = [
  {
    name: 'Rosa Estela Pacheco Montano',
    email: 'rosa@cdi.sv',
    username: 'rosa',
    pass: 'rosa2027',
    role: 'cocinera',
  },
];
cocinaUserSeed.forEach(p => {
  const existe = db.prepare("SELECT id, password_plain FROM users WHERE username = ?").get(p.username);
  if (!existe) {
    const h = bcrypt.hashSync(p.pass, 10);
    db.prepare(`
      INSERT INTO users (name, email, username, password_hash, password_plain, role, status)
      VALUES (?, ?, ?, ?, ?, ?, 'activo')
    `).run(p.name, p.email, p.username, h, p.pass, p.role);
    console.log(`✅ Cocinera creada — usuario: ${p.username} | contraseña: ${p.pass}`);
  } else if (!existe.password_plain) {
    db.prepare('UPDATE users SET password_plain = ? WHERE username = ?').run(p.pass, p.username);
  }
});

module.exports = db;
