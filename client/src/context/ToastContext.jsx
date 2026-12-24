import { useCallback, useEffect, useRef, useState } from 'react';
import { ToastContext } from './toastContext.js';

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());
  const nextId = useRef(0);

  const removeToast = useCallback((id) => {
    const timer = timers.current.get(id);
    if (timer) window.clearTimeout(timer);
    timers.current.delete(id);
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback((message, type = 'info') => {
    if (!message) return;
    const id = ++nextId.current;
    setToasts((current) => [...current, { id, message, type }]);
    timers.current.set(id, window.setTimeout(() => removeToast(id), 4000));
  }, [removeToast]);

  useEffect(() => () => {
    for (const timer of timers.current.values()) window.clearTimeout(timer);
    timers.current.clear();
  }, []);

  useEffect(() => {
    const onSessionExpired = () => showToast('Session expired, please log in again', 'error');
    window.addEventListener('app:session-expired', onSessionExpired);
    if (window.sessionStorage.getItem('delivery-tracking.session-expired') === 'true') {
      window.sessionStorage.removeItem('delivery-tracking.session-expired');
      onSessionExpired();
    }
    return () => window.removeEventListener('app:session-expired', onSessionExpired);
  }, [showToast]);

  return (
    <ToastContext.Provider value={{ toasts, showToast, removeToast }}>
      {children}
    </ToastContext.Provider>
  );
}
