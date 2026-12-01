import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LoginView } from './components/auth/LoginView';
import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import { MobileQuickNav } from './components/MobileQuickNav';
import { ToastContainer } from './components/Toast';
import { BackupModal } from './components/modals/BackupModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/pwa/OfflineIndicator';

// Tab Components
import { DashboardTab } from './components/tabs/DashboardTab';
import { InvoicesTab } from './components/tabs/InvoicesTab';
import { InvoiceEditorTab } from './components/tabs/InvoiceEditorTab';
import { ProductionTab } from './components/tabs/ProductionTab';
import { ProductsTab } from './components/tabs/ProductsTab';
import { ClientsTab } from './components/tabs/ClientsTab';
import { SuppliersTab } from './components/tabs/SuppliersTab';
import { UsersManagementTab } from './components/tabs/UsersManagementTab';

const AppContent: React.FC = () => {
  const { tab } = useApp();
  const { isAuthenticated } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);

  // If user is not authenticated or deactivated, block access and render login screen
  if (!isAuthenticated) {
    return (
      <>
        <LoginView />
        <ToastContainer />
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50/70 text-slate-900 font-sans overflow-x-hidden w-full max-w-full">
      {/* Top Navigation */}
      <Navbar
        onOpenBackupModal={() => setBackupModalOpen(true)}
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
      />

      {/* Main App Layout */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-2.5 sm:p-4 lg:p-5 flex flex-col lg:flex-row gap-3 lg:gap-5 items-start min-w-0 max-w-full">
        {/* Sidebar */}
        <Sidebar
          mobileMenuOpen={mobileMenuOpen}
          setMobileMenuOpen={setMobileMenuOpen}
          onOpenBackupModal={() => setBackupModalOpen(true)}
        />

        {/* Dynamic Main Viewport */}
        <div className="flex-1 w-full max-w-full min-w-0 flex flex-col">
          {/* Quick tab strip for mobile and tablet */}
          <MobileQuickNav />

          <main className="flex-1 w-full max-w-full min-w-0 bg-white rounded-2xl shadow-xs border border-slate-200/90 p-3 sm:p-5 lg:p-6 min-h-[560px] transition-all">
            {tab === 'resumen' && <DashboardTab />}
            {tab === 'seguimiento' && <InvoicesTab />}
            {tab === 'plantilla' && <InvoiceEditorTab />}
            {tab === 'produccion' && <ProductionTab />}
            {tab === 'productos' && <ProductsTab />}
            {tab === 'clientes' && <ClientsTab />}
            {tab === 'proveedores' && <SuppliersTab />}
            {tab === 'usuarios' && <UsersManagementTab />}
          </main>
        </div>
      </div>

      {/* Global Notifications and Modals */}
      <ToastContainer />
      <BackupModal
        isOpen={backupModalOpen}
        onClose={() => setBackupModalOpen(false)}
      />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppProvider>
          <AppContent />
          <OfflineIndicator />
        </AppProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}

