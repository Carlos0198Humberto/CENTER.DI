/**
 * DocSlotPanel – Panel genérico de slots de documentos.
 *
 * Props:
 *   modulo     {string}   – clave única del módulo (ej: 'recibos', 'bls', 'contratos')
 *   slots      {Array}    – [{ id: 'slot1', label: 'Nombre del slot' }, ...]
 *   title      {string}   – título del panel
 */
import React, { useEffect, useState, useRef, useCallback } from 'react';
import { api } from '../../../hooks/useApi';
import { useConfirm } from '../../../hooks/useConfirm';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import {
  Upload, Trash2, Eye, FileText, FileSpreadsheet,
  File, Loader2, CheckCircle, AlertCircle,
} from 'lucide-react';

const BASE_URL = 'http://localhost:3000';
const TOKEN_KEY = 'cdi_token';

function getFileIcon(tipo) {
  if (!tipo) return <File size={20} className="text-gray-400" />;
  if (tipo.includes('pdf')) return <FileText size={20} className="text-red-500" />;
  if (tipo.includes('sheet') || tipo.includes('excel') || tipo.includes('csv'))
    return <FileSpreadsheet size={20} className="text-green-600" />;
  if (tipo.includes('word') || tipo.includes('document'))
    return <FileText size={20} className="text-blue-600" />;
  if (tipo.startsWith('image/')) return <File size={20} className="text-purple-500" />;
  return <File size={20} className="text-gray-400" />;
}

function formatDate(str) {
  if (!str) return '';
  return str.slice(0, 16).replace('T', ' ');
}

export default function DocSlotPanel({ modulo, slots, title }) {
  const { confirm, dialogProps } = useConfirm();
  const [docs, setDocs] = useState({});   // { slotId: row | null }
  const [uploading, setUploading] = useState({});
  const [msg, setMsg] = useState(null);   // { type: 'ok'|'err', text }
  const fileRefs = useRef({});

  // ── Cargar docs del módulo ────────────────────────────────────────────────
  const load = useCallback(async () => {
    try {
      const rows = await api.get(`/modulo-docs/${modulo}`);
      const map = {};
      (rows || []).forEach(r => { map[r.slot_id] = r; });
      setDocs(map);
    } catch (e) {
      console.error('DocSlotPanel load:', e);
    }
  }, [modulo]);

  useEffect(() => { load(); }, [load]);

  // ── Mostrar mensaje temporal ──────────────────────────────────────────────
  function flash(type, text) {
    setMsg({ type, text });
    setTimeout(() => setMsg(null), 3500);
  }

  // ── Subir archivo ─────────────────────────────────────────────────────────
  async function handleUpload(slotId, slotLabel, file) {
    if (!file) return;
    setUploading(u => ({ ...u, [slotId]: true }));
    try {
      const token = localStorage.getItem(TOKEN_KEY);
      const form = new FormData();
      form.append('archivo', file);
      form.append('slot_label', slotLabel);

      const resp = await fetch(
        `${BASE_URL}/api/modulo-docs/${modulo}/${slotId}`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: form,
        }
      );
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Error al subir');
      setDocs(d => ({ ...d, [slotId]: data }));
      flash('ok', `"${slotLabel}" guardado correctamente.`);
    } catch (e) {
      flash('err', e.message);
    } finally {
      setUploading(u => ({ ...u, [slotId]: false }));
      // Reset input
      if (fileRefs.current[slotId]) fileRefs.current[slotId].value = '';
    }
  }

  // ── Eliminar ──────────────────────────────────────────────────────────────
  async function handleDelete(slotId, slotLabel) {
    const ok = await confirm(`¿Eliminar archivo de "${slotLabel}"?`, 'Esta acción no se puede deshacer.');
    if (!ok) return;
    try {
      await api.delete(`/modulo-docs/${modulo}/${slotId}`);
      setDocs(d => { const nd = { ...d }; delete nd[slotId]; return nd; });
      flash('ok', `"${slotLabel}" eliminado.`);
    } catch (e) {
      flash('err', e.message);
    }
  }

  // ── Ver / Imprimir ────────────────────────────────────────────────────────
  function handleView(doc) {
    const url = `${BASE_URL}/archivos/${doc.archivo_path}`;
    window.open(url, '_blank');
  }

  function handlePrint(doc) {
    const url = `${BASE_URL}/archivos/${doc.archivo_path}`;
    const mime = doc.tipo_archivo || '';
    if (mime.includes('pdf')) {
      // PDF: abrir e imprimir
      const win = window.open(url, '_blank');
      if (win) {
        win.onload = () => { win.focus(); win.print(); };
      }
    } else {
      // Word/Excel u otro: solo abrir
      window.open(url, '_blank');
    }
  }

  return (
    <div className="p-4 max-w-4xl mx-auto">
      {title && <h2 className="text-xl font-bold text-gray-800 mb-4">{title}</h2>}

      {/* Mensaje flash */}
      {msg && (
        <div className={`flex items-center gap-2 mb-4 px-4 py-2 rounded-lg text-sm font-medium
          ${msg.type === 'ok' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
          {msg.type === 'ok'
            ? <CheckCircle size={16} />
            : <AlertCircle size={16} />}
          {msg.text}
        </div>
      )}

      <div className="space-y-3">
        {slots.map(slot => {
          const doc = docs[slot.id];
          const busy = uploading[slot.id];

          return (
            <div
              key={slot.id}
              className="flex items-center gap-3 bg-white border border-gray-200 rounded-xl px-4 py-3 shadow-sm"
            >
              {/* Icono */}
              <div className="flex-shrink-0 w-9 h-9 flex items-center justify-center bg-gray-50 rounded-lg border border-gray-200">
                {getFileIcon(doc?.tipo_archivo)}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-gray-800 text-sm truncate">{slot.label}</p>
                {doc ? (
                  <p className="text-xs text-gray-500 truncate">
                    {doc.archivo_nombre}
                    {doc.subido_at ? ` · ${formatDate(doc.subido_at)}` : ''}
                  </p>
                ) : (
                  <p className="text-xs text-gray-400 italic">Sin archivo</p>
                )}
              </div>

              {/* Acciones */}
              <div className="flex items-center gap-1 flex-shrink-0">
                {doc && (
                  <>
                    <button
                      onClick={() => handleView(doc)}
                      title="Ver archivo"
                      className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 transition"
                    >
                      <Eye size={17} />
                    </button>
                    <button
                      onClick={() => handlePrint(doc)}
                      title="Abrir / Imprimir"
                      className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50 transition"
                    >
                      <FileText size={17} />
                    </button>
                    <button
                      onClick={() => handleDelete(slot.id, slot.label)}
                      title="Eliminar"
                      className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 transition"
                    >
                      <Trash2 size={17} />
                    </button>
                  </>
                )}

                {/* Subir */}
                <label
                  title={doc ? 'Reemplazar archivo' : 'Subir archivo'}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition
                    ${doc
                      ? 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                      : 'bg-indigo-600 hover:bg-indigo-700 text-white'}`}
                >
                  {busy
                    ? <Loader2 size={15} className="animate-spin" />
                    : <Upload size={15} />}
                  {busy ? 'Subiendo…' : doc ? 'Reemplazar' : 'Subir'}
                  <input
                    type="file"
                    className="hidden"
                    ref={el => { fileRefs.current[slot.id] = el; }}
                    disabled={busy}
                    onChange={e => handleUpload(slot.id, slot.label, e.target.files[0])}
                  />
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
