import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Briefcase, FileCheck2, FileText, Menu } from 'lucide-react';

const items = [
  { name: 'Home', path: '/student/dashboard', icon: LayoutDashboard },
  { name: 'Drives', path: '/student/drives', icon: Briefcase },
  { name: 'Applications', path: '/student/applications', icon: FileCheck2 },
  { name: 'Tests', path: '/student/tests', icon: FileText },
];

/** Phone-only tab bar for students: the four things they open most, plus the full menu. */
const StudentBottomNav = ({ onOpenMenu }) => (
  <nav
    aria-label="Main"
    className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
  >
    <ul className="grid grid-cols-5">
      {items.map(({ name, path, icon: Icon }) => (
        <li key={path}>
          <NavLink
            to={path}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${
                isActive ? 'text-brand-700' : 'text-slate-500'
              }`
            }
          >
            <Icon className="h-5 w-5" />
            {name}
          </NavLink>
        </li>
      ))}
      <li>
        <button
          type="button"
          onClick={onOpenMenu}
          className="flex w-full cursor-pointer flex-col items-center gap-0.5 py-2 text-[11px] font-medium text-slate-500"
        >
          <Menu className="h-5 w-5" />
          More
        </button>
      </li>
    </ul>
  </nav>
);

export default StudentBottomNav;
