"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Dribbble, 
  MapPin, 
  Clock, 
  CheckCircle, 
  AlertCircle,
  TrendingUp,
  Search,
  ChevronRight,
  Sparkles
} from 'lucide-react';
import { api } from '../../lib/api';
import { useSocket } from '../../hooks/useSocket';

const SPORTS = [
  { name: 'All', icon: Dribbble },
  { name: 'Tennis', icon: Dribbble },
  { name: 'Badminton', icon: Dribbble },
  { name: 'Football', icon: Dribbble },
  { name: 'Cricket', icon: Dribbble },
  { name: 'Gym', icon: Dribbble },
];

export default function StudentDashboard() {
  const router = useRouter();
  const userId = 'student_1';
  
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSport, setSelectedSport] = useState('All');
  const [bookings, setBookings] = useState<any[]>([]);
  const [facilities, setFacilities] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [bookingsData, facilitiesData] = await Promise.all([
        api.getUserBookings(userId),
        api.getFacilities(),
      ]);
      setBookings(bookingsData);
      setFacilities(facilitiesData);
    } catch (error) {
      console.error('Failed to load dashboard data', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Listen for socket events to update availability on-the-fly
  useSocket(
    userId,
    (update) => {
      // Update facility status in the list
      setFacilities((prev) => 
        prev.map((f) => {
          if (f.id === update.facilityId) {
            // Re-fetch or simulate update
            return {
              ...f,
              // If slot booked, increment mock utilization
              utilization: Math.min((f.utilization || 50) + 5, 95),
            };
          }
          return f;
        })
      );
      // Reload bookings in case a waitlist promotion happened
      api.getUserBookings(userId).then(setBookings);
    },
    (notif) => {
      // Reload bookings and facilities when notification is received (e.g. promo or cancellation)
      loadData();
    }
  );

  const handleCancelBooking = async (bookingId: string) => {
    if (confirm('Are you sure you want to cancel this booking?')) {
      try {
        await api.cancelBooking(bookingId, userId);
        loadData();
      } catch (error: any) {
        alert(error.message);
      }
    }
  };

  // Filter facilities
  const filteredFacilities = facilities.filter(f => {
    const matchesSport = selectedSport === 'All' || f.sport.toLowerCase() === selectedSport.toLowerCase();
    const matchesSearch = f.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          f.sport.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          f.location.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSport && matchesSearch;
  });

  // Find the single next upcoming confirmed booking
  const upcomingBooking = bookings.find(
    (b) => b.status === 'CONFIRMED' && new Date(b.booking_date) >= new Date(new Date().setHours(0, 0, 0, 0))
  );

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header Greeting */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between space-y-4 md:space-y-0">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">Good evening, Ankush.</h2>
          <p className="text-sm text-brand-slate mt-1">Find a facility and reserve your next game.</p>
        </div>
        <div className="flex items-center space-x-2 bg-brand-card border border-brand-slate/20 px-3.5 py-1.5 rounded-lg text-xs">
          <span className="w-2 h-2 bg-brand-highlight rounded-full animate-ping"></span>
          <span className="text-brand-highlight font-medium">IITG Campus Live</span>
        </div>
      </div>

      {/* Hero Search */}
      <div className="bg-gradient-to-r from-brand-card to-brand-navy border border-brand-slate/20 rounded-2xl p-6 md:p-8 flex flex-col md:flex-row items-center justify-between space-y-6 md:space-y-0 md:space-x-8 shadow-xl">
        <div className="flex-1 space-y-2.5">
          <h3 className="text-lg md:text-xl font-bold text-white flex items-center">
            <Sparkles className="w-5 h-5 text-brand-highlight mr-2" />
            Where do you want to play?
          </h3>
          <p className="text-xs text-brand-slate max-w-lg leading-relaxed">
            Instantly reserve slots across IIT Guwahati tennis courts, indoor badminton halls, football fields, and practice nets. Supported by zero-clash database protection.
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            {SPORTS.map((sport) => {
              const isSelected = selectedSport === sport.name;
              return (
                <button
                  key={sport.name}
                  onClick={() => setSelectedSport(sport.name)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 ${
                    isSelected 
                      ? 'bg-brand-highlight text-brand-navy shadow-lg shadow-brand-highlight/20 font-bold' 
                      : 'bg-brand-navy/60 hover:bg-brand-card text-brand-slate hover:text-white border border-brand-slate/20'
                  }`}
                >
                  {sport.name}
                </button>
              );
            })}
          </div>
        </div>
        <div className="w-full md:w-80 flex items-center bg-brand-navy border border-brand-slate/30 rounded-xl px-3 py-2.5 focus-within:border-brand-highlight transition-all">
          <Search className="w-4.5 h-4.5 text-brand-slate mr-2 flex-shrink-0" />
          <input
            type="text"
            placeholder="Search facilities..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="bg-transparent border-none outline-none text-xs text-brand-text placeholder-brand-slate w-full"
          />
        </div>
      </div>

      {/* Grid: Upcoming Booking & Popular Now */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left 1 Column: Upcoming Booking */}
        <div className="lg:col-span-1 space-y-4">
          <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center">
            <Clock className="w-4 h-4 text-brand-highlight mr-2" />
            Upcoming Booking
          </h4>

          {isLoading ? (
            <div className="bg-brand-card border border-brand-slate/20 rounded-xl p-6 h-56 animate-pulse-subtle flex flex-col justify-between">
              <div className="w-1/2 h-4 bg-brand-slate/30 rounded"></div>
              <div className="w-3/4 h-8 bg-brand-slate/30 rounded"></div>
              <div className="w-1/3 h-5 bg-brand-slate/30 rounded"></div>
            </div>
          ) : upcomingBooking ? (
            <div className="bg-brand-card border border-brand-slate/30 rounded-xl p-6 flex flex-col justify-between h-64 shadow-xl relative overflow-hidden group">
              {/* Highlight bar */}
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-brand-accent to-brand-highlight"></div>
              
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-brand-highlight uppercase tracking-widest font-bold bg-brand-highlight/10 px-2.5 py-1 rounded-full border border-brand-highlight/25">
                    {upcomingBooking.sport}
                  </span>
                  <span className="text-[10px] text-brand-slate flex items-center">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-500 mr-1" />
                    CONFIRMED
                  </span>
                </div>
                
                <div>
                  <h5 className="text-lg font-bold text-white group-hover:text-brand-highlight transition-colors">
                    {upcomingBooking.facility_name}
                  </h5>
                  <p className="text-xs text-brand-slate mt-1 flex items-center">
                    <MapPin className="w-3.5 h-3.5 mr-1" />
                    {upcomingBooking.location}
                  </p>
                </div>

                <div className="p-3 bg-brand-navy/60 rounded-lg border border-brand-slate/15 flex justify-between items-center text-xs">
                  <div className="text-left">
                    <p className="text-brand-slate text-[10px]">Date</p>
                    <p className="font-semibold text-white mt-0.5">
                      {new Date(upcomingBooking.booking_date).toLocaleDateString('en-US', { day: 'numeric', month: 'short' })}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-brand-slate text-[10px]">Slot Time</p>
                    <p className="font-semibold text-white mt-0.5">{upcomingBooking.slot_time}</p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-brand-slate/10 mt-auto">
                <span className="text-[10px] text-brand-slate">
                  ID: <span className="font-mono">{upcomingBooking.id}</span>
                </span>
                <div className="flex space-x-2">
                  <button 
                    onClick={() => router.push(`/facility/${upcomingBooking.facility_id}`)}
                    className="px-3 py-1.5 bg-brand-navy border border-brand-slate/30 hover:border-brand-slate/60 text-xs font-semibold rounded-md transition-colors"
                  >
                    View Court
                  </button>
                  <button 
                    onClick={() => handleCancelBooking(upcomingBooking.id)}
                    className="px-3 py-1.5 bg-red-950/20 text-red-400 hover:bg-red-950/40 border border-red-500/20 hover:border-red-500/40 text-xs font-semibold rounded-md transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-brand-card/40 border border-dashed border-brand-slate/30 rounded-xl p-8 flex flex-col items-center justify-center text-center h-64">
              <AlertCircle className="w-8 h-8 text-brand-slate mb-2" />
              <p className="text-xs font-semibold text-white">No Upcoming Bookings</p>
              <p className="text-[11px] text-brand-slate mt-1 max-w-[200px]">
                You don't have any reservations scheduled for today.
              </p>
              <button 
                onClick={() => setSelectedSport('All')}
                className="mt-4 px-4 py-2 bg-brand-accent text-white text-xs font-semibold rounded-lg shadow-md hover:bg-brand-accent/90"
              >
                Browse Courts
              </button>
            </div>
          )}
        </div>

        {/* Right 2 Columns: Popular Right Now */}
        <div className="lg:col-span-2 space-y-4">
          <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center justify-between">
            <span className="flex items-center">
              <TrendingUp className="w-4 h-4 text-brand-highlight mr-2" />
              Popular Right Now
            </span>
            <span className="text-xs text-brand-slate lowercase font-normal">
              Showing {filteredFacilities.length} facilities
            </span>
          </h4>

          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[1, 2].map((n) => (
                <div key={n} className="bg-brand-card border border-brand-slate/20 rounded-xl p-6 h-60 animate-pulse-subtle flex flex-col justify-between">
                  <div className="h-28 bg-brand-slate/20 rounded-lg"></div>
                  <div className="h-4 bg-brand-slate/30 rounded w-3/4"></div>
                  <div className="h-6 bg-brand-slate/30 rounded w-1/3"></div>
                </div>
              ))}
            </div>
          ) : filteredFacilities.length === 0 ? (
            <div className="bg-brand-card/30 border border-brand-slate/20 rounded-xl p-12 text-center flex flex-col items-center justify-center">
              <p className="text-xs text-brand-slate">No facilities match your active search filters.</p>
              <button 
                onClick={() => { setSearchQuery(''); setSelectedSport('All'); }}
                className="mt-3 px-3.5 py-1.5 bg-brand-card border border-brand-slate/30 rounded-lg text-xs font-semibold text-white hover:bg-brand-slate/20"
              >
                Clear Search Filter
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredFacilities.map((facility) => {
                const isClosed = facility.status === 'CLOSED';
                const isMaintenance = facility.status === 'MAINTENANCE';
                
                return (
                  <div 
                    key={facility.id} 
                    className="bg-brand-card border border-brand-slate/25 hover:border-brand-slate/50 rounded-xl overflow-hidden flex flex-col shadow-lg transition-all duration-300 hover:-translate-y-0.5 group"
                  >
                    {/* Visual Thumb */}
                    <div className="h-32 bg-brand-navy/60 relative overflow-hidden">
                      <img 
                        src={facility.image_url || 'https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0'} 
                        alt={facility.name} 
                        className="w-full h-full object-cover opacity-60 group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute top-3 left-3 bg-brand-navy/80 border border-brand-slate/30 px-2 py-0.5 rounded text-[10px] text-white font-semibold">
                        {facility.sport}
                      </div>

                      {/* Status pill */}
                      <div className="absolute top-3 right-3">
                        {isClosed ? (
                          <span className="bg-red-950/80 border border-red-500/30 text-red-300 px-2 py-0.5 rounded text-[10px] font-semibold">
                            CLOSED
                          </span>
                        ) : isMaintenance ? (
                          <span className="bg-brand-orange/20 border border-brand-orange/40 text-brand-orange px-2 py-0.5 rounded text-[10px] font-semibold animate-pulse-subtle">
                            MAINTENANCE
                          </span>
                        ) : (
                          <span className="bg-emerald-950/80 border border-emerald-500/30 text-emerald-300 px-2 py-0.5 rounded text-[10px] font-semibold">
                            ● OPEN
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Metadata */}
                    <div className="p-5 flex-1 flex flex-col justify-between">
                      <div className="space-y-1">
                        <h5 className="font-bold text-white group-hover:text-brand-highlight transition-colors">
                          {facility.name}
                        </h5>
                        <p className="text-[11px] text-brand-slate flex items-center">
                          <MapPin className="w-3.5 h-3.5 mr-0.5 text-brand-slate" />
                          {facility.location}
                        </p>
                      </div>

                      {/* Utilization bar */}
                      <div className="mt-4 space-y-1">
                        <div className="flex justify-between text-[9px] text-brand-slate">
                          <span>Peak Utilization</span>
                          <span className="font-semibold text-brand-highlight">{facility.utilization || 65}%</span>
                        </div>
                        <div className="w-full h-1 bg-brand-navy rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-gradient-to-r from-brand-accent to-brand-highlight rounded-full" 
                            style={{ width: `${facility.utilization || 65}%` }}
                          ></div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-4 mt-4 border-t border-brand-slate/10">
                        <span className="text-[10px] text-brand-slate">
                          Capacity: <span className="text-white font-medium">{facility.capacity} pax</span>
                        </span>
                        
                        <button
                          onClick={() => router.push(`/facility/${facility.id}`)}
                          disabled={isClosed}
                          className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all duration-200 flex items-center ${
                            isClosed 
                              ? 'bg-brand-slate/10 text-brand-slate border border-brand-slate/20 cursor-not-allowed'
                              : 'bg-brand-accent hover:bg-brand-accent/90 text-white shadow-md shadow-brand-accent/10 hover:shadow-brand-accent/20'
                          }`}
                        >
                          <span>Book Court</span>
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
      </div>
    </div>
  );
}
