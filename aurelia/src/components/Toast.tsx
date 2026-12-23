import {Check} from 'lucide-react';
import {useStore} from '../context/StoreContext';

export function Toast() {
  const {toast} = useStore();
  return (
    <div className={`toast${toast ? ' is-visible' : ''}`} role="status" aria-live="polite">
      <Check size={15} strokeWidth={1.6} />
      <span>{toast ?? ''}</span>
    </div>
  );
}
