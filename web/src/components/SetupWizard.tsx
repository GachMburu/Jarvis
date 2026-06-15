import React, { useState, useEffect } from 'react';
import './SetupWizard.css';

interface SetupStep {
  id: string;
  title: string;
  description: string;
}

interface SetupData {
  provider?: string;
  apiKey?: string;
  model?: string;
  ttsProvider?: string;
  sttProvider?: string;
  memoryBackend?: string;
}

const SETUP_STEPS: SetupStep[] = [
  { id: 'welcome', title: 'Welcome to Jarvis', description: 'Initialize your AI agent' },
  { id: 'provider', title: 'Select Provider', description: 'Choose your LLM provider' },
  { id: 'credentials', title: 'API Credentials', description: 'Configure authentication' },
  { id: 'model', title: 'Select Model', description: 'Choose your AI model' },
  { id: 'tts', title: 'Voice Settings', description: 'Configure text-to-speech' },
  { id: 'stt', title: 'Hearing Settings', description: 'Configure speech-to-text' },
  { id: 'memory', title: 'Memory Backend', description: 'Configure memory storage' },
  { id: 'devices', title: 'Pair Devices', description: 'Connect external devices' },
  { id: 'complete', title: 'Setup Complete', description: 'Ready to use Jarvis' },
];

export const SetupWizard: React.FC<{
  onComplete: (data: SetupData) => void;
}> = ({ onComplete }) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [setupData, setSetupData] = useState<SetupData>({});
  const [loading, setLoading] = useState(false);

  const handleNext = () => {
    if (currentStep < SETUP_STEPS.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      onComplete(setupData);
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const updateData = (key: string, value: string) => {
    setSetupData({ ...setupData, [key]: value });
  };

  const step = SETUP_STEPS[currentStep];

  return (
    <div className="setup-wizard">
      <div className="setup-container">
        {/* Progress Indicator */}
        <div className="progress-bar">
          <div 
            className="progress-fill"
            style={{ width: `${((currentStep + 1) / SETUP_STEPS.length) * 100}%` }}
          />
        </div>

        {/* Step Indicator */}
        <div className="step-indicator">
          <span className="step-number">
            {currentStep + 1} of {SETUP_STEPS.length}
          </span>
          <span className="step-title">{step.title}</span>
        </div>

        {/* Content Area */}
        <div className="setup-content">
          {currentStep === 0 && <WelcomeStep />}
          {currentStep === 1 && (
            <ProviderStep value={setupData.provider} onChange={(v) => updateData('provider', v)} />
          )}
          {currentStep === 2 && (
            <CredentialsStep 
              provider={setupData.provider}
              apiKey={setupData.apiKey}
              onChange={(v) => updateData('apiKey', v)}
            />
          )}
          {currentStep === 3 && (
            <ModelStep 
              provider={setupData.provider}
              value={setupData.model}
              onChange={(v) => updateData('model', v)}
            />
          )}
          {currentStep === 4 && (
            <TTSStep 
              value={setupData.ttsProvider}
              onChange={(v) => updateData('ttsProvider', v)}
            />
          )}
          {currentStep === 5 && (
            <STTStep 
              value={setupData.sttProvider}
              onChange={(v) => updateData('sttProvider', v)}
            />
          )}
          {currentStep === 6 && (
            <MemoryStep 
              value={setupData.memoryBackend}
              onChange={(v) => updateData('memoryBackend', v)}
            />
          )}
          {currentStep === 7 && <DevicePairingStep />}
          {currentStep === 8 && <CompleteStep setupData={setupData} />}
        </div>

        {/* Navigation */}
        <div className="setup-navigation">
          <button
            className="btn btn-secondary"
            onClick={handleBack}
            disabled={currentStep === 0}
          >
            Back
          </button>
          <button
            className="btn btn-primary"
            onClick={handleNext}
            disabled={loading}
          >
            {currentStep === SETUP_STEPS.length - 1 ? 'Finish' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
};

const WelcomeStep: React.FC = () => (
  <div className="step-content">
    <h2>Welcome to Jarvis</h2>
    <p>Your personal AI agent is ready for setup. This wizard will configure:</p>
    <ul className="feature-list">
      <li>API provider and authentication</li>
      <li>AI model selection</li>
      <li>Voice synthesis and recognition</li>
      <li>Memory and learning</li>
      <li>Device pairing for external control</li>
    </ul>
    <p>Let's get started.</p>
  </div>
);

const ProviderStep: React.FC<{ value?: string; onChange: (v: string) => void }> = ({
  value,
  onChange,
}) => (
  <div className="step-content">
    <h3>Select Your LLM Provider</h3>
    <div className="provider-grid">
      {['openrouter', 'anthropic', 'openai', 'google', 'deepseek'].map((provider) => (
        <label key={provider} className={`provider-option ${value === provider ? 'active' : ''}`}>
          <input
            type="radio"
            name="provider"
            value={provider}
            checked={value === provider}
            onChange={(e) => onChange(e.target.value)}
          />
          <span className="provider-name">{provider.charAt(0).toUpperCase() + provider.slice(1)}</span>
        </label>
      ))}
    </div>
    <p className="provider-help">
      {value && `You selected ${value}. You'll need an API key to continue.`}
    </p>
  </div>
);

const CredentialsStep: React.FC<{
  provider?: string;
  apiKey?: string;
  onChange: (v: string) => void;
}> = ({ provider, apiKey, onChange }) => (
  <div className="step-content">
    <h3>Enter Your API Key</h3>
    <p>Your API key is stored locally and never shared.</p>
    <input
      type="password"
      className="input-field"
      placeholder={`${provider} API Key (sk-...)`}
      value={apiKey || ''}
      onChange={(e) => onChange(e.target.value)}
    />
    <a href={`https://${provider}.com/api/keys`} target="_blank" rel="noopener noreferrer">
      Get your API key →
    </a>
  </div>
);

const ModelStep: React.FC<{
  provider?: string;
  value?: string;
  onChange: (v: string) => void;
}> = ({ provider, value, onChange }) => {
  const models: Record<string, string[]> = {
    openrouter: [
      'openai/gpt-4-turbo',
      'anthropic/claude-3-opus',
      'google/gemini-pro',
      'meta-llama/llama-2-70b',
    ],
    anthropic: [
      'claude-opus-4-20250514',
      'claude-3-sonnet-20240229',
      'claude-3-haiku-20240307',
    ],
    openai: [
      'gpt-4-turbo',
      'gpt-4',
      'gpt-3.5-turbo',
    ],
    google: [
      'gemini-pro',
      'gemini-pro-vision',
    ],
    deepseek: [
      'deepseek-chat',
    ],
  };

  const availableModels = models[provider || ''] || [];

  return (
    <div className="step-content">
      <h3>Select Your AI Model</h3>
      <select
        className="input-field"
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">Choose a model...</option>
        {availableModels.map((model) => (
          <option key={model} value={model}>
            {model}
          </option>
        ))}
      </select>
    </div>
  );
};

const TTSStep: React.FC<{ value?: string; onChange: (v: string) => void }> = ({
  value,
  onChange,
}) => (
  <div className="step-content">
    <h3>Text-to-Speech Provider</h3>
    <div className="option-grid">
      {[
        { id: 'piper', name: 'Piper', desc: 'Local, free, no API key' },
        { id: 'openai', name: 'OpenAI TTS', desc: 'High quality, requires API key' },
        { id: 'elevenlabs', name: 'ElevenLabs', desc: 'Natural voices, requires key' },
      ].map((option) => (
        <label key={option.id} className={`option-card ${value === option.id ? 'active' : ''}`}>
          <input
            type="radio"
            name="tts"
            value={option.id}
            checked={value === option.id}
            onChange={(e) => onChange(e.target.value)}
          />
          <span className="option-title">{option.name}</span>
          <span className="option-desc">{option.desc}</span>
        </label>
      ))}
    </div>
  </div>
);

const STTStep: React.FC<{ value?: string; onChange: (v: string) => void }> = ({
  value,
  onChange,
}) => (
  <div className="step-content">
    <h3>Speech-to-Text Provider</h3>
    <div className="option-grid">
      {[
        { id: 'local', name: 'Local Whisper', desc: 'Free, runs on your machine' },
        { id: 'openai', name: 'OpenAI Whisper', desc: 'Cloud-based, requires API key' },
        { id: 'groq', name: 'Groq', desc: 'Fast, requires API key' },
      ].map((option) => (
        <label key={option.id} className={`option-card ${value === option.id ? 'active' : ''}`}>
          <input
            type="radio"
            name="stt"
            value={option.id}
            checked={value === option.id}
            onChange={(e) => onChange(e.target.value)}
          />
          <span className="option-title">{option.name}</span>
          <span className="option-desc">{option.desc}</span>
        </label>
      ))}
    </div>
  </div>
);

const MemoryStep: React.FC<{ value?: string; onChange: (v: string) => void }> = ({
  value,
  onChange,
}) => (
  <div className="step-content">
    <h3>Memory Backend</h3>
    <div className="option-grid">
      {[
        { id: 'local', name: 'Local', desc: 'SQLite on your machine' },
        { id: 'honcho', name: 'Honcho AI', desc: 'Cloud-synced memory' },
        { id: 'mem0', name: 'Mem0', desc: 'AI-powered memory' },
      ].map((option) => (
        <label key={option.id} className={`option-card ${value === option.id ? 'active' : ''}`}>
          <input
            type="radio"
            name="memory"
            value={option.id}
            checked={value === option.id}
            onChange={(e) => onChange(e.target.value)}
          />
          <span className="option-title">{option.name}</span>
          <span className="option-desc">{option.desc}</span>
        </label>
      ))}
    </div>
  </div>
);

const DevicePairingStep: React.FC = () => {
  const [devices, setDevices] = useState<any[]>([]);

  useEffect(() => {
    fetch('/api/devices')
      .then((r) => r.json())
      .then((d) => setDevices(d.devices || []))
      .catch(() => {});
  }, []);

  return (
    <div className="step-content">
      <h3>Pair External Devices</h3>
      <p>Connect external MCP servers and control devices.</p>
      {devices.length > 0 && (
        <div className="devices-list">
          {devices.map((device: any) => (
            <div key={device.device_id} className="device-item">
              <span className="device-name">{device.device_name}</span>
              <span className={`device-status ${device.status}`}>{device.status}</span>
            </div>
          ))}
        </div>
      )}
      <p className="device-help">
        You can pair devices later from the settings panel.
      </p>
    </div>
  );
};

const CompleteStep: React.FC<{ setupData: SetupData }> = ({ setupData }) => (
  <div className="step-content complete">
    <h2>✓ Setup Complete</h2>
    <p>Jarvis is ready to use!</p>
    <div className="setup-summary">
      <div className="summary-item">
        <span className="label">Provider:</span>
        <span className="value">{setupData.provider}</span>
      </div>
      <div className="summary-item">
        <span className="label">Model:</span>
        <span className="value">{setupData.model}</span>
      </div>
      <div className="summary-item">
        <span className="label">Voice:</span>
        <span className="value">{setupData.ttsProvider}</span>
      </div>
      <div className="summary-item">
        <span className="label">Memory:</span>
        <span className="value">{setupData.memoryBackend}</span>
      </div>
    </div>
  </div>
);
