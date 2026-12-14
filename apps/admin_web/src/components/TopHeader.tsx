import { Search, Bell, Moon, Sun, Menu, PanelLeftClose, PanelLeftOpen, User, Eye, EyeOff, HelpCircle, MoreHorizontal, Languages } from 'lucide-react';
import { useState, useEffect, useRef, useCallback, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { KeyboardShortcutsModal } from './KeyboardShortcutsModal';
import { ADMIN_ROUTE_PATHS } from '../app/routePaths';

interface TopHeaderProps {
  onToggleSidebar: () => void;
  sidebarHidden: boolean;
  onToggleCollapse?: () => void;
  collapsed?: boolean;
  onSearchFocus?: () => void;
  isMobile: boolean;
  hidden?: boolean;
}

export function TopHeader({
  onToggleSidebar,
  sidebarHidden,
  onToggleCollapse,
  collapsed = false,
  onSearchFocus,
  isMobile,
  hidden = false,
}: TopHeaderProps) {
  const { i18n } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const userName = user?.name?.trim() || 'User';
  const togglesDrawerVisibility = isMobile || sidebarHidden || !onToggleCollapse;
  const sidebarToggleLabel = togglesDrawerVisibility
    ? (sidebarHidden ? 'Show sidebar' : 'Hide sidebar')
    : (collapsed ? 'Expand sidebar' : 'Collapse sidebar');
  const [searchQuery, setSearchQuery] = useState('');
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [activeCommandIndex, setActiveCommandIndex] = useState(0);
  const [isDark, setIsDark] = useState(() => {
    const saved = localStorage.getItem('theme');
    return saved === 'dark' || (!saved && window.matchMedia('(prefers-color-scheme: dark)').matches);
  });
  const [isPrivacyMode, setIsPrivacyMode] = useState(() => {
    return localStorage.getItem('privacy_mode') === 'true';
  });
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchButtonRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const suppressFocusOpenRef = useRef(false);
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const isBengali = i18n.language === 'bn';

  const commands = [
    { label: isBengali ? 'ড্যাশবোর্ড' : 'Dashboard', description: isBengali ? 'মূল সারসংক্ষেপ দেখুন' : 'View the main overview', path: ADMIN_ROUTE_PATHS.root },
    { label: isBengali ? 'পণ্য তালিকা' : 'Inventory', description: isBengali ? 'পণ্য ও স্টক পরিচালনা করুন' : 'Manage products and stock', path: ADMIN_ROUTE_PATHS.inventory },
    { label: isBengali ? 'নতুন ক্রয়' : 'New purchase', description: isBengali ? 'ক্রয় গ্রহণ শুরু করুন' : 'Start purchase receiving', path: ADMIN_ROUTE_PATHS.purchase },
    { label: isBengali ? 'বিক্রয় ইতিহাস' : 'Sales history', description: isBengali ? 'সাম্প্রতিক বিক্রয় পর্যালোচনা করুন' : 'Review recent sales', path: ADMIN_ROUTE_PATHS.sales },
    { label: isBengali ? 'গ্রাহক লেজার' : 'Customer ledger', description: isBengali ? 'গ্রাহক স্টেটমেন্ট দেখুন' : 'View customer statements', path: ADMIN_ROUTE_PATHS.customerLedger },
    { label: isBengali ? 'সরবরাহকারী লেজার' : 'Supplier ledger', description: isBengali ? 'সরবরাহকারী স্টেটমেন্ট দেখুন' : 'View supplier statements', path: ADMIN_ROUTE_PATHS.supplierLedger },
    { label: isBengali ? 'আদায়' : 'Collections', description: isBengali ? 'গ্রাহক পেমেন্ট পরিচালনা করুন' : 'Manage customer payments', path: ADMIN_ROUTE_PATHS.collections },
    { label: isBengali ? 'প্রতিবেদন' : 'Reports', description: isBengali ? 'বিক্রয় ও আর্থিক প্রতিবেদন দেখুন' : 'Review sales and financial reports', path: ADMIN_ROUTE_PATHS.reports },
    { label: isBengali ? 'সেটিংস' : 'Settings', description: isBengali ? 'স্টোর সেটিংস পরিচালনা করুন' : 'Manage store settings', path: ADMIN_ROUTE_PATHS.settings },
  ];

  const filteredCommands = commands.filter((command) => {
    const normalizedQuery = searchQuery.trim().toLocaleLowerCase();
    return !normalizedQuery || `${command.label} ${command.description}`.toLocaleLowerCase().includes(normalizedQuery);
  });

  const openCommandPalette = useCallback(() => {
    if (suppressFocusOpenRef.current) {
      suppressFocusOpenRef.current = false;
      return;
    }
    if (isMobile && searchButtonRef.current) {
      returnFocusRef.current = searchButtonRef.current;
    } else if (document.activeElement instanceof HTMLElement) {
      returnFocusRef.current = document.activeElement;
    }
    setIsCommandPaletteOpen(true);
    setActiveCommandIndex(0);
    onSearchFocus?.();
    requestAnimationFrame(() => searchInputRef.current?.focus());
  }, [isMobile, onSearchFocus]);

  const closeCommandPalette = useCallback(() => {
    setIsCommandPaletteOpen(false);
    setActiveCommandIndex(0);
    setSearchQuery('');
  }, []);

  // Restore keyboard focus to the element that opened the palette.
  useEffect(() => {
    if (isCommandPaletteOpen) return;
    const returnTarget = returnFocusRef.current;
    if (!returnTarget) return;
    returnFocusRef.current = null;
    const frame = window.requestAnimationFrame(() => {
      if (!isMobile && returnTarget === searchInputRef.current) {
        suppressFocusOpenRef.current = true;
      }
      returnTarget.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [isCommandPaletteOpen, isMobile]);

  const closeMoreMenu = useCallback((restoreFocus = false) => {
    setIsMoreMenuOpen(false);
    if (restoreFocus) {
      window.requestAnimationFrame(() => moreButtonRef.current?.focus());
    }
  }, []);

  // The header overflow menu closes on Escape or an outside pointer press.
  useEffect(() => {
    if (!isMoreMenuOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (moreMenuRef.current?.contains(target) || moreButtonRef.current?.contains(target)) return;
      setIsMoreMenuOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setIsMoreMenuOpen(false);
      moreButtonRef.current?.focus();
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMoreMenuOpen]);

  useEffect(() => {
    if (!isMoreMenuOpen) return;
    const frame = window.requestAnimationFrame(() => {
      moreMenuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [isMoreMenuOpen]);

  // Hand focus back to the trigger before opening help so the modal restores it on close.
  const openHelpFromMenu = () => {
    setIsMoreMenuOpen(false);
    moreButtonRef.current?.focus();
    setIsHelpOpen(true);
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setActiveCommandIndex(0);
    setIsCommandPaletteOpen(true);
  };

  // The mobile palette input mounts with the dialog, so focus it after render.
  useEffect(() => {
    if (!isCommandPaletteOpen || !isMobile) return;
    const frame = window.requestAnimationFrame(() => searchInputRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [isCommandPaletteOpen, isMobile]);

  const closeHelp = useCallback(() => setIsHelpOpen(false), []);

  const runCommand = (path: string) => {
    closeCommandPalette();
    navigate(path);
  };

  const toggleTheme = () => {
    setIsDark(!isDark);
  };

  const togglePrivacy = () => {
    setIsPrivacyMode(!isPrivacyMode);
  };

  const toggleLanguage = () => {
    const next = i18n.language === 'bn' ? 'en' : 'bn';
    i18n.changeLanguage(next);
  };

  // Global Keyboard shortcuts: Cmd/Ctrl+K (command palette), ? (help/shortcuts guide), / (focus search)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      const isInputActive = target !== null
        && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || (target as HTMLElement).isContentEditable);
      const isDialogActive = target !== null && target.closest('[role="dialog"]') !== null;

      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        if (isHelpOpen) {
          e.preventDefault();
          return;
        }
        if (isInputActive || isDialogActive) return;
        e.preventDefault();
        openCommandPalette();
        return;
      }
      if (e.key === '?' && !e.ctrlKey && !e.altKey && !e.metaKey && !isInputActive) {
        e.preventDefault();
        setIsHelpOpen((prev) => !prev);
        return;
      }
      if (e.key === '/' && !e.ctrlKey && !e.altKey && !e.metaKey && !isInputActive) {
        e.preventDefault();
        if (isHelpOpen) return;
        openCommandPalette();
        return;
      }
      if (e.key === 'Escape' && isCommandPaletteOpen) {
        closeCommandPalette();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [closeCommandPalette, isCommandPaletteOpen, isHelpOpen, openCommandPalette]);

  useEffect(() => {
    if (isDark) {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  useEffect(() => {
    if (isPrivacyMode) {
      document.documentElement.setAttribute('data-privacy', 'true');
    } else {
      document.documentElement.removeAttribute('data-privacy');
    }
    localStorage.setItem('privacy_mode', isPrivacyMode ? 'true' : 'false');
  }, [isPrivacyMode]);

  const handleSearchKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (!isCommandPaletteOpen) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveCommandIndex((current) => Math.min(current + 1, filteredCommands.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveCommandIndex((current) => Math.max(current - 1, 0));
    } else if (event.key === 'Enter' && filteredCommands[activeCommandIndex]) {
      event.preventDefault();
      runCommand(filteredCommands[activeCommandIndex].path);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      closeCommandPalette();
    }
  };

  return (
    <header className={`top-header ${hidden ? 'header--hidden' : ''}`} aria-hidden={hidden ? 'true' : undefined}>
      <div className="header-left">
        <button
          id="sidebar-toggle"
          type="button"
          className="header-button"
          onClick={togglesDrawerVisibility ? onToggleSidebar : onToggleCollapse}
          title={sidebarToggleLabel}
          aria-label={sidebarToggleLabel}
          aria-expanded={togglesDrawerVisibility ? !sidebarHidden : !collapsed}
          aria-controls="primary-navigation-drawer"
        >
          {togglesDrawerVisibility && sidebarHidden ? <Menu size={20} /> : !togglesDrawerVisibility && collapsed ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}
        </button>
      </div>

      {!isMobile && (
        <div className="header-center">
          <div className="search-container">
            <Search className="search-icon" aria-hidden="true" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder={isBengali ? 'খুঁজুন বা একটি কাজ নির্বাচন করুন... (⌘K)' : 'Search or choose an action... (⌘K)'}
              value={searchQuery}
              onFocus={openCommandPalette}
              onChange={(e) => handleSearchChange(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              className="search-input"
              aria-label="Global search"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={isCommandPaletteOpen}
              aria-controls="global-command-list"
              aria-activedescendant={isCommandPaletteOpen && filteredCommands[activeCommandIndex] ? `global-command-${activeCommandIndex}` : undefined}
            />
            <div className="search-shortcut" aria-hidden="true">
              <span>⌘</span>
              <span>K</span>
            </div>
          </div>
        </div>
      )}

      {isMobile && (
        <div className="header-center header-center--compact">
          <button
            ref={searchButtonRef}
            type="button"
            className="header-search-trigger"
            onClick={openCommandPalette}
            aria-label={isBengali ? 'অনুসন্ধান' : 'Search'}
            aria-haspopup="dialog"
            aria-expanded={isCommandPaletteOpen}
          >
            <Search size={16} aria-hidden="true" />
            <span>{isBengali ? 'অনুসন্ধান' : 'Search'}</span>
          </button>
        </div>
      )}

      <div className="header-right">
        {isMobile ? (
          <>
            <button className="header-button" aria-label="View notifications" type="button">
              <span className="sr-only">Notifications</span>
              <Bell size={16} />
            </button>
            <div className="header-more">
              <button
                ref={moreButtonRef}
                className="header-button"
                onClick={() => setIsMoreMenuOpen((open) => !open)}
                aria-label={isBengali ? 'আরও কাজ' : 'More actions'}
                aria-haspopup="menu"
                aria-expanded={isMoreMenuOpen}
                type="button"
              >
                <span className="sr-only">More actions</span>
                <MoreHorizontal size={18} />
              </button>
              {isMoreMenuOpen && (
                <div
                  ref={moreMenuRef}
                  className="header-more-menu"
                  role="menu"
                  aria-label={isBengali ? 'আরও কাজ' : 'More actions'}
                >
                  <div className="header-more-menu__identity">
                    <div className="avatar" aria-hidden="true"><User size={14} /></div>
                    <span className="user-name">{userName}</span>
                  </div>
                  <button
                    className="header-more-menu__item"
                    role="menuitem"
                    onClick={() => {
                      toggleLanguage();
                      closeMoreMenu(true);
                    }}
                    type="button"
                  >
                    <Languages size={16} aria-hidden="true" />
                    <span>{isBengali ? 'ভাষা: বাংলা' : 'Language: EN'}</span>
                  </button>
                  <button
                    className="header-more-menu__item"
                    role="menuitem"
                    onClick={openHelpFromMenu}
                    type="button"
                  >
                    <HelpCircle size={16} aria-hidden="true" />
                    <span>{isBengali ? 'কীবোর্ড শর্টকাট ও সাহায্য' : 'Help & shortcuts'}</span>
                  </button>
                  <button
                    className="header-more-menu__item"
                    role="menuitem"
                    onClick={() => {
                      togglePrivacy();
                      closeMoreMenu(true);
                    }}
                    type="button"
                  >
                    {isPrivacyMode ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                    <span>
                      {isPrivacyMode
                        ? (isBengali ? 'প্রাইভেসি মোড: চালু' : 'Privacy mode: on')
                        : (isBengali ? 'প্রাইভেসি মোড: বন্ধ' : 'Privacy mode: off')}
                    </span>
                  </button>
                  <button
                    className="header-more-menu__item"
                    role="menuitem"
                    onClick={() => {
                      toggleTheme();
                      closeMoreMenu(true);
                    }}
                    type="button"
                  >
                    {isDark ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
                    <span>{isDark ? (isBengali ? 'লাইট মোড' : 'Light mode') : (isBengali ? 'ডার্ক মোড' : 'Dark mode')}</span>
                  </button>
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            <button
              className="header-button"
              onClick={toggleLanguage}
              aria-label={`Language, ${i18n.language === 'bn' ? 'বাংলা' : 'EN'}`}
              type="button"
            >
              <span className="sr-only">Language</span>
              <span className="text-sm font-bold">{i18n.language === 'bn' ? 'বাংলা' : 'EN'}</span>
            </button>

            <button className="header-button" aria-label="View notifications" type="button">
              <span className="sr-only">Notifications</span>
              <Bell size={16} />
            </button>
            <button
              className="header-button"
              onClick={() => setIsHelpOpen(true)}
              aria-label={isBengali ? 'কীবোর্ড শর্টকাট ও সাহায্য' : 'Keyboard shortcuts & help'}
              title={isBengali ? 'কীবোর্ড শর্টকাট (?)' : 'Keyboard shortcuts (?)'}
              type="button"
            >
              <span className="sr-only">Help & Shortcuts</span>
              <HelpCircle size={16} />
            </button>
            <button
              className="header-button"
              onClick={togglePrivacy}
              aria-label={isPrivacyMode ? 'Disable privacy mode' : 'Enable privacy mode'}
              title={isPrivacyMode ? (isBengali ? 'প্রাইভেসি মোড বন্ধ করুন' : 'Disable privacy mode') : (isBengali ? 'প্রাইভেসি মোড চালু করুন' : 'Enable privacy mode')}
              type="button"
            >
              <span className="sr-only">Toggle privacy mode</span>
              {isPrivacyMode ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
            <button className="header-button" onClick={toggleTheme} aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'} type="button">
              <span className="sr-only">Toggle theme</span>
              {isDark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <div className="user-profile" role="group" aria-label="User menu">
              <div className="avatar" aria-hidden="true"><User size={16} /></div>
              <span className="user-name">{userName}</span>
            </div>
          </>
        )}
      </div>

      {isCommandPaletteOpen && createPortal(
        <div
          className="command-palette-overlay fixed inset-0 z-[100] flex items-start justify-center p-4"
          onClick={closeCommandPalette}
        >
          <div
            className="command-palette-panel w-full max-w-2xl rounded-lg border border-border-default bg-surface p-2 shadow-level-3 md:max-h-[calc(100vh-6rem)] md:overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label={isBengali ? 'দ্রুত কাজ' : 'Quick actions'}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === 'Tab') {
                // Keep focus constrained inside command palette
                e.preventDefault();
                searchInputRef.current?.focus();
              }
            }}
          >
            {isMobile && (
              <div className="command-palette-search">
                <Search className="search-icon" aria-hidden="true" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  className="search-input command-palette-input"
                  placeholder={isBengali ? 'খুঁজুন বা একটি কাজ নির্বাচন করুন...' : 'Search or choose an action...'}
                  aria-label="Global search"
                  role="combobox"
                  aria-autocomplete="list"
                  aria-expanded={isCommandPaletteOpen}
                  aria-controls="global-command-list"
                  aria-activedescendant={isCommandPaletteOpen && filteredCommands[activeCommandIndex] ? `global-command-${activeCommandIndex}` : undefined}
                />
              </div>
            )}
            <p className="px-3 py-2 text-label-sm text-text-muted">
              {isBengali ? 'দ্রুত কাজ' : 'Quick actions'}
            </p>
            <div id="global-command-list" role="listbox" aria-label={isBengali ? 'কমান্ড ফলাফল' : 'Command results'}>
              {filteredCommands.length > 0 ? filteredCommands.map((command, index) => (
                <button
                  id={`global-command-${index}`}
                  key={command.path}
                  type="button"
                  role="option"
                  tabIndex={-1}
                  aria-selected={index === activeCommandIndex}
                  className={`flex min-h-11 w-full flex-col rounded-md px-3 py-2 text-left focus:outline-none focus:ring-2 focus:ring-primary ${index === activeCommandIndex ? 'bg-background-subtle' : 'hover:bg-background-subtle'}`}
                  onMouseEnter={() => setActiveCommandIndex(index)}
                  onClick={() => runCommand(command.path)}
                >
                  <span className="text-label-lg text-text-primary">{command.label}</span>
                  <span className="text-body-sm text-text-muted">{command.description}</span>
                </button>
              )) : (
                <p className="px-3 py-6 text-center text-body-sm text-text-muted">
                  {isBengali ? 'কোনো কাজ পাওয়া যায়নি।' : 'No matching actions found.'}
                </p>
              )}
            </div>
          </div>
        </div>,
        document.body,
      )}

      <KeyboardShortcutsModal
        isOpen={isHelpOpen}
        onClose={closeHelp}
      />
    </header>
  );
}

/* Add to src/styles/components.css */
/*
.top-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 var(--space-4);
  height: 64px;
  background-color: var(--bg-header);
  border-bottom: 1px solid var(--border-color);
  position: sticky;
  top: 0;
  z-index: 50;
}

.header-left, .header-right {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.header-center {
  flex: 1;
  max-width: 600px;
  margin: 0 var(--space-6);
}

.search-container {
  position: relative;
  display: flex;
  align-items: center;
}

.search-icon {
  position: absolute;
  left: 12px;
  color: var(--text-muted);
  pointer-events: none;
}

.search-input {
  width: 100%;
  padding: var(--space-2) var(--space-3) var(--space-2) 36px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  background-color: var(--bg-input);
  color: var(--text-main);
}

.search-shortcut {
  position: absolute;
  right: 12px;
  display: flex;
  align-items: center;
  gap: 2px;
  background-color: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  padding: 2px 6px;
  font-size: var(--font-size-xs);
}

.header-button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: var(--radius-md);
  background-color: transparent;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  transition: all var(--transition-fast);
}

.header-button:hover {
  background-color: var(--bg-sidebar-hover);
  color: var(--text-main);
}

.user-profile {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background-color: var(--color-primary);
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
}

.user-name {
  font-weight: 600;
  color: var(--text-main);
}
*/
