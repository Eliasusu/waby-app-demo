import { useApp } from '../app/context';
import { Logo } from './components';

/** Arriba de cada pantalla: marca y estado de sincronización ("Sin conexión · 3 pendientes"). */
export function StatusBar() {
  const { sync, store } = useApp();
  const text =
    store.mode === 'local'
      ? 'Modo local'
      : !sync.online
        ? `Sin conexión${sync.pending ? ` · ${sync.pending} pendiente${sync.pending > 1 ? 's' : ''}` : ''}`
        : sync.pending
          ? `Subiendo ${sync.pending}…`
          : 'Sincronizado';
  return (
    <div className="status">
      <span className="brand">
        <Logo />
        Waby
      </span>
      <span className={'sync' + (sync.online && store.mode !== 'local' ? '' : ' off')} role="status">
        <i />
        {text}
      </span>
    </div>
  );
}
