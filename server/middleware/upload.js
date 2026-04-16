const multer = require('multer');
const path = require('path');
const fs = require('fs');

const isDev = process.env.NODE_ENV === 'development';
function getElectronUserData() {
  try { return require('electron').app?.getPath('userData'); } catch { return null; }
}
const basePath = isDev
  ? path.join(__dirname, '../../datos')
  : path.join(getElectronUserData() || path.join(__dirname, '../../datos'));

function getStorage(subdir) {
  return multer.diskStorage({
    destination: (req, file, cb) => {
      const dir = path.join(basePath, subdir || '');
      fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname);
      const name = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
      cb(null, name);
    },
  });
}

const imageFilter = (req, file, cb) => {
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif'];
  if (allowed.includes(file.mimetype)) cb(null, true);
  else cb(new Error('Solo se permiten imágenes (JPG, PNG, WEBP, HEIC)'));
};

const docFilter = (req, file, cb) => {
  const allowed = [
    'application/pdf', 'image/jpeg', 'image/png', 'image/webp',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ];
  if (allowed.includes(file.mimetype)) cb(null, true);
  else cb(new Error('Tipo de archivo no permitido'));
};

// Sin límite de tamaño — los tutores pueden subir lo que necesiten
const NO_LIMIT = { fileSize: 500 * 1024 * 1024 }; // 500 MB máximo por seguridad

const defaultUpload = multer({ storage: getStorage('fotos_beneficiarios'), fileFilter: imageFilter, limits: NO_LIMIT });
defaultUpload.single = defaultUpload.single.bind(defaultUpload);

module.exports = defaultUpload;
module.exports.uploadPhoto     = multer({ storage: getStorage('fotos'),               fileFilter: imageFilter, limits: NO_LIMIT });
module.exports.uploadDoc       = multer({ storage: getStorage('documentos'),           fileFilter: docFilter,  limits: NO_LIMIT });
module.exports.uploadEmployeeDoc = multer({ storage: getStorage('empleados'),          fileFilter: docFilter,  limits: NO_LIMIT });
module.exports.uploadFotoBeneficiario = multer({ storage: getStorage('fotos_beneficiarios'), fileFilter: imageFilter, limits: NO_LIMIT });
module.exports.basePath = basePath;
