import React from 'react';
import { Menu, X } from 'lucide-react';

export type AppView = 'home' | 'assessments' | 'leaderboard' | 'teacher' | 'exam' | 'results';

interface TopBarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenJoinModal: () => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'assessments', label: 'Assessments' },
  { id: 'leaderboard', label: 'Leaderboard' },
  { id: 'teacher', label: 'Teacher' },
];

export function TopBar({ activeView, onNavigate, onOpenJoinModal }: TopBarProps) {
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const handleNav = (view: AppView) => {
    setMobileOpen(false);
    onNavigate(view);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FAF8FD]/95 backdrop-blur-md border-b border-[#E6DCF5]">
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 h-[72px] flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark with geometric nib mark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="flex items-center gap-2.5 text-[#1E1138] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B21B6] rounded-lg"
        >
          <span
            aria-hidden="true"
            className="w-9 h-9 rounded-lg bg-[#5B21B6] text-white flex items-center justify-center shrink-0"
          >
            <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3l6 8-6 10L6 11l6-8z" />
              <path d="M12 3v9" />
              <circle cx="12" cy="12" r="1.2" fill="currentColor" />
            </svg>
          </span>
          <span className="font-display text-[1.6rem] font-bold tracking-[-0.025em] leading-none">
            Verbal Ability
          </span>
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav className="hidden md:flex items-center gap-8" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`relative text-[0.875rem] font-semibold whitespace-nowrap shrink-0 py-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B21B6] rounded-sm ${
                  isActive
                    ? 'text-[#5B21B6]'
                    : 'text-[#594B75] hover:text-[#1E1138]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute left-0 -bottom-[2px] w-full h-[2px] bg-[#5B21B6]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenJoinModal}
            className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 text-[0.85rem] font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B21B6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF8FD]"
          >
            Join with Code
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#E6DCF5] bg-white text-[#1E1138] hover:bg-[#F3EEFB]"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-[#E6DCF5] bg-white px-5 py-4 space-y-1.5">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                activeView === item.id
                  ? 'bg-[#EFE8FA] text-[#5B21B6]'
                  : 'text-[#594B75] hover:bg-[#F3EEFB] hover:text-[#1E1138]'
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenJoinModal();
            }}
            className="mt-2 w-full px-4 py-2.5 text-sm font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-lg transition-colors"
          >
            Join with Code
          </button>
        </div>
      )}
    </header>
  );
}
