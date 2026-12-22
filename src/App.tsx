import { useEffect } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { AppLayout } from './components/Layout';
import { ProtectedRoute, PublicOnlyRoute } from './components/ProtectedRoute';
import { DashboardPage } from './pages/DashboardPage';
import { TryoutCatalogPage } from './pages/TryoutCatalogPage';
import { TokenVerificationPage } from './pages/TokenVerificationPage';
import { SubtestSelectionPage } from './pages/SubtestSelectionPage';
import { ExamPage } from './pages/ExamPage';
import { ResultPage } from './pages/ResultPage';
import { HistoryPage } from './pages/HistoryPage';
import { MajorsPage } from './pages/MajorsPage';
import { QuestionBankPage } from './pages/QuestionBankPage';
import { LearningPage } from './pages/LearningPage';
import { AboutPage } from './pages/AboutPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);
  return null;
}

function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
      <p className="text-6xl font-bold text-primary">404</p>
      <h1 className="mt-4 text-2xl font-bold dark:text-white">Halaman tidak ditemukan</h1>
      <Link to="/" className="mt-6 rounded-lg bg-primary px-6 py-3 font-bold text-white">Kembali ke Dashboard</Link>
    </main>
  );
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="/tryout" element={<TryoutCatalogPage />} />
            <Route path="/learn" element={<LearningPage />} />
            <Route path="/tentang" element={<AboutPage />} />
            <Route path="/tryout/:tryoutId/verify" element={<TokenVerificationPage />} />
            <Route path="/tryout/:tryoutId/subtests" element={<SubtestSelectionPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/questions" element={<QuestionBankPage />} />
            <Route path="/majors" element={<MajorsPage />} />
            <Route path="/result/:attemptId" element={<ResultPage />} />
          </Route>
          <Route path="/exam/:attemptId" element={<ExamPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  );
}
