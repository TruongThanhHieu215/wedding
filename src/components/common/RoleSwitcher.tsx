import { MenuItem, TextField } from '@mui/material';
import { useSession } from '../../contexts/SessionContext';
import { ROLE_LABEL } from '../../rbac/permissions';
import type { Role } from '../../types';

const ROLES: Role[] = ['admin', 'manager', 'user'];

/** You can preview roles at or below the signed-in account's role, never above it. */
export function useCanSwitchTo() {
  const { canActAs } = useSession();
  return (r: Role) => canActAs(r);
}

export function RoleSwitcher({ fullWidth = false }: { fullWidth?: boolean }) {
  const { role, setRole } = useSession();
  const canSwitchTo = useCanSwitchTo();

  return (
    <TextField
      select
      label="Vai trò"
      value={role}
      onChange={(e) => setRole(e.target.value as Role)}
      fullWidth={fullWidth}
      sx={{ minWidth: 200 }}
    >
      {ROLES.map((r) => (
        <MenuItem key={r} value={r} disabled={!canSwitchTo(r)}>
          {ROLE_LABEL[r]}
        </MenuItem>
      ))}
    </TextField>
  );
}
