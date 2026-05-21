/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  Language, 
  TransactionType, 
  TransactionStatus, 
  PaymentMethod, 
  WalletTransaction, 
  BusRoute,
  AppNotification
} from '../types';
import { LOCALIZATION_STRINGS, ROUTES, BUS_ARRIVALS, FAQS } from '../data';
import { 
  Nfc, 
  QrCode, 
  History as HistoryIcon, 
  Map as MapIcon, 
  Grid, 
  Settings as SettingsIcon,
  Bell, 
  Smartphone, 
  Wifi, 
  WifiOff, 
  ArrowRight, 
  ArrowLeft,
  ChevronRight, 
  CreditCard, 
  Plus, 
  CheckCircle,
  Clock, 
  HelpCircle,
  Check,
  Send,
  Sparkles,
  Info,
  Download
} from 'lucide-react';

interface PhoneSimulatorProps {
  balance: number;
  transactions: WalletTransaction[];
  notifications: AppNotification[];
  onRefresh: () => void;
  onTapSuccess: (fare: number, line: string, routeName: string, mode: 'NFC' | 'QR', offline: boolean) => void;
}

export default function PhoneSimulator({
  balance,
  transactions,
  notifications,
  onRefresh,
  onTapSuccess
}: PhoneSimulatorProps) {
  // Mobile Router States
  const [screen, setScreen] = useState<'splash' | 'onboarding' | 'auth' | 'main'>('splash');
  const [onboardingIndex, setOnboardingIndex] = useState(0);
  const [activeTab, setActiveTab] = useState<'home' | 'wallet' | 'tap' | 'routes' | 'more'>('home');
  const [language, setLanguage] = useState<Language>(Language.EN);
  
  // Offline-First Vibe Engine
  const [isOffline, setIsOffline] = useState(false);
  const [offlineQueue, setOfflineQueue] = useState<{ fare: number; line: string; routeName: string; mode: 'NFC' | 'QR' }[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);

  // Authenticate States
  const [isLoginTab, setIsLoginTab] = useState(true);
  const [phone, setPhone] = useState('');
  const [fullName, setFullName] = useState('');
  const [currentTicket, setCurrentTicket] = useState<any>(null);
  const [qrCountdown, setQrCountdown] = useState(15);

  // Top-Up Simulator states
  const [topupModalOpen, setTopupModalOpen] = useState(false);
  const [topupAmount, setTopupAmount] = useState('1000');
  const [topupMethod, setTopupMethod] = useState<'MTN_MOMO' | 'AIRTEL_MONEY' | 'BANK_CARD'>('MTN_MOMO');
  const [topupStatus, setTopupStatus] = useState<'idle' | 'pushended' | 'approved'>('idle');

  // AI Assistant ChatGPT drawer inside phone
  const [aiOpen, setAiOpen] = useState(false);
  const [aiMessage, setAiMessage] = useState('');
  const [aiLogs, setAiLogs] = useState<{ sender: 'user' | 'ai'; text: string }[]>([
    { sender: 'ai', text: 'Mwiriwe! I am your Kigali smart routing assistant. Ask me anything about directions, bus schedules, or cashless fares!' }
  ]);
  const [aiLoading, setAiLoading] = useState(false);

  // Auto Tick countdown timer for QR regeneration
  useEffect(() => {
    let timer: any;
    if (activeTab === 'tap' && currentTicket) {
      timer = setInterval(() => {
        setQrCountdown(prev => {
          if (prev <= 1) {
            // Regenerate
            generateQR(ROUTES[0]);
            return 30;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [activeTab, currentTicket]);

  // Audio simulation beep
  const playBeep = (freq = 800, duration = 150) => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration/1000);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration/1000);
    } catch (e) {
      console.log('AudioContext not allowed or supported yet');
    }
  };

  // Splash timeout auto transfer
  useEffect(() => {
    if (screen === 'splash') {
      const timer = setTimeout(() => {
        setScreen('onboarding');
      }, 2500);
      return () => clearTimeout(timer);
    }
  }, [screen]);

  // Sync state observer
  useEffect(() => {
    if (!isOffline && offlineQueue.length > 0 && !isSyncing) {
      handleOfflineSync();
    }
  }, [isOffline, offlineQueue]);

  // Localization translator helper
  const t = (key: string) => {
    return LOCALIZATION_STRINGS[language]?.[key] || LOCALIZATION_STRINGS[Language.EN][key] || key;
  };

  // Offline Trigger Transaction Sync
  const handleOfflineSync = async () => {
    setIsSyncing(true);
    playBeep(980, 200);
    
    // Process all queue transactions sequentially
    for (const item of offlineQueue) {
      try {
        await fetch('/api/validator/tap', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            validatorId: 'VAL-OFFLINE-SYNC',
            mode: item.mode,
            fare: item.fare,
            line: item.line,
            routeName: item.routeName,
            offline: false // Now Online deduction!
          })
        });
      } catch (e) {
        console.error('Failed to sync offline item', e);
      }
    }

    setOfflineQueue([]);
    setIsSyncing(false);
    onRefresh();
  };

  const downloadStatement = () => {
    let csvContent = "\uFEFF"; // BOM for Excel
    csvContent += "Transaction ID,Date,Description,Type,Amount (RWF),Status\n";
    
    transactions.forEach(tx => {
      const typeStr = tx.type === TransactionType.TOP_UP ? "Top Up" : "Fare Deduction";
      csvContent += `"${tx.id || ''}","${tx.timestamp ? new Date(tx.timestamp).toISOString() : ''}","${(tx.description || '').replace(/"/g, '""')}","${typeStr}",${tx.amount || 0},"${tx.status || ''}"\n`;
    });
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `jean_bosco_transit_statement_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    playBeep(1100, 150);
  };

  // Auth Functions
  const handleLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!phone) return;
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, password: 'securePassword123' })
      });
      if (res.ok) {
        playBeep(600, 100);
        setScreen('main');
        onRefresh();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName || !phone) return;
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: fullName, phone })
      });
      if (res.ok) {
        playBeep(600, 100);
        setScreen('main');
        onRefresh();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Wallet topup action call
  const triggerTopup = async () => {
    setTopupStatus('pushended');
    playBeep(450, 150);
    try {
      const res = await fetch('/api/wallet/topup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: Number(topupAmount),
          method: topupMethod
        })
      });
      if (res.ok) {
        setTimeout(() => {
          setTopupStatus('approved');
          playBeep(1200, 300);
          setTimeout(() => {
            setTopupModalOpen(false);
            setTopupStatus('idle');
            onRefresh();
          }, 1500);
        }, 1500);
      }
    } catch (e) {
      console.error(e);
      setTopupStatus('idle');
    }
  };

  // Generate QR ticket helper
  const generateQR = async (route: BusRoute) => {
    try {
      const res = await fetch('/api/ticket/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          routeId: route.id,
          routeName: route.name,
          fare: route.fare
        })
      });
      if (res.ok) {
        const data = await res.json();
        setCurrentTicket(data);
        setQrCountdown(30);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Tap simulation
  const handleTapSimulation = (route: BusRoute, mode: 'NFC' | 'QR') => {
    if (isOffline) {
      // Store transaction offline
      const finalQueue = [...offlineQueue, { fare: route.fare, line: route.id, routeName: route.name, mode }];
      setOfflineQueue(finalQueue);
      playBeep(700, 100);
      onTapSuccess(route.fare, route.id, route.name, mode, true);
    } else {
      // Direct deduction
      onTapSuccess(route.fare, route.id, route.name, mode, false);
      playBeep(1000, 200);
    }
  };

  // AI Assistant prompt handler
  const askAIAssistant = async () => {
    if (!aiMessage.trim()) return;
    const userPrompt = aiMessage;
    setAiLogs(prev => [...prev, { sender: 'user', text: userPrompt }]);
    setAiMessage('');
    setAiLoading(true);

    try {
      const res = await fetch('/api/gemini/assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: userPrompt })
      });
      if (res.ok) {
        const data = await res.json();
        setAiLogs(prev => [...prev, { sender: 'ai', text: data.text }]);
      }
    } catch (err) {
      setAiLogs(prev => [...prev, { sender: 'ai', text: 'Error communicating with server proxy.' }]);
    } finally {
      setAiLoading(false);
    }
  };

  // Extract payment type settled history
  const recentRides = transactions.filter(t => t.type === TransactionType.FARE_DEDUCTION || t.type === TransactionType.OFFLINE_TAP);

  return (
    <div className="relative w-full max-w-[390px] h-[812px] bg-[#191b23] rounded-[50px] border-[12px] border-[#2e3038] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8)] overflow-hidden flex flex-col font-sans select-none" id="phone-container">
      {/* Top Status Bar Notch Simulator */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-40 h-[28px] bg-[#2e3038] rounded-b-[20px] z-50 flex items-center justify-around px-4">
        <div className="w-12 h-3 bg-black/40 rounded-full"></div>
        <div className="w-3 h-3 bg-black/60 rounded-full border border-white/10"></div>
      </div>

      {/* Embedded Networking Status Bar */}
      <div className="bg-surface sticky top-0 w-full h-[40px] px-6 pt-3 flex justify-between items-center text-xs text-on-surface font-semibold z-40">
        <div>9:27</div>
        <div className="flex items-center gap-2">
          {/* Offline controller */}
          <button 
            onClick={() => {
              setIsOffline(!isOffline);
              playBeep(isOffline ? 1100 : 700, 100);
            }} 
            className={`flex items-center gap-1.5 px-1.5 py-0.5 rounded-full transition-all text-[10px] ${isOffline ? 'bg-error text-white' : 'bg-secondary-container text-on-secondary-container'}`}
            title="Toggle Network Offline Mode"
          >
            {isOffline ? <WifiOff size={10} /> : <Wifi size={10} />}
            {isOffline ? 'Offline' : 'Online'}
          </button>
          <span>5G</span>
          <div className="w-5 h-2.5 bg-on-surface/20 rounded-[2px] p-[1px] flex">
            <div className="h-full w-4/5 bg-on-surface rounded-[1px]"></div>
          </div>
        </div>
      </div>

      {/* Screen Container */}
      <div className="flex-1 bg-surface relative overflow-y-auto hide-scrollbar pb-[72px]">
        {/* Banner if Offline */}
        {isOffline && (
          <div className="bg-error/15 text-error px-4 py-1 text-[11px] font-bold text-center flex items-center justify-center gap-1.5 border-b border-error/20 sticky top-0 z-30 backdrop-blur-md">
            <WifiOff size={11} />
            Offline Mode Active. local cached queue: {offlineQueue.length} items.
          </div>
        )}
        {isSyncing && (
          <div className="bg-secondary text-white px-4 py-1 text-[11px] font-bold text-center flex items-center justify-center gap-1.5 animate-pulse sticky top-0 z-30">
            <span className="animate-spin text-sm">🔄</span>
            Syncing deferred tickets with backend...
          </div>
        )}

        {/* 1. SPLASH SCREEN */}
        {screen === 'splash' && (
          <div className="absolute inset-0 bg-[#191b23] z-40 flex flex-col items-center justify-center text-white" onClick={() => setScreen('onboarding')}>
            <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_2px_2px,rgba(178,197,255,0.2)_1px,transparent_0)] bg-[size:24px_24px]"></div>
            <div className="pulse-layer w-32 h-32 absolute border border-secondary-fixed/30 rounded-full bus-pulse"></div>
            <div className="w-24 h-24 rounded-3xl logo-container glass-card flex items-center justify-center border border-white/25 shadow-2xl relative">
              <span className="font-bold text-4xl text-white tracking-tighter shadow-md">H</span>
              <div className="absolute -right-1 -top-1 bg-secondary-fixed text-on-secondary-fixed p-1 rounded-full scale-75">
                <Nfc size={14} className="animate-bounce" />
              </div>
            </div>
            <h1 className="text-2xl font-bold mt-6 tracking-tight text-white mb-1">Helox Tap Rwanda</h1>
            <p className="text-xs font-semibold text-primary-fixed-dim/70 tracking-widest uppercase">Smart Mobility for All</p>
            <div className="mt-20 w-12 h-[3px] bg-white/10 rounded-full overflow-hidden">
              <div className="h-full bg-secondary-fixed w-1/2 animate-[shimmer-load_1.5s_infinite_linear]"></div>
            </div>
          </div>
        )}

        {/* 2. ONBOARDING SLIDES */}
        {screen === 'onboarding' && (
          <div className="absolute inset-0 bg-surface z-40 flex flex-col justify-between px-6 py-8">
            <div className="flex justify-between items-center">
              <span className="font-bold text-primary text-sm tracking-wider uppercase">Imihigo Pay</span>
              <button 
                onClick={() => setScreen('auth')} 
                className="text-on-surface-variant font-medium text-xs px-3 py-1.5 rounded-full bg-surface-container-low"
              >
                {t('btn_skip')}
              </button>
            </div>

            {/* Simulated Pages */}
            <div className="my-auto flex flex-col items-center">
              <div className="w-[240px] h-[240px] bg-surface-container-low rounded-[40px] flex items-center justify-center p-4 relative mb-12 shadow-sm">
                {onboardingIndex === 0 && (
                  <img 
                    alt="City Bus" 
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover rounded-[30px]" 
                    src="https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=500&auto=format&fit=crop&q=60" 
                  />
                )}
                {onboardingIndex === 1 && (
                  <div className="flex flex-col items-center gap-3 text-primary animate-pulse">
                    <Nfc size={70} className="stroke-[1.5]" />
                    <span className="text-[10px] font-bold tracking-widest uppercase bg-primary-fixed text-primary px-3 py-1 rounded-full">NFC Validator</span>
                  </div>
                )}
                {onboardingIndex === 2 && (
                  <div className="flex flex-col items-center gap-4">
                    <QrCode size={90} className="text-primary stroke-[1.2]" />
                    <span className="text-[10px] bg-[#EAFBF3] text-secondary font-bold px-3 py-1 rounded-full uppercase tracking-wider">Dynamic QR Ticket</span>
                  </div>
                )}
                {onboardingIndex === 3 && (
                  <img 
                    alt="Kigali Skyline" 
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover rounded-[30px]" 
                    src="https://images.unsplash.com/photo-1578894381163-e72c17f2d45f?w=500&auto=format&fit=crop&q=60" 
                  />
                )}
              </div>

              <div className="text-center px-4">
                <h2 className="text-2xl font-bold text-on-surface tracking-tight leading-snug mb-3">
                  {onboardingIndex === 0 ? t('ride_smarter_title') : 
                   onboardingIndex === 1 ? t('tap_pay_title') : 
                   onboardingIndex === 2 ? t('cashless_title') : 
                   t('secure_title')}
                </h2>
                <p className="text-on-surface-variant text-sm text-center">
                  {onboardingIndex === 0 ? t('ride_smarter_desc') : 
                   onboardingIndex === 1 ? t('tap_pay_desc') : 
                   onboardingIndex === 2 ? t('cashless_desc') : 
                   t('secure_desc')}
                </p>
              </div>
            </div>

            {/* Onboarding Bar Controllers */}
            <div className="space-y-6">
              <div className="flex justify-center items-center gap-1.5">
                {[0, 1, 2, 3].map(id => (
                  <div 
                    key={id} 
                    className={`h-1.5 rounded-full transition-all duration-300 ${id === onboardingIndex ? 'w-6 bg-primary' : 'w-1.5 bg-outline-variant/50'}`}
                  />
                ))}
              </div>

              <button 
                onClick={() => {
                  playBeep(700, 120);
                  if (onboardingIndex < 3) {
                    setOnboardingIndex(prev => prev + 1);
                  } else {
                    setScreen('auth');
                  }
                }} 
                className="w-full h-12 bg-primary hover:bg-primary-container text-white rounded-xl font-semibold flex items-center justify-center gap-1.5 text-sm transition-all active:scale-98"
              >
                <span>{onboardingIndex === 3 ? t('btn_get_started') : t('btn_next')}</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )}

        {/* 3. AUTHENTICATION SCREENS */}
        {screen === 'auth' && (
          <div className="absolute inset-0 bg-surface z-40 flex flex-col justify-between px-6 py-8">
            <div className="flex flex-col items-center gap-2 mt-4">
              <div className="w-12 h-12 bg-primary rounded-2xl flex items-center justify-center text-white">
                <Nfc size={24} />
              </div>
              <h2 className="font-bold text-2xl text-primary tracking-tight">{t('app_title')}</h2>
              <p className="text-xs text-on-surface-variant font-medium">{t('subtitle')}</p>
            </div>

            {/* Login / Register Chassis */}
            <div className="bg-white rounded-2xl p-6 border border-outline-variant/10 shadow-sm space-y-6">
              <div className="flex border-b border-outline-variant/20 pb-1.5">
                <button 
                  onClick={() => { setIsLoginTab(true); playBeep(650, 80); }} 
                  className={`flex-1 text-center font-bold pb-2 text-sm transition-all border-b-2 ${isLoginTab ? 'text-primary border-primary' : 'text-on-surface-variant border-transparent'}`}
                >
                  {t('login')}
                </button>
                <button 
                  onClick={() => { setIsLoginTab(false); playBeep(650, 80); }} 
                  className={`flex-1 text-center font-bold pb-2 text-sm transition-all border-b-2 ${!isLoginTab ? 'text-primary border-primary' : 'text-on-surface-variant border-transparent'}`}
                >
                  {t('register')}
                </button>
              </div>

              {isLoginTab ? (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-on-surface-variant block uppercase tracking-wider">{t('phone_number')}</label>
                    <div className="relative flex items-center">
                      <span className="absolute left-4 font-bold text-primary text-sm">+250</span>
                      <input 
                        type="tel" 
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                        placeholder="788 000 000"
                        className="w-full pl-16 pr-4 py-3 bg-surface-container-low border border-outline-variant/30 rounded-xl outline-none focus:ring-2 focus:ring-primary focus:border-transparent text-sm transition-all font-semibold"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between items-center text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">
                      <label>{t('password')}</label>
                      <a href="#" className="text-primary normal-case font-semibold hover:underline" onClick={(e) => e.preventDefault()}>{t('forgot_password')}</a>
                    </div>
                    <input 
                      type="password" 
                      required
                      defaultValue="securePassword123"
                      className="w-full px-4 py-3 bg-surface-container-low border border-outline-variant/30 rounded-xl text-sm font-semibold"
                    />
                  </div>

                  <div className="flex gap-2">
                    <button 
                      type="submit" 
                      className="flex-1 bg-primary hover:bg-primary-container text-white py-3.5 rounded-xl font-semibold shadow-md active:scale-95 transition-all text-sm"
                    >
                      {t('login')}
                    </button>
                    <button 
                      type="button"
                      onClick={() => {
                        playBeep(880, 150);
                        setPhone('788000000');
                        setScreen('main');
                      }}
                      className="w-12 h-12 border border-primary text-primary rounded-xl flex items-center justify-center active:scale-95 transition-all hover:bg-primary/5"
                      title="Quick biometric authorization bypass"
                    >
                      <span className="material-symbols-outlined text-2xl" style={{ fontVariationSettings: '"FILL" 1' }}>fingerprint</span>
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleRegister} className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-on-surface-variant block uppercase tracking-wider">{t('full_name')}</label>
                    <input 
                      type="text" 
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Jean Bosco"
                      className="w-full px-4 py-3 bg-surface-container-low border border-outline-variant/30 rounded-xl text-sm font-semibold"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-on-surface-variant block uppercase tracking-wider">{t('phone_number')}</label>
                    <div className="relative flex items-center">
                      <span className="absolute left-4 font-bold text-primary text-sm">+250</span>
                      <input 
                        type="tel" 
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                        placeholder="788 000 000"
                        className="w-full pl-16 pr-4 py-3 bg-surface-container-low border border-outline-variant/30 rounded-xl text-sm font-semibold"
                      />
                    </div>
                  </div>

                  <button 
                    type="submit" 
                    className="w-full bg-primary text-white py-3.5 rounded-xl font-semibold shadow-md hover:bg-primary-container active:scale-95 transition-all text-sm"
                  >
                    {t('create_account')}
                  </button>
                </form>
              )}

              <div className="relative flex items-center py-2 text-[10px] text-on-surface-variant font-bold justify-center uppercase tracking-widest gap-2">
                <div className="flex-1 border-t border-outline-variant/20"></div>
                {t('or_continue_with')}
                <div className="flex-1 border-t border-outline-variant/20"></div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button 
                  onClick={() => { setPhone('788111222'); setScreen('main'); playBeep(1000, 150); }}
                  className="flex items-center justify-center gap-1.5 py-2.5 border border-outline-variant/30 rounded-xl hover:bg-surface-container-high transition-colors text-xs active:scale-95 font-semibold"
                >
                  <span className="font-bold text-red-500">G</span>oogle
                </button>
                <button 
                  onClick={() => { setPhone('788333444'); setScreen('main'); playBeep(1000, 150); }}
                  className="flex items-center justify-center gap-1.5 py-2.5 border border-outline-variant/30 rounded-xl hover:bg-surface-container-high transition-colors text-xs active:scale-95 font-semibold"
                >
                  Apple
                </button>
              </div>
            </div>

            <div className="text-center font-sans">
              <div className="flex items-center justify-center gap-1 text-on-surface-variant">
                <span className="material-symbols-outlined !text-xs">lock</span>
                <span className="text-[9px] font-semibold uppercase tracking-wider">{t('sec_notice_gateway')}</span>
              </div>
            </div>
          </div>
        )}

        {/* 4. MAIN APP PREVIEW STACK */}
        {screen === 'main' && (
          <div className="animate-in fade-in duration-300">
            {/* TAB CONTENT: HOME */}
            {activeTab === 'home' && (
              <div className="px-5 py-4 space-y-5 animate-in fade-in duration-300">
                {/* User Header */}
                <div className="flex justify-between items-center bg-white/25 p-2.5 rounded-2xl border border-outline-variant/10 shadow-sm text-left">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full overflow-hidden border border-primary/20 bg-primary/10">
                      <img 
                        alt="User" 
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover" 
                        src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&auto=format&fit=crop&q=80" 
                      />
                    </div>
                    <div>
                      <p className="text-[10px] text-on-surface-variant font-semibold tracking-wider uppercase leading-none">{t('mwiriwe')}</p>
                      <h4 className="font-bold text-sm text-on-surface leading-tight">Jean Bosco</h4>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button 
                      onClick={() => setAiOpen(true)}
                      className="w-9 h-9 bg-primary/10 hover:bg-primary/15 text-primary rounded-full flex items-center justify-center relative transition-all"
                      title="AI Route Planner Assistant"
                    >
                      <Sparkles size={16} className="text-primary animate-pulse" />
                    </button>
                    <button className="w-9 h-9 hover:bg-surface-container-high rounded-full flex items-center justify-center text-on-surface-variant relative">
                      <Bell size={16} />
                      <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-error rounded-full ring-2 ring-surface"></span>
                    </button>
                  </div>
                </div>

                {/* Glassmorphic Balance Card */}
                <div className="bg-gradient-to-br from-primary to-primary-container rounded-3xl p-5 text-white shadow-lg overflow-hidden relative border border-white/10 text-left">
                  <div className="absolute top-0 right-0 p-4 opacity-5">
                    <Nfc size={120} />
                  </div>
                  <div className="flex justify-between items-start mb-4 relative z-10">
                    <div>
                      <span className="text-[10px] opacity-80 font-bold uppercase tracking-widest">{t('available_balance')}</span>
                      <h2 className="text-3xl font-black mt-1">RWF {balance.toLocaleString()}</h2>
                    </div>
                    <button 
                      onClick={() => { setActiveTab('wallet'); playBeep(800, 100); }} 
                      className="bg-white text-primary px-4 py-1.5 rounded-full text-xs font-bold shadow-md hover:bg-primary-fixed hover:text-primary transition-all active:scale-95"
                    >
                      {t('top_up')}
                    </button>
                  </div>

                  {/* Wallet Actions Panel */}
                  <div className="grid grid-cols-2 gap-3 relative z-10 pt-2">
                    <button 
                      onClick={() => { setActiveTab('tap'); playBeep(900, 150); }}
                      className="bg-white/10 hover:bg-white/20 transition-all rounded-2xl py-3 border border-white/10 flex flex-col items-center justify-center gap-1.5 active:scale-95 group"
                    >
                      <div className="w-10 h-10 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center shadow-inner bus-pulse">
                        <Nfc size={18} className="text-secondary stroke-[2.5]" />
                      </div>
                      <span className="text-xs font-bold text-white text-center leading-none">{t('nfc_tap_btn')}</span>
                    </button>

                    <button 
                      onClick={() => { 
                        generateQR(ROUTES[0]);
                        setActiveTab('tap'); 
                        playBeep(900, 150); 
                      }}
                      className="bg-white/10 hover:bg-white/20 transition-all rounded-2xl py-3 border border-white/10 flex flex-col items-center justify-center gap-1.5 active:scale-95"
                    >
                      <div className="w-10 h-10 rounded-full bg-primary-fixed text-primary flex items-center justify-center shadow-inner">
                        <QrCode size={18} className="text-primary" />
                      </div>
                      <span className="text-xs font-bold text-white text-center leading-none">{t('qr_ticket_btn')}</span>
                    </button>
                  </div>
                </div>

                {/* Quick actions grid icon */}
                <div className="grid grid-cols-4 gap-2">
                  <div className="flex flex-col items-center gap-1">
                    <button onClick={() => { setActiveTab('wallet'); playBeep(700, 80); }} className="w-12 h-12 bg-white rounded-2xl border border-outline-variant/15 flex items-center justify-center hover:bg-primary/5 shadow-sm">
                      <HistoryIcon size={18} className="text-primary" />
                    </button>
                    <span className="text-[10px] text-on-surface-variant font-bold uppercase tracking-wider">{t('history')}</span>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <button onClick={() => { setActiveTab('routes'); playBeep(700, 80); }} className="w-12 h-12 bg-white rounded-2xl border border-outline-variant/15 flex items-center justify-center hover:bg-primary/5 shadow-sm">
                      <MapIcon size={18} className="text-primary" />
                    </button>
                    <span className="text-[10px] text-on-surface-variant font-bold uppercase tracking-wider">{t('lines')}</span>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <button onClick={() => { setAiOpen(true); playBeep(700, 80); }} className="w-12 h-12 bg-white rounded-2xl border border-outline-variant/15 flex items-center justify-center hover:bg-primary/5 shadow-sm">
                      <Sparkles size={18} className="text-primary" />
                    </button>
                    <span className="text-[10px] text-on-surface-variant font-bold uppercase tracking-wider">AI Route</span>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <button onClick={() => { setActiveTab('more'); playBeep(700, 80); }} className="w-12 h-12 bg-white rounded-2xl border border-outline-variant/15 flex items-center justify-center hover:bg-primary/5 shadow-sm">
                      <SettingsIcon size={18} className="text-primary" />
                    </button>
                    <span className="text-[10px] text-on-surface-variant font-bold uppercase tracking-wider">{t('options')}</span>
                  </div>
                </div>

                {/* Nearby buses Horizontal Scroller */}
                <div className="text-left font-sans">
                  <div className="flex justify-between items-center mb-3">
                    <h3 className="font-bold text-sm text-on-surface tracking-tight uppercase tracking-wider text-[11px] text-on-surface-variant">{t('nearby_buses')}</h3>
                    <button onClick={() => { setActiveTab('routes'); playBeep(700, 80); }} className="text-primary font-bold text-xs hover:underline flex items-center gap-0.5">{t('view_map')} <ChevronRight size={12} /></button>
                  </div>

                  <div className="flex gap-3 overflow-x-auto hide-scrollbar pb-1.5">
                    {ROUTES.map(route => (
                      <button 
                        key={route.id}
                        onClick={() => {
                          generateQR(route);
                          setActiveTab('tap');
                          playBeep(950, 100);
                        }}
                        className="flex-none w-[170px] bg-white border border-outline-variant/15 rounded-2xl p-3 shadow-sm text-left relative overflow-hidden active:scale-95 hover:border-primary/30 transition-all group pointer-events-auto"
                        title="Draft QR Pass of line"
                      >
                        <div className="absolute top-0 left-0 w-full h-[3px] bg-primary scale-x-0 group-hover:scale-x-100 transition-transform origin-left"></div>
                        <div className="flex justify-between items-start mb-2">
                          <span className="bg-primary/10 text-primary px-2 py-0.5 rounded-lg font-bold text-[9px] uppercase tracking-wider">{route.line}</span>
                          <span className="text--secondary text-[10px] font-bold text-secondary flex items-center gap-0.5">
                            <Clock size={10} /> 4m
                          </span>
                        </div>
                        <h4 className="font-bold text-xs text-on-surface truncate leading-normal" title={route.name}>{route.name}</h4>
                        <div className="flex justify-between items-center mt-3 text-[10px] text-on-surface-variant font-semibold">
                          <span>Fare: RWF {route.fare}</span>
                          <span className="text-primary">Cap: {Math.round(route.capacityProgress * 100)}%</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Recent Trips Section */}
                <div className="text-left">
                  <div className="flex justify-between items-center mb-3">
                    <h3 className="font-bold text-sm text-on-surface tracking-tight uppercase tracking-wider text-[11px] text-on-surface-variant">{t('recent_trips')}</h3>
                    <button onClick={() => { setActiveTab('wallet'); playBeep(700, 80); }} className="text-primary font-bold text-xs hover:underline">{t('see_all')}</button>
                  </div>

                  <div className="space-y-2 max-h-[175px] overflow-y-auto custom-scrollbar">
                    {recentRides.length > 0 ? (
                      recentRides.slice(0, 5).map((rt, i) => {
                        const parts = rt.description.split(' — ');
                        const fromName = 'Downtown';
                        const toName = parts[1] || 'Kimironko';
                        return (
                          <div key={rt.id || i} className="flex items-center gap-3 p-2.5 bg-white rounded-2xl border border-outline-variant/10 shadow-inner">
                            <div className="w-9 h-9 bg-primary/10 rounded-xl flex items-center justify-center text-primary flex-shrink-0">
                              <Nfc size={16} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h4 className="font-bold text-xs text-on-surface flex items-center gap-1">
                                <span className="truncate">{fromName}</span>
                                <span className="text-outline-variant text-[10px]">&rarr;</span>
                                <span className="truncate">{toName}</span>
                              </h4>
                              <p className="text-[9px] text-on-surface-variant font-medium mt-0.5">
                                {new Date(rt.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="font-bold text-xs text-on-surface">- RWF {rt.amount}</p>
                              <span className="text-[8px] font-bold px-1.5 py-0.5 bg-[#D5F5E3] text-on-secondary-container rounded-full uppercase tracking-tighter">SUCCESS</span>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="text-center py-4 text-xs text-on-surface-variant font-bold uppercase tracking-wider border border-dashed border-outline-variant/30 rounded-2xl">
                        No settled trips logged. Tap NFC above!
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB CONTENT: WALLET & RECHARGE */}
            {activeTab === 'wallet' && (
              <div className="px-5 py-4 space-y-5 animate-in fade-in duration-300">
                {/* Wallet Hero display card (Mirror image of design #3) */}
                <div className="bg-gradient-to-br from-primary to-primary-container p-5 rounded-3xl text-white relative overflow-hidden shadow-lg border border-white/10 text-left">
                  <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-white/10 rounded-full blur-2xl"></div>
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-[10px] opacity-80 uppercase tracking-widest font-bold">{t('available_balance')}</p>
                      <h2 className="text-3xl font-black mt-1">RWF {balance.toLocaleString()}</h2>
                    </div>
                    <span className="material-symbols-outlined text-3xl font-bold bg-white/10 p-2.5 rounded-2xl animate-pulse">account_balance_wallet</span>
                  </div>

                  {/* Dynamic Spending Graph Simulation */}
                  <div className="mt-6">
                    <p className="text-[10px] opacity-75 mb-3 font-semibold uppercase tracking-wider">Spending Analytics (Last 7 Days)</p>
                    <div className="flex items-end justify-between h-14 gap-1.5 pt-2">
                      <div className="w-full bg-white/15 hover:bg-secondary-fixed rounded-t-sm h-[35%] transition-all cursor-pointer" title="Monday: RWF 4,100"></div>
                      <div className="w-full bg-white/15 hover:bg-secondary-fixed rounded-t-sm h-[60%] transition-all cursor-pointer" title="Tuesday: RWF 7,200"></div>
                      <div className="w-full bg-white/15 hover:bg-secondary-fixed rounded-t-sm h-[20%] transition-all cursor-pointer" title="Wednesday: RWF 2,400"></div>
                      <div className="w-full bg-white/15 hover:bg-secondary-fixed rounded-t-sm h-[85%] transition-all cursor-pointer" title="Thursday: RWF 10,200"></div>
                      <div className="w-full bg-white/15 hover:bg-secondary-fixed rounded-t-sm h-[40%] transition-all cursor-pointer" title="Friday: RWF 4,800"></div>
                      <div className="w-full bg-white/15 hover:bg-secondary-fixed rounded-t-sm h-[50%] transition-all cursor-pointer" title="Saturday: RWF 6,000"></div>
                      <div className="w-full bg-white/30 hover:bg-secondary-fixed rounded-t-sm h-[95%] transition-all cursor-pointer" title="Sunday: RWF 12,500"></div>
                    </div>
                  </div>
                </div>

                {/* Top-up Shortcuts list */}
                <div className="space-y-3 text-left">
                  <h3 className="font-bold text-xs text-on-surface-variant uppercase tracking-wider">{t('top_up_balance')}</h3>
                  <div className="grid grid-cols-3 gap-2 font-sans">
                    {/* MTN MoMo */}
                    <button 
                      onClick={() => {
                        setTopupMethod('MTN_MOMO');
                        setTopupModalOpen(true);
                        playBeep(800, 100);
                      }}
                      className="bg-white border border-outline-variant/15 p-3 rounded-2xl hover:border-primary/30 flex flex-col items-center justify-center shadow-sm active:scale-95 transition-all group cursor-pointer"
                    >
                      <div className="w-10 h-10 bg-[#FFD700] rounded-full flex items-center justify-center mb-1.5 shadow-sm font-black text-black text-[9px]">
                        MTN
                      </div>
                      <span className="text-[10px] font-bold text-on-surface truncate">MTN MoMo</span>
                    </button>

                    {/* Airtel MoMo */}
                    <button 
                      onClick={() => {
                        setTopupMethod('AIRTEL_MONEY');
                        setTopupModalOpen(true);
                        playBeep(800, 100);
                      }}
                      className="bg-white border border-outline-variant/15 p-3 rounded-2xl hover:border-primary/30 flex flex-col items-center justify-center shadow-sm active:scale-95 transition-all group cursor-pointer"
                    >
                      <div className="w-10 h-10 bg-error rounded-full flex items-center justify-center mb-1.5 shadow-sm font-black text-white text-[9px] uppercase">
                        Airtel
                      </div>
                      <span className="text-[10px] font-bold text-on-surface truncate">Airtel Money</span>
                    </button>

                    {/* Bank Link */}
                    <button 
                      onClick={() => {
                        setTopupMethod('BANK_CARD');
                        setTopupModalOpen(true);
                        playBeep(800, 100);
                      }}
                      className="bg-white border border-outline-variant/15 p-3 rounded-2xl hover:border-primary/30 flex flex-col items-center justify-center shadow-sm active:scale-95 transition-all group cursor-pointer"
                    >
                      <div className="w-10 h-10 bg-primary rounded-full flex items-center justify-center mb-1.5 shadow-sm text-white">
                        <CreditCard size={16} />
                      </div>
                      <span className="text-[10px] font-bold text-on-surface truncate">Bank Card</span>
                    </button>
                  </div>
                </div>

                {/* Ledger Log Transactions */}
                <div className="space-y-3 text-left">
                  <div className="flex justify-between items-center">
                    <h3 className="font-bold text-xs text-on-surface-variant uppercase tracking-wider">{t('recent_activity')}</h3>
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={downloadStatement}
                        className="text-on-surface-variant hover:text-primary transition-colors p-1 rounded-full hover:bg-surface-container-high focus:outline-none"
                        title="Download CSV Statement"
                      >
                        <Download size={14} />
                      </button>
                      <button 
                        onClick={onRefresh}
                        className="text-on-surface-variant hover:text-primary transition-colors p-1 rounded-full hover:bg-surface-container-high focus:outline-none flex items-center"
                        title="Refresh"
                      >
                        <span className="material-symbols-outlined text-lg">history</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 max-h-[220px] overflow-y-auto custom-scrollbar pr-1">
                    {transactions.map(tx => {
                      const isTopup = tx.type === TransactionType.TOP_UP;
                      return (
                        <div 
                          key={tx.id} 
                          className={`flex items-center justify-between p-3 bg-white rounded-2xl border-l-4 shadow-sm border ${isTopup ? 'border-l-secondary' : 'border-l-primary'} border-outline-variant/10`}
                        >
                          <div className="flex items-center gap-3">
                            <div className={`w-9 h-9 rounded-full flex items-center justify-center ${isTopup ? 'bg-[#E3FAF2] text-secondary' : 'bg-primary/10 text-primary'}`}>
                              {isTopup ? <Plus size={16} /> : <Nfc size={16} />}
                            </div>
                            <div>
                              <p className="font-bold text-xs text-on-surface">{tx.description}</p>
                              <p className="text-[9px] text-on-surface-variant font-medium mt-0.5 flex gap-1.5 items-center">
                                {new Date(tx.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                {tx.status === TransactionStatus.PENDING && (
                                  <span className="text-yellow-600 bg-yellow-50 px-1 rounded font-bold uppercase text-[7px] animate-pulse">Sync Pending</span>
                                )}
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className={`font-bold text-xs ${isTopup ? 'text-secondary' : 'text-on-surface'}`}>
                              {isTopup ? '+' : '-'} RWF {tx.amount.toLocaleString()}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB CONTENT: TAP VIEW & QR TICKET PRESENT */}
            {activeTab === 'tap' && (
              <div className="px-5 py-3 flex flex-col items-center space-y-4 animate-in fade-in duration-300 text-center">
                {/* Switch sub-tabs inside tap: NFC Tap Wave vs Dynamic QR Bus pass */}
                <div className="w-full flex bg-surface-container-low p-1 rounded-xl font-sans">
                  <button 
                    onClick={() => { setCurrentTicket(null); playBeep(700, 80); }}
                    className={`flex-1 py-1.5 font-bold text-xs rounded-lg transition-all ${!currentTicket ? 'bg-primary text-white shadow-sm' : 'text-on-surface-variant'}`}
                  >
                    NFC Contactless
                  </button>
                  <button 
                    onClick={() => { generateQR(ROUTES[0]); playBeep(700, 80); }}
                    className={`flex-1 py-1.5 font-bold text-xs rounded-lg transition-all ${currentTicket ? 'bg-primary text-white shadow-sm' : 'text-on-surface-variant'}`}
                  >
                    QR Ticket Bus Pass
                  </button>
                </div>

                {!currentTicket ? (
                  // SCREEN DESIGN #4: NFC ACTIVE TARGET
                  <div className="w-full flex flex-col items-center py-6 space-y-6">
                    <div className="relative w-48 h-48 flex items-center justify-center">
                      <div className="absolute w-[180px] h-[180px] border border-secondary-fixed/30 rounded-full bus-pulse"></div>
                      <div className="absolute w-[140px] h-[140px] border border-secondary-fixed/50 rounded-full bus-pulse" style={{ animationDelay: '0.6s' }}></div>
                      
                      <button 
                        onClick={() => handleTapSimulation(ROUTES[0], 'NFC')}
                        className="w-28 h-28 bg-[#191b23]/30 backdrop-blur-md hover:scale-105 active:scale-95 transition-all text-secondary-fixed-dim rounded-full flex flex-col items-center justify-center p-2 shadow-2xl relative overflow-hidden ring-4 ring-secondary-fixed/30 group cursor-pointer"
                        title="Click to simulate placing phone against structural validator device"
                      >
                        <div className="scan-line absolute w-full opacity-60"></div>
                        <Nfc size={48} className="text-secondary-fixed" />
                      </button>
                    </div>

                    <div>
                      <h3 className="font-bold text-lg text-on-surface leading-tight">{t('ready_to_tap')}</h3>
                      <p className="text-xs text-on-surface-variant mt-1">{t('hold_phone_near')}</p>
                    </div>

                    <div className="bg-white/45 backdrop-blur-sm border border-outline-variant/15 p-2 px-4 rounded-full flex items-center justify-center gap-1.5 pointer-events-none">
                      <span className="w-2 h-2 rounded-full bg-secondary-fixed shadow-[0_0_8px_#77fca3] animate-pulse"></span>
                      <span className="text-[10px] font-bold text-on-surface uppercase tracking-wider">{t('validator_connected')}</span>
                    </div>

                    {/* Quick Trip details at bottom */}
                    <div className="w-full bg-white rounded-2xl p-4 shadow-sm text-left border border-outline-variant/10 relative">
                      <h4 className="font-bold text-xs text-on-surface-variant uppercase tracking-widest">{t('current_trip')}</h4>
                      <div className="flex justify-between items-center mt-2">
                        <div>
                          <p className="font-bold text-sm text-primary leading-tight">Line 101 Bus (Downtown)</p>
                          <p className="text-[10px] text-on-surface-variant font-semibold">Dest: Kimironko Terminal</p>
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] text-on-surface-variant font-bold uppercase leading-tight">Fare</p>
                          <p className="text-lg font-black text-secondary leading-tight">RWF 450</p>
                        </div>
                      </div>
                      <div className="mt-4 pt-3 border-t border-outline-variant/10 flex justify-between items-center text-[9px] text-on-surface-variant font-bold">
                        <span>● {ROUTES[0].stops[0]}</span>
                        <span className="text-primary-container uppercase">Next: {ROUTES[0].stops[1]}</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  // SCREEN DESIGN #3: ACTIVE SIGNED QR TICKET BUS PASS
                  <div className="w-full flex flex-col items-center py-2 space-y-4 font-sans text-left">
                    <div className="w-full flex justify-between items-center bg-white/40 p-2 px-3 rounded-xl border border-outline-variant/10 text-left">
                      <div>
                        <span className="text-[9px] text-on-surface-variant font-bold block leading-none">{t('active_ticket')}</span>
                        <span className="font-bold text-primary text-sm">{t('bus_pass')}</span>
                      </div>
                      <div className="bg-primary/10 px-3 py-1 rounded-full flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-secondary animate-pulse"></span>
                        <span className="text-[10px] font-mono font-bold text-primary">00:{qrCountdown < 10 ? '0' + qrCountdown : qrCountdown}</span>
                      </div>
                    </div>

                    {/* QR Code Container styled with M3 rules */}
                    <div className="bg-white p-4 rounded-3xl border border-outline-variant/15 shadow-inner relative group flex flex-col items-center w-full">
                      {/* Barcode scanner mockup image placeholder or actual scan simulator code */}
                      <div className="p-2 bg-white rounded-2xl relative qr-scanner-active cursor-pointer" onClick={() => handleTapSimulation(ROUTES[0], 'QR')}>
                        <img 
                          alt="QR Code" 
                          referrerPolicy="no-referrer"
                          className="w-44 h-44 object-contain" 
                          src="https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=HeloxTapTicketJeanBosco" 
                        />
                      </div>
                      <div className="text-[9px] font-mono font-bold text-on-surface-variant opacity-60 mt-3 uppercase tracking-wider text-center">Tap QR to simulate Scanner scanning</div>
                    </div>

                    {/* Bento grids ticket descriptors */}
                    <div className="grid grid-cols-2 gap-2.5 w-full text-left">
                      <div className="bg-white/50 border border-outline-variant/10 p-2.5 rounded-xl">
                        <span className="text-[8px] text-on-surface-variant uppercase font-bold block">{t('passenger')}</span>
                        <span className="font-bold text-xs text-on-surface truncate block">Jean Bosco</span>
                      </div>
                      <div className="bg-white/50 border border-outline-variant/10 p-2.5 rounded-xl">
                        <span className="text-[8px] text-on-surface-variant uppercase font-bold block">{t('fare')}</span>
                        <span className="font-bold text-xs text-on-surface block">RWF {currentTicket.fare}</span>
                      </div>
                      <div className="col-span-2 bg-white/50 border border-outline-variant/10 p-2.5 rounded-xl">
                        <span className="text-[8px] text-on-surface-variant uppercase font-bold block">{t('route')}</span>
                        <span className="font-bold text-xs text-on-surface text-primary truncate block uppercase flex items-center gap-1">
                          Downtown &rarr; {currentTicket.routeName.split('—')[1]?.trim() || 'Kimironko'}
                        </span>
                      </div>
                    </div>

                    <p className="text-[9px] text-on-surface-variant font-medium leading-relaxed px-2 text-center w-full">
                      {t('security_notice')}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* TAB CONTENT: MAP & ARRIVALS (NEARBY) */}
            {activeTab === 'routes' && (
              <div className="px-5 py-4 space-y-4 animate-in fade-in duration-300">
                {/* Live arrivals Header */}
                <div className="flex justify-between items-center text-left">
                  <h3 className="font-bold text-xs text-on-surface-variant uppercase tracking-wider">Kigali Mobility live map</h3>
                  <div className="text-[10px] bg-secondary-container text-on-secondary-container px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                    <span className="w-1.5 h-1.5 bg-secondary rounded-full animate-ping"></span>
                    <span>Live GPS online</span>
                  </div>
                </div>

                {/* Highly stylized topological map visual of Kigali design from screenshots */}
                <div className="w-full h-[220px] bg-surface-container rounded-3xl overflow-hidden relative shadow-md border border-outline-variant/15">
                  <img 
                    alt="Map" 
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                    src="https://images.unsplash.com/photo-1524661135-423995f22d0b?w=500&auto=format&fit=crop&q=60"
                  />
                  {/* Glowing routes overlaid circles */}
                  <div className="absolute top-[30%] left-[30%] flex flex-col items-center">
                    <div className="bg-white/80 backdrop-blur-sm p-1 px-2 rounded-full border border-primary/20 text-[9px] font-bold text-primary flex gap-1 items-center shadow-md">
                      <span>101</span>
                      <span className="text-[8px] opacity-70">4 min</span>
                    </div>
                    <div className="w-3.5 h-3.5 bg-primary rounded-full border-2 border-white shadow-xl flex items-center justify-center">
                      <div className="w-1.5 h-1.5 bg-white rounded-full animate-ping"></div>
                    </div>
                  </div>

                  <div className="absolute bottom-[40%] right-[35%] flex flex-col items-center">
                    <div className="bg-white/80 backdrop-blur-sm p-1 px-2 rounded-full border border-primary/20 text-[9px] font-bold text-primary flex gap-1 items-center shadow-md">
                      <span>203</span>
                      <span className="text-[8px] opacity-70">7 min</span>
                    </div>
                    <div className="w-3.5 h-3.5 bg-primary rounded-full border-2 border-white shadow-xl flex items-center justify-center">
                      <div className="w-1.5 h-1.5 bg-white rounded-full"></div>
                    </div>
                  </div>

                  {/* Overlaid compass indicator controllers */}
                  <div className="absolute bottom-3 right-3 flex flex-col gap-1">
                    <button className="w-8 h-8 rounded-lg bg-white shadow-md border border-outline-variant/10 flex items-center justify-center text-primary font-bold text-sm cursor-pointer">+</button>
                    <button className="w-8 h-8 rounded-lg bg-white shadow-md border border-outline-variant/10 flex items-center justify-center text-primary font-bold text-sm cursor-pointer">-</button>
                  </div>
                </div>

                {/* List of live incoming arrivals (Matches design screen #2) */}
                <div className="space-y-2 text-left font-sans">
                  <h4 className="font-bold text-[10px] text-on-surface-variant uppercase tracking-widest">Live Approaching Arriving Buses</h4>
                  {BUS_ARRIVALS.map(arrival => (
                    <div key={arrival.routeId} className="bg-white p-3 rounded-2xl shadow-sm border border-outline-variant/10 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-primary/10 text-primary rounded-xl flex items-center justify-center font-black">
                          {arrival.line}
                        </div>
                        <div>
                          <p className="font-bold text-xs text-on-surface">{arrival.name}</p>
                          <span className="text-[9px] font-semibold text-secondary">{arrival.status}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-sm text-primary">{arrival.arrivalTimeMinutes} min</p>
                        <span className="text-[8px] text-on-surface-variant font-bold uppercase tracking-wider block leading-none mt-0.5">Est. Time</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB CONTENT: MORE (PROFILE, LANGUAGES, FAQs) */}
            {activeTab === 'more' && (
              <div className="px-5 py-4 space-y-4 animate-in fade-in duration-300">
                {/* Language Segmented Selector */}
                <div className="bg-white p-4 rounded-3xl border border-outline-variant/10 shadow-sm space-y-2 text-left">
                  <h4 className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Select Application Language</h4>
                  <div className="flex bg-surface-container-low p-1 rounded-xl">
                    <button 
                      onClick={() => { setLanguage(Language.EN); playBeep(600, 70); }}
                      className={`flex-1 py-1 text-xs font-bold rounded-lg transition-all ${language === Language.EN ? 'bg-primary text-white shadow-sm' : 'text-on-surface-variant'}`}
                    >
                      English
                    </button>
                    <button 
                      onClick={() => { setLanguage(Language.RW); playBeep(600, 70); }}
                      className={`flex-1 py-1 text-xs font-bold rounded-lg transition-all ${language === Language.RW ? 'bg-primary text-white shadow-sm' : 'text-on-surface-variant'}`}
                    >
                      Kinyarwanda
                    </button>
                    <button 
                      onClick={() => { setLanguage(Language.FR); playBeep(600, 70); }}
                      className={`flex-1 py-1 text-xs font-bold rounded-lg transition-all ${language === Language.FR ? 'bg-primary text-white shadow-sm' : 'text-on-surface-variant'}`}
                    >
                      Français
                    </button>
                  </div>
                </div>

                {/* FAQ accordions */}
                <div className="space-y-2 text-left font-sans">
                  <h4 className="text-xs font-bold text-on-surface-variant uppercase tracking-wider block pl-1">Helox System Information</h4>
                  <div className="space-y-1.5 max-h-[300px] overflow-y-auto custom-scrollbar pr-1">
                    {FAQS.map((faq, i) => (
                      <details key={i} className="group bg-white rounded-2xl border border-outline-variant/10 p-3 shadow-sm [&_summary::-webkit-details-marker]:hidden">
                        <summary className="flex justify-between items-center cursor-pointer focus:outline-none">
                          <h5 className="font-bold text-xs text-on-surface pr-4">{faq.q}</h5>
                          <span className="text-primary font-bold text-xs group-open:rotate-180 transition-transform">&darr;</span>
                        </summary>
                        <p className="text-[11px] text-on-surface-variant leading-relaxed mt-2.5 pt-2 border-t border-outline-variant/10">
                          {faq.a}
                        </p>
                      </details>
                    ))}
                  </div>
                </div>

                {/* Logout Button */}
                <button 
                  onClick={() => {
                    playBeep(450, 150);
                    setScreen('auth');
                  }}
                  className="w-full bg-error/10 hover:bg-error/20 text-error font-bold py-3 text-xs rounded-xl flex items-center justify-center gap-1 transition-all cursor-pointer"
                >
                  Disconnect Secure Device
                </button>
              </div>
            )}

            {/* Simulated Navigation Bar */}
            <nav className="absolute bottom-0 left-0 w-full bg-white/95 backdrop-blur-md border-t border-outline-variant/10 flex justify-around items-center h-[65px] px-2 pb-safe shadow-[0_-8px_20px_-4px_rgba(0,0,0,0.05)] rounded-t-3xl z-40">
              <button 
                onClick={() => { setActiveTab('home'); playBeep(600, 80); }}
                className={`flex flex-col items-center justify-center flex-1 py-1 rounded-xl transition-all cursor-pointer ${activeTab === 'home' ? 'text-primary scale-105' : 'text-on-surface-variant'}`}
              >
                <Smartphone size={16} className={`${activeTab === 'home' ? 'stroke-[2.5]' : ''}`} />
                <span className="text-[9px] font-bold mt-1 leading-none">{activeTab === 'home' ? 'Home' : 'Home'}</span>
              </button>

              <button 
                onClick={() => { setActiveTab('wallet'); playBeep(600, 80); }}
                className={`flex flex-col items-center justify-center flex-1 py-1 rounded-xl transition-all cursor-pointer ${activeTab === 'wallet' ? 'text-primary scale-105' : 'text-on-surface-variant'}`}
              >
                <div className={`p-1 px-3.5 rounded-lg flex flex-col items-center justify-center ${activeTab === 'wallet' ? 'bg-secondary-container/20 text-secondary' : ''}`}>
                  <CreditCard size={16} className={activeTab === 'wallet' ? 'text-secondary stroke-[2.5]' : ''} />
                  <span className={`text-[9px] font-bold mt-1 leading-none ${activeTab === 'wallet' ? 'text-secondary' : ''}`}>Wallet</span>
                </div>
              </button>

              <button 
                onClick={() => { setActiveTab('tap'); playBeep(600, 80); }}
                className={`flex-col items-center justify-center flex-1 py-1 rounded-xl transition-all flex -mt-6 cursor-pointer`}
              >
                <div className={`w-11 h-11 bg-primary text-white rounded-full flex items-center justify-center shadow-lg transition-transform ${activeTab === 'tap' ? 'scale-110 bg-secondary' : ''}`}>
                  <Nfc size={20} />
                </div>
                <span className="text-[9px] font-bold mt-1 leading-none text-primary">Tap</span>
              </button>

              <button 
                onClick={() => { setActiveTab('routes'); playBeep(600, 80); }}
                className={`flex flex-col items-center justify-center flex-1 py-1 rounded-xl transition-all cursor-pointer ${activeTab === 'routes' ? 'text-primary scale-105' : 'text-on-surface-variant'}`}
              >
                <MapIcon size={16} className={`${activeTab === 'routes' ? 'stroke-[2.5]' : ''}`} />
                <span className="text-[9px] font-bold mt-1 leading-none">Map</span>
              </button>

              <button 
                onClick={() => { setActiveTab('more'); playBeep(600, 80); }}
                className={`flex flex-col items-center justify-center flex-1 py-1 rounded-xl transition-all cursor-pointer ${activeTab === 'more' ? 'text-primary scale-105' : 'text-on-surface-variant'}`}
              >
                <SettingsIcon size={16} className={`${activeTab === 'more' ? 'stroke-[2.5]' : ''}`} />
                <span className="text-[9px] font-bold mt-1 leading-none">Settings</span>
              </button>
            </nav>
          </div>
        )}
      </div>

      {/* CHATBOT DRAWER OVERLAY IN SMARTPHONE */}
      {aiOpen && (
        <div className="absolute inset-0 bg-black/40 z-[100] flex flex-col justify-end animate-in fade-in duration-200">
          <div className="bg-white rounded-t-[40px] h-[550px] shadow-2xl flex flex-col border-t border-outline-variant/10 text-left">
            {/* Header */}
            <div className="px-6 py-4 border-b border-outline-variant/10 flex justify-between items-center bg-gradient-to-r from-primary to-primary-container text-white rounded-t-[40px]">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-white/10 rounded-xl">
                  <Sparkles size={18} className="text-secondary-fixed" />
                </div>
                <div>
                  <h3 className="font-bold text-sm">Helox Assistant</h3>
                  <p className="text-[9px] text-[#A2C7FF] font-semibold uppercase tracking-wider">Kigali Smart Route Planner</p>
                </div>
              </div>
              <button onClick={() => setAiOpen(false)} className="text-white hover:text-white/80 font-bold text-xs p-1">Close</button>
            </div>

            {/* Conversation Log */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3 custom-scrollbar text-xs bg-[#FAF9FF]">
              {aiLogs.map((log, index) => (
                <div key={index} className={`flex ${log.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] p-3 rounded-2xl ${log.sender === 'user' ? 'bg-primary text-white rounded-tr-none' : 'bg-white text-on-surface border border-outline-variant/15 rounded-tl-none shadow-sm'}`}>
                    <p className="leading-relaxed whitespace-pre-wrap">{log.text}</p>
                  </div>
                </div>
              ))}
              {aiLoading && (
                <div className="flex justify-start">
                  <div className="bg-white text-on-surface border border-outline-variant/15 p-3 rounded-2xl rounded-tl-none shadow-sm flex items-center gap-2">
                    <div className="flex gap-1">
                      <span className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0s' }}></span>
                      <span className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></span>
                      <span className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></span>
                    </div>
                    <span className="text-[10px] text-on-surface-variant font-bold uppercase tracking-wider animate-pulse font-sans">Calculating optimal lines...</span>
                  </div>
                </div>
              )}
            </div>

            {/* Form Input */}
            <div className="p-4 border-t border-outline-variant/10 bg-white">
              <div className="flex gap-2">
                <input 
                  type="text" 
                  value={aiMessage}
                  onChange={(e) => setAiMessage(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') askAIAssistant(); }}
                  placeholder="Tell me route for Kimironko..."
                  className="flex-grow bg-surface-container-low border border-outline-variant/30 rounded-xl px-4 py-3 outline-none text-xs text-on-surface"
                />
                <button 
                  onClick={askAIAssistant}
                  className="w-12 h-12 bg-primary hover:bg-primary-container text-white rounded-xl flex items-center justify-center transition-all active:scale-95 cursor-pointer animate-none"
                >
                  <Send size={16} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TOP-UP RECHARGE DRAWER MODAL */}
      {topupModalOpen && (
        <div className="absolute inset-0 bg-black/40 z-[120] flex flex-col justify-end animate-in fade-in duration-200">
          <div className="bg-white rounded-t-[40px] p-6 space-y-6 text-left border-t border-outline-variant/10">
            <div className="flex justify-between items-center border-b border-outline-variant/10 pb-3">
              <h3 className="font-bold text-sm text-on-surface flex items-center gap-2 leading-none">
                <span className="material-symbols-outlined text-primary text-xl font-bold">payments</span>
                Cashless Mobile Recharge
              </h3>
              <button onClick={() => setTopupModalOpen(false)} className="text-on-surface-variant font-bold text-xs p-1">Close</button>
            </div>

            {topupStatus === 'idle' ? (
              <div className="space-y-4 text-xs">
                {/* Method selector */}
                <div className="space-y-2">
                  <label className="text-[10px] uppercase tracking-wider font-bold text-on-surface-variant block leading-none">Payment Aggregator SIM</label>
                  <div className="grid grid-cols-3 gap-2 font-sans">
                    <button 
                      onClick={() => setTopupMethod('MTN_MOMO')}
                      className={`p-3 rounded-xl border text-center transition-all cursor-pointer ${topupMethod === 'MTN_MOMO' ? 'border-primary bg-primary/5 font-extrabold text-primary' : 'border-outline-variant/30 text-on-surface-variant'}`}
                    >
                      MTN MoMo
                    </button>
                    <button 
                      onClick={() => setTopupMethod('AIRTEL_MONEY')}
                      className={`p-3 rounded-xl border text-center transition-all cursor-pointer ${topupMethod === 'AIRTEL_MONEY' ? 'border-primary bg-primary/5 font-extrabold text-primary' : 'border-outline-variant/30 text-on-surface-variant'}`}
                    >
                      Airtel Money
                    </button>
                    <button 
                      onClick={() => setTopupMethod('BANK_CARD')}
                      className={`p-3 rounded-xl border text-center transition-all cursor-pointer ${topupMethod === 'BANK_CARD' ? 'border-primary bg-primary/5 font-extrabold text-primary' : 'border-outline-variant/30 text-on-surface-variant'}`}
                    >
                      Bank Card
                    </button>
                  </div>
                </div>

                {/* Amount selection buttons */}
                <div className="space-y-2">
                  <label className="text-[10px] uppercase tracking-wider font-bold text-on-surface-variant block leading-none">Specify Recharge Amount (RWF)</label>
                  <input 
                    type="number" 
                    value={topupAmount}
                    onChange={(e) => setTopupAmount(e.target.value)}
                    className="w-full bg-surface-container-low border border-outline-variant/30 rounded-xl px-4 py-3 outline-none font-bold text-sm text-on-surface font-sans"
                  />
                  <div className="grid grid-cols-4 gap-1.5 pt-1">
                    {['450', '1000', '2500', '5000'].map(v => (
                      <button 
                        key={v} 
                        onClick={() => setTopupAmount(v)}
                        className={`py-1.5 rounded-lg border text-center text-[10px] font-bold cursor-pointer ${topupAmount === v ? 'bg-primary text-white border-transparent' : 'bg-surface-container-low text-on-surface-variant'}`}
                      >
                        RWF {v}
                      </button>
                    ))}
                  </div>
                </div>

                <button 
                  onClick={triggerTopup}
                  className="w-full bg-primary hover:bg-primary-container text-white py-3.5 rounded-2xl font-bold flex items-center justify-center gap-1.5 hover:shadow-lg hover:shadow-primary/10 transition-all active:scale-95 text-xs cursor-pointer"
                >
                  Authorize Push Notification PIN Prompt
                </button>
              </div>
            ) : topupStatus === 'pushended' ? (
              <div className="py-8 flex flex-col items-center justify-center text-center space-y-4">
                {/* Visual loading prompt */}
                <div className="relative w-16 h-16 flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full border-4 border-primary/20 border-t-primary animate-spin"></div>
                  <Smartphone size={24} className="text-primary animate-pulse" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-on-surface leading-tight">Simulating Push OTP Prompt</h4>
                  <p className="text-[10px] text-on-surface-variant mt-1.5 px-4 leading-relaxed">
                    A secure credit gateway has pushed a direct balance top-up prompt to SIM terminal. Enter your private secure PIN on your device now to authorize.
                  </p>
                </div>
              </div>
            ) : (
              <div className="py-8 flex flex-col items-center justify-center text-center space-y-4">
                <div className="w-16 h-16 bg-secondary/15 rounded-full flex items-center justify-center text-secondary animate-bounce">
                  <CheckCircle size={36} className="text-secondary" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-secondary leading-tight">MoMo Settlement Settled</h4>
                  <p className="text-[10px] text-on-surface-variant mt-1.5 leading-relaxed">
                    Webhook callback securely received! +RWF {Number(topupAmount).toLocaleString()} approved and instantly added to your wallet successfully!
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
