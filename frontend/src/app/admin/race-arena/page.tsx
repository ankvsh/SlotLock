"use client";

import React, { useState, useEffect, useRef } from 'react';
import { 
  Zap, 
  ShieldCheck, 
  ShieldAlert, 
  TrendingUp,
  Terminal,
  Activity,
  Flame,
  CheckCircle,
  XCircle,
  Play
} from 'lucide-react';
import { api } from '../../../lib/api';

export default function ConcurrencyRaceArena() {
  const [facilities, setFacilities] = useState<any[]>([]);
  const [selectedFacilityId, setSelectedFacilityId] = useState('tennis_court_1');
  const [selectedSlot, setSelectedSlot] = useState('18:00-19:00');
  const [requestCount, setRequestCount] = useState(100);
  
  const [isRunning, setIsRunning] = useState(false);
  const [results, setResults] = useState<any | null>(null);
  const [streamData, setStreamData] = useState<any[]>([]);
  const logTerminalRef = useRef<HTMLDivElement>(null);

  const slots = [
    '06:00-07:00',
    '07:00-08:00',
    '08:00-09:00',
    '15:00-16:00',
    '16:00-17:00',
    '17:00-18:00',
    '18:00-19:00',
    '19:00-20:00',
    '20:00-21:00',
    '21:00-22:00',
  ];

  useEffect(() => {
    api.getFacilities().then((data) => {
      setFacilities(data);
      if (data.length > 0) {
        setSelectedFacilityId(data[0].id);
      }
    });
  }, []);

  // Scroll log console to bottom as logs print
  useEffect(() => {
    if (logTerminalRef.current) {
      logTerminalRef.current.scrollTop = logTerminalRef.current.scrollHeight;
    }
  }, [streamData]);

  const handleFireRace = async () => {
    setIsRunning(true);
    setResults(null);
    setStreamData([]);
    
    const today = new Date().toISOString().split('T')[0];

    try {
      // Simulate logs rendering slowly for high visual impact, but trigger the HTTP call immediately
      const apiPromise = api.runRaceTest(selectedFacilityId, today, selectedSlot, requestCount);
      
      // Let's print startup logs in terminal
      setStreamData(prev => [...prev, { text: `[SYSTEM] Initializing Race Arena stress test...`, type: 'info' }]);
      setStreamData(prev => [...prev, { text: `[SYSTEM] Preparing ${requestCount} mock student accounts...`, type: 'info' }]);
      setStreamData(prev => [...prev, { text: `[SYSTEM] Cleaning slots for ${selectedFacilityId} (${selectedSlot})...`, type: 'info' }]);
      setStreamData(prev => [...prev, { text: `[SYSTEM] Firing ${requestCount} parallel HTTP requests against booking endpoint...`, type: 'warn' }]);

      const res = await apiPromise;
      
      // Now print the results sequentially to make it look like a live terminal log
      let currentIdx = 0;
      const sortedStream = res.requestStream;
      
      const interval = setInterval(() => {
        if (currentIdx < sortedStream.length) {
          const req = sortedStream[currentIdx];
          const isConfirmed = req.status === 'CONFIRMED';
          setStreamData(prev => [
            ...prev,
            { 
              text: `REQUEST #${req.requestId} | User: ${req.userId} | Result: ${req.status} ${isConfirmed ? `(Booking: ${req.bookingId})` : `(${req.error || 'Conflict'})`}`, 
              type: isConfirmed ? 'success' : 'error' 
            }
          ]);
          currentIdx++;
        } else {
          clearInterval(interval);
          setStreamData(prev => [
            ...prev, 
            { text: `[SYSTEM] Stress test completed. Running Database Integrity Verification...`, type: 'info' },
            { text: `[DATABASE] Confirmed Bookings: ${res.databaseVerification.confirmedBookings}`, type: 'info' },
            { text: `[DATABASE] Integrity Check Result: ${res.databaseVerification.integrity}`, type: 'success' }
          ]);
          setResults(res);
          setIsRunning(false);
        }
      }, 30); // 30ms scroll speed looks extremely premium

    } catch (e: any) {
      alert('Stress test run failed: ' + e.message);
      setIsRunning(false);
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header */}
      <div>
        <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight flex items-center">
          <Zap className="w-6.5 h-6.5 text-brand-highlight mr-2.5 animate-pulse" />
          Concurrency Race Arena
        </h2>
        <p className="text-sm text-brand-slate mt-1">Stress-test the booking engine with simultaneous requests and prove database protection constraints.</p>
      </div>

      {/* Control panel */}
      <div className="bg-brand-card border border-brand-slate/25 rounded-2xl p-6 shadow-xl grid grid-cols-1 md:grid-cols-4 gap-6 items-end">
        {/* Facility Dropdown */}
        <div className="flex flex-col text-left space-y-1.5">
          <label className="text-[10px] text-brand-slate uppercase font-bold tracking-wider">Select Facility</label>
          <select
            value={selectedFacilityId}
            onChange={(e) => setSelectedFacilityId(e.target.value)}
            disabled={isRunning}
            className="bg-brand-navy border border-brand-slate/30 rounded-lg px-3 py-2.5 text-xs text-white outline-none cursor-pointer focus:border-brand-highlight transition-colors disabled:opacity-50"
          >
            {facilities.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </div>

        {/* Slot Dropdown */}
        <div className="flex flex-col text-left space-y-1.5">
          <label className="text-[10px] text-brand-slate uppercase font-bold tracking-wider">Time Slot</label>
          <select
            value={selectedSlot}
            onChange={(e) => setSelectedSlot(e.target.value)}
            disabled={isRunning}
            className="bg-brand-navy border border-brand-slate/30 rounded-lg px-3 py-2.5 text-xs text-white outline-none cursor-pointer focus:border-brand-highlight transition-colors disabled:opacity-50"
          >
            {slots.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        {/* Requests input */}
        <div className="flex flex-col text-left space-y-1.5">
          <label className="text-[10px] text-brand-slate uppercase font-bold tracking-wider">Concurrent Requests</label>
          <input
            type="number"
            value={requestCount}
            readOnly
            className="bg-brand-navy/60 border border-brand-slate/20 rounded-lg px-3 py-2.5 text-xs text-brand-slate outline-none"
          />
        </div>

        {/* Launch Button */}
        <button
          onClick={handleFireRace}
          disabled={isRunning}
          className="py-2.5 bg-gradient-to-r from-brand-accent to-brand-highlight hover:from-brand-accent/90 hover:to-brand-highlight/90 text-white font-bold text-xs rounded-lg shadow-lg shadow-brand-accent/15 flex items-center justify-center transition-all disabled:opacity-50 h-10"
        >
          <Play className="w-3.5 h-3.5 mr-1.5 fill-current" />
          FIRE 100 REQUESTS
        </button>
      </div>

      {/* Results KPIs Card */}
      {results && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 animate-fadeIn">
          <KpiCard title="Total Requests" value={results.statistics.totalRequests} theme="slate" />
          <KpiCard title="Successful" value={results.statistics.successful} theme="green" />
          <KpiCard title="Rejected" value={results.statistics.rejected} theme="red" />
          <KpiCard title="Double Bookings" value={results.statistics.doubleBookings} theme={results.statistics.doubleBookings > 0 ? 'red' : 'green'} />
        </div>
      )}

      {/* Output Console & Verification Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Terminal Log Console */}
        <div className="lg:col-span-2 bg-slate-950 rounded-2xl border border-brand-slate/30 p-5 shadow-2xl flex flex-col h-96">
          <div className="flex items-center space-x-2 border-b border-brand-slate/20 pb-3 mb-3.5 flex-shrink-0 text-brand-slate">
            <Terminal className="w-4 h-4 text-brand-highlight" />
            <span className="font-mono text-[10px] uppercase font-bold tracking-widest">Live Stress Request Stream</span>
          </div>

          <div 
            ref={logTerminalRef}
            className="flex-1 overflow-y-auto font-mono text-[10px] space-y-1.5 pr-2"
          >
            {streamData.length === 0 ? (
              <div className="text-brand-slate/50 italic py-16 text-center">
                Console idle. Click "FIRE 100 REQUESTS" to generate concurrent activity.
              </div>
            ) : (
              streamData.map((log, idx) => {
                let colorClass = 'text-brand-slate';
                if (log.type === 'success') colorClass = 'text-emerald-400 font-bold';
                if (log.type === 'error') colorClass = 'text-red-400';
                if (log.type === 'warn') colorClass = 'text-brand-orange font-bold';

                return (
                  <div key={idx} className={colorClass}>
                    {log.text}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Database Verification Panel */}
        <div className="lg:col-span-1">
          {results ? (
            <div className="bg-brand-card border border-brand-slate/30 rounded-2xl p-6 shadow-xl space-y-6 h-full flex flex-col justify-between animate-fadeIn">
              <div className="space-y-4">
                <div className="border-b border-brand-slate/15 pb-4">
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center">
                    <ShieldCheck className="w-4.5 h-4.5 text-emerald-400 mr-1.5" />
                    Database Verification
                  </h3>
                  <p className="text-[10px] text-brand-slate mt-1">Direct query inspection of the database state post-stress.</p>
                </div>

                <div className="bg-brand-navy/60 border border-brand-slate/15 rounded-xl p-4.5 space-y-3.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-brand-slate">Target Facility:</span>
                    <span className="font-semibold text-white">{selectedFacilityId}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-brand-slate">Time Slot:</span>
                    <span className="font-semibold text-white">{selectedSlot}</span>
                  </div>
                  <div className="flex justify-between border-t border-brand-slate/10 pt-3.5 mt-1.5">
                    <span className="text-brand-slate">Confirmed Bookings:</span>
                    <span className="font-bold text-emerald-400">{results.databaseVerification.confirmedBookings}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-brand-slate">Duplicate Bookings:</span>
                    <span className="font-bold text-white">{results.statistics.doubleBookings}</span>
                  </div>
                </div>
              </div>

              {/* Integrity status badge */}
              <div className="pt-4">
                {results.databaseVerification.confirmedBookings === 1 ? (
                  <div className="border-2 border-emerald-500/35 bg-emerald-950/15 rounded-xl p-5 text-center space-y-2.5">
                    <CheckCircle className="w-8 h-8 text-emerald-400 mx-auto animate-pulse" />
                    <div>
                      <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-widest">INTEGRITY PASSED</h4>
                      <p className="text-[10px] text-emerald-300/80 leading-relaxed mt-1">
                        PostgreSQL unique partial constraints guaranteed exactly 1 success out of 100 requests. 0 double bookings occurred.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="border-2 border-red-500/35 bg-red-950/15 rounded-xl p-5 text-center space-y-2.5">
                    <XCircle className="w-8 h-8 text-red-400 mx-auto" />
                    <div>
                      <h4 className="text-xs font-bold text-red-400 uppercase tracking-widest">INTEGRITY FAILED</h4>
                      <p className="text-[10px] text-red-300/80 leading-relaxed mt-1">
                        WARNING: Multiple confirmed bookings detected in database for this slot. Uniqueness checks failed.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-brand-card/45 border border-dashed border-brand-slate/20 rounded-2xl p-8 text-center text-brand-slate flex flex-col items-center justify-center h-full">
              <ShieldCheck className="w-8 h-8 text-brand-slate/50 mb-2.5" />
              <p className="text-xs font-semibold text-white">Database Verification Idle</p>
              <p className="text-[11px] text-brand-slate mt-1 max-w-[200px] leading-relaxed">
                Run the stress test to verify database constraint integrity.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Sub-component: KpiCard
function KpiCard({ title, value, theme }: { title: string; value: number; theme: 'slate' | 'green' | 'red' }) {
  let borderClass = 'border-brand-slate/20';
  let textClass = 'text-white';
  let badgeText = '';

  if (theme === 'green') {
    borderClass = 'border-emerald-500/30';
    textClass = 'text-emerald-400';
  } else if (theme === 'red') {
    borderClass = 'border-red-500/30';
    textClass = 'text-red-400';
  }

  return (
    <div className={`bg-brand-card border ${borderClass} rounded-xl p-5 shadow-lg flex flex-col justify-between h-24 transition-colors`}>
      <span className="text-[10px] font-bold text-brand-slate uppercase tracking-wider">{title}</span>
      <h4 className={`text-2xl font-bold tracking-tight mt-2 ${textClass}`}>{value}</h4>
    </div>
  );
}
