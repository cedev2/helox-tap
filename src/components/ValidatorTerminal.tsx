/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { BusRoute } from '../types';
import { ROUTES } from '../data';
import { 
  Nfc, 
  QrCode, 
  Smartphone, 
  Wifi, 
  WifiOff, 
  Settings, 
  CheckCircle2, 
  XCircle, 
  RotateCcw 
} from 'lucide-react';

interface ValidatorTerminalProps {
  onTap: (fare: number, line: string, routeName: string, mode: 'NFC' | 'QR', offline: boolean) => void;
  isSimulatorOffline: boolean;
}

export default function ValidatorTerminal({
  onTap,
  isSimulatorOffline: initiallyOffline
}: ValidatorTerminalProps) {
  // Validator configuration
  const [selectedRoute, setSelectedRoute] = useState<BusRoute>(ROUTES[0]);
  const [validatorId, setValidatorId] = useState('VAL-BUS-7392');
  const [isOffline, setIsOffline] = useState(false);
  const [offlineQueue, setOfflineQueue] = useState<{ id: string; line: string; routeName: string; fare: number; mode: 'NFC' | 'QR' }[]>([]);
  
  // Validation status screen feedback
  const [status, setStatus] = useState<'IDLE' | 'APPROVED' | 'REJECTED' | 'SYNCING'>('IDLE');
  const [errorMessage, setErrorMessage] = useState('');
  
  // Synced status from parent props
  useEffect(() => {
    setIsOffline(initiallyOffline);
  }, [initiallyOffline]);

  // Audio oscillator feedback
  const playBeep = (freq = 800, duration = 150) => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration/1000);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration/1000);
    } catch (e) {
      console.log('Audio overlap ignored.');
    }
  };

  // NFC tap validator simulation
  const handleTapValidation = async (mode: 'NFC' | 'QR') => {
    if (status !== 'IDLE') return;

    if (isOffline) {
      // Offline simulation
      playBeep(650, 100);
      setStatus('APPROVED');
      
      const offlineItem = {
        id: `offline-val-${Date.now()}`,
        line: selectedRoute.id,
        routeName: selectedRoute.name,
        fare: selectedRoute.fare,
        mode
      };
      
      setOfflineQueue(prev => [...prev, offlineItem]);
      onTap(selectedRoute.fare, selectedRoute.id, selectedRoute.name, mode, true);
      
      setTimeout(() => {
        setStatus('IDLE');
      }, 2000);
      return;
    }

    // Live backend validation
    try {
      const res = await fetch('/api/validator/tap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          validatorId,
          mode,
          fare: selectedRoute.fare,
          line: selectedRoute.id,
          routeName: selectedRoute.name,
          offline: false
        })
      });

      if (res.ok) {
        // Double happy audio blink
        playBeep(920, 120);
        setTimeout(() => playBeep(1200, 120), 100);
        setStatus('APPROVED');
        onTap(selectedRoute.fare, selectedRoute.id, selectedRoute.name, mode, false);
      } else {
        const errorData = await res.json();
        playBeep(220, 400); 
        setStatus('REJECTED');
        setErrorMessage(errorData.error === 'INSUFFICIENT_FUNDS' ? 'RWF BALANCE LOW' : 'INVALID TRANSACTION');
      }
    } catch (err) {
      playBeep(220, 400);
      setStatus('REJECTED');
      setErrorMessage('SERVER NETWORK ERR');
    }

    setTimeout(() => {
      setStatus('IDLE');
      setErrorMessage('');
    }, 2000);
  };

  // Sync validator offline collection to server
  const handleValidatorSync = async () => {
    if (offlineQueue.length === 0) return;
    setStatus('SYNCING');
    playBeep(1000, 100);

    for (const item of offlineQueue) {
      try {
        await fetch('/api/validator/tap', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            validatorId,
            mode: item.mode,
            fare: item.fare,
            line: item.line,
            routeName: item.routeName,
            offline: false // Settling in database now!
          })
        });
      } catch (e) {
        console.error('Validator offline sync fails for item', item.id, e);
      }
    }

    setOfflineQueue([]);
    setStatus('IDLE');
    onTap(0, '', '', 'NFC', false); // simple prompt parent refresh
  };

  return (
    <div className="bg-[#2e3038] text-white p-5 rounded-3xl border border-white/10 shadow-lg relative flex flex-col justify-between h-full min-h-[300px]">
      {/* Hexagonal grid visual elements */}
      <div className="absolute inset-0 opacity-5 pointer-events-none bg-[radial-gradient(circle_at_2px_2px,rgba(255,255,255,0.4)_1px,transparent_0)] bg-[size:16px_16px]"></div>

      {/* Title block */}
      <div className="flex justify-between items-center bg-black/20 p-2.5 rounded-xl border border-white/5 relative z-10">
        <div>
          <h4 className="text-[10px] font-bold text-secondary-fixed tracking-widest uppercase">Kigali Bus Validator</h4>
          <span className="text-[11px] font-mono opacity-80">{validatorId} ● Active</span>
        </div>
        <button 
          onClick={() => {
            setIsOffline(!isOffline);
            playBeep(isOffline ? 1100 : 700, 100);
          }}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold transition-all ${isOffline ? 'bg-error text-white' : 'bg-secondary-container/20 text-secondary-fixed'}`}
        >
          {isOffline ? <WifiOff size={11} /> : <Wifi size={11} />}
          {isOffline ? 'Validator Offline' : 'Validator Online'}
        </button>
      </div>

      {/* Screen Display of physical machine (Mirroring a hardware kiosk) */}
      <div className="my-4 py-8 rounded-2xl flex flex-col items-center justify-center relative overflow-hidden transition-all duration-300 min-h-[160px] relative z-10 border border-white/5 shadow-inner bg-black/40">
        {status === 'IDLE' && (
          <div className="flex flex-col items-center justify-center text-center space-y-3">
            <div className="w-12 h-12 bg-white/5 rounded-full flex items-center justify-center text-primary-fixed-dim border border-white/20 bus-pulse">
              <Nfc size={24} />
            </div>
            <div>
              <p className="text-secondary-fixed font-bold text-xs uppercase tracking-widest">TAP PHONE / SCAN QR</p>
              <p className="text-white font-bold text-sm tracking-tight mt-1 truncate max-w-[200px]">{selectedRoute.line} : {selectedRoute.name}</p>
              <p className="text-[11px] text-outline-variant font-medium mt-1">Expected Fare: RWF {selectedRoute.fare}</p>
            </div>
          </div>
        )}

        {status === 'APPROVED' && (
          <div className="absolute inset-0 bg-[#006d38] flex flex-col items-center justify-center text-center p-4 animate-in zoom-in-95 duration-200">
            <CheckCircle2 size={54} className="text-white stroke-[2.5]" />
            <h3 className="font-extrabold text-xl tracking-tight text-white mt-2">APPROVED</h3>
            <p className="text-xs text-white/80 font-bold mt-1 uppercase">Fare RWF {selectedRoute.fare} Deducted</p>
            {isOffline && (
              <span className="text-[9px] bg-white/10 text-white font-mono px-2 py-0.5 rounded mt-2.5">OFFLINE QUEUED</span>
            )}
          </div>
        )}

        {status === 'REJECTED' && (
          <div className="absolute inset-0 bg-error flex flex-col items-center justify-center text-center p-4 animate-in zoom-in-95 duration-200">
            <XCircle size={54} className="text-white stroke-[2.5]" />
            <h3 className="font-extrabold text-xl tracking-tight text-white mt-2">TRANSACTION REJECTED</h3>
            <p className="text-xs text-white/80 font-bold mt-1 uppercase">{errorMessage}</p>
          </div>
        )}

        {status === 'SYNCING' && (
          <div className="absolute inset-0 bg-primary flex flex-col items-center justify-center text-center p-4">
            <div className="w-10 h-10 border-4 border-white/30 border-t-white rounded-full animate-spin"></div>
            <h3 className="font-extrabold text-sm tracking-tight text-white mt-3 uppercase tracking-widest">Settling Offlines</h3>
            <p className="text-[10px] text-white/70 font-semibold mt-1">Uploading backlog buffer to postgres logs...</p>
          </div>
        )}
      </div>

      {/* Operator controls panels */}
      <div className="space-y-3 relative z-10 border-t border-white/5 pt-3">
        {/* Selector active line */}
        <div className="flex gap-2 items-center text-xs">
          <Settings size={14} className="text-outline-variant" />
          <label className="text-[10px] text-outline-variant font-bold uppercase tracking-wider">Configure Hardware Validator Line</label>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <select 
            value={selectedRoute.id} 
            onChange={(e) => {
              const r = ROUTES.find(x => x.id === e.target.value);
              if (r) {
                setSelectedRoute(r);
                playBeep(500, 80);
              }
            }}
            className="col-span-2 bg-[#191b23] border border-white/10 rounded-xl p-2.5 outline-none font-bold text-xs"
          >
            {ROUTES.map(r => (
              <option key={r.id} value={r.id}>{r.line} - RWF {r.fare} ({r.name})</option>
            ))}
          </select>
        </div>

        {/* Action simulators */}
        <div className="grid grid-cols-2 gap-2 text-xs">
          <button 
            disabled={status !== 'IDLE'}
            onClick={() => handleTapValidation('NFC')}
            className="bg-primary hover:bg-primary/95 text-white font-bold p-3 rounded-xl flex items-center justify-center gap-1.5 transition-all active:scale-95 disabled:opacity-40"
          >
            <Smartphone size={14} />
            Simulate NFC Tap
          </button>
          <button 
            disabled={status !== 'IDLE'}
            onClick={() => handleTapValidation('QR')}
            className="bg-primary hover:bg-primary/95 text-white font-bold p-3 rounded-xl flex items-center justify-center gap-1.5 transition-all active:scale-95 disabled:opacity-40"
          >
            <QrCode size={14} />
            Simulate QR Scan
          </button>
        </div>

        {/* Offline cache logger & Synchronizer sync */}
        {offlineQueue.length > 0 && (
          <div className="bg-[#ba1a1a]/15 border border-[#ba1a1a]/30 p-2 rounded-xl flex justify-between items-center text-xs">
            <div className="flex flex-col">
              <span className="text-[10px] font-bold text-error">Queue: {offlineQueue.length} Pending Actions</span>
              <span className="text-[8px] opacity-70">Awaiting central connection to postgres</span>
            </div>
            <button 
              disabled={isOffline || status !== 'IDLE'}
              onClick={handleValidatorSync}
              className="bg-secondary text-white hover:bg-secondary/95 px-3 py-1.5 font-bold rounded-lg flex items-center gap-1 text-[10px] uppercase tracking-wider disabled:opacity-40 select-none"
            >
              <RotateCcw size={10} />
              Sync Now
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
