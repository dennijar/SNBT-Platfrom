/* global document, matchMedia */
try {
  const theme = localStorage.getItem('snbt-prep-theme');
  if (theme === 'dark' || (!theme && matchMedia('(prefers-color-scheme: dark)').matches)) {
    document.documentElement.classList.add('dark');
  }
} catch {
  // Preferensi default tetap tersedia jika storage diblokir.
}
