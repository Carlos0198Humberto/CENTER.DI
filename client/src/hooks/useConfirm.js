import { useState } from 'react';

/**
 * Hook para mostrar un ConfirmDialog y esperar la respuesta del usuario.
 *
 * Uso:
 *   const { confirm, dialogProps } = useConfirm();
 *   const ok = await confirm('¿Eliminar?', 'Esta acción no se puede deshacer.');
 *   if (!ok) return;
 *
 * En JSX:
 *   <ConfirmDialog {...dialogProps} />
 */
export function useConfirm() {
  const [state, setState] = useState(null); // { title, message, resolve }

  const confirm = (title, message) =>
    new Promise(resolve => setState({ title, message, resolve }));

  const handleConfirm = () => {
    state?.resolve(true);
    setState(null);
  };

  const handleCancel = () => {
    state?.resolve(false);
    setState(null);
  };

  const dialogProps = {
    open: !!state,
    title: state?.title,
    message: state?.message,
    onConfirm: handleConfirm,
    onCancel: handleCancel,
  };

  return { confirm, dialogProps };
}
