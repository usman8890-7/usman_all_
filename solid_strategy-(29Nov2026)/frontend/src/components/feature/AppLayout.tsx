import { type ReactNode, useState, useCallback, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import Sidebar from '@/components/feature/Sidebar';
import Topbar from '@/components/feature/Topbar';
import SolidSpinner from '@/components/common/SolidSpinner';

interface AppLayoutProps {
  children: ReactNode;
}

export default function AppLayout({ children }: AppLayoutProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [isNavigating, setIsNavigating] = useState(false);

  const location = useLocation();
  const prevPathRef = useRef(location.pathname);

  const closeMobileSidebar = useCallback(() => setMobileSidebarOpen(false), []);
  const toggleMobileSidebar = useCallback(() => setMobileSidebarOpen((prev) => !prev), []);
  const toggleCollapsed = useCallback(() => setSidebarCollapsed((prev) => !prev), []);

  // Smooth route-change transition loader
  useEffect(() => {
    if (prevPathRef.current !== location.pathname) {
      prevPathRef.current = location.pathname;
      setIsNavigating(true);
      const timer = setTimeout(() => {
        setIsNavigating(false);
      }, 260);
      return () => clearTimeout(timer);
    }
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-background-50">
      {/* Desktop Sidebar — fixed, pushes content via padding */}
      <div className="hidden lg:block">
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={toggleCollapsed}
          isMobile={false}
        />
      </div>

      {/* Mobile Sidebar Overlay */}
      {mobileSidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={closeMobileSidebar}
          />
          {/* Sidebar container — full height so scrolling works */}
          <div className="absolute inset-y-0 left-0">
            <Sidebar
              collapsed={false}
              onToggleCollapse={toggleCollapsed}
              isMobile={true}
              onClose={closeMobileSidebar}
            />
          </div>
        </div>
      )}

      {/* Main Content — responsive left padding based on sidebar state */}
      <div className={`transition-all duration-300 ${sidebarCollapsed ? 'lg:pl-[68px]' : 'lg:pl-[260px]'}`}>
        <Topbar
          onMenuToggle={toggleMobileSidebar}
          showMenuButton={true}
        />
        <main className="p-3 sm:p-4 md:p-5 lg:p-6 w-full max-w-full relative">
          {isNavigating ? (
            <div className="flex items-center justify-center min-h-[60vh] py-20 animate-fade-in">
              <SolidSpinner size="md" />
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
