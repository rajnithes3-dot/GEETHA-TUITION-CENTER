/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, {useState} from 'react';
import {ErrorBoundary} from './components/ErrorBoundary';
import {GtcLogo} from './components/GtcLogo';
import {OfflineIndicator} from './components/PWAInstallButton';
import {AppProvider, useApp} from './contexts/AppContext';
import {AdminPortal} from './pages/admin/AdminPortal';
import {LoginPage} from './pages/auth/LoginPage';
import {ParentPortal} from './pages/parent/ParentPortal';
import {PublicSite} from './pages/public/PublicSite';
import {StudentPortal} from './pages/student/StudentPortal';
import {TeacherPortal} from './pages/teacher/TeacherPortal';
import './services/firebase/config';

const AppRouter: React.FC = () => {
  const {loading, user} = useApp();
  const [showLogin, setShowLogin] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#171717] text-white flex flex-col items-center justify-center p-6">
        <GtcLogo size="lg" />
        <p className="mt-4 text-sm font-bold tracking-wide">Geetha Tuition Centre</p>
        <p className="mt-1 text-xs text-[#39C95A]">Connecting to centralized GTC database...</p>
      </div>
    );
  }

  if (user) {
    switch (user.role) {
      case 'admin':
        return <AdminPortal />;
      case 'teacher':
        return <TeacherPortal />;
      case 'student':
        return <StudentPortal />;
      case 'parent':
        return <ParentPortal />;
      default:
        return <PublicSite onOpenLogin={() => setShowLogin(true)} />;
    }
  }

  if (showLogin) {
    return <LoginPage onBack={() => setShowLogin(false)} />;
  }

  return <PublicSite onOpenLogin={() => setShowLogin(true)} />;
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <OfflineIndicator />
        <AppRouter />
      </AppProvider>
    </ErrorBoundary>
  );
}
