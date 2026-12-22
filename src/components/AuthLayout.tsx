import type { ReactNode } from 'react';
import { BarChart3, GraduationCap, ShieldCheck } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';

export function AuthLayout({ title, description, children, footer }: { title: string; description: string; children: ReactNode; footer: ReactNode }) {
  return (
    <main className="relative grid min-h-screen bg-white dark:bg-slate-950 lg:grid-cols-2">
      <div className="absolute right-4 top-4 z-10"><ThemeToggle /></div>
      <section className="relative hidden overflow-hidden bg-[linear-gradient(135deg,#135bec_0%,#1e3a8a_100%)] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-3"><GraduationCap className="h-9 w-9" /><span className="text-xl font-bold">IdeaLearn</span></div>
        <div className="relative z-10 max-w-lg">
          <h2 className="text-4xl font-bold leading-tight">Satu ruang belajar untuk CPNS, Kedinasan, dan SNBT.</h2>
          <p className="mt-5 leading-relaxed text-blue-100">Kurasi materi, checklist progres, dan latihan dengan timer server serta scoring transparan.</p>
          <div className="mt-8 space-y-4 text-sm">
            <p className="flex items-center gap-3"><ShieldCheck className="h-5 w-5" /> Kunci jawaban tidak dikirim sebelum submit</p>
            <p className="flex items-center gap-3"><BarChart3 className="h-5 w-5" /> Progres dapat dilanjutkan antar-perangkat</p>
          </div>
        </div>
        <p className="text-xs text-blue-200">Platform latihan mandiri — bukan situs resmi BKN, KemenPANRB, atau SNPMB.</p>
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-white/10 blur-3xl" aria-hidden="true" />
      </section>
      <section className="flex items-center justify-center bg-slate-50 p-4 dark:bg-slate-950 sm:p-8">
        <div className="w-full max-w-md fade-in">
          <div className="mb-8 flex items-center gap-3 lg:hidden"><GraduationCap className="h-8 w-8 text-primary" /><span className="text-lg font-bold text-primary dark:text-white">IdeaLearn</span></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{title}</h1>
            <p className="mt-2 text-sm leading-relaxed text-secondary">{description}</p>
            <div className="mt-7">{children}</div>
          </div>
          <div className="mt-5 text-center text-sm text-secondary">{footer}</div>
        </div>
      </section>
    </main>
  );
}
