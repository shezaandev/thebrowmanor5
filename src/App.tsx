/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { lazy, Suspense } from 'react';

// Authentication and Admin views
import { useAuth } from './hooks/useAuth';

const AdminPage = lazy(() => import('./admin/AdminPage'));
const AdminLogin = lazy(() => import('./admin/AdminLogin'));

// Public site entrypoint
import PublicSite from './components/PublicSite';

export default function App() {
  const { user, loading: authLoading } = useAuth();

  // Support true absolute "/admin" route in preview
  const isAdminRoute = window.location.pathname === '/admin';

  // If visiting /admin, bypass normal site shell completely for privacy
  if (isAdminRoute) {
    if (authLoading) {
      return (
        <div className="bg-cream min-h-screen flex flex-col items-center justify-center space-y-3 font-sans">
          <div className="w-8 h-8 border-2 border-sage border-t-transparent rounded-full animate-spin"></div>
          <p className="text-xs text-charcoal-light/60 font-semibold uppercase tracking-widest">
            Verifying Leticia's Session...
          </p>
        </div>
      );
    }
    return (
      <Suspense
        fallback={
          <div className="bg-cream min-h-screen flex flex-col items-center justify-center space-y-3 font-sans">
            <div className="w-8 h-8 border-2 border-sage border-t-transparent rounded-full animate-spin"></div>
            <p className="text-xs text-charcoal-light/60 font-semibold uppercase tracking-widest">
              Please wait...
            </p>
          </div>
        }
      >
        {user ? <AdminPage /> : <AdminLogin />}
      </Suspense>
    );
  }

  return <PublicSite />;
}


