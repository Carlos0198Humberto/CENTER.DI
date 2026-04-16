const express = require('express');
const router = express.Router();
const db = require('../database');
const { authMiddleware, requireRole } = require('../middleware/auth');
const XLSX = require('xlsx');

const ALLOWED = requireRole('superadmin', 'directora', 'patrocinio');

const MESES_ES = ['','ENERO','FEBRERO','MARZO','ABRIL','MAYO','JUNIO',
  'JULIO','AGOSTO','SEPTIEMBRE','OCTUBRE','NOVIEMBRE','DICIEMBRE'];

router.use(authMiddleware, ALLOWED);

// GET /api/isr?mes=3&anio=2026
router.get('/', (req, res) => {
  const { mes, anio } = req.query;
  let sql = 'SELECT r.*, u.name as registrado_nombre FROM isr_registros r LEFT JOIN users u ON u.id = r.registrado_por WHERE 1=1';
  const params = [];
  if (mes)  { sql += ' AND r.mes = ?';  params.push(parseInt(mes)); }
  if (anio) { sql += ' AND r.anio = ?'; params.push(parseInt(anio)); }
  sql += ' ORDER BY r.id ASC';
  res.json(db.prepare(sql).all(...params));
});

// POST /api/isr
router.post('/', (req, res) => {
  const { mes, anio, nombre, dui, telefono, numero_cheque, fecha, monto_base, detalle, entrego_factura, cdi } = req.body;
  if (!mes || !anio || !nombre || !monto_base) {
    return res.status(400).json({ error: 'Mes, año, nombre y monto base son requeridos.' });
  }
  const base = parseFloat(monto_base);
  const isr    = parseFloat((base * 0.10).toFixed(2));
  const liquido = parseFloat((base - isr).toFixed(2));

  const result = db.prepare(`
    INSERT INTO isr_registros (mes, anio, nombre, dui, telefono, numero_cheque, fecha, monto_base, isr, liquido, detalle, entrego_factura, cdi, registrado_por)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    parseInt(mes), parseInt(anio),
    nombre, dui || null, telefono || null, numero_cheque || null,
    fecha || null, base, isr, liquido,
    detalle || null, entrego_factura || 'NO', cdi || 'CDI ES 0030',
    req.user.id,
  );
  res.json({ id: result.lastInsertRowid, isr, liquido });
});

// PUT /api/isr/:id
router.put('/:id', (req, res) => {
  const { nombre, dui, telefono, numero_cheque, fecha, monto_base, detalle, entrego_factura, cdi } = req.body;
  const base = parseFloat(monto_base || 0);
  const isr    = parseFloat((base * 0.10).toFixed(2));
  const liquido = parseFloat((base - isr).toFixed(2));

  db.prepare(`
    UPDATE isr_registros SET nombre=?, dui=?, telefono=?, numero_cheque=?, fecha=?,
    monto_base=?, isr=?, liquido=?, detalle=?, entrego_factura=?, cdi=? WHERE id=?
  `).run(
    nombre, dui || null, telefono || null, numero_cheque || null,
    fecha || null, base, isr, liquido,
    detalle || null, entrego_factura || 'NO', cdi || 'CDI ES 0030',
    parseInt(req.params.id),
  );
  res.json({ ok: true, isr, liquido });
});

// DELETE /api/isr/:id
router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM isr_registros WHERE id = ?').run(parseInt(req.params.id));
  res.json({ ok: true });
});

// GET /api/isr/excel?mes=3&anio=2026  — genera Excel estilo IEAPES
router.get('/excel', (req, res) => {
  const { mes, anio } = req.query;
  if (!mes || !anio) return res.status(400).json({ error: 'Mes y año requeridos.' });

  const rows = db.prepare('SELECT * FROM isr_registros WHERE mes = ? AND anio = ? ORDER BY id ASC')
    .all(parseInt(mes), parseInt(anio));

  const wb = XLSX.utils.book_new();
  const header = ['N°','FECHA','#CHEQUE','APELLIDO Y NOMBRE','DUI','MONTO BASE','ISR','LIQUIDO','DETALLE','¿ENTREGÓ FACTURA?','TELEFONO','CDI'];
  const dataRows = rows.map((r, i) => {
    const rowNum = i + 2; // row 1 = header, data starts at 2
    return [
      i + 1,
      r.fecha || '',
      r.numero_cheque || '',
      r.nombre || '',
      r.dui || '',
      r.monto_base || 0,
      { f: `F${rowNum}*0.1` },       // ISR = 10% formula
      { f: `F${rowNum}-G${rowNum}` }, // LIQUIDO formula
      r.detalle || '',
      r.entrego_factura || 'NO',
      r.telefono || '',
      r.cdi || 'CDI ES 0030',
    ];
  });

  const lastDataRow = rows.length + 1; // last data row index (1-based)
  const totRow = rows.length + 2;      // totals row

  // Fila de totales con fórmulas SUM
  dataRows.push([
    '', '', '', 'TOTALES', '',
    { f: `SUM(F2:F${lastDataRow})` },
    { f: `SUM(G2:G${lastDataRow})` },
    { f: `SUM(H2:H${lastDataRow})` },
    '', '', '', '',
  ]);

  const ws = XLSX.utils.aoa_to_sheet([header, ...dataRows]);

  ws['!cols'] = [
    { wch: 5 }, { wch: 14 }, { wch: 10 }, { wch: 30 }, { wch: 14 },
    { wch: 12 }, { wch: 10 }, { wch: 12 }, { wch: 55 },
    { wch: 18 }, { wch: 12 }, { wch: 12 },
  ];

  const sheetName = `${MESES_ES[parseInt(mes)] || 'MES'} ${anio}`;
  XLSX.utils.book_append_sheet(wb, ws, sheetName);

  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="ISR_${sheetName.replace(' ', '_')}.xlsx"`);
  res.send(buf);
});

module.exports = router;
