/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { WalletTransaction, ValidatorLog, AuditLog, SystemStats, AppNotification } from './types';
import PhoneSimulator from './components/PhoneSimulator';
import ValidatorTerminal from './components/ValidatorTerminal';
import AdminPanel from './components/AdminPanel';
import { 
  Building2, 
  Smartphone, 
  Cpu, 
  Lock, 
  RefreshCw, 
  Globe,
  BellRing
} from 'lucide-react';

export default function App() {
  // Shared global synchronized states loaded from full-stack REST API
  const [balance, setBalance] = useState<number>(12500);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [logs, setLogs] = useState<{ validatorLogs: ValidatorLog[]; auditLogs: AuditLog[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeWorkspaceMode, setActiveWorkspaceMode] = useState<'all' | 'phone' | 'admin'>('all');

  // Trigger sound alarm on new successful tap
  const playApprovalChime = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc1 = audioCtx.createOscillator();
      const osc2 = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      
      osc1.frequency.value = 880;
      osc2.frequency.value = 1100;
      gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.005, audioCtx.currentTime + 0.3);
      
      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(audioCtx.destination);
      
      osc1.start();
      osc2.start();
      
      osc1.stop(audioCtx.currentTime + 0.3);
      osc2.stop(audioCtx.currentTime + 0.3);
    } catch (e) {
      console.log('Chime overlap blocked.');
    }
  };

  // Synchronized loading functions
  const loadData = async () => {
    try {
      // 1. Load wallet balance and transaction ledger
      const walletRes = await fetch('/api/wallet');
      if (walletRes.ok) {
        const walletData = await walletRes.json();
        setBalance(walletData.balance);
        setTransactions(walletData.transactions);
      }

      // 2. Load admin telemetry logs
      const logsRes = await fetch('/api/system/logs');
      if (logsRes.ok) {
        const logsData = await logsRes.json();
        setLogs({
          validatorLogs: logsData.validatorLogs,
          auditLogs: logsData.auditLogs
        });
        setNotifications(logsData.notifications);
      }

      // 3. Load global operator metrics
      const statsRes = await fetch('/api/system/stats');
      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setStats(statsData);
      }
    } catch (err) {
      console.error('Failed to communicate with Node back-end APIs:', err);
    } finally {
      setLoading(false);
    }
  };

  // Poll state every 4 seconds to simulate automatic multi-system heartbeats
  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 4000);
    return () => clearInterval(interval);
  }, []);

  // Sync callbacks when tap/scan triggers successfully in validator terminal or emulator
  const handleTapDeduction = (fare: number, line: string, routeName: string, mode: 'NFC' | 'QR', offline: boolean) => {
    if (fare > 0) {
      playApprovalChime();
    }
    loadData();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-inverse-surface text-white flex flex-col items-center justify-center space-y-4">
        <div className="w-12 h-12 border-4 border-secondary-fixed/20 border-t-secondary-fixed rounded-full animate-spin"></div>
        <p className="text-sm font-bold tracking-widest uppercase text-secondary-fixed animate-pulse">Initializing Helox Settle Gateway...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#191b23] text-white flex flex-col relative overflow-x-hidden font-sans">
      {/* Decorative vector grid overlays representing smart Kigali coordinates */}
      <div className="absolute inset-0 opacity-[0.03] pointer-events-none bg-[radial-gradient(circle_at_2px_2px,rgba(255,255,255,0.4)_1px,transparent_0)] bg-[size:24px_24px]"></div>
      
      {/* Upper Main Hub Navigation */}
      <header className="sticky top-0 bg-[#191b23]/80 backdrop-blur-md border-b border-white/10 z-50 px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-primary/20 rounded-xl flex items-center justify-center text-secondary-fixed border border-secondary-fixed/25">
            <Cpu size={20} className="animate-[spin_4s_linear_infinite]" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-1.5 leading-none">
              Helox Tap Rwanda
              <span className="text-[9px] bg-secondary-fixed text-on-secondary-fixed font-bold px-2 py-0.5 rounded-full uppercase tracking-tighter">Enterprise V2</span>
            </h1>
            <p className="text-[10px] text-outline-variant font-medium mt-1">Smart Mobility & Contactless Payment Settle Gateway Ecosystem</p>
          </div>
        </div>

        {/* View controllers */}
        <div className="flex items-center gap-2">
          <div className="hidden lg:flex bg-black/30 p-1 rounded-xl border border-white/5 text-xs font-bold mr-2">
            <button 
              onClick={() => setActiveWorkspaceMode('all')}
              className={`px-3 py-1.5 rounded-lg transition-all ${activeWorkspaceMode === 'all' ? 'bg-[#2e3038] text-white' : 'text-outline-variant'}`}
            >
              Unified Settle Grid
            </button>
            <button 
              onClick={() => setActiveWorkspaceMode('phone')}
              className={`px-3 py-1.5 rounded-lg transition-all ${activeWorkspaceMode === 'phone' ? 'bg-[#2e3038] text-white' : 'text-outline-variant'}`}
            >
              Smartphone Screen Only
            </button>
            <button 
              onClick={() => setActiveWorkspaceMode('admin')}
              className={`px-3 py-1.5 rounded-lg transition-all ${activeWorkspaceMode === 'admin' ? 'bg-[#2e3038] text-white' : 'text-outline-variant'}`}
            >
              Admin Operations Only
            </button>
          </div>

          <button 
            onClick={loadData}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#2e3038] hover:bg-surface-variant/20 border border-white/10 text-xs font-bold transition-all active:scale-95"
          >
            <RefreshCw size={12} />
            <span>Refreshed Logs</span>
          </button>
        </div>
      </header>

      {/* Main Interactive Settlement Arena */}
      <main className="flex-1 max-w-[1340px] mx-auto w-full p-6 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center justify-center">
          
          {/* LEFT CHASSIS: THE HIGH FIDELITY SMARTPHONE EMULATOR */}
          {(activeWorkspaceMode === 'all' || activeWorkspaceMode === 'phone') && (
            <div className={`col-span-1 lg:col-span-4 flex flex-col items-center justify-center ${activeWorkspaceMode === 'phone' ? 'lg:col-span-12' : ''}`}>
              <div className="relative">
                {/* Visual Label Indicator tag */}
                <div className="absolute -left-12 top-24 bg-primary text-white border border-white/10 rounded-l-xl py-4 px-2 select-none writing-mode-vertical text-[10px] uppercase tracking-widest font-extrabold shadow-lg hidden md:block" style={{ writingMode: 'vertical-rl' }}>
                  Flutter Passenger App Simulator
                </div>
                
                <PhoneSimulator 
                  balance={balance}
                  transactions={transactions}
                  notifications={notifications}
                  onRefresh={loadData}
                  onTapSuccess={handleTapDeduction}
                />
              </div>
            </div>
          )}

          {/* RIGHT CHASSIS: HARDWARE BUS VALIDATOR TERMINAL & OPERATOR DESK */}
          {(activeWorkspaceMode === 'all' || activeWorkspaceMode === 'admin') && (
            <div className={`col-span-1 lg:col-span-8 flex flex-col gap-6 h-full justify-around ${activeWorkspaceMode === 'admin' ? 'lg:col-span-12' : ''}`}>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
                
                {/* Sub Panel 1: Hardware Bus Validator (Bus Terminal simulator inside browser) */}
                <div className="col-span-1 md:col-span-5 h-full flex flex-col">
                  <div className="mb-2 flex items-center justify-between text-xs text-outline-variant font-bold uppercase tracking-wider pl-1">
                    <span>1. Interactive Transit Validator</span>
                    <span className="flex items-center gap-1"><Cpu size={10} /> BUS GATEWAY</span>
                  </div>
                  <ValidatorTerminal 
                    onTap={handleTapDeduction}
                    isSimulatorOffline={false}
                  />
                </div>

                {/* Sub Panel 2: Settle Logs / Audit trails */}
                <div className="col-span-1 md:col-span-7 h-full flex flex-col">
                  <div className="mb-2 flex items-center justify-between text-xs text-outline-variant font-bold uppercase tracking-wider pl-1">
                    <span>2. Central Settle Ops Console</span>
                    <span className="flex items-center gap-1"><Building2 size={10} /> LEDGER CONSOLE</span>
                  </div>
                  <AdminPanel 
                    stats={stats}
                    logs={logs}
                    onRefresh={loadData}
                  />
                </div>
              </div>

              {/* Explanatory operational dashboard banner */}
              <div className="bg-[#2e3038]/50 rounded-2xl p-4 border border-white/5 text-xs text-outline-variant leading-relaxed">
                <h4 className="font-extrabold text-[#77fca3] uppercase tracking-wider flex items-center gap-1.5 mb-1.5">
                  <Lock size={12} />
                  Enterprise Checkout Simulation Playground
                </h4>
                <p>
                  To verify the full-stack cashless sync loops, use the **1. Interactive Transit Validator** to trigger contactless bus fare deductions. Once a NFC Tap or QR Scan is validated, RWF is settled in the database immediately, refreshing both the **Flutter App balance** and the **2. Administrator revenue logs**. You can also slide the **"Offline" parameters toggles** at the top of either device to capture offline queue retries in Action!
                </p>
              </div>

              {/* System alerts logs bento */}
              {notifications.some(n => !n.read) && (
                <div className="bg-secondary/10 border border-secondary-fixed/20 p-3 rounded-2xl flex justify-between items-center gap-3">
                  <div className="flex items-center gap-2">
                    <BellRing size={16} className="text-secondary-fixed-dim animate-bounce" />
                    <div>
                      <p className="text-xs font-bold text-white">Central Push: {notifications[0].title}</p>
                      <p className="text-[10px] text-outline-variant">{notifications[0].message}</p>
                    </div>
                  </div>
                  <button 
                    onClick={async () => {
                      await fetch('/api/notifications/read', { method: 'POST' });
                      loadData();
                    }}
                    className="bg-secondary/20 hover:bg-secondary/35 text-secondary-fixed px-3 py-1 rounded-xl text-[10px] font-bold uppercase"
                  >
                    Dismiss Notification
                  </button>
                </div>
              )}
            </div>
          )}

        </div>
      </main>

      {/* Corporate bottom credit bar */}
      <footer className="bg-black/35 py-4 px-6 text-center text-[10px] text-outline-variant font-bold uppercase tracking-wider relative z-20 border-t border-white/5 flex flex-col md:flex-row justify-between items-center gap-2">
        <div className="flex items-center gap-1.5">
          <Globe size={11} className="text-[#0052cc]" />
          <span>Made in Kigali, Rwanda</span>
        </div>
        <div>
          Secured by RSA keys + AES-256 National Payment Gateway Architecture
        </div>
        <div>
          Status: <span className="text-[#77fca3]">● Settle servers Online</span>
        </div>
      </footer>
    </div>
  );
}
