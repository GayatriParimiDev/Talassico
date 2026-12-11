import React, { Suspense, lazy, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react';
import { Moon, Sun } from 'lucide-react';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { LandingPage } from './pages/LandingPage';
import { LoadingSkeleton } from './components/ui/StateBlocks';
import type { WorkspaceTab } from './pages/WorkspaceAppPage';

const WorkspaceAppPage = lazy(() =>
  import('./pages/WorkspaceAppPage').then((m) => ({ default: m.WorkspaceAppPage }))
);
const MethodsPage = lazy(() =>
  import('./pages/MethodsPage').then((m) => ({ default: m.MethodsPage }))
);
const AboutPage = lazy(() =>
  import('./pages/AboutPage').then((m) => ({ default: m.AboutPage }))
);
const RoadmapPage = lazy(() =>
  import('./pages/RoadmapPage').then((m) => ({ default: m.RoadmapPage }))
);
const ContactPage = lazy(() =>
  import('./pages/ContactPage').then((m) => ({ default: m.ContactPage }))
);
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
);
import {
  applyThemeToDocument,
  getNextTheme,
  getStoredTheme,
  type ThemeMode,
} from './utils/theme';

function normalizePath(pathname: string): string {
  if (!pathname || pathname === '/') return '/';
  return pathname.replace(/\/+$/, '') || '/';
}

export default function App() {
  const shouldReduceMotion = useReducedMotion();
  const [currentPath, setCurrentPath] = useState<string>(() =>
    normalizePath(window.location.pathname)
  );
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('identify');
  const [theme, setTheme] = useState<ThemeMode>(() => getStoredTheme());

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1' && normalizePath(window.location.pathname) === '/') {
      window.history.replaceState({}, '', '/app');
      setCurrentPath('/app');
    }

    const tabParam = params.get('tab') as WorkspaceTab | null;
    if (
      tabParam &&
      ['identify', 'map', 'literature', 'workspace', 'correlation', 'otolith'].includes(tabParam)
    ) {
      setWorkspaceTab(tabParam);
    }

    const onPopState = () => {
      setCurrentPath(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleToggleTheme = () => {
    setTheme((prev) => getNextTheme(prev));
  };

  const navigate = (path: string) => {
    const clean = normalizePath(path);
    if (clean !== currentPath) {
      window.history.pushState({}, '', clean);
      setCurrentPath(clean);
      window.scrollTo({ top: 0, behavior: shouldReduceMotion ? 'auto' : 'smooth' });
    }
  };

  const openWorkspaceTab = (tab: string) => {
    setWorkspaceTab(tab as WorkspaceTab);
    navigate('/app');
  };

  const renderPage = () => {
    switch (currentPath) {
      case '/':
        return <LandingPage onNavigate={navigate} onOpenWorkspaceTab={openWorkspaceTab} />;
      case '/app':
        return <WorkspaceAppPage initialTab={workspaceTab} />;
      case '/methods':
        return <MethodsPage />;
      case '/roadmap':
        return <RoadmapPage />;
      case '/about':
        return <AboutPage />;
      case '/contact':
        return <ContactPage />;
      default:
        return <NotFoundPage onNavigate={navigate} />;
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-[var(--t-canvas)] text-[var(--t-ink)] transition-colors duration-200">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[var(--t-ink)] focus:px-3 focus:py-2 focus:text-xs focus:text-[var(--t-canvas)]"
        >
          Skip to main content
        </a>

        <Navbar currentPath={currentPath} onNavigate={navigate} />

        <main id="main-content" className="flex-1">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentPath}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0 }}
              transition={{ duration: 0.18 }}
            >
              <Suspense
                fallback={
                  <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12">
                    <LoadingSkeleton rows={5} label="Loading page..." />
                  </div>
                }
              >
                {renderPage()}
              </Suspense>
            </motion.div>
          </AnimatePresence>
        </main>

        <Footer onNavigate={navigate} theme={theme} onToggleTheme={handleToggleTheme} />

        {/* Persistent Light/Dark Mode Toggle accessible on every route */}
        <button
          type="button"
          onClick={handleToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-pressed={theme === 'dark'}
          data-testid="theme-toggle-button"
          className="fixed bottom-4 right-4 z-30 inline-flex items-center gap-2 rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--t-ink)] shadow-sm hover:border-[var(--t-accent)] transition-colors whitespace-nowrap"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-3.5 h-3.5 text-[var(--t-accent-text)]" aria-hidden="true" />
              <span>Light mode</span>
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5 text-[var(--t-accent-text)]" aria-hidden="true" />
              <span>Dark mode</span>
            </>
          )}
        </button>
      </div>
    </MotionConfig>
  );
}
