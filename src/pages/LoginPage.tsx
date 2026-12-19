import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { AuthLayout } from '../components/AuthLayout';
import { Alert, Button } from '../components/Ui';
import { useAuth } from '../contexts/AuthContext';
import { safeInternalPath } from '../lib/utils';

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { login, error: authError } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await login({ email, password });
      const state = location.state as { from?: unknown } | null;
      navigate(safeInternalPath(state?.from), { replace: true });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Login gagal.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout title="Selamat datang kembali" description="Masuk untuk melanjutkan latihan dan sinkronisasi progresmu." footer={<>Belum punya akun? <Link to="/register" className="font-bold text-primary hover:underline">Daftar</Link></>}>
      <form onSubmit={handleSubmit} className="space-y-5">
        {(error || authError) && <Alert tone="error">{error || authError}</Alert>}
        <div>
          <label htmlFor="email" className="mb-2 block text-sm font-semibold dark:text-slate-200">Email</label>
          <input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800 dark:text-white" placeholder="nama@email.com" />
        </div>
        <div>
          <label htmlFor="password" className="mb-2 block text-sm font-semibold dark:text-slate-200">Kata sandi</label>
          <div className="relative">
            <input id="password" type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 pr-12 dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
            <button type="button" onClick={() => setShowPassword((value) => !value)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-secondary hover:bg-slate-100 dark:hover:bg-slate-700" aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}>{showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}</button>
          </div>
        </div>
        <Button type="submit" loading={submitting} className="w-full py-3">Masuk</Button>
      </form>
    </AuthLayout>
  );
}
