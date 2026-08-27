"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Search, 
  MapPin, 
  Dribbble, 
  Filter, 
  ChevronRight, 
  Calendar,
  Sparkles
} from 'lucide-react';
import { api } from '../../lib/api';

export default function ExploreFacilities() {
  const router = useRouter();
  
  const [facilities, setFacilities] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSport, setSelectedSport] = useState('All');
  const [selectedLocation, setSelectedLocation] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');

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

  const sports = ['All', ...Array.from(new Set(facilities.map(f => f.sport)))];
  const locations = ['All', ...Array.from(new Set(facilities.map(f => f.location)))];

  const filteredFacilities = facilities.filter(f => {
    const matchesSearch = f.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          f.sport.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          f.location.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesSport = selectedSport === 'All' || f.sport === selectedSport;
    const matchesLocation = selectedLocation === 'All' || f.location === selectedLocation;
    const matchesStatus = selectedStatus === 'All' || f.status === selectedStatus;

    return matchesSearch && matchesSport && matchesLocation && matchesStatus;
  });

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header */}
      <div>
        <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">Explore Facilities</h2>
        <p className="text-sm text-brand-slate mt-1">Discover, filter and reserve athletic slots across the IITG campus.</p>
      </div>

      {/* Filter and Search Panel */}
      <div className="bg-brand-card border border-brand-slate/20 rounded-xl p-5 md:p-6 space-y-4 shadow-lg">
        <div className="flex flex-col lg:flex-row gap-4">
          {/* Text Search */}
          <div className="flex-1 flex items-center bg-brand-navy border border-brand-slate/30 rounded-lg px-3.5 py-2.5 focus-within:border-brand-accent transition-colors">
            <Search className="w-4 h-4 text-brand-slate mr-2 flex-shrink-0" />
            <input 
              type="text" 
              placeholder="Search facilities, sport, location..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-transparent border-none outline-none text-xs text-brand-text placeholder-brand-slate w-full"
            />
          </div>

          {/* Sport Filter */}
          <div className="w-full lg:w-48 flex items-center bg-brand-navy border border-brand-slate/30 rounded-lg px-3 py-1">
            <Dribbble className="w-4 h-4 text-brand-slate mr-2" />
            <div className="flex flex-col w-full text-left">
              <label className="text-[9px] text-brand-slate uppercase font-bold tracking-wider">Sport</label>
              <select 
                value={selectedSport} 
                onChange={(e) => setSelectedSport(e.target.value)}
                className="bg-transparent text-xs text-white border-none outline-none font-medium py-0.5 cursor-pointer"
              >
                {sports.map(s => <option key={s} value={s} className="bg-brand-card">{s}</option>)}
              </select>
            </div>
          </div>

          {/* Location Filter */}
          <div className="w-full lg:w-56 flex items-center bg-brand-navy border border-brand-slate/30 rounded-lg px-3 py-1">
            <MapPin className="w-4 h-4 text-brand-slate mr-2" />
            <div className="flex flex-col w-full text-left">
              <label className="text-[9px] text-brand-slate uppercase font-bold tracking-wider">Location</label>
              <select 
                value={selectedLocation} 
                onChange={(e) => setSelectedLocation(e.target.value)}
                className="bg-transparent text-xs text-white border-none outline-none font-medium py-0.5 cursor-pointer"
              >
                {locations.map(l => <option key={l} value={l} className="bg-brand-card">{l}</option>)}
              </select>
            </div>
          </div>

          {/* Status Filter */}
          <div className="w-full lg:w-44 flex items-center bg-brand-navy border border-brand-slate/30 rounded-lg px-3 py-1">
            <Filter className="w-4 h-4 text-brand-slate mr-2" />
            <div className="flex flex-col w-full text-left">
              <label className="text-[9px] text-brand-slate uppercase font-bold tracking-wider">Status</label>
              <select 
                value={selectedStatus} 
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="bg-transparent text-xs text-white border-none outline-none font-medium py-0.5 cursor-pointer"
              >
                <option value="All" className="bg-brand-card">All statuses</option>
                <option value="OPEN" className="bg-brand-card">Open only</option>
                <option value="MAINTENANCE" className="bg-brand-card">Maintenance</option>
                <option value="CLOSED" className="bg-brand-card">Closed</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Grid of Results */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="bg-brand-card border border-brand-slate/20 rounded-xl p-6 h-72 animate-pulse-subtle flex flex-col justify-between">
              <div className="h-36 bg-brand-slate/20 rounded-lg"></div>
              <div className="h-4 bg-brand-slate/30 rounded w-3/4"></div>
              <div className="h-6 bg-brand-slate/30 rounded w-1/4"></div>
            </div>
          ))}
        </div>
      ) : filteredFacilities.length === 0 ? (
        <div className="bg-brand-card/30 border border-brand-slate/20 rounded-xl p-16 text-center max-w-lg mx-auto flex flex-col items-center justify-center">
          <Filter className="w-10 h-10 text-brand-slate mb-3" />
          <p className="text-sm font-semibold text-white">No Facilities Found</p>
          <p className="text-xs text-brand-slate mt-1.5 max-w-[280px]">
            No courts or fields fit your current filter combination. Try clearing your search parameters.
          </p>
          <button 
            onClick={() => { setSearchQuery(''); setSelectedSport('All'); setSelectedLocation('All'); setSelectedStatus('All'); }}
            className="mt-5 px-4 py-2 bg-brand-card hover:bg-brand-slate/20 border border-brand-slate/30 rounded-lg text-xs font-semibold text-white transition-colors"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredFacilities.map((facility) => {
            const isClosed = facility.status === 'CLOSED';
            const isMaintenance = facility.status === 'MAINTENANCE';
            
            return (
              <div 
                key={facility.id} 
                className="bg-brand-card border border-brand-slate/20 hover:border-brand-slate/50 rounded-xl overflow-hidden flex flex-col shadow-xl transition-all duration-300 hover:-translate-y-0.5 group"
              >
                {/* Visual Thumbnail */}
                <div className="h-40 bg-brand-navy/60 relative overflow-hidden">
                  <img 
                    src={facility.image_url || 'https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0'} 
                    alt={facility.name} 
                    className="w-full h-full object-cover opacity-65 group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute top-3 left-3 bg-brand-navy/80 border border-brand-slate/30 px-2 py-0.5 rounded text-[10px] text-white font-semibold">
                    {facility.sport}
                  </div>

                  {/* Status pill */}
                  <div className="absolute top-3 right-3">
                    {isClosed ? (
                      <span className="bg-red-950/80 border border-red-500/30 text-red-300 px-2.5 py-0.5 rounded text-[10px] font-semibold">
                        CLOSED
                      </span>
                    ) : isMaintenance ? (
                      <span className="bg-brand-orange/20 border border-brand-orange/40 text-brand-orange px-2.5 py-0.5 rounded text-[10px] font-semibold animate-pulse-subtle">
                        MAINTENANCE
                      </span>
                    ) : (
                      <span className="bg-emerald-950/80 border border-emerald-500/30 text-emerald-300 px-2.5 py-0.5 rounded text-[10px] font-semibold">
                        ● OPEN
                      </span>
                    )}
                  </div>
                </div>

                {/* Metadata info */}
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <h5 className="font-bold text-white text-base group-hover:text-brand-highlight transition-colors">
                      {facility.name}
                    </h5>
                    <p className="text-xs text-brand-slate flex items-center">
                      <MapPin className="w-3.5 h-3.5 mr-0.5 text-brand-slate" />
                      {facility.location}
                    </p>
                  </div>

                  {/* Short description */}
                  <p className="text-[11px] text-brand-slate mt-3.5 leading-relaxed flex-1">
                    {facility.description}
                  </p>

                  <div className="flex items-center justify-between pt-5 mt-5 border-t border-brand-slate/10">
                    <div className="flex flex-col text-left">
                      <span className="text-[9px] text-brand-slate uppercase font-bold tracking-wider">Capacity</span>
                      <span className="text-xs font-semibold text-white mt-0.5">{facility.capacity} Players</span>
                    </div>

                    <button
                      onClick={() => router.push(`/facility/${facility.id}`)}
                      disabled={isClosed}
                      className={`px-4 py-2 rounded-lg text-xs font-bold transition-all duration-200 flex items-center ${
                        isClosed 
                          ? 'bg-brand-slate/10 text-brand-slate border border-brand-slate/20 cursor-not-allowed'
                          : 'bg-brand-accent hover:bg-brand-accent/90 text-white shadow-md shadow-brand-accent/10 hover:shadow-brand-accent/20'
                      }`}
                    >
                      <span>Check Slots</span>
                      <ChevronRight className="w-3 h-3 ml-1" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
