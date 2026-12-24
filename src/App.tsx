import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { ToastContainer } from '@/components/ui/ToastContainer';
import { useCatalogStore } from '@/store/useCatalogStore';
import { DashboardPage } from '@/pages/DashboardPage';
import { ProductImportPage } from '@/pages/ProductImportPage';
import { AttributesPage } from '@/pages/AttributesPage';
import { CopyStudioPage } from '@/pages/CopyStudioPage';
import { CollectionsPage } from '@/pages/CollectionsPage';
import { QualityPage } from '@/pages/QualityPage';
import { ExportsPage } from '@/pages/ExportsPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { SettingsPage } from '@/pages/SettingsPage';

export function App() {
  const theme = useCatalogStore((s) => s.settings.theme);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  return (
    <BrowserRouter>
      <AppShell>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/products" element={<ProductImportPage />} />
          <Route path="/attributes" element={<AttributesPage />} />
          <Route path="/copy-studio" element={<CopyStudioPage />} />
          <Route path="/collections" element={<CollectionsPage />} />
          <Route path="/quality" element={<QualityPage />} />
          <Route path="/exports" element={<ExportsPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
      <ToastContainer />
    </BrowserRouter>
  );
}

export default App;
