import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { BookOpen, Compass, FileQuestion, GraduationCap, History, LayoutDashboard, ListChecks, LogOut, Menu, Target, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { cn } from '../lib/utils';
import { ThemeToggle } from './ThemeToggle';

const menuItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/tryout', label: 'Try Out', icon: ListChecks, end: false },
  { to: '/learn', label: 'Belajar Mandiri', icon: BookOpen, end: false },
  { to: '/history', label: 'Riwayat', icon: History, end: false },
  { to: '/questions', label: 'Bank Soal', icon: FileQuestion, end: false },
  { to: '/majors', label: 'Navigasi Jurusan', icon: Compass, end: false },
  { to: '/tentang', label: 'Visi & Misi', icon: Target, end: false },
];

function pageTitle(pathname: string) {
  if (pathname.startsWith('/tryout')) return 'Try Out';
  if (pathname.startsWith('/learn')) return 'Belajar Mandiri';
  if (pathname.startsWith('/tentang')) return 'Visi & Misi IdeaLearn';
  if (pathname.startsWith('/history')) return 'Riwayat Try Out';
  if (pathname.startsWith('/questions')) return 'Bank Soal';
  if (pathname.startsWith('/majors')) return 'Navigasi Jurusan';
  if (pathname.startsWith('/result')) return 'Hasil Try Out';
  return 'Dashboard';
}

export function AppLayout() {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const sidebarRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const sidebar = sidebarRef.current;
    const menuButton = menuButtonRef.current;
    if (!sidebar) return;
    const getFocusable = () => [...sidebar.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')]
      .filter((element) => element.offsetParent !== null);
    getFocusable()[0]?.focus();

    const handleKeyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = getFocusable();
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyboard);
    return () => {
      document.removeEventListener('keydown', handleKeyboard);
      menuButton?.focus();
    };
  }, [open]);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const initials = user?.fullName.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'IL';

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark lg:flex lg:h-screen lg:overflow-hidden">
      <a href="#main-content" className="sr-only z-[70] rounded-lg bg-primary px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Lewati ke konten</a>
      {open && <button type="button" tabIndex={-1} aria-label="Tutup menu navigasi" onClick={() => setOpen(false)} className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden" />}

      <aside
        ref={sidebarRef}
        id="main-sidebar"
        role={open ? 'dialog' : undefined}
        aria-modal={open ? true : undefined}
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex h-[100dvh] w-72 max-w-[85vw] flex-shrink-0 flex-col justify-between border-r border-slate-200 bg-white p-4 transition-transform dark:border-slate-800 dark:bg-slate-900 lg:static lg:z-auto lg:h-screen lg:w-64 lg:max-w-none lg:translate-x-0 lg:visible',
          open ? 'visible translate-x-0' : 'invisible -translate-x-full',
        )}
        aria-label="Navigasi utama"
      >
        <div>
          <div className="mb-8 flex items-center gap-3 px-2">
            <div className="rounded-xl bg-primary p-2.5 text-white"><GraduationCap className="h-6 w-6" aria-hidden="true" /></div>
            <div className="min-w-0 flex-1">
              <p className="font-bold text-primary dark:text-white">IdeaLearn</p>
              <p className="text-xs text-secondary">CPNS · Kedinasan · SNBT</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden" aria-label="Tutup menu"><X className="h-5 w-5" /></button>
          </div>

          <nav className="space-y-2" aria-label="Menu aplikasi">
            {menuItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setOpen(false)}
                className={({ isActive }) => cn(
                  'flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive ? 'bg-primary/10 text-primary dark:bg-primary/20 dark:text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800',
                )}
              >
                <item.icon className="h-5 w-5" aria-hidden="true" />
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="space-y-4">
          <NavLink to="/tryout" onClick={() => setOpen(false)} className="flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-blue-700">Mulai Try Out</NavLink>
          <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary" aria-hidden="true">{initials}</div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold dark:text-white">{user?.fullName}</p>
                <p className="truncate text-xs text-secondary">{user?.email}</p>
              </div>
            </div>
            <button type="button" onClick={() => void handleLogout()} className="mt-3 flex min-h-10 w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-red-600 dark:text-slate-300 dark:hover:bg-slate-800">
              <LogOut className="h-4 w-4" aria-hidden="true" /> Keluar
            </button>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1 lg:h-screen lg:overflow-y-auto">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 lg:px-8">
          <div className="flex items-center gap-3">
            <button ref={menuButtonRef} type="button" onClick={() => setOpen(true)} className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden" aria-label="Buka menu navigasi" aria-controls="main-sidebar" aria-expanded={open}><Menu className="h-5 w-5" /></button>
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">{pageTitle(location.pathname)}</p>
          </div>
          <ThemeToggle />
        </header>
        <main id="main-content" tabIndex={-1} className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8"><Outlet /></main>
      </div>
    </div>
  );
}
