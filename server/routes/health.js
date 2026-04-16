const express = require('express');
const router = express.Router();
const db = require('../database');
const { authMiddleware } = require('../middleware/auth');

function calcNutritionalStatus(bmi) {
  if (bmi < 16) return 'Desnutrición moderada';
  if (bmi < 18.5) return 'Desnutrición leve';
  if (bmi < 25) return 'Normal';
  if (bmi < 30) return 'Sobrepeso';
  return 'Obesidad';
}

// GET /api/health/:beneficiary_id
router.get('/:beneficiary_id', authMiddleware, (req, res) => {
  try {
    const records = db.prepare(
      'SELECT * FROM health_records WHERE beneficiary_id = ? ORDER BY recorded_at DESC'
    ).all(req.params.beneficiary_id);
    res.json(records);
  } catch (e) {
    res.status(500).json({ error: 'Error al obtener registros de salud.' });
  }
});

// POST /api/health/:beneficiary_id
router.post('/:beneficiary_id', authMiddleware, (req, res) => {
  try {
    const { weight, height, vaccines_status, observations } = req.body;
    const { beneficiary_id } = req.params;

    if (!weight || !height) {
      return res.status(400).json({ error: 'Peso y talla son requeridos.' });
    }

    const w = parseFloat(weight);
    const h = parseFloat(height);

    if (isNaN(w) || w <= 0 || w > 300) {
      return res.status(400).json({ error: 'Peso inválido (debe estar entre 1 y 300 kg).' });
    }
    if (isNaN(h) || h <= 0 || h > 250) {
      return res.status(400).json({ error: 'Talla inválida (debe estar entre 1 y 250 cm).' });
    }

    const bmi = parseFloat((w / ((h / 100) ** 2)).toFixed(2));
    const nutritional_status = calcNutritionalStatus(bmi);

    const result = db.prepare(`
      INSERT INTO health_records (beneficiary_id, weight, height, bmi, nutritional_status, vaccines_status, observations)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(beneficiary_id, w, h, bmi, nutritional_status, vaccines_status || null, observations || null);

    res.status(201).json({ id: result.lastInsertRowid, bmi, nutritional_status });
  } catch (e) {
    res.status(500).json({ error: 'Error al guardar el registro de salud.' });
  }
});

// DELETE /api/health/record/:id
router.delete('/record/:id', authMiddleware, (req, res) => {
  try {
    db.prepare('DELETE FROM health_records WHERE id = ?').run(req.params.id);
    res.json({ message: 'Registro eliminado.' });
  } catch (e) {
    res.status(500).json({ error: 'Error al eliminar el registro.' });
  }
});

module.exports = router;
