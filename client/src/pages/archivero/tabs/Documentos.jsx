import { useState, useEffect, useRef } from 'react';
import { api } from '../../../hooks/useApi';
import Spinner from '../../../components/ui/Spinner';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import toast from 'react-hot-toast';
import { Upload, Trash2, FileText, Image, Eye, X } from 'lucide-react';

export default function Documentos({ beneficiarioId }) {
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [preview, setPreview] = useState(null);
  const [docName, setDocName] = useState('');
  const fileRef = useRef();

  const load = async () => {
    setLoading(true);
    const data = await api.get(`/documents/${beneficiarioId}`);
    setDocs(data);
    setLoading(false);
  };

  useEffect(() => { load(); }, [beneficiarioId]);

  const upload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('name', docName || file.name);
      await api.upload(`/documents/${beneficiarioId}`, fd);
      toast.success('Documento subido correctamente.');
      setDocName('');
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al subir el documento.');
    } finally {
      setUploading(false);
      fileRef.current.value = '';
    }
  };

  const deleteDoc = async (id) => {
    await api.delete(`/documents/${id}`);
    toast.success('Documento eliminado.');
    load();
    setConfirm(null);
  };

  const Icon = ({ type }) => type === 'pdf'
    ? <FileText className="h-8 w-8 text-red-400" />
    : <Image className="h-8 w-8 text-blue-400" />;

  return (
    <div className="space-y-5">
      {/* Upload area */}
      <div className="card border-2 border-dashed border-slate-200 hover:border-primary-400 transition-colors">
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <div className="flex-1 w-full">
            <label className="label">Nombre del documento (opcional)</label>
            <input
              value={docName}
              onChange={e => setDocName(e.target.value)}
              className="input"
              placeholder="Ej: Partida de nacimiento"
            />
          </div>
          <div className="flex-shrink-0">
            <label className={`btn-primary flex items-center gap-2 cursor-pointer ${uploading ? 'opacity-50 cursor-not-allowed' : ''}`}>
              {uploading
                ? <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                : <Upload className="h-4 w-4" />}
              {uploading ? 'Subiendo...' : 'Subir archivo'}
              <input ref={fileRef} type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden" onChange={upload} disabled={uploading} />
            </label>
          </div>
        </div>
        <p className="text-xs text-slate-400 mt-2">Formatos aceptados: PDF, JPG, PNG · Máximo 20MB</p>
      </div>

      {/* Docs list */}
      {loading ? (
        <div className="flex justify-center py-10"><Spinner /></div>
      ) : docs.length === 0 ? (
        <div className="card text-center py-10 text-slate-400">
          <FileText className="h-10 w-10 mx-auto mb-2 opacity-30" />
          <p className="text-sm">No hay documentos subidos</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {docs.map(doc => (
            <div key={doc.id} className="card flex items-start gap-3 hover:shadow-md transition-shadow">
              <div className="flex-shrink-0">
                <Icon type={doc.type} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm text-slate-700 truncate">{doc.name}</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  {new Date(doc.uploaded_at).toLocaleDateString('es-SV')}
                </p>
              </div>
              <div className="flex gap-1.5 flex-shrink-0">
                {doc.type === 'imagen' && (
                  <button onClick={() => setPreview(doc.file_path)} className="text-blue-400 hover:text-blue-600">
                    <Eye className="h-4 w-4" />
                  </button>
                )}
                {doc.type === 'pdf' && (
                  <a href={doc.file_path} target="_blank" rel="noreferrer" className="text-blue-400 hover:text-blue-600">
                    <Eye className="h-4 w-4" />
                  </a>
                )}
                <button onClick={() => setConfirm(doc.id)} className="text-red-400 hover:text-red-600">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Image preview modal */}
      {preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setPreview(null)}>
          <div className="relative max-w-3xl w-full" onClick={e => e.stopPropagation()}>
            <button onClick={() => setPreview(null)} className="absolute -top-3 -right-3 bg-white rounded-full p-1.5 shadow-lg">
              <X className="h-4 w-4 text-slate-600" />
            </button>
            <img src={preview} alt="preview" className="w-full rounded-2xl shadow-2xl" />
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!confirm}
        title="¿Eliminar documento?"
        message="El archivo se eliminará permanentemente. Esta acción no se puede deshacer."
        onConfirm={() => deleteDoc(confirm)}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}
