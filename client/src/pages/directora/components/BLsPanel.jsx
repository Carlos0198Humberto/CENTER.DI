/**
 * BLsPanel – Panel de BLs con nombres editables.
 * Cada BL tiene un input de nombre que se guarda al cambiar.
 */
import React, { useEffect, useState, useRef, useCallback } from 'react';
import { api } from '../../../hooks/useApi';
import { useConfirm } from '../../../hooks/useConfirm';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import {
  Upload, Trash2, Eye, FileText, File, Loader2,
  CheckCircle, AlertCircle, Pencil, Check,
} from 'lucide-react';

const BASE_URL = 'http://localhost:3000';
const TOKEN_KEY = 'cdi_token';
const MODULO = 'bls';
const NUM_BLS = 6;

function defaultSlots() {
  return Array.from({ length: NUM_BLS }, (_, i) => ({
    id: `bl-${i + 1}`,
    label: `BL ${i + 1}`,
  }));
}

function getFileIcon(tipo) {
  if (!tipo) return <File size={20} className="text-gray-400"/>;
  if (tipo.includes('pdf')) return <FileText size={20} className="text-red-500"/>;
  if (tipo.includes('sheet') || tipo.includes('excel'))
    return <FileText size={20} className="text-green-600"/>;
  if (tipo.includes('word') || tipo.includes('document'))
    return <FileText size={20} className="text-blue-600"/>;
  return <File size={20} className="text-gray-400"/>;
}

function formatDate(str) {
  return str ? str.slice(0, 16).replace('T', ' ') : '';
}

export default function BLsPanel() {
  const { confirm, dialogProps } = useConfirm();
  const [docs, setDocs] = useState({});
  const [labels, setLabels] = useState(() => {
    const sl = defaultSlots();
    const map = {};
    sl.forEach(s => { map[s.id] = s.label; });
    return map;
  });
  const [editingLabel, setEditingLabel] = useState(null);
  const [uploading, setUploading] = useState({});
  const [savingLabel, setSavingLabel] = useState({});
  const [msg, setMsg] = useState(null);
  const fileRefs = useRef({});

  const load = useCallback(async () => {
    try {
      const rows = await api.get(`/modulo-docs/${MODULO}`);
      const map = {};
      const newLabels = { ...labels };
      (rows || []).forEach(r => {
        map[r.slot_id] = r;
        if (r.slot_label) newLabels[r.slot_id] = r.slot_label;
      });
      setDocs(map);
      setLabels(newLabels);
    } catch (e) { console.error(e); }
  }, []);

  useEffect(() => { load(); }, [load]);

  function flash(type, text) {
    setMsg({ type, text });
    setTimeout(() => setMsg(null), 3500);
  }

  // Guardar nombre del BL
  async function saveLabel(slotId) {
    setSavingLabel(s => ({ ...s, [slotId]: true }));
    try {
      const token = localStorage.getItem(TOKEN_KEY);
      await fetch(`${BASE_URL}/api/modulo-docs/${MODULO}/${slotId}/label`, {
        method: 'PATCH',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ slot_label: labels[slotId] }),
      });
      setEditingLabel(null);
      flash('ok', `Nombre de ${labels[slotId]} guardado.`);
    } catch (e) {
      flash('err', 'Error al guardar nombre.');
    } finally {
      setSavingLabel(s => ({ ...s, [slotId]: false }));
    }
  }

  // Subir archivo
  async function handleUpload(slotId, file) {
    if (!file) return;
    setUploading(u => ({ ...u, [slotId]: true }));
    try {
      const token = localStorage.getItem(TOKEN_KEY);
      const form = new FormData();
      form.append('archivo', file);
      form.append('slot_label', labels[slotId] || slotId);
      const resp = await fetch(`${BASE_URL}/api/modulo-docs/${MODULO}/${slotId}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Error al subir');
      setDocs(d => ({ ...d, [slotId]: data }));
      if (data.slot_label) setLabels(l => ({ ...l, [slotId]: data.slot_label }));
      flash('ok', `Archivo guardado en ${labels[slotId]}.`);
    } catch (e) {
      flash('err', e.message);
    } finally {
      setUploading(u => ({ ...u, [slotId]: false }));
      if (fileRefs.current[slotId]) fileRefs.current[slotId].value = '';
    }
  }

  async function handleDelete(slotId) {
    const lbl = labels[slotId] || slotId;
    const ok = await confirm(`¿Eliminar archivo de "${lbl}"?`, 'Esta acción no se puede deshacer.');
    if (!ok) return;
    try {
      await api.delete(`/modulo-docs/${MODULO}/${slotId}`);
      setDocs(d => { const nd = { ...d }; delete nd[slotId]; return nd; });
      flash('ok', `"${lbl}" eliminado.`);
    } catch (e) { flash('err', e.message); }
  }

  const slots = defaultSlots();

  return (
    <div className="p-4 max-w-4xl mx-auto">
      <h2 className="text-xl font-bold text-gray-800 mb-1">BLs</h2>
      <p className="text-xs text-slate-400 mb-4">Haz clic en el ✏️ para renombrar cada BL antes o después de subir el archivo.</p>

      {msg && (
        <div className={`flex items-center gap-2 mb-4 px-4 py-2 rounded-lg text-sm font-medium
          ${msg.type === 'ok' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
          {msg.type === 'ok' ? <CheckCircle size={16}/> : <AlertCircle size={16}/>}
          {msg.text}
        </div>
      )}

      <div className="space-y-3">
        {slots.map(slot => {
          const doc = docs[slot.id];
          const busy = uploading[slot.id];
          const isEditing = editingLabel === slot.id;
          const saving = savingLabel[slot.id];

          return (
            <div key={slot.id}
              className="flex items-center gap-3 bg-white border border-gray-200 rounded-xl px-4 py-3 shadow-sm">
              {/* Icono */}
              <div className="flex-shrink-0 w-9 h-9 flex items-center justify-center bg-gray-50 rounded-lg border border-gray-200">
                {getFileIcon(doc?.tipo_archivo)}
              </div>

              {/* Info + editable name */}
              <div className="flex-1 min-w-0">
                {isEditing ? (
                  <div className="flex items-center gap-2">
                    <input
                      autoFocus
                      className="input flex-1 text-sm py-1"
                      value={labels[slot.id]}
                      onChange={e => setLabels(l => ({ ...l, [slot.id]: e.target.value }))}
                      onKeyDown={e => { if (e.key === 'Enter') saveLabel(slot.id); if (e.key === 'Escape') setEditingLabel(null); }}
                    />
                    <button onClick={() => saveLabel(slot.id)} disabled={saving}
                      className="p-1.5 rounded-lg bg-green-100 text-green-700 hover:bg-green-200 transition flex-shrink-0">
                      {saving ? <Loader2 size={14} className="animate-spin"/> : <Check size={14}/>}
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <p className="font-semibold text-gray-800 text-sm truncate">{labels[slot.id]}</p>
                    <button onClick={() => setEditingLabel(slot.id)}
                      className="p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition flex-shrink-0">
                      <Pencil size={12}/>
                    </button>
                  </div>
                )}
                {doc ? (
                  <p className="text-xs text-gray-500 truncate mt-0.5">
                    {doc.archivo_nombre}{doc.subido_at ? ` · ${formatDate(doc.subido_at)}` : ''}
                  </p>
                ) : (
                  <p className="text-xs text-gray-400 italic mt-0.5">Sin archivo</p>
                )}
              </div>

              {/* Acciones */}
              <div className="flex items-center gap-1 flex-shrink-0">
                {doc && (
                  <>
                    <button onClick={() => window.open(`${BASE_URL}/archivos/${doc.archivo_path}`, '_blank')}
                      title="Ver" className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 transition">
                      <Eye size={17}/>
                    </button>
                    <button onClick={() => handleDelete(slot.id)}
                      title="Eliminar" className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 transition">
                      <Trash2 size={17}/>
                    </button>
                  </>
                )}
                <label title={doc ? 'Reemplazar' : 'Subir'}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition
                    ${doc ? 'bg-gray-100 hover:bg-gray-200 text-gray-700' : 'bg-indigo-600 hover:bg-indigo-700 text-white'}`}>
                  {busy ? <Loader2 size={15} className="animate-spin"/> : <Upload size={15}/>}
                  {busy ? 'Subiendo…' : doc ? 'Reemplazar' : 'Subir'}
                  <input type="file" className="hidden"
                    ref={el => { fileRefs.current[slot.id] = el; }}
                    disabled={busy}
                    onChange={e => handleUpload(slot.id, e.target.files[0])}/>
                </label>
              </div>
            </div>
          );
        })}
      </div>
      <ConfirmDialog {...dialogProps} />
    </div>
  );
}
