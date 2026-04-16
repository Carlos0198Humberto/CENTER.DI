const express = require('express');
const router = express.Router();
const os = require('os');
const QRCode = require('qrcode');
const { authMiddleware } = require('../middleware/auth');

const PORT = process.env.PORT || 3000;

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

// GET /api/system/info
router.get('/info', authMiddleware, (req, res) => {
  const ip = getLocalIP();
  const url = `http://${ip}:${PORT}`;
  res.json({ ip, port: PORT, url });
});

// GET /api/system/qr
router.get('/qr', authMiddleware, async (req, res) => {
  const ip = getLocalIP();
  const url = `http://${ip}:${PORT}`;
  try {
    const qrDataURL = await QRCode.toDataURL(url, { width: 200, margin: 1 });
    res.json({ qr: qrDataURL, url });
  } catch (err) {
    res.status(500).json({ error: 'No se pudo generar el código QR.' });
  }
});

module.exports = router;
