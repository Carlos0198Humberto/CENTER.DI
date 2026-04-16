const variants = {
  activo:       'badge-green',
  aprobado:     'badge-green',
  inactivo:     'badge-gray',
  egresado:     'badge-gray',
  rechazado:    'badge-red',
  pendiente:    'badge-yellow',
  en_revision:  'badge-blue',
  borrador:     'badge-gray',
  enviada:      'badge-blue',
  normal:       'badge-green',
  sobrepeso:    'badge-yellow',
  obesidad:     'badge-red',
};

const labels = {
  activo:       'Activo',
  aprobado:     'Aprobado',
  inactivo:     'Inactivo',
  egresado:     'Egresado',
  rechazado:    'Rechazado',
  pendiente:    'Pendiente',
  en_revision:  'En revisión',
  borrador:     'Borrador',
  enviada:      'Enviada',
  normal:       'Normal',
  sobrepeso:    'Sobrepeso',
  obesidad:     'Obesidad',
  'desnutrición leve': 'Desnut. leve',
  'desnutrición moderada': 'Desnut. moderada',
};

export default function Badge({ status, text }) {
  const key = (status || '').toLowerCase();
  const cls = variants[key] || 'badge-gray';
  return <span className={cls}>{text || labels[key] || status}</span>;
}
