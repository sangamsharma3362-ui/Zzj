import { useState } from 'react';
import { Menu, X } from 'lucide-react';

interface HeaderProps {
  activeView: 'marketplace' | 'admin';
  onSelectView: (view: 'marketplace' | 'admin') => void;
  onJumpToBudget?: () => void;
  onJumpToMidRange?: () => void;
  unreadAlertCount: number;
  isAdminSignedIn: boolean;
}

export function Header({
  activeView,
  onSelectView,
  onJumpToBudget,
  onJumpToMidRange,
  unreadAlertCount,
  isAdminSignedIn,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (sectionId: string, customHandler?: () => void) => {
    setMobileMenuOpen(false);
    if (customHandler) {
      customHandler();
      return;
    }
    if (activeView !== 'marketplace') {
      onSelectView('marketplace');
      setTimeout(() => {
        if (sectionId === 'top') window.scrollTo({ top: 0, behavior: 'smooth' });
        else document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
      return;
    }
    if (sectionId === 'top') window.scrollTo({ top: 0, behavior: 'smooth' });
    else document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/90">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Single text wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('top')}
          className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E] rounded-md"
        >
          CreatorHaat
        </button>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600" aria-label="Main navigation">
          <button
            type="button"
            onClick={() => handleNavClick('top')}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('catalog', onJumpToBudget)}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Budget ₹200+
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('mid-range-tier', onJumpToMidRange)}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            5K–10K Channels
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('how-it-works')}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            How It Works
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('faq')}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            FAQ
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onSelectView(activeView === 'admin' ? 'marketplace' : 'admin');
            }}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#C81E1E] ${
              activeView === 'admin'
                ? 'bg-slate-100 text-slate-900 hover:bg-slate-200 border border-slate-300'
                : 'bg-[#0F172A] text-white hover:bg-slate-800'
            }`}
          >
            {activeView === 'admin'
              ? 'View Store'
              : isAdminSignedIn && unreadAlertCount > 0
                ? `Admin (${unreadAlertCount})`
                : 'Admin Panel'}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile menu dropdown */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
          <button
            type="button"
            onClick={() => handleNavClick('top')}
            className="w-full text-left px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg cursor-pointer"
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('catalog', onJumpToBudget)}
            className="w-full text-left px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg cursor-pointer"
          >
            Budget ₹200+
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('mid-range-tier', onJumpToMidRange)}
            className="w-full text-left px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg cursor-pointer"
          >
            5K–10K Channels
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('how-it-works')}
            className="w-full text-left px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg cursor-pointer"
          >
            How It Works
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('faq')}
            className="w-full text-left px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg cursor-pointer"
          >
            FAQ
          </button>
        </div>
      )}
    </header>
  );
}
