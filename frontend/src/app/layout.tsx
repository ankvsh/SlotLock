"use client";

import React, { useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { 
  LayoutDashboard, 
  Search as ExploreIcon, 
  CalendarCheck, 
  Clock, 
  Bell, 
  User, 
  BarChart3, 
  ShieldAlert, 
  Settings, 
  Wrench, 
  FileJson, 
  Zap,
  RefreshCw,
  Sparkles,
  HelpCircle,
  Menu,
  X
} from 'lucide-react';
import './globals.css';
import { api } from '../lib/api';

// Define navigation items
const studentNav = [
  { name: 'Dashboard', icon: LayoutDashboard, path: '/dashboard' },
  { name: 'Explore', icon: ExploreIcon, path: '/explore' },
  { name: 'My Bookings', icon: CalendarCheck, path: '/bookings' },
];

const adminNav = [
  { name: 'Overview', icon: LayoutDashboard, path: '/admin/overview' },
  { name: 'Facilities', icon: Settings, path: '/admin/facilities' },
  { name: 'Bookings', icon: CalendarCheck, path: '/admin/bookings' },
  { name: 'Maintenance', icon: Wrench, path: '/admin/maintenance' },
  { name: 'Race Arena', icon: Zap, path: '/admin/race-arena' },
  { name: 'Audit Logs', icon: FileJson, path: '/admin/audit-logs' },
];

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [isAdmin, setIsAdmin] = useState(false);
  const [userId, setUserId] = useState('student_1');
  const [userName, setUserName] = useState('Ankush');
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [showResetToast, setShowResetToast] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Sync state between pathname and admin toggle
  useEffect(() => {
    if (pathname.startsWith('/admin')) {
      setIsAdmin(true);
      setUserId('admin_1');
      setUserName('Dr. S. K. Bose');
    } else {
      setIsAdmin(false);
      setUserId('student_1');
      setUserName('Ankush');
    }
  }, [pathname]);

  // Load notifications
  const loadNotifications = async () => {
    try {
      const data = await api.getNotifications(userId);
      setNotifications(data);
    } catch (error) {
      // console.error('Failed to load notifications');
    }
  };

  useEffect(() => {
    loadNotifications();
    const interval = setInterval(loadNotifications, 10000); // Poll notifications every 10s
    return () => clearInterval(interval);
  }, [userId]);

  const toggleMode = () => {
    if (isAdmin) {
      router.push('/dashboard');
    } else {
      router.push('/admin/overview');
    }
  };

  const handleResetDemo = async () => {
    if (confirm('Are you sure you want to reset the database? This will clear all bookings and seed default IIT Guwahati data.')) {
      setIsResetting(true);
      try {
        await api.resetDemo();
        setShowResetToast(true);
        setTimeout(() => setShowResetToast(false), 5000);
        window.location.reload();
      } catch (error) {
        alert('Reset failed: ' + (error as Error).message);
      } finally {
        setIsResetting(false);
      }
    }
  };

  const handleMarkAsRead = async () => {
    try {
      await api.markNotificationsRead(userId);
      setNotifications(notifications.map(n => ({ ...n, is_read: true })));
    } catch (e) {
      // ignore
    }
  };

  const activeNav = isAdmin ? adminNav : studentNav;
  const unreadNotificationsCount = notifications.filter(n => !n.is_read).length;

  return (
    <html lang="en">
      <body className="bg-brand-navy text-brand-text min-h-screen flex flex-col md:flex-row">
        
        {/* Reset database overlay toast */}
        {showResetToast && (
          <div className="fixed bottom-5 right-5 bg-emerald-600 text-white px-4 py-3 rounded-lg shadow-xl border border-emerald-400 z-50 animate-bounce flex items-center space-x-2">
            <Sparkles className="w-5 h-5" />
            <span>Database successfully reset and re-seeded!</span>
          </div>
        )}

        {/* Desktop Sidebar */}
        <aside className="hidden md:flex flex-col w-64 bg-brand-navy border-r border-brand-slate/30 p-6 flex-shrink-0">
          {/* Logo Area */}
          <div className="flex items-center space-x-3 mb-8 cursor-pointer" onClick={() => router.push(isAdmin ? '/admin/overview' : '/dashboard')}>
            <div className="w-10 h-10 rounded-lg bg-gradient-to-tr from-brand-accent to-brand-highlight flex items-center justify-center shadow-lg">
              <svg className="w-6 h-6 text-brand-navy fill-current" viewBox="0 0 24 24">
                <path d="M12 2L2 22h20L12 2zm0 4.8L18.5 19H5.5L12 6.8z"/>
              </svg>
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-wider text-white">PlayArena</h1>
              <p className="text-[10px] text-brand-highlight tracking-widest uppercase">IIT Guwahati</p>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="flex-1 space-y-1">
            <div className="text-[10px] uppercase font-bold tracking-widest text-brand-slate mb-3 px-2">
              {isAdmin ? 'Management' : 'Student Portal'}
            </div>
            {activeNav.map((item) => {
              const isActive = pathname === item.path;
              return (
                <button
                  key={item.name}
                  onClick={() => router.push(item.path)}
                  className={`flex items-center space-x-3 w-full px-3 py-2.5 rounded-lg text-sm transition-all duration-200 ${
                    isActive 
                      ? 'bg-brand-accent text-white font-medium shadow-md shadow-brand-accent/20' 
                      : 'text-brand-text/75 hover:bg-brand-card hover:text-white'
                  }`}
                >
                  <item.icon className={`w-4  h-4 ${isActive ? 'text-white' : 'text-brand-slate'}`} />
                  <span>{item.name}</span>
                </button>
              );
            })}
          </nav>

          {/* Bottom Controls / Mode Toggle */}
          <div className="mt-auto space-y-3 pt-6 border-t border-brand-slate/20">
            {/* Demo controls */}
            <div className="p-3 bg-brand-card/30 border border-brand-slate/20 rounded-lg space-y-2.5">
              <div className="text-[10px] uppercase font-bold tracking-widest text-brand-highlight flex items-center justify-between">
                <span>Demo Area</span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
              </div>
              
              <button 
                onClick={toggleMode}
                className="w-full flex items-center justify-center space-x-2 py-2 px-3 text-xs bg-brand-card hover:bg-brand-slate/30 border border-brand-slate/30 text-brand-text hover:text-white rounded-md transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Switch to {isAdmin ? 'Student' : 'Admin'}</span>
              </button>

              <button 
                onClick={handleResetDemo}
                disabled={isResetting}
                className="w-full flex items-center justify-center space-x-2 py-2 px-3 text-xs bg-red-950/40 hover:bg-red-900/40 border border-red-500/30 text-red-200 rounded-md transition-colors disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isResetting ? 'Resetting...' : 'Reset Database'}</span>
              </button>
            </div>

            {/* Version */}
            <div className="text-[10px] text-center text-brand-slate">
              PlayArena v1.0.0 · Production Quality
            </div>
          </div>
        </aside>

        {/* Mobile Header / Navbar */}
        <header className="md:hidden bg-brand-navy border-b border-brand-slate/30 px-4 py-3 flex items-center justify-between flex-shrink-0 z-40">
          <div className="flex items-center space-x-2" onClick={() => router.push(isAdmin ? '/admin/overview' : '/dashboard')}>
            <div className="w-8 h-8 rounded-md bg-gradient-to-tr from-brand-accent to-brand-highlight flex items-center justify-center">
              <svg className="w-5 h-5 text-brand-navy fill-current" viewBox="0 0 24 24">
                <path d="M12 2L2 22h20L12 2zm0 4.8L18.5 19H5.5L12 6.8z"/>
              </svg>
            </div>
            <span className="font-bold text-lg text-white">PlayArena</span>
          </div>

          <div className="flex items-center space-x-2">
            <button 
              onClick={() => setShowNotifications(!showNotifications)}
              className="p-2 text-brand-text hover:bg-brand-card rounded-lg relative"
            >
              <Bell className="w-5 h-5" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-brand-orange border-2 border-brand-navy rounded-full"></span>
              )}
            </button>

            <button 
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="p-2 text-brand-text hover:bg-brand-card rounded-lg"
            >
              {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </header>

        {/* Mobile Navigation Drawer */}
        {isMobileMenuOpen && (
          <div className="md:hidden fixed top-[57px] left-0 w-full h-[calc(100vh-57px)] bg-brand-navy z-30 flex flex-col p-6 border-t border-brand-slate/20">
            <nav className="flex-1 space-y-2">
              <div className="text-[10px] uppercase font-bold tracking-widest text-brand-slate px-2 mb-2">
                {isAdmin ? 'Management' : 'Student Portal'}
              </div>
              {activeNav.map((item) => {
                const isActive = pathname === item.path;
                return (
                  <button
                    key={item.name}
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      router.push(item.path);
                    }}
                    className={`flex items-center space-x-3 w-full px-4 py-3 rounded-lg text-sm transition-all duration-200 ${
                      isActive 
                        ? 'bg-brand-accent text-white font-medium' 
                        : 'text-brand-text/75 hover:bg-brand-card hover:text-white'
                    }`}
                  >
                    <item.icon className="w-5 h-5" />
                    <span>{item.name}</span>
                  </button>
                );
              })}
            </nav>

            <div className="mt-auto space-y-3 pt-6 border-t border-brand-slate/20">
              <button 
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  toggleMode();
                }}
                className="w-full flex items-center justify-center space-x-2 py-3 px-4 text-sm bg-brand-card border border-brand-slate/30 text-white rounded-lg"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Switch to {isAdmin ? 'Student' : 'Admin'}</span>
              </button>
              <button 
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  handleResetDemo();
                }}
                className="w-full flex items-center justify-center space-x-2 py-3 px-4 text-sm bg-red-950/40 border border-red-500/30 text-red-200 rounded-lg"
              >
                <Sparkles className="w-4 h-4" />
                <span>Reset Database</span>
              </button>
            </div>
          </div>
        )}

        {/* Main Area */}
        <div className="flex-1 flex flex-col min-h-0 bg-brand-navy">
          {/* Topbar (Desktop) */}
          <header className="hidden md:flex items-center justify-between px-8 py-4 border-b border-brand-slate/30">
            <div className="flex items-center w-96 bg-brand-card/50 border border-brand-slate/20 rounded-lg px-3 py-1.5 focus-within:border-brand-accent transition-colors">
              <ExploreIcon className="w-4 h-4 text-brand-slate mr-2" />
              <input 
                type="text" 
                placeholder="Search facilities, sports or locations..." 
                className="bg-transparent border-none outline-none text-xs text-brand-text placeholder-brand-slate w-full"
                onClick={() => { if (pathname !== '/explore') router.push('/explore'); }}
              />
            </div>

            <div className="flex items-center space-x-4">
              {/* Notification Bell with Dropdown */}
              <div className="relative">
                <button 
                  onClick={() => {
                    setShowNotifications(!showNotifications);
                    if (!showNotifications) handleMarkAsRead();
                  }}
                  className="p-2 bg-brand-card/50 border border-brand-slate/20 rounded-lg hover:border-brand-slate/50 text-brand-text relative transition-colors"
                >
                  <Bell className="w-4.5 h-4.5" />
                  {unreadNotificationsCount > 0 && (
                    <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-brand-orange border-2 border-brand-navy rounded-full"></span>
                  )}
                </button>

                {/* Notifications Dropdown */}
                {showNotifications && (
                  <div className="absolute right-0 mt-2 w-80 bg-brand-card border border-brand-slate/30 rounded-xl shadow-2xl z-50 overflow-hidden">
                    <div className="px-4 py-3 border-b border-brand-slate/20 bg-brand-navy/60 flex items-center justify-between">
                      <span className="font-semibold text-xs text-white">Notifications</span>
                      <span className="text-[10px] text-brand-highlight px-2 py-0.5 bg-brand-highlight/10 rounded-full font-medium">
                        {notifications.length} Total
                      </span>
                    </div>

                    <div className="max-h-72 overflow-y-auto divide-y divide-brand-slate/10">
                      {notifications.length === 0 ? (
                        <div className="px-4 py-6 text-center text-xs text-brand-slate">
                          No notifications found.
                        </div>
                      ) : (
                        notifications.map((n) => (
                          <div 
                            key={n.id} 
                            className={`p-3 text-xs transition-colors hover:bg-brand-navy/30 ${!n.is_read ? 'bg-brand-accent/5' : ''}`}
                          >
                            <div className="flex items-center justify-between mb-1">
                              <span className={`font-semibold ${!n.is_read ? 'text-brand-highlight font-bold' : 'text-white'}`}>
                                {n.title}
                              </span>
                              <span className="text-[9px] text-brand-slate">
                                {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                            <p className="text-brand-text/70 leading-relaxed text-[11px]">{n.message}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* User Avatar Card */}
              <div className="flex items-center space-x-2 bg-brand-card/50 border border-brand-slate/20 px-3.5 py-1.5 rounded-lg">
                <div className="w-6 h-6 rounded-full bg-brand-accent/30 text-brand-highlight font-bold text-xs flex items-center justify-center shadow-inner">
                  {userName.charAt(0)}
                </div>
                <div className="text-left leading-none">
                  <div className="text-xs font-semibold text-white">{userName}</div>
                  <div className="text-[9px] text-brand-slate mt-0.5">{isAdmin ? 'Administrator' : 'IITG Student'}</div>
                </div>
              </div>
            </div>
          </header>

          {/* Main content viewport */}
          <main className="flex-1 overflow-y-auto p-6 md:p-8 bg-brand-navy/40">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
