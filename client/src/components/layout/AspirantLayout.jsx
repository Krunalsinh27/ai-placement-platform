import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import AspirantSidebar from './AspirantSidebar';
import { useAuth } from '../../context/AuthContext';
import { Menu, GraduationCap, LogOut } from 'lucide-react';
import toast from 'react-hot-toast';
import UserMenu from './UserMenu';

const AspirantLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, logout } = useAuth();

  const handleLogout = () => {
    logout();
    toast.success('Signed out successfully');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Aspirant Sidebar */}
      <AspirantSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Top Navbar */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between shadow-xs">
          {/* Mobile Menu & Brand */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-700 hover:bg-slate-100 lg:hidden cursor-pointer"
              aria-label="Open sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-800">
                Prospective Student Portal
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-slate-400">
                <span>•</span>
                <span>Verified Placement Insights</span>
              </span>
            </div>
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-3 sm:gap-4">
            {/* Prospective Student Badge */}
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-brand-50 text-brand-700 border border-brand-200">
              <GraduationCap className="w-3.5 h-3.5 text-brand-600" />
              <span>Prospective Student</span>
            </span>

            <UserMenu user={user} roleLabel="Prospective student" onLogout={handleLogout} />
          </div>
        </header>

        {/* Page View Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AspirantLayout;

