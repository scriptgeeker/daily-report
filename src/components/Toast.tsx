import { CheckCircle2, AlertCircle, Info } from 'lucide-react';

export type ToastKind = 'info' | 'success' | 'error';

export interface ToastState {
  id: number;
  message: string;
  kind: ToastKind;
}

export function Toast({ toast }: { toast: ToastState | null }) {
  if (!toast) return null;
  const Icon = toast.kind === 'success' ? CheckCircle2 : toast.kind === 'error' ? AlertCircle : Info;
  return (
    <div className={`toast toast-${toast.kind}`} role="status" aria-live="polite">
      <Icon size={16} />
      <span>{toast.message}</span>
    </div>
  );
}
