import React from 'react';
import { useTasks } from './context/TaskContext';
import { useModules } from './context/ModulesContext';
import { Header } from './components/Header';
import { UnifiedTaskView } from './components/UnifiedTaskView';
import { MobileNavigation } from './components/MobileNavigation';
import { BirthdaysTab } from './components/BirthdaysTab';
import { ShoppingTab } from './components/ShoppingTab';

export const AppContent: React.FC = () => {
  const { mobileTab, setMobileTab } = useTasks();
  const { activeModuleTabs } = useModules();

  // Si un módulo se desactiva estando parado en su tab, volver a 'today'
  React.useEffect(() => {
    if (mobileTab === 'birthdays' && !activeModuleTabs.includes('birthdays')) {
      setMobileTab('today');
    }
    if (mobileTab === 'shopping' && !activeModuleTabs.includes('shopping')) {
      setMobileTab('today');
    }
  }, [mobileTab, activeModuleTabs, setMobileTab]);

  return (
    <div className="min-h-screen flex flex-col bg-paper-light dark:bg-paper-dark transition-colors duration-200">
      <Header />

      {/* Main Content Area: depende de la tab activa */}
      <main className="flex-1 max-w-2xl w-full mx-auto p-4 sm:p-6 lg:p-8 pb-24 sm:pb-8">
        {mobileTab === 'birthdays' ? (
          <BirthdaysTab />
        ) : mobileTab === 'shopping' ? (
          <ShoppingTab />
        ) : (
          <UnifiedTaskView />
        )}
      </main>

      <MobileNavigation />
    </div>
  );
};