import VisibilityOffRounded from '@mui/icons-material/VisibilityOffRounded';
import VisibilityRounded from '@mui/icons-material/VisibilityRounded';
import { Alert, Box, Button, IconButton, InputAdornment, Paper, Stack, TextField, Typography } from '@mui/material';
import Grid from '@mui/material/Grid2';
import { useState, type FormEvent } from 'react';
import { verifyLogin } from '../auth/accounts';
import { useSession } from '../contexts/SessionContext';
import { APP_NAME } from '../theme/theme';

/** Full-page sign-in: a lacquer-red panel with the double-happiness mark, and the form beside it. */
export function LoginPage() {
  const { signIn } = useSession();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const account = await verifyLogin(username, password);
      if (account) signIn(account, password);
      else setError('Sai tên đăng nhập hoặc mật khẩu.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Grid container sx={{ minHeight: '100dvh' }}>
      <Grid size={{ xs: 12, md: 6 }}>
        <Paper
          component="section"
          square
          elevation={0}
          aria-label={APP_NAME}
          sx={{
            height: '100%',
            bgcolor: 'primary.main',
            color: 'primary.contrastText',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: { xs: 'flex-start', md: 'center' },
            textAlign: { xs: 'left', md: 'center' },
            px: { xs: 3, sm: 5 },
            py: { xs: 5, md: 8 },
          }}
        >
          <Typography
            aria-hidden
            color="secondary.light"
            sx={{ fontFamily: '"Noto Serif SC", "Songti SC", "SimSun", serif', fontSize: { xs: 72, md: 168 }, lineHeight: 1, mb: { xs: 1.5, md: 3 } }}
          >
            囍
          </Typography>
          <Typography variant="h1">
            {APP_NAME}
          </Typography>
          <Typography sx={{ mt: 2, opacity: 0.85 }}>Cảm ơn bạn đã đến chung vui cùng chúng tôi.</Typography>
        </Paper>
      </Grid>

      <Grid
        size={{ xs: 12, md: 6 }}
        component="main"
        sx={{ display: 'flex', alignItems: { xs: 'flex-start', md: 'center' }, justifyContent: 'center', px: { xs: 3, sm: 5 }, py: { xs: 4, md: 8 }, bgcolor: 'background.paper' }}
      >
        <Box component="form" onSubmit={submit} sx={{ width: '100%', maxWidth: 380 }}>
          <Typography variant="h4" component="h2" sx={{ mb: 3 }}>
            Đăng nhập
          </Typography>

          <Stack spacing={2}>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField
              label="Tên đăng nhập"
              size="medium"
              fullWidth
              autoFocus
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              slotProps={{ htmlInput: { autoCapitalize: 'none', autoCorrect: 'off' } }}
            />
            <TextField
              label="Mật khẩu"
              size="medium"
              fullWidth
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              slotProps={{
                input: {
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton onClick={() => setShow((v) => !v)} edge="end" aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>
                        {show ? <VisibilityOffRounded /> : <VisibilityRounded />}
                      </IconButton>
                    </InputAdornment>
                  ),
                },
              }}
            />
            <Button type="submit" variant="contained" size="large" fullWidth disabled={busy || !username.trim() || !password}>
              {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
            </Button>
          </Stack>
        </Box>
      </Grid>
    </Grid>
  );
}
