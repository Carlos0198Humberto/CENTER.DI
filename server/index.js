const express = require('express');
const cors = require('cors');
const path = require('path');
const os = require('os');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// ─── MIDDLEWARE ───────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Archivos estáticos (fotos/documentos)
const isDev = process.env.NODE_ENV === 'development';
function getElectronUserData() {
  try { return require('electron').app?.getPath('userData'); } catch { return null; }
}
const datosPath = isDev
  ? path.join(__dirname, '../datos')
  : path.join(getElectronUserData() || path.join(__dirname, '../datos'));

app.use('/archivos', express.static(datosPath));

// Archivos de uploads (intervenciones, documentos profesionales, etc.)
const uploadsPath = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsPath)) fs.mkdirSync(uploadsPath, { recursive: true });
app.use('/uploads', express.static(uploadsPath));

// Servir React: siempre que exista el build (en prod Y en dev si ya compilaron)
const distPath = path.join(__dirname, '../client/dist');
const distExists = fs.existsSync(path.join(distPath, 'index.html'));
if (distExists) {
  app.use(express.static(distPath));
}

// ─── RUTAS API ────────────────────────────────────────────────────────────────
app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/beneficiaries', require('./routes/beneficiaries'));
app.use('/api/health', require('./routes/health'));
app.use('/api/plannings', require('./routes/plannings'));
app.use('/api/documents', require('./routes/documents'));
app.use('/api/tickets', require('./routes/tickets'));
app.use('/api/system', require('./routes/system'));
// Nuevos módulos
app.use('/api/asistencia', require('./routes/asistencia'));
app.use('/api/indicadores', require('./routes/indicadores'));
app.use('/api/beneficios', require('./routes/beneficios'));
app.use('/api/escolaridad', require('./routes/escolaridad'));
app.use('/api/fotografias', require('./routes/fotografias'));
app.use('/api/constancias', require('./routes/constancias'));
app.use('/api/notificaciones', require('./routes/notificaciones'));
app.use('/api/recibos', require('./routes/recibos'));
app.use('/api/isr',    require('./routes/isr'));
app.use('/api/modulo-docs',       require('./routes/modulo-docs'));
app.use('/api/permisos',          require('./routes/permisos'));
app.use('/api/agenda',            require('./routes/agenda'));
app.use('/api/clases',            require('./routes/clases-virtuales'));
app.use('/api/horario',           require('./routes/horario'));
app.use('/api/interv-prof',       require('./routes/intervenciones-prof'));
app.use('/api/limpieza',          require('./routes/limpieza'));
app.use('/api/tarjetas-regalo',   require('./routes/tarjetas-regalo'));
app.use('/api/credenciales',      require('./routes/credenciales'));
app.use('/api/stats',             require('./routes/stats'));
app.use('/api/salud',             require('./routes/salud'));
app.use('/api/curriculas',        require('./routes/curriculas'));
app.use('/api/cocina',            require('./routes/cocina'));

// ─── FALLBACK: React SPA (rutas del cliente) ──────────────────────────────────
if (distExists) {
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api') && !req.path.startsWith('/archivos')) {
      res.sendFile(path.join(distPath, 'index.html'));
    }
  });
}

// ─── INICIO ───────────────────────────────────────────────────────────────────
app.listen(PORT, '0.0.0.0', () => {
  const ip = getLocalIP();
  console.log(`\n🏫 CENTER.DI corriendo en:`);
  if (isDev && !distExists) {
    console.log(`   💻 Electron Dev:  http://localhost:5173  (Vite)`);
    console.log(`   📱 Celulares:     http://${ip}:5173`);
    console.log(`   ⚠️  Para acceso móvil: ejecuta primero "npm run build" en /client`);
  } else {
    console.log(`   📺 Escritorio:  http://localhost:${PORT}`);
    console.log(`   📱 Celulares:   http://${ip}:${PORT}  (misma WiFi)`);
  }
  console.log(`   🔌 API:         http://localhost:${PORT}/api\n`);
});

function getLocalIP() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return '127.0.0.1';
}

module.exports = app;
