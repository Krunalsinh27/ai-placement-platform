import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  Compass,
  BookmarkCheck,
  ArrowRightLeft,
  Sliders,
  X,
  GraduationCap,
} from 'lucide-react';

const AspirantSidebar = ({ isOpen, onClose }) => {
  const { user } = useAuth();

  const navLinks = [
    {
      name: 'Explore Colleges',
      path: '/aspirant/explore',
      icon: Compass,
    },
    {
      name: 'My Shortlist',
      path: '/aspirant/shortlist',
      icon: BookmarkCheck,
    },
    {
      name: 'Compare Colleges',
      path: '/aspirant/compare',
      icon: ArrowRightLeft,
    },
    {
      name: 'My Preferences',
      path: '/aspirant/preferences',
      icon: Sliders,
    },
  ];

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-xs lg:hidden transition-opacity"
        />
      )}

      {/* Sidebar container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 bg-brand-900 text-brand-100 flex flex-col transition-transform duration-200 ease-in-out border-r border-brand-800 lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 flex items-center justify-between px-5 border-b border-brand-800 bg-black/10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-brand-600 flex items-center justify-center text-white shadow-sm">
              <GraduationCap className="w-4 h-4" />
            </div>
            <div>
              <span className="text-sm font-bold text-white tracking-wide block">
                CAMPUS INSIGHTS
              </span>
              <span className="text-[10px] text-brand-400 font-medium block">
                Prospective Student
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-brand-200 hover:text-white hover:bg-brand-800 lg:hidden cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          <div className="px-3 pb-2 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
            Exploration & Planning
          </div>
          {navLinks.map((link) => {
            const Icon = link.icon;
            return (
              <NavLink
                key={link.path}
                to={link.path}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-white/10 text-white'
                      : 'text-brand-200 hover:text-white hover:bg-brand-800/60'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{link.name}</span>
              </NavLink>
            );
          })}
        </div>

      </aside>
    </>
  );
};

export default AspirantSidebar;

