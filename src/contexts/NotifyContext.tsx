import { Alert, Button, Snackbar, type AlertColor } from '@mui/material';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { BOTTOM_NAV_HEIGHT } from '../theme/theme';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

interface Toast {
  id: number;
  message: string;
  severity: AlertColor;
  action?: ToastAction;
}

type Notify = (message: string, severity?: AlertColor, action?: ToastAction) => void;

const NotifyContext = createContext<Notify>(() => {});

export function NotifyProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<Toast[]>([]);
  const current = queue[0];

  const notify = useCallback<Notify>((message, severity = 'success', action) => {
    setQueue((q) => [...q, { id: Date.now() + Math.random(), message, severity, action }]);
  }, []);

  const close = () => setQueue((q) => q.slice(1));

  return (
    <NotifyContext.Provider value={notify}>
      {children}
      <Snackbar
        key={current?.id}
        open={!!current}
        // Toasts with an action (e.g. "Hoàn tác") stay longer so there is time to tap it.
        autoHideDuration={current?.severity === 'error' || current?.action ? 6000 : 3000}
        onClose={(_, reason) => reason !== 'clickaway' && close()}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        // Sit above the mobile bottom navigation.
        sx={{ bottom: { xs: BOTTOM_NAV_HEIGHT + 12, md: 24 } }}
      >
        <Alert
          onClose={current?.action ? undefined : close}
          severity={current?.severity}
          variant="filled"
          sx={{ width: '100%', alignItems: 'center' }}
          action={
            current?.action && (
              <Button
                color="inherit"
                size="small"
                onClick={() => {
                  current.action!.onClick();
                  close();
                }}
              >
                {current.action.label}
              </Button>
            )
          }
        >
          {current?.message}
        </Alert>
      </Snackbar>
    </NotifyContext.Provider>
  );
}

export const useNotify = () => useContext(NotifyContext);
