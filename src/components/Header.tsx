/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { Menu, X, Sparkles, Crown, ChevronDown } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import giftIcon from '../assets/images/gift.png';

interface HeaderProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
}

export default function Header({ currentTab, setCurrentTab }: HeaderProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const navItems = [
    { id: 'home', label: 'Home' },
    { id: 'services', label: 'Services' },
    { id: 'membership', label: 'Membership' },
    { id: 'gift-certificates', label: 'Gifts' },
    { id: 'gallery', label: 'Gallery' },
    { id: 'first-visit', label: 'First Visit' },
    { id: 'about', label: 'About' },
    { id: 'care', label: 'Care' },
    { id: 'policies', label: 'Policies' },
    { id: 'contact', label: 'Contact' },
  ];

  const primaryItems = [
    { id: 'home', label: 'Home' },
    { id: 'services', label: 'Services' },
    { id: 'membership', label: 'Membership' },
    { id: 'gift-certificates', label: 'Gifts' },
    { id: 'gallery', label: 'Gallery' },
  ];

  const secondaryItems = [
    { id: 'first-visit', label: 'First Visit' },
    { id: 'about', label: 'About' },
    { id: 'care', label: 'Care' },
    { id: 'policies', label: 'Policies' },
    { id: 'contact', label: 'Contact' },
  ];

  const handleNavItemClick = (tabId: string) => {
    setCurrentTab(tabId);
    setIsOpen(false);
    setIsDropdownOpen(false);
    // Scroll smoothly to top on tab change
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsDropdownOpen(false);
      }
    }

    if (isDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDropdownOpen]);

  const activeClass = "text-rose font-semibold border-b border-rose pb-1 text-[11px] uppercase tracking-[0.2em]";
  const inactiveClass = "text-charcoal-light hover:text-rose transition-colors pb-1 text-[11px] uppercase tracking-[0.2em]";

  const isMoreActive = secondaryItems.some((item) => item.id === currentTab);

  return (
    <header className="sticky top-0 z-50 bg-cream/90 backdrop-blur-md border-b border-rose-border/30 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16 lg:h-20 xl:h-22 gap-2 lg:gap-4">
          
          {/* Logo / Brand */}
          <button 
            id="header-logo-btn"
            onClick={() => handleNavItemClick('home')}
            className="flex items-center gap-2 group cursor-pointer focus:outline-hidden"
          >
            <div className="text-left font-serif text-lg lg:text-xl xl:text-2xl font-medium tracking-tight text-charcoal whitespace-nowrap">
              The Brow <span className="text-rose italic font-light">Manor</span>
            </div>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex lg:flex items-center space-x-3 lg:space-x-5 xl:space-x-7 text-[10px] lg:text-[11px] tracking-[0.15em] lg:tracking-[0.2em] uppercase">
            {primaryItems.map((item) => (
              <button
                key={item.id}
                id={`nav-item-${item.id}`}
                onClick={() => handleNavItemClick(item.id)}
                className={`cursor-pointer transition-all duration-300 ${
                  currentTab === item.id ? activeClass : inactiveClass
                }`}
              >
                {item.id === 'membership' ? (
                  <span className="flex items-center gap-1">
                    <Crown className="w-3 h-3 text-rose group-hover:text-rose" />
                    {item.label}
                  </span>
                ) : item.id === 'gift-certificates' ? (
                  <span className="flex items-center gap-1">
                    <img src={giftIcon} alt="" className="w-3 h-3 object-contain" />
                    {item.label}
                  </span>
                ) : (
                  item.label
                )}
              </button>
            ))}

            {/* "More" Dropdown Trigger & Panel */}
            <div
              ref={dropdownRef}
              className="relative py-2 flex items-center"
              onMouseEnter={() => setIsDropdownOpen(true)}
              onMouseLeave={() => setIsDropdownOpen(false)}
            >
              <button
                id="nav-item-more"
                onClick={() => setIsDropdownOpen((prev) => !prev)}
                className={`flex items-center gap-1 cursor-pointer transition-all duration-300 ${
                  isMoreActive ? activeClass : inactiveClass
                }`}
                aria-haspopup="true"
                aria-expanded={isDropdownOpen}
              >
                <span>More</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              <AnimatePresence>
                {isDropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.95 }}
                    transition={{ duration: 0.15, ease: 'easeOut' }}
                    className="absolute top-full left-1/2 -translate-x-1/2 mt-2 w-48 bg-cream border border-rose-border/30 shadow-lg rounded-xs py-2 z-50 text-left"
                  >
                    {secondaryItems.map((item) => (
                      <button
                        key={item.id}
                        onClick={() => {
                          handleNavItemClick(item.id);
                          setIsDropdownOpen(false);
                        }}
                        className={`w-full text-left px-4 py-2.5 text-[11px] uppercase tracking-[0.15em] transition-all duration-200 cursor-pointer block ${
                          currentTab === item.id
                            ? 'text-rose font-bold bg-rose/5 border-l-2 border-rose'
                            : 'text-charcoal-light hover:text-rose hover:bg-rose-border/5'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </nav>

          {/* Book Now Button Desktop */}
          <div className="hidden md:flex">
            <button
              id="desktop-book-btn"
              onClick={() => handleNavItemClick('book')}
              className="bg-rose text-cream px-4 lg:px-6 xl:px-8 py-2.5 lg:py-3 text-[10px] lg:text-[11px] uppercase tracking-[0.15em] lg:tracking-[0.2em] font-semibold rounded-full hover:bg-blush-dark cursor-pointer transform active:scale-95 transition-all whitespace-nowrap"
            >
              Book Now
            </button>
          </div>

          {/* Mobile Menu Trigger */}
          <div className="md:hidden">
            <button
              id="mobile-menu-toggle"
              onClick={() => setIsOpen(!isOpen)}
              className="p-2 text-charcoal hover:text-sage transition-colors focus:outline-hidden"
              aria-label="Toggle menu"
            >
              {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>

        </div>
      </div>

      {/* Mobile Drawer Navigation */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
            className="md:hidden border-t border-cream-dark/50 bg-cream-light"
          >
            <div className="px-4 pt-4 pb-6 space-y-3">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  id={`mobile-nav-item-${item.id}`}
                  onClick={() => handleNavItemClick(item.id)}
                  className={`block w-full text-left py-3 px-4 rounded-md tracking-[0.1em] text-sm uppercase transition-colors ${
                    currentTab === item.id
                      ? "bg-rose-border/20 text-rose font-semibold border-l-4 border-rose"
                      : "text-charcoal-light hover:bg-cream-dark/30 hover:text-charcoal"
                  }`}
                >
                  {item.id === 'membership' ? (
                    <span className="flex items-center gap-1.5">
                      <Crown className="w-4 h-4 text-rose" />
                      {item.label}
                    </span>
                  ) : item.id === 'gift-certificates' ? (
                    <span className="flex items-center gap-1.5">
                      <img src={giftIcon} alt="" className="w-4 h-4 object-contain" />
                      {item.label}
                    </span>
                  ) : (
                    item.label
                  )}
                </button>
              ))}
              <div className="pt-4 px-4">
                <button
                  id="mobile-book-btn"
                  onClick={() => handleNavItemClick('book')}
                  className="w-full text-center py-3 bg-rose hover:bg-blush-dark text-cream text-xs uppercase tracking-[0.2em] font-semibold rounded-full shadow-md transition-colors"
                >
                  Book Appointment
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
