"use client";

import React, { useState, useEffect } from 'react';
import { 
  FileJson, 
  Search, 
  Trash2,
  CheckCircle,
  XCircle,
  AlertCircle
} from 'lucide-react';
import { api } from '../../../lib/api';

export default function AdminAuditLogs() {
  const [logs, setLogs] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const loadLogs = async () => {
    try {
      setIsLoading(true);
      const data = await api.getAuditLogs();
      setLogs(data);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  const filteredLogs = logs.filter(log =>
    log.actor.toLowerCase().includes(searchQuery.toLowerCase()) ||
    log.action.toLowerCase().includes(searchQuery.toLowerCase()) ||
    log.entity.toLowerCase().includes(searchQuery.toLowerCase()) ||
    log.result.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-4 sm:space-y-0">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">System Audit Log</h2>
          <p className="text-sm text-brand-slate mt-1">Audit Trail trace of facility modifications, bookings, and concurrency clashes.</p>
        </div>
        <div className="flex items-center bg-brand-card border border-brand-slate/20 rounded-lg px-3 py-1.5 focus-within:border-brand-accent w-full sm:w-64 transition-colors">
          <Search className="w-4 h-4 text-brand-slate mr-2 flex-shrink-0" />
          <input 
            type="text" 
            placeholder="Search audit trail..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="bg-transparent border-none outline-none text-xs text-brand-text placeholder-brand-slate w-full"
          />
        </div>
      </div>

      {/* Logs Table */}
      {isLoading ? (
        <div className="bg-brand-card border border-brand-slate/20 rounded-xl p-8 h-80 animate-pulse-subtle"></div>
      ) : filteredLogs.length === 0 ? (
        <div className="bg-brand-card/30 border border-brand-slate/20 rounded-xl p-16 text-center max-w-sm mx-auto flex flex-col items-center justify-center space-y-3">
          <FileJson className="w-8 h-8 text-brand-slate" />
          <p className="text-xs font-semibold text-white">No Logs Found</p>
        </div>
      ) : (
        <div className="bg-brand-card border border-brand-slate/25 rounded-2xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-brand-navy/60 border-b border-brand-slate/20 text-brand-slate uppercase font-bold tracking-widest text-[10px]">
                  <th className="p-4.5 pl-6 w-48">Timestamp</th>
                  <th className="p-4.5 w-40">Actor</th>
                  <th className="p-4.5 w-44">Action</th>
                  <th className="p-4.5">Entity / Target</th>
                  <th className="p-4.5 pr-6 w-80 text-right">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-slate/10 font-mono">
                {filteredLogs.map((log) => {
                  const isConfirmed = log.result === 'CONFIRMED' || log.result === 'SUCCESS' || log.result.includes('SUCCESS');
                  const isConflict = log.result.includes('REJECTED') || log.result.includes('VIOLATION');
                  
                  let badgeColor = 'bg-brand-slate/10 text-brand-slate border-brand-slate/20';
                  if (isConfirmed) {
                    badgeColor = 'bg-emerald-950/20 text-emerald-400 border-emerald-500/20';
                  } else if (isConflict) {
                    badgeColor = 'bg-red-950/20 text-red-400 border-red-500/20';
                  }

                  return (
                    <tr key={log.id} className="hover:bg-brand-navy/20 transition-colors">
                      <td className="p-4.5 pl-6 text-brand-slate text-[11px]">
                        {new Date(log.timestamp).toLocaleString([], { 
                          hour12: false, 
                          hour: '2-digit', 
                          minute: '2-digit', 
                          second: '2-digit',
                          year: 'numeric',
                          month: 'numeric',
                          day: 'numeric'
                        })}
                      </td>
                      <td className="p-4.5 font-bold text-white text-[11px]">{log.actor}</td>
                      <td className="p-4.5 text-brand-text text-[11px]">{log.action}</td>
                      <td className="p-4.5 text-brand-slate text-[11px] break-all">{log.entity}</td>
                      <td className="p-4.5 pr-6 text-right">
                        <span className={`inline-block border px-2.5 py-0.5 rounded text-[9px] font-bold ${badgeColor}`}>
                          {log.result}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
