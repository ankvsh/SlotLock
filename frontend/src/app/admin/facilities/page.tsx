"use client";

import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Settings, 
  MapPin, 
  Activity, 
  Power, 
  PowerOff,
  CheckCircle,
  AlertTriangle,
  TrendingUp
} from 'lucide-react';
import { api } from '../../../lib/api';

export default function AdminFacilities() {
  const [facilities, setFacilities] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadFacilities = async () => {
    try {
      setIsLoading(true);
      const data = await api.getFacilities();
      setFacilities(data);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadFacilities();
  }, []);

  const handleToggleStatus = async (id: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'OPEN' ? 'CLOSED' : 'OPEN';
    const message = nextStatus === 'CLOSED' 
      ? 'Are you sure you want to CLOSE this facility? It will prevent students from creating new bookings.'
      : 'Are you sure you want to OPEN this facility?';

    if (confirm(message)) {
      try {
        await api.updateFacility(id, { status: nextStatus });
        loadFacilities();
      } catch (error: any) {
        alert(error.message);
      }
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-4 sm:space-y-0">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">Facility Management</h2>
          <p className="text-sm text-brand-slate mt-1">Configure status, capacities, and rules for IITG sports arenas.</p>
        </div>
      </div>

      {/* Facilities Table */}
      {isLoading ? (
        <div className="bg-brand-card border border-brand-slate/20 rounded-xl p-8 h-80 animate-pulse-subtle"></div>
      ) : (
        <div className="bg-brand-card border border-brand-slate/25 rounded-2xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-brand-navy/60 border-b border-brand-slate/20 text-brand-slate uppercase font-bold tracking-widest text-[10px]">
                  <th className="p-4.5 pl-6">Facility Details</th>
                  <th className="p-4.5">Sport</th>
                  <th className="p-4.5">Location</th>
                  <th className="p-4.5 text-center">Capacity</th>
                  <th className="p-4.5">Status</th>
                  <th className="p-4.5">Recent Utilization</th>
                  <th className="p-4.5 pr-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-slate/10">
                {facilities.map((facility) => {
                  const isOpen = facility.status === 'OPEN';
                  const isMaintenance = facility.status === 'MAINTENANCE';

                  return (
                    <tr key={facility.id} className="hover:bg-brand-navy/20 transition-colors">
                      <td className="p-4.5 pl-6 flex items-center space-x-3.5">
                        <div className="w-10 h-10 rounded-lg bg-brand-navy border border-brand-slate/25 overflow-hidden flex-shrink-0">
                          <img 
                            src={facility.image_url || 'https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0'} 
                            alt={facility.name} 
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div>
                          <p className="font-bold text-white text-sm">{facility.name}</p>
                          <p className="text-[10px] text-brand-slate font-mono uppercase mt-0.5">ID: {facility.id}</p>
                        </div>
                      </td>
                      <td className="p-4.5 font-medium text-white">{facility.sport}</td>
                      <td className="p-4.5 text-brand-slate">{facility.location}</td>
                      <td className="p-4.5 text-center font-bold text-white">{facility.capacity} pax</td>
                      <td className="p-4.5">
                        {isOpen ? (
                          <span className="bg-emerald-950 text-emerald-400 border border-emerald-500/25 px-2 py-0.5 rounded text-[10px] font-bold">
                            OPEN
                          </span>
                        ) : isMaintenance ? (
                          <span className="bg-brand-orange/20 text-brand-orange border border-brand-orange/30 px-2 py-0.5 rounded text-[10px] font-bold">
                            MAINTENANCE
                          </span>
                        ) : (
                          <span className="bg-red-950 text-red-400 border border-red-500/25 px-2 py-0.5 rounded text-[10px] font-bold">
                            CLOSED
                          </span>
                        )}
                      </td>
                      <td className="p-4.5">
                        <div className="flex items-center space-x-2">
                          <span className="font-semibold text-white">{facility.utilization || 65}%</span>
                          <div className="w-20 h-1 bg-brand-navy rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-brand-highlight rounded-full" 
                              style={{ width: `${facility.utilization || 65}%` }}
                            ></div>
                          </div>
                        </div>
                      </td>
                      <td className="p-4.5 pr-6 text-right">
                        <button
                          onClick={() => handleToggleStatus(facility.id, facility.status)}
                          disabled={isMaintenance}
                          className={`inline-flex items-center space-x-1.5 px-3 py-1.5 border rounded-lg font-semibold text-[11px] transition-colors ${
                            isMaintenance 
                              ? 'opacity-50 cursor-not-allowed text-brand-slate border-brand-slate/20 bg-brand-navy/10'
                              : isOpen
                                ? 'bg-red-950/20 text-red-400 border-red-500/20 hover:bg-red-950/40 hover:border-red-500/40'
                                : 'bg-emerald-950/20 text-emerald-400 border-emerald-500/20 hover:bg-emerald-950/40 hover:border-emerald-500/40'
                          }`}
                        >
                          {isOpen ? (
                            <>
                              <PowerOff className="w-3.5 h-3.5" />
                              <span>Deactivate</span>
                            </>
                          ) : (
                            <>
                              <Power className="w-3.5 h-3.5" />
                              <span>Activate</span>
                            </>
                          )}
                        </button>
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
