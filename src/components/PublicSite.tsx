import React, { useState, useEffect, lazy, Suspense } from 'react';
import { motion, AnimatePresence } from 'motion/react';

// Hooks
import { useFirestoreImages, FirestoreImagesProvider } from '../hooks/useFirestoreImages';

// Components
import Header from './Header';
import Footer from './Footer';

// Views
import HomeView from './HomeView';
import ServicesView from './ServicesView';
import GalleryView from './GalleryView';
import AboutView from './AboutView';
import FirstVisitView from './FirstVisitView';
import CareView from './CareView';
import PoliciesView from './PoliciesView';
import ContactFAQView from './ContactFAQView';
import MembershipView from './MembershipView';

const BookingView = lazy(() => import('./BookingView'));
const GiftCertificatesView = lazy(() => import('./GiftCertificatesView'));

export default function PublicSite() {
  const [currentTab, setCurrentTab] = useState<string>('home');
  const firestoreData = useFirestoreImages();
  const { loading: dataLoading } = firestoreData;

  // Automatically scroll to the top of the viewport when changing tabs
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [currentTab]);

  const renderActiveView = () => {
    if (dataLoading) {
      return (
        <div className="bg-cream min-h-screen px-4 py-16 space-y-8 max-w-5xl mx-auto">
          {/* Hero skeleton */}
          <div className="space-y-4 pt-8">
            <div className="w-32 h-5 bg-cream-dark/20 rounded-full animate-pulse" />
            <div className="w-3/4 h-12 bg-cream-dark/20 rounded-sm animate-pulse" />
            <div className="w-1/2 h-12 bg-cream-dark/20 rounded-sm animate-pulse" />
            <div className="w-2/3 h-4 bg-cream-dark/15 rounded-full animate-pulse mt-2" />
            <div className="flex gap-3 mt-4">
              <div className="w-36 h-12 bg-cream-dark/25 rounded-full animate-pulse" />
              <div className="w-36 h-12 bg-cream-dark/15 rounded-full animate-pulse" />
            </div>
          </div>
          {/* Cards skeleton */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-12">
            {[1, 2, 3].map(i => (
              <div key={i} className="space-y-3">
                <div className="w-full h-40 bg-cream-dark/20 rounded-sm animate-pulse" />
                <div className="w-3/4 h-4 bg-cream-dark/15 rounded-full animate-pulse" />
                <div className="w-1/2 h-3 bg-cream-dark/10 rounded-full animate-pulse" />
                <div className="w-24 h-8 bg-cream-dark/15 rounded-sm animate-pulse" />
              </div>
            ))}
          </div>
          {/* Text block skeleton */}
          <div className="space-y-3 mt-8 max-w-2xl mx-auto text-center">
            <div className="w-48 h-4 bg-cream-dark/15 rounded-full animate-pulse mx-auto" />
            <div className="w-full h-3 bg-cream-dark/10 rounded-full animate-pulse" />
            <div className="w-5/6 h-3 bg-cream-dark/10 rounded-full animate-pulse mx-auto" />
            <div className="w-4/6 h-3 bg-cream-dark/10 rounded-full animate-pulse mx-auto" />
          </div>
        </div>
      );
    }

    switch (currentTab) {
      case 'home':
        return <HomeView setCurrentTab={setCurrentTab} />;
      case 'services':
        return <ServicesView setCurrentTab={setCurrentTab} />;
      case 'gallery':
        return <GalleryView setCurrentTab={setCurrentTab} />;
      case 'about':
        return <AboutView setCurrentTab={setCurrentTab} />;
      case 'first-visit':
        return <FirstVisitView setCurrentTab={setCurrentTab} />;
      case 'care':
        return <CareView />;
      case 'policies':
        return <PoliciesView setCurrentTab={setCurrentTab} />;
      case 'contact':
        return <ContactFAQView />;
      case 'book':
        return <BookingView />;
      case 'membership':
        return <MembershipView setCurrentTab={setCurrentTab} />;
      case 'gift-certificates':
        return <GiftCertificatesView setCurrentTab={setCurrentTab} />;
      default:
        return <HomeView setCurrentTab={setCurrentTab} />;
    }
  };

  return (
    <FirestoreImagesProvider value={firestoreData}>
      <div className="min-h-screen flex flex-col bg-cream text-charcoal font-sans selection:bg-blush/60 selection:text-charcoal-dark">
        {/* Sticky Header Nav */}
        <Header currentTab={currentTab} setCurrentTab={setCurrentTab} />

        {/* Main Screen Content with fading layout transitions */}
        <main className="flex-grow">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            >
              <Suspense
                fallback={
                  <div className="flex flex-col items-center justify-center py-24 w-full">
                    <div className="w-8 h-8 border-2 border-sage border-t-transparent rounded-full animate-spin"></div>
                  </div>
                }
              >
                {renderActiveView()}
              </Suspense>
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Global Brand Footer */}
        <Footer setCurrentTab={setCurrentTab} />
      </div>
    </FirestoreImagesProvider>
  );
}
