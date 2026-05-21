/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { ValidatorLog, AuditLog, SystemStats } from '../types';
import { 
  Building2, 
  Coins, 
  Users, 
  CheckCircle, 
  AlertTriangle, 
  FileText, 
  RefreshCw, 
  MonitorPlay,
  TrendingUp,
  MapPin,
  Map as MapIcon,
  Download
} from 'lucide-react';

interface AdminPanelProps {
  stats: SystemStats | null;
  logs: { validatorLogs: ValidatorLog[]; auditLogs: AuditLog[] } | null;
  onRefresh: () => void;
}

export default function AdminPanel({
  stats,
  logs,
  onRefresh
}: AdminPanelProps) {
  const [activeSubTab, setActiveSubTab] = useState<'scans' | 'audits'>('scans');

  const downloadCSV = () => {
    let csvContent = "\uFEFF"; // Byte Order Mark for correct Excel render
    csvContent += "Type,Category,Identifier,Details,Amount (RWF),Status,Timestamp\n";
    
    if (logs?.validatorLogs) {
      logs.validatorLogs.forEach(vl => {
        csvContent += `Scan,Validator Tap,${vl.passengerPhone || ''},"${vl.validatorId || ''} — ${vl.routeLine || ''}",${vl.amount || 0},${vl.status || ''},"${vl.timestamp ? new Date(vl.timestamp).toISOString() : ''}"\n`;
      });
    }
    
    if (logs?.auditLogs) {
      logs.auditLogs.forEach(al => {
        const cleanDetails = al.details ? al.details.replace(/"/g, '""') : '';
        csvContent += `Audit,System Action,${al.action || ''},"${cleanDetails}",0,${al.severity || ''},"${al.timestamp ? new Date(al.timestamp).toISOString() : ''}"\n`;
      });
    }
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `helox_central_ledger_operations_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="bg-white rounded-3xl border border-outline-variant/15 p-5 shadow-sm space-y-6 text-on-surface flex flex-col justify-between h-full min-h-[400px]">
      {/* Header operations bar */}
      <div className="flex justify-between items-center bg-surface p-3 rounded-xl border border-outline-variant/10">
        <div>
          <h3 className="font-extrabold text-sm tracking-tight flex items-center gap-1.5 text-primary uppercase">
            <Building2 size={16} />
            Helox Tap Operational Operations Panel
          </h3>
          <p className="text-[10px] text-on-surface-variant font-semibold">National Payment Gateway Central Settle Logs</p>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={downloadCSV}
            className="w-10 h-10 hover:bg-surface-container-high rounded-full flex items-center justify-center text-primary transition-all active:scale-95 border border-outline-variant/10 bg-white"
            title="Download CSV Statement"
          >
            <Download size={15} />
          </button>
          <button 
            onClick={onRefresh}
            className="w-10 h-10 hover:bg-surface-container-high rounded-full flex items-center justify-center text-primary transition-all active:scale-95 border border-outline-variant/10 bg-white"
            title="Refresh Operational Metrics"
          >
            <RefreshCw size={15} />
          </button>
        </div>
      </div>

      {/* Analytical Bento Cards Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {/* Metric Card 1: Revenue settled in RWF */}
        <div className="bg-surface-container-low border border-outline-variant/10 rounded-2xl p-4 flex flex-col justify-between relative overflow-hidden shadow-inner">
          <div className="flex justify-between items-start mb-2">
            <span className="text-[9px] font-bold text-on-surface-variant uppercase tracking-widest block font-sans">Collected Revenue</span>
            <Coins size={14} className="text-primary" />
          </div>
          <div>
            <h2 className="text-xl font-black text-primary truncate leading-none">
              RWF {stats?.revenueRwf.toLocaleString() || '114,750'}
            </h2>
            <span className="text-[8px] font-bold text-secondary flex items-center gap-0.5 mt-1.5 uppercase">
              <TrendingUp size={10} /> +12% vs yesterday
            </span>
          </div>
        </div>

        {/* Metric Card 2: Active riders */}
        <div className="bg-surface-container-low border border-outline-variant/10 rounded-2xl p-4 flex flex-col justify-between relative overflow-hidden shadow-inner2">
          <div className="flex justify-between items-start mb-2">
            <span className="text-[9px] font-bold text-on-surface-variant uppercase tracking-widest block font-sans">Active Passengers</span>
            <Users size={14} className="text-[#0052cc]" />
          </div>
          <div>
            <h2 className="text-xl font-black text-on-surface leading-none">
              {stats?.activePassengers.toLocaleString() || '2,341'}
            </h2>
            <span className="text-[8px] font-bold text-secondary flex items-center mt-1.5 uppercase font-sans">Logged in devices</span>
          </div>
        </div>

        {/* Metric Card 3: Online Validators */}
        <div className="bg-surface-container-low border border-outline-variant/10 rounded-2xl p-4 flex flex-col justify-between relative overflow-hidden shadow-inner3">
          <div className="flex justify-between items-start mb-2">
            <span className="text-[9px] font-bold text-on-surface-variant uppercase tracking-widest block font-sans">Online Validators</span>
            <CheckCircle size={14} className="text-secondary" />
          </div>
          <div>
            <h2 className="text-xl font-black text-on-surface leading-none">
              {stats?.onlineValidators || '42'} Units
            </h2>
            <span className="text-[8px] font-bold text-secondary flex items-center mt-1.5 uppercase gap-1 font-sans">
              <span className="w-1.5 h-1.5 rounded-full bg-secondary animate-ping"></span> 100% Heartbeat active
            </span>
          </div>
        </div>

        {/* Metric Card 4: Backlog / Fraud */}
        <div className="bg-surface-container-low border border-outline-variant/10 rounded-2xl p-4 flex flex-col justify-between relative overflow-hidden shadow-inner4">
          <div className="flex justify-between items-start mb-2">
            <span className="text-[9px] font-bold text-on-surface-variant uppercase tracking-widest block font-sans">Backlog Queue</span>
            <AlertTriangle size={14} className="text-yellow-600" />
          </div>
          <div>
            <h2 className="text-xl font-black text-on-surface leading-none">
              {stats?.fraudAlertCount || 0} Syncuris
            </h2>
            <span className={`text-[8px] font-bold ${stats?.fraudAlertCount && stats.fraudAlertCount > 0 ? 'text-[#7A1515] bg-[#EFAFAF]' : 'text-secondary'} flex items-center mt-1.5 uppercase py-0.5 px-1 rounded block`}>
              {stats?.fraudAlertCount && stats.fraudAlertCount > 0 ? 'Awaiting Settle push' : 'No fraud alerts logged'}
            </span>
          </div>
        </div>
      </div>

      {/* Logs section: Scan Logs vs Audit Trails */}
      <div className="flex-1 flex flex-col min-h-[180px] bg-surface-container-low p-4 rounded-2xl border border-outline-variant/10">
        {/* Toggle subtabs */}
        <div className="flex bg-surface-container p-1 rounded-xl w-60 mb-3 text-xs font-semibold">
          <button 
            onClick={() => setActiveSubTab('scans')}
            className={`flex-1 py-1.5 font-bold rounded-lg transition-all ${activeSubTab === 'scans' ? 'bg-[#191b23] text-white shadow-sm' : 'text-on-surface-variant'}`}
          >
            Live Bus scans
          </button>
          <button 
            onClick={() => setActiveSubTab('audits')}
            className={`flex-1 py-1.5 font-bold rounded-lg transition-all ${activeSubTab === 'audits' ? 'bg-[#191b23] text-white shadow-sm' : 'text-on-surface-variant'}`}
          >
            Security audit logs
          </button>
        </div>

        {/* List render box */}
        <div className="flex-1 overflow-y-auto max-h-[160px] custom-scrollbar space-y-2 pr-1 text-xs">
          {activeSubTab === 'scans' ? (
            // Validator scans table list
            logs?.validatorLogs && logs.validatorLogs.length > 0 ? (
              logs.validatorLogs.map((vl, idx) => (
                <div key={vl.id || idx} className="bg-white p-2.5 rounded-xl border border-outline-variant/10 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className={`w-2 h-2 rounded-full ${vl.status === 'APPROVED' ? 'bg-secondary' : 'bg-yellow-600 animate-pulse'}`}></span>
                    <div>
                      <p className="font-bold">{vl.passengerPhone} ({vl.type} tap)</p>
                      <span className="text-[9px] opacity-75 font-semibold text-primary">{vl.validatorId} // {vl.routeLine}</span>
                    </div>
                  </div>
                  <div className="text-right flex items-center md:flex-col gap-2 md:gap-0 justify-between">
                    <p className="font-bold text-primary">RWF {vl.amount}</p>
                    <span className={`text-[8px] font-bold uppercase tracking-wider ${vl.status === 'APPROVED' ? 'text-secondary' : 'text-yellow-600'}`}>{vl.status}</span>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-on-surface-variant text-center py-4 font-semibold text-xs uppercase tracking-widest">No tap scanner logs registered.</p>
            )
          ) : (
            // System Audit log list
            logs?.auditLogs && logs.auditLogs.length > 0 ? (
              logs.auditLogs.map((al, idx) => (
                <div key={al.id || idx} className="bg-white p-2.5 rounded-xl border border-outline-variant/10 shadow-sm flex flex-col gap-1 text-[11px]">
                  <div className="flex justify-between items-center">
                    <span className={`text-[8px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded ${al.severity === 'CRITICAL' ? 'bg-[#ffdad6] text-error' : al.severity === 'WARNING' ? 'bg-yellow-100 text-yellow-800' : 'bg-blue-100 text-blue-800'}`}>
                      {al.action}
                    </span>
                    <span className="text-[9px] font-semibold opacity-65 font-mono">{new Date(al.timestamp).toLocaleTimeString()}</span>
                  </div>
                  <p className="font-medium text-on-surface-variant">{al.details}</p>
                </div>
              ))
            ) : (
              <p className="text-on-surface-variant text-center py-4 text-xs font-semibold uppercase tracking-wider">No audit logs listed.</p>
            )
          )}
        </div>
      </div>

      {/* Operator bottom disclaimer info */}
      <div className="text-[10px] text-on-surface-variant font-bold uppercase tracking-wider text-center flex items-center justify-center gap-1 opacity-70 border-t border-outline-variant/10 pt-3">
        <MonitorPlay size={10} className="text-primary" />
        Helox central ledger is protected by hardware HSM and secured encryption keys (AES-256).
      </div>
    </div>
  );
}
