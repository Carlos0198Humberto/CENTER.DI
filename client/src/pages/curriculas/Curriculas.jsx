import { useState, useEffect, useCallback } from 'react';
import { useApi, api } from '../../hooks/useApi';
import { useAuth } from '../../context/AuthContext';
import {
  BookOpen, Folder, FolderOpen, FileText, Download, ChevronRight,
  ChevronDown, Search, RefreshCw, AlertCircle, FileVideo, FileImage,
  File, BookMarked, Eye, Calendar, X, CheckCircle2
} from 'lucide-react';

const GRUPO_COLORS = {
  '3-5':   { bg: 'bg-emerald-50', border: 'border-emerald-300', text: 'text-emerald-700', dot: 'bg-emerald-400', badge: 'bg-emerald-100 text-emerald-800' },
  '6-8':   { bg: 'bg-teal-50',    border: 'border-teal-300',    text: 'text-teal-700',    dot: 'bg-teal-400',    badge: 'bg-teal-100 text-teal-800' },
  '9-11':  { bg: 'bg-blue-50',    border: 'border-blue-300',    text: 'text-blue-700',    dot: 'bg-blue-400',    badge: 'bg-blue-100 text-blue-800' },
  '12-14': { bg: 'bg-purple-50',  border: 'border-purple-300',  text: 'text-purple-700',  dot: 'bg-purple-400',  badge: 'bg-purple-100 text-purple-800' },
  '15-18': { bg: 'bg-orange-50',  border: 'border-orange-300',  text: 'text-orange-700',  dot: 'bg-orange-400',  badge: 'bg-orange-100 text-orange-800' },
  '19-22': { bg: 'bg-rose-50',    border: 'border-rose-300',    text: 'text-rose-700',    dot: 'bg-rose-400',    badge: 'bg-rose-100 text-rose-800' },
};

function getGrupoColor(name = '') {
  for (const key of Object.keys(GRUPO_COLORS)) {
    if (name.includes(key)) return GRUPO_COLORS[key];
  }
  return { bg: 'bg-gray-50', border: 'border-gray-200', text: 'text-gray-700', dot: 'bg-gray-400', badge: 'bg-gray-100 text-gray-700' };
}

function getFileIcon(ext) {
  switch (ext) {
    case 'pptx': return <FileText className="w-5 h-5 text-orange-500" />;
    case 'pdf':  return <FileText className="w-5 h-5 text-red-500" />;
    case 'docx': return <FileText className="w-5 h-5 text-blue-500" />;
    case 'xlsx': return <FileText className="w-5 h-5 text-green-500" />;
    case 'png':
    case 'jpg':
    case 'jpeg': return <FileImage className="w-5 h-5 text-purple-500" />;
    default:     return <File className="w-5 h-5 text-gray-400" />;
  }
}

function getFileTypeBadge(ext) {
  const map = {
    pptx: 'bg-orange-100 text-orange-700',
    pdf:  'bg-red-100 text-red-700',
    docx: 'bg-blue-100 text-blue-700',
    xlsx: 'bg-green-100 text-green-700',
    png:  'bg-purple-100 text-purple-700',
    jpg:  'bg-purple-100 text-purple-700',
    jpeg: 'bg-purple-100 text-purple-700',
  };
  return map[ext] || 'bg-gray-100 text-gray-600';
}

// Flatten tree to list of files with their folder path
function flattenFiles(nodes, parentPath = '') {
  const files = [];
  for (const node of nodes) {
    if (node.type === 'file') {
      files.push({ ...node, folderPath: parentPath });
    } else if (node.type === 'folder' && node.children) {
      const fp = parentPath ? `${parentPath} › ${node.name}` : node.name;
      files.push(...flattenFiles(node.children, fp));
    }
  }
  return files;
}

// Colores para las semanas
const SEMANA_COLORS = {
  1: 'bg-blue-100 text-blue-700 border-blue-300',
  2: 'bg-green-100 text-green-700 border-green-300',
  3: 'bg-purple-100 text-purple-700 border-purple-300',
  4: 'bg-orange-100 text-orange-700 border-orange-300',
};

// Popup de asignación de semana
function SemanaPopup({ node, planMap, onAsignar, onQuitar, onClose }) {
  const semanaActual = planMap[node.path]?.semana;
  return (
    <div className="absolute z-50 right-0 top-8 bg-white rounded-xl shadow-xl border border-gray-200 p-3 w-52" onClick={e => e.stopPropagation()}>
      <div className="text-xs font-bold text-gray-600 mb-2 flex items-center justify-between">
        <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> Asignar a semana</span>
        <button onClick={onClose}><X className="w-3.5 h-3.5 text-gray-400" /></button>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {[1, 2, 3, 4].map(s => (
          <button
            key={s}
            onClick={() => { onAsignar(node, s); onClose(); }}
            className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs font-bold border transition-all ${
              semanaActual === s
                ? SEMANA_COLORS[s] + ' ring-2 ring-offset-1'
                : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
            }`}
          >
            {semanaActual === s && <CheckCircle2 className="w-3 h-3" />}
            Semana {s}
          </button>
        ))}
      </div>
      {semanaActual && (
        <button
          onClick={() => { onQuitar(node); onClose(); }}
          className="mt-2 w-full text-xs text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg py-1 transition-colors"
        >
          Quitar asignación
        </button>
      )}
    </div>
  );
}

// Tree node component
function TreeNode({ node, level = 0, onDownload, onView, searchTerm, planMap, onAsignar, onQuitar }) {
  const [open, setOpen] = useState(level === 0);
  const [showSemana, setShowSemana] = useState(false);
  const color = getGrupoColor(node.name);

  const matchesSearch = (n) => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    if (n.name.toLowerCase().includes(term)) return true;
    if (n.children) return n.children.some(c => matchesSearch(c));
    return false;
  };

  if (!matchesSearch(node)) return null;

  if (node.type === 'file') {
    const nameMatch = !searchTerm || node.name.toLowerCase().includes(searchTerm.toLowerCase());
    if (!nameMatch) return null;
    const semana = planMap[node.path]?.semana;
    return (
      <div
        className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-gray-50 group cursor-pointer transition-colors relative"
        style={{ marginLeft: `${level * 20}px` }}
        onClick={() => onDownload(node)}
      >
        {getFileIcon(node.ext)}
        <span className="flex-1 text-sm text-gray-700 truncate">{node.name}</span>
        {semana && (
          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full border ${SEMANA_COLORS[semana]}`}>
            S{semana}
          </span>
        )}
        <span className={`text-xs font-medium px-1.5 py-0.5 rounded ${getFileTypeBadge(node.ext)}`}>
          {node.ext.toUpperCase()}
        </span>
        {/* Botón Ver */}
        {['pdf','png','jpg','jpeg'].includes(node.ext) && (
          <button
            className="opacity-0 group-hover:opacity-100 p-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-600 transition-all"
            title="Ver"
            onClick={(e) => { e.stopPropagation(); onView(node); }}
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
        )}
        {/* Botón Descargar */}
        <button
          className="opacity-0 group-hover:opacity-100 p-1 rounded bg-blue-50 hover:bg-blue-100 text-blue-600 transition-all"
          title="Descargar"
          onClick={(e) => { e.stopPropagation(); onDownload(node); }}
        >
          <Download className="w-3.5 h-3.5" />
        </button>
        {/* Botón Semana */}
        <div className="relative">
          <button
            className="opacity-0 group-hover:opacity-100 p-1 rounded bg-purple-50 hover:bg-purple-100 text-purple-600 transition-all"
            title="Asignar semana"
            onClick={(e) => { e.stopPropagation(); setShowSemana(v => !v); }}
          >
            <Calendar className="w-3.5 h-3.5" />
          </button>
          {showSemana && (
            <SemanaPopup
              node={node}
              planMap={planMap}
              onAsignar={onAsignar}
              onQuitar={onQuitar}
              onClose={() => setShowSemana(false)}
            />
          )}
        </div>
      </div>
    );
  }

  // Folder
  const isRoot = level === 0;
  const folderColor = isRoot ? color : { bg: '', border: '', text: 'text-gray-700', dot: '', badge: '' };

  return (
    <div>
      <div
        className={`flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer select-none transition-colors ${isRoot ? `${folderColor.bg} hover:opacity-80` : 'hover:bg-gray-50'}`}
        style={{ marginLeft: `${level * 20}px` }}
        onClick={() => setOpen(o => !o)}
      >
        {open
          ? <ChevronDown className={`w-4 h-4 ${isRoot ? folderColor.text : 'text-gray-500'}`} />
          : <ChevronRight className={`w-4 h-4 ${isRoot ? folderColor.text : 'text-gray-500'}`} />
        }
        {open
          ? <FolderOpen className={`w-5 h-5 ${isRoot ? folderColor.text : 'text-yellow-500'}`} />
          : <Folder className={`w-5 h-5 ${isRoot ? folderColor.text : 'text-yellow-500'}`} />
        }
        <span className={`font-medium text-sm ${isRoot ? folderColor.text : 'text-gray-700'}`}>{node.name}</span>
        {node.children && (
          <span className={`ml-auto text-xs px-1.5 py-0.5 rounded-full ${isRoot ? folderColor.badge : 'bg-gray-100 text-gray-500'}`}>
            {flattenFiles([node]).length} archivos
          </span>
        )}
      </div>
      {open && node.children && node.children.map((child, i) => (
        <TreeNode key={i} node={child} level={level + 1} onDownload={onDownload} onView={onView} searchTerm={searchTerm} planMap={planMap} onAsignar={onAsignar} onQuitar={onQuitar} />
      ))}
    </div>
  );
}

export default function Curriculas() {
  const { user } = useAuth();
  const api = useApi();

  const [arbol, setArbol] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [vista, setVista] = useState('arbol'); // 'arbol' | 'lista'
  const [downloadingFile, setDownloadingFile] = useState(null);
  const [viewerFile, setViewerFile] = useState(null); // { url, name } para modal ver PDF
  const [planMap, setPlanMap] = useState({}); // { file_path: { id, semana } }
  const [planAnio, setPlanAnio] = useState(new Date().getFullYear());
  const [planMes, setPlanMes] = useState(new Date().getMonth() + 1);
  const MESES_PLAN = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

  const loadArbol = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.get('/curriculas/arbol');
      setArbol(data.arbol || []);
      if (!data.base_exists) {
        setError('La carpeta de Currículas no existe en este equipo. Crea la carpeta "Curriculas" en la raíz del proyecto.');
      }
    } catch (e) {
      setError('No se pudo cargar el árbol de currículas: ' + (e.message || ''));
      setArbol([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadPlanificacion = useCallback(async () => {
    try {
      const data = await api.get('/curriculas/planificacion', { anio: planAnio, mes: planMes });
      const map = {};
      (data || []).forEach(r => { map[r.file_path] = { id: r.id, semana: r.semana }; });
      setPlanMap(map);
    } catch (e) {
      // silencioso si no hay planificaciones
    }
  }, [planAnio, planMes]);

  useEffect(() => { loadArbol(); }, [loadArbol]);
  useEffect(() => { loadPlanificacion(); }, [loadPlanificacion]);

  const handleDownload = async (fileNode) => {
    if (downloadingFile === fileNode.path) return;
    setDownloadingFile(fileNode.path);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/curriculas/archivo?path=${encodeURIComponent(fileNode.path)}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!response.ok) throw new Error('Error al descargar');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileNode.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      alert('No se pudo descargar el archivo: ' + (e.message || ''));
    } finally {
      setDownloadingFile(null);
    }
  };

  const handleView = async (fileNode) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/curriculas/archivo?path=${encodeURIComponent(fileNode.path)}&view=1`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!response.ok) throw new Error('Error al cargar');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      setViewerFile({ url, name: fileNode.name, ext: fileNode.ext });
    } catch (e) {
      alert('No se pudo abrir el archivo: ' + (e.message || ''));
    }
  };

  const handleAsignarSemana = async (fileNode, semana) => {
    try {
      await api.post('/curriculas/planificacion', {
        file_path: fileNode.path,
        nombre_leccion: fileNode.name,
        semana: String(semana),
        anio: String(planAnio),
        mes: String(planMes),
      });
      await loadPlanificacion();
    } catch (e) {
      alert('Error al asignar semana: ' + (e?.message || ''));
    }
  };

  const handleQuitarSemana = async (fileNode) => {
    const entry = planMap[fileNode.path];
    if (!entry) return;
    try {
      await api.delete(`/curriculas/planificacion/${entry.id}`);
      await loadPlanificacion();
    } catch (e) {
      alert('Error al quitar asignación');
    }
  };

  // Stats
  const totalArchivos = flattenFiles(arbol).length;
  const totalCarpetas = arbol.length;

  // List view - all files flat
  const allFiles = flattenFiles(arbol).filter(f =>
    !search || f.name.toLowerCase().includes(search.toLowerCase()) ||
    f.folderPath.toLowerCase().includes(search.toLowerCase())
  );

  const getRolLabel = () => {
    const role = user?.role;
    const name = user?.username?.toLowerCase();
    if (['superadmin','directora'].includes(role)) return 'Todas las currículas';
    if (role === 'tutor') {
      if (name === 'esperanza') return 'Grupos 3-5 y 6-8 años';
      if (name === 'william')   return 'Grupo 9-11 años';
      if (name === 'alisson')   return 'Grupo 12-14 años';
      if (name === 'eunice')    return 'Grupos 15-18 y 19-22 años';
    }
    return 'Biblioteca de Currículas';
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Modal Visor de Archivo */}
      {viewerFile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => { URL.revokeObjectURL(viewerFile.url); setViewerFile(null); }}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl h-[90vh] flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-3 border-b">
              <h3 className="font-bold text-gray-800 flex items-center gap-2">
                <Eye className="w-5 h-5 text-emerald-600" />
                {viewerFile.name}
              </h3>
              <div className="flex gap-2">
                <a
                  href={viewerFile.url}
                  download={viewerFile.name}
                  className="px-3 py-1.5 text-xs bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-lg flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" /> Descargar
                </a>
                <button
                  onClick={() => { URL.revokeObjectURL(viewerFile.url); setViewerFile(null); }}
                  className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-hidden rounded-b-2xl">
              {['png','jpg','jpeg'].includes(viewerFile.ext) ? (
                <div className="h-full flex items-center justify-center bg-gray-100 p-4">
                  <img src={viewerFile.url} alt={viewerFile.name} className="max-h-full max-w-full object-contain rounded-xl shadow" />
                </div>
              ) : (
                <iframe
                  src={viewerFile.url}
                  title={viewerFile.name}
                  className="w-full h-full"
                  style={{ border: 'none' }}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-indigo-100 rounded-xl">
            <BookMarked className="w-6 h-6 text-indigo-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-800">Currículas</h1>
            <p className="text-sm text-gray-500">{getRolLabel()}</p>
          </div>
        </div>
        <button
          onClick={loadArbol}
          className="flex items-center gap-2 px-3 py-2 text-sm text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
          <div className="text-2xl font-bold text-indigo-600">{totalCarpetas}</div>
          <div className="text-xs text-gray-500 mt-0.5">Grupos</div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
          <div className="text-2xl font-bold text-orange-500">{totalArchivos}</div>
          <div className="text-xs text-gray-500 mt-0.5">Archivos</div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
          <div className="text-2xl font-bold text-green-600">
            {arbol.filter(n => n.type === 'folder').length}
          </div>
          <div className="text-xs text-gray-500 mt-0.5">Carpetas</div>
        </div>
      </div>

      {/* Planificación — Selector de mes/año + leyenda de semanas */}
      <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3 mb-4 flex flex-wrap items-center gap-3">
        <Calendar className="w-4 h-4 text-indigo-600 flex-shrink-0" />
        <span className="text-sm font-semibold text-indigo-700">Planificación:</span>
        <select
          value={planMes}
          onChange={e => setPlanMes(parseInt(e.target.value))}
          className="text-sm border border-indigo-200 rounded-lg px-2 py-1 bg-white text-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-300"
        >
          {MESES_PLAN.map((m, i) => <option key={i+1} value={i+1}>{m}</option>)}
        </select>
        <select
          value={planAnio}
          onChange={e => setPlanAnio(parseInt(e.target.value))}
          className="text-sm border border-indigo-200 rounded-lg px-2 py-1 bg-white text-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-300"
        >
          {Array.from({ length: 6 }, (_, i) => 2025 + i).map(y => <option key={y}>{y}</option>)}
        </select>
        <div className="flex gap-1.5 ml-2">
          {[1,2,3,4].map(s => (
            <span key={s} className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${SEMANA_COLORS[s]}`}>S{s}</span>
          ))}
        </div>
        <span className="text-xs text-indigo-500 ml-auto">Haz hover sobre un archivo y clic en <Calendar className="w-3 h-3 inline" /> para asignar semana</span>
      </div>

      {/* Search + Vista */}
      <div className="flex items-center gap-3 mb-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Buscar archivo o carpeta..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
          />
        </div>
        <div className="flex bg-gray-100 rounded-xl p-1 gap-1">
          <button
            onClick={() => setVista('arbol')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${vista === 'arbol' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
          >
            <Folder className="w-4 h-4" /> Árbol
          </button>
          <button
            onClick={() => setVista('lista')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${vista === 'lista' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
          >
            <BookOpen className="w-4 h-4" /> Lista
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3 mb-4">
          <AlertCircle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-amber-700">{error}</p>
        </div>
      )}

      {/* Content */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <RefreshCw className="w-6 h-6 text-indigo-400 animate-spin mr-3" />
            <span className="text-gray-500">Cargando currículas...</span>
          </div>
        ) : arbol.length === 0 && !error ? (
          <div className="flex flex-col items-center justify-center py-16 text-gray-400">
            <BookOpen className="w-12 h-12 mb-3 text-gray-200" />
            <p className="text-sm">No hay currículas disponibles</p>
            <p className="text-xs mt-1">Verifica que existan archivos en la carpeta Currículas del proyecto</p>
          </div>
        ) : vista === 'arbol' ? (
          <div className="p-4 space-y-1">
            {arbol.map((node, i) => (
              <TreeNode
                key={i}
                node={node}
                level={0}
                onDownload={handleDownload}
                onView={handleView}
                searchTerm={search}
                planMap={planMap}
                onAsignar={handleAsignarSemana}
                onQuitar={handleQuitarSemana}
              />
            ))}
          </div>
        ) : (
          /* Vista lista */
          <div>
            {allFiles.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-gray-400">
                <Search className="w-10 h-10 mb-2 text-gray-200" />
                <p className="text-sm">No se encontraron archivos</p>
              </div>
            ) : (
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50 text-xs text-gray-500 uppercase tracking-wide">
                    <th className="text-left px-4 py-3">Archivo</th>
                    <th className="text-left px-4 py-3">Carpeta</th>
                    <th className="text-center px-4 py-3">Tipo</th>
                    <th className="text-center px-4 py-3">Semana</th>
                    <th className="text-center px-4 py-3">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {allFiles.map((file, i) => {
                    const semana = planMap[file.path]?.semana;
                    return (
                    <tr
                      key={i}
                      className="border-b border-gray-50 hover:bg-gray-50 transition-colors cursor-pointer"
                      onClick={() => handleDownload(file)}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {getFileIcon(file.ext)}
                          <span className="text-sm text-gray-700 font-medium">{file.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs text-gray-500">{file.folderPath}</span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${getFileTypeBadge(file.ext)}`}>
                          {file.ext.toUpperCase()}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex gap-1 justify-center flex-wrap">
                          {[1,2,3,4].map(s => (
                            <button
                              key={s}
                              onClick={e => { e.stopPropagation(); semana === s ? handleQuitarSemana(file) : handleAsignarSemana(file, s); }}
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border transition-all ${
                                semana === s ? SEMANA_COLORS[s] : 'bg-gray-50 border-gray-200 text-gray-400 hover:bg-gray-100'
                              }`}
                            >S{s}</button>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex gap-1 justify-center">
                          {['pdf','png','jpg','jpeg'].includes(file.ext) && (
                            <button
                              onClick={(e) => { e.stopPropagation(); handleView(file); }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-600 rounded-lg text-xs font-medium transition-colors"
                            >
                              <Eye className="w-3 h-3" /> Ver
                            </button>
                          )}
                          <button
                            onClick={(e) => { e.stopPropagation(); handleDownload(file); }}
                            disabled={downloadingFile === file.path}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-lg text-xs font-medium transition-colors disabled:opacity-50"
                          >
                            {downloadingFile === file.path
                              ? <RefreshCw className="w-3 h-3 animate-spin" />
                              : <Download className="w-3 h-3" />
                            }
                          </button>
                        </div>
                      </td>
                    </tr>
                  )})}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {/* Footer info */}
      {!loading && totalArchivos > 0 && (
        <p className="text-center text-xs text-gray-400 mt-3">
          {totalArchivos} archivo{totalArchivos !== 1 ? 's' : ''} disponible{totalArchivos !== 1 ? 's' : ''} • Haz clic en cualquier archivo para descargarlo
        </p>
      )}
    </div>
  );
}
