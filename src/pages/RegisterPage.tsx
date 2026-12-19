import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { Alert, Button } from '../components/Ui';
import { useAuth } from '../contexts/AuthContext';
import { registerSchema } from '../../shared/validation';

export function RegisterPage() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    if (password !== confirmation) {
      setError('Konfirmasi kata sandi tidak sama.');
      return;
    }
    const parsed = registerSchema.safeParse({ fullName, email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Data pendaftaran tidak valid.');
      return;
    }
    setSubmitting(true);
    try {
      const requiresConfirmation = await register(parsed.data);
      if (requiresConfirmation) {
        setSuccess('Pendaftaran berhasil. Periksa email untuk mengonfirmasi akun sebelum masuk.');
      } else {
        navigate('/', { replace: true });
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Pendaftaran gagal.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = 'w-full rounded-lg border border-slate-300 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800 dark:text-white';

  return (
    <AuthLayout title="Buat akun belajar" description="Satu akun untuk try out, riwayat cloud, dan progres di berbagai perangkat." footer={<>Sudah punya akun? <Link to="/login" className="font-bold text-primary hover:underline">Masuk</Link></>}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <Alert tone="error">{error}</Alert>}
        {success && <Alert tone="success">{success}</Alert>}
        <div><label htmlFor="fullName" className="mb-2 block text-sm font-semibold dark:text-slate-200">Nama lengkap</label><input id="fullName" value={fullName} onChange={(event) => setFullName(event.target.value)} autoComplete="name" required className={inputClass} /></div>
        <div><label htmlFor="register-email" className="mb-2 block text-sm font-semibold dark:text-slate-200">Email</label><input id="register-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required className={inputClass} /></div>
        <div><label htmlFor="register-password" className="mb-2 block text-sm font-semibold dark:text-slate-200">Kata sandi</label><input id="register-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" required className={inputClass} /><p className="mt-1 text-xs text-secondary">Minimal 10 karakter, memuat huruf dan angka.</p></div>
        <div><label htmlFor="confirm-password" className="mb-2 block text-sm font-semibold dark:text-slate-200">Ulangi kata sandi</label><input id="confirm-password" type="password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="new-password" required className={inputClass} /></div>
        <Button type="submit" loading={submitting} className="w-full py-3">Daftar</Button>
      </form>
    </AuthLayout>
  );
}
