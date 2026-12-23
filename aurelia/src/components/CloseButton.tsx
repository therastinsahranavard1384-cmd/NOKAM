import {X} from 'lucide-react';

export function CloseButton({onClick, label}: {onClick: () => void; label: string}) {
  return (
    <button type="button" className="icon-btn" onClick={onClick} aria-label={label}>
      <X size={20} strokeWidth={1.4} />
    </button>
  );
}
