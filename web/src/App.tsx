import React, { useState, useEffect } from 'react';
import { SetupWizard } from './components/SetupWizard';
import { ChatInterface } from './components/ChatInterface';
import './App.css';

interface AppState {
  isSetupComplete: boolean;
  setupData?: any;
  wsConnected: boolean;
}

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>({
    isSetupComplete: false,
    wsConnected: false,
  });

  useEffect(() => {
    // Check if setup was already completed
    const setupData = localStorage.getItem('jarvis_setup');
    if (setupData) {
      setAppState((prev) => ({
        ...prev,
        isSetupComplete: true,
        setupData: JSON.parse(setupData),
      }));
    }
  }, []);

  const handleSetupComplete = (setupData: any) => {
    // Save setup data
    localStorage.setItem('jarvis_setup', JSON.stringify(setupData));
    
    // Save to server
    fetch('/api/setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(setupData),
    }).catch(() => {});

    setAppState({
      isSetupComplete: true,
      setupData,
      wsConnected: false,
    });
  };

  if (!appState.isSetupComplete) {
    return <SetupWizard onComplete={handleSetupComplete} />;
  }

  return <ChatInterface setupData={appState.setupData} />;
};

export default App;
