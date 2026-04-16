const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

// ─── RUTA DE DATOS ────────────────────────────────────────────────────────────
// Misma lógica que database.js: datos/ en dev, userData en producción Electron
function getDatosDir() {
  if (process.env.NODE_ENV === 'development') {
    return path.join(__dirname, '../datos');
  }
  try {
    const electron = require('electron');
    const userData = electron.app?.getPath('userData');
    if (userData) return path.join(userData, 'datos');
  } catch { /* sin contexto Electron */ }
  return path.join(__dirname, '../datos');
}

// ─── JWT SECRET ───────────────────────────────────────────────────────────────
// Prioridad:
//   1. Variable de entorno JWT_SECRET (útil en dev con .env)
//   2. Archivo persistido datos/.jwt_secret (producción)
//   3. Generar uno nuevo y guardarlo (primer inicio)
function loadJwtSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;

  const datosDir = getDatosDir();
  if (!fs.existsSync(datosDir)) fs.mkdirSync(datosDir, { recursive: true });

  const secretFile = path.join(datosDir, '.jwt_secret');

  if (fs.existsSync(secretFile)) {
    const secret = fs.readFileSync(secretFile, 'utf8').trim();
    if (secret.length >= 32) return secret;
    // Si el archivo existe pero tiene contenido inválido, regenerar
    console.warn('⚠️  JWT secret inválido en .jwt_secret — regenerando...');
  }

  const newSecret = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(secretFile, newSecret, { encoding: 'utf8', mode: 0o600 });
  console.log('✅ JWT secret generado y guardado en datos/.jwt_secret');
  return newSecret;
}

const JWT_SECRET = loadJwtSecret();

module.exports = { JWT_SECRET };
