const express = require('express');
const router = express.Router();
const db = require('../database');
const { authMiddleware } = require('../middleware/auth');
const PDFDocument = require('pdfkit');
const path = require('path');
const fs = require('fs');

router.use(authMiddleware);

// ─── Datos institucionales ────────────────────────────────────────────────────
const CDI = {
  nombre: 'Centro de Desarrollo Integral',
  siglas: 'CDI ES-0030',
  nombreLargo: 'CDI Sueño de Amor — ES-0030',
  directora: 'Yessenia de Márquez',
  email: 'cdies0030@gmail.com',
  pais: 'El Salvador',
  ciudad: 'Jiquilisco, Usulután Oeste',
};

function getDatosDir() {
  const isDev = process.env.NODE_ENV === 'development';
  if (isDev) return path.join(__dirname, '../../datos');
  try {
    const electron = require('electron');
    const ud = electron.app?.getPath('userData');
    if (ud) return path.join(ud, 'datos');
  } catch {}
  return path.join(__dirname, '../../datos');
}

function calcEdad(birth_date) {
  if (!birth_date) return '';
  const hoy = new Date();
  const nac = new Date(birth_date);
  let edad = hoy.getFullYear() - nac.getFullYear();
  const m = hoy.getMonth() - nac.getMonth();
  if (m < 0 || (m === 0 && hoy.getDate() < nac.getDate())) edad--;
  return edad;
}

function fechaLarga() {
  return new Date().toLocaleDateString('es-SV', {
    timeZone: 'America/El_Salvador',
    year: 'numeric', month: 'long', day: 'numeric',
  });
}

// GET /api/constancias/:beneficiarioId
router.get('/:beneficiarioId', (req, res) => {
  const rows = db.prepare(`
    SELECT d.*, u.name as generado_nombre,
           b.first_name || ' ' || b.last_name as beneficiario_nombre
    FROM documentos_generados d
    JOIN beneficiaries b ON b.id = d.beneficiario_id
    LEFT JOIN users u ON u.id = d.generado_por
    WHERE d.beneficiario_id = ?
    ORDER BY d.fecha_generacion DESC
  `).all(parseInt(req.params.beneficiarioId));
  res.json(rows);
});

// POST /api/constancias/generar
router.post('/generar', (req, res) => {
  const { beneficiario_id, tipo, motivo, datos_extra } = req.body;
  if (!beneficiario_id || !tipo)
    return res.status(400).json({ error: 'Faltan campos requeridos.' });

  const ben = db.prepare(`
    SELECT b.*, u.name as tutor_nombre
    FROM beneficiaries b
    LEFT JOIN users u ON u.id = b.tutor_id
    WHERE b.id = ?
  `).get(parseInt(beneficiario_id));
  if (!ben) return res.status(404).json({ error: 'Beneficiario no encontrado.' });

  const datosDir = getDatosDir();
  const docsDir = path.join(datosDir, 'documentos_generados');
  if (!fs.existsSync(docsDir)) fs.mkdirSync(docsDir, { recursive: true });

  const filename = `${tipo}_${ben.code}_${Date.now()}.pdf`;
  const filepath = path.join(docsDir, filename);
  const urlPath = `/archivos/documentos_generados/${filename}`;

  const doc = new PDFDocument({ size: 'LETTER', margin: 72 });
  const stream = fs.createWriteStream(filepath);
  doc.pipe(stream);

  const hoy = fechaLarga();
  const edad = calcEdad(ben.birth_date);
  const nombreCompleto = `${ben.first_name} ${ben.last_name}`;

  // ─── ENCABEZADO ───────────────────────────────────────────────────────────
  doc.fontSize(14).font('Helvetica-Bold')
    .text(CDI.nombre.toUpperCase(), { align: 'center' });
  doc.fontSize(11).font('Helvetica')
    .text(CDI.nombreLargo, { align: 'center' });
  doc.fontSize(9).fillColor('#666666')
    .text(`Correo: ${CDI.email}`, { align: 'center' });
  doc.fillColor('#000000');
  doc.moveDown(0.5);
  doc.moveTo(72, doc.y).lineTo(540, doc.y).stroke('#1e3a5f');
  doc.moveDown(1);

  // ─── TÍTULO ───────────────────────────────────────────────────────────────
  const titulos = {
    constancia: 'CONSTANCIA DE BENEFICIARIO',
    permiso:    'PERMISO DE AUSENCIA',
    carta:      'CARTA',
    invitacion: 'INVITACIÓN DE CUMPLEAÑOS',
  };
  const titulo = titulos[tipo] || tipo.toUpperCase();

  doc.fontSize(14).font('Helvetica-Bold').fillColor('#1e3a5f')
    .text(titulo, { align: 'center', underline: true });
  doc.fillColor('#000000');
  doc.moveDown(1.5);

  // ─── CUERPO ───────────────────────────────────────────────────────────────
  doc.fontSize(11).font('Helvetica');

  if (tipo === 'constancia') {
    doc.text(`Por medio de la presente, el ${CDI.nombre} hace constar que el/la niño/a `, { continued: true });
    doc.font('Helvetica-Bold').text(nombreCompleto, { continued: true });
    doc.font('Helvetica').text(`, con código ${ben.code}, de ${edad} años de edad, es beneficiario/a activo/a de este ${CDI.nombre}.`);
    doc.moveDown();
    if (motivo) {
      doc.text(`La presente constancia se emite a solicitud de la parte interesada para:`);
      doc.moveDown(0.3);
      doc.font('Helvetica-Bold').text(motivo, { indent: 20 });
      doc.font('Helvetica');
    } else {
      doc.text(`La presente constancia se emite a solicitud de la parte interesada.`);
    }

  } else if (tipo === 'permiso') {
    doc.text(`Por medio de la presente, se autoriza la ausencia del/de la niño/a `, { continued: true });
    doc.font('Helvetica-Bold').text(nombreCompleto, { continued: true });
    doc.font('Helvetica').text(`, código ${ben.code}, de ${edad} años de edad, debido a:`);
    doc.moveDown(0.3);
    doc.font('Helvetica-Bold').text(motivo || '(motivo no especificado)', { indent: 20 });
    doc.font('Helvetica');
    doc.moveDown();
    if (datos_extra?.fecha_permiso)
      doc.text(`Fecha(s) de ausencia autorizada: ${datos_extra.fecha_permiso}`);

  } else if (tipo === 'invitacion') {
    doc.text(`Estimada familia,`);
    doc.moveDown(0.5);
    doc.text(
      `Con mucho cariño, el ${CDI.nombre} tiene el honor de invitarle a celebrar ` +
      `el cumpleaños de su pequeño/a `,
      { continued: true }
    );
    doc.font('Helvetica-Bold').text(nombreCompleto, { continued: true });
    doc.font('Helvetica').text(`, quien cumple ${edad} años.`);
    doc.moveDown();
    doc.font('Helvetica-Bold')
      .text('¡El CDI celebrará este día especial junto a ustedes!', { align: 'center' });
    doc.font('Helvetica');
    doc.moveDown(0.5);
    if (motivo) {
      doc.text(`Detalles del evento:`);
      doc.moveDown(0.3);
      doc.text(motivo, { indent: 20 });
    }

  } else {
    doc.text(motivo || '');
  }

  doc.moveDown(2);
  doc.text(`Se extiende la presente en ${CDI.ciudad}, ${CDI.pais}, a los ${hoy}.`);

  // ─── FIRMAS ───────────────────────────────────────────────────────────────
  doc.moveDown(4);
  const lineY = doc.y;

  // Firma directora (izquierda)
  doc.moveTo(72, lineY).lineTo(260, lineY).stroke();
  doc.fontSize(10).font('Helvetica-Bold')
    .text(CDI.directora, 72, lineY + 4, { width: 188, align: 'center' });
  doc.fontSize(9).font('Helvetica')
    .text('Directora', 72, lineY + 18, { width: 188, align: 'center' });
  doc.text(CDI.email, 72, lineY + 30, { width: 188, align: 'center' });

  // Firma tutor (derecha)
  if (ben.tutor_nombre) {
    doc.moveTo(330, lineY).lineTo(540, lineY).stroke();
    doc.fontSize(10).font('Helvetica-Bold')
      .text(ben.tutor_nombre, 330, lineY + 4, { width: 210, align: 'center' });
    doc.fontSize(9).font('Helvetica')
      .text('Tutor/a responsable', 330, lineY + 18, { width: 210, align: 'center' });
  }

  doc.end();

  stream.on('finish', () => {
    const result = db.prepare(`
      INSERT INTO documentos_generados (beneficiario_id, tipo, motivo, doc_path, generado_por)
      VALUES (?, ?, ?, ?, ?)
    `).run(parseInt(beneficiario_id), tipo, motivo || null, urlPath, req.user.id);
    res.json({ id: result.lastInsertRowid, url: urlPath, filename });
  });

  stream.on('error', () => res.status(500).json({ error: 'Error al generar el documento.' }));
});

// DELETE /api/constancias/:id
router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM documentos_generados WHERE id = ?').run(parseInt(req.params.id));
  res.json({ ok: true });
});

module.exports = router;
