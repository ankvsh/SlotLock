"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Calendar, 
  MapPin, 
  Clock, 
  CheckCircle, 
  XCircle, 
  AlertTriangle,
  Search,
  ListOrdered
} from 'lucide-react';
import { api } from '../../lib/api';
import { useSocket } from '../../hooks/useSocket';

export default function MyBookings() {
  const router = useRouter();
  const userId = 'student_1';
  
  const [bookings, setBookings] = useState<any[]>([]);
  const [waitlists, setWaitlists] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'upcoming' | 'past' | 'cancelled' | 'waitlist'>('upcoming');
  const [isLoading, setIsLoading] = useState(true);

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [bookingsData, waitlistsData] = await Promise.all([
        api.getUserBookings(userId),
        api.getUserWaitlists(userId),
      ]);
      setBookings(bookingsData);
      setWaitlists(waitlistsData);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Socket sync
  useSocket(
    userId,
    undefined,
    () => {
      // Reload on any notification (e.g. waitlist promotion or cancel)
      loadData();
    }
  );

  const handleCancelBooking = async (bookingId: string) => {
    if (confirm('Are you sure you want to cancel this booking? If someone is on the waitlist, they will be promoted immediately.')) {
      try {
        await api.cancelBooking(bookingId, userId);
        loadData();
      } catch (error: any) {
        alert(error.message);
      }
    }
  };

  const handleLeaveWaitlist = async (entry: any) => {
    if (confirm('Are you sure you want to leave the waitlist for this slot?')) {
      try {
        await api.leaveWaitlist(userId, entry.facility_id, entry.booking_date, entry.slot_time);
        loadData();
      } catch (error: any) {
        alert(error.message);
      }
    }
  };

  const todayStr = new Date().toISOString().split('T')[0];

  const upcomingBookings = bookings.filter(
    (b) => b.status === 'CONFIRMED' && new Date(b.booking_date) >= new Date(new Date().setHours(0, 0, 0, 0))
  );

  const pastBookings = bookings.filter(
    (b) => b.status === 'CONFIRMED' && new Date(b.booking_date) < new Date(new Date().setHours(0, 0, 0, 0))
  );

  const cancelledBookings = bookings.filter((b) => b.status === 'CANCELLED');

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header */}
      <div>
        <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">My Reservations</h2>
        <p className="text-sm text-brand-slate mt-1">Track your booking history, waitlists, and cancellation status.</p>
      </div>

      {/* Tabs Row */}
      <div className="flex border-b border-brand-slate/20 gap-2.5 pb-px overflow-x-auto">
        {[
          { id: 'upcoming', label: 'Upcoming', count: upcomingBookings.length },
          { id: 'past', label: 'Past Games', count: pastBookings.length },
          { id: 'cancelled', label: 'Cancelled', count: cancelledBookings.length },
          { id: 'waitlist', label: 'Active Waitlists', count: waitlists.length },
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center space-x-2 pb-3 px-3 border-b-2 font-semibold text-xs tracking-wide transition-all ${
                isActive 
                  ? 'border-brand-highlight text-brand-highlight font-bold' 
                  : 'border-transparent text-brand-slate hover:text-white'
              }`}
            >
              <span>{tab.label}</span>
              <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold ${isActive ? 'bg-brand-highlight/25 text-brand-highlight' : 'bg-brand-slate/15 text-brand-slate'}`}>
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Main Content Pane */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div key={n} className="bg-brand-card border border-brand-slate/20 rounded-xl p-6 h-36 animate-pulse-subtle"></div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          
          {/* Upcoming tab */}
          {activeTab === 'upcoming' && (
            upcomingBookings.length === 0 ? (
              <EmptyState message="No upcoming reservations." action={() => router.push('/explore')} />
            ) : (
              upcomingBookings.map((b) => <BookingCard key={b.id} booking={b} onCancel={handleCancelBooking} canCancel />)
            )
          )}

          {/* Past tab */}
          {activeTab === 'past' && (
            pastBookings.length === 0 ? (
              <EmptyState message="No past bookings found." action={() => router.push('/explore')} />
            ) : (
              pastBookings.map((b) => <BookingCard key={b.id} booking={b} />)
            )
          )}

          {/* Cancelled tab */}
          {activeTab === 'cancelled' && (
            cancelledBookings.length === 0 ? (
              <EmptyState message="No cancelled bookings." action={() => router.push('/explore')} />
            ) : (
              cancelledBookings.map((b) => <BookingCard key={b.id} booking={b} isCancelled />)
            )
          )}

          {/* Waitlist tab */}
          {activeTab === 'waitlist' && (
            waitlists.length === 0 ? (
              <EmptyState message="You are not in any waitlists." action={() => router.push('/explore')} />
            ) : (
              waitlists.map((w) => (
                <div 
                  key={w.id}
                  className="bg-brand-card border border-brand-slate/20 rounded-xl p-5 md:p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-lg hover:border-brand-slate/30 transition-all"
                >
                  <div className="flex items-start space-x-4">
                    <div className="w-10 h-10 rounded-lg bg-brand-highlight/10 border border-brand-highlight/25 flex items-center justify-center text-brand-highlight flex-shrink-0">
                      <ListOrdered className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <h4 className="font-bold text-white text-sm">{w.facility_name}</h4>
                      <p className="text-[11px] text-brand-slate flex items-center">
                        <MapPin className="w-3.5 h-3.5 mr-0.5" />
                        {w.location} · {w.sport}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-4 text-xs">
                    <div className="p-2.5 bg-brand-navy/55 border border-brand-slate/15 rounded-lg flex items-center space-x-3.5">
                      <div>
                        <span className="text-brand-slate text-[9px] block">Date</span>
                        <span className="font-semibold text-white">
                          {new Date(w.booking_date).toLocaleDateString('en-US', { day: 'numeric', month: 'short' })}
                        </span>
                      </div>
                      <div className="border-l border-brand-slate/20 pl-3.5">
                        <span className="text-brand-slate text-[9px] block">Time Slot</span>
                        <span className="font-semibold text-brand-highlight">{w.slot_time}</span>
                      </div>
                    </div>

                    <div className="p-2.5 bg-brand-navy/55 border border-brand-slate/15 rounded-lg flex items-center justify-center">
                      <div className="text-center">
                        <span className="text-brand-slate text-[9px] block">Waitlist Spot</span>
                        <span className="font-bold text-white text-sm flex items-center justify-center mt-0.5">
                          #{w.position}
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() => handleLeaveWaitlist(w)}
                      className="px-4 py-2 bg-red-950/20 text-red-400 hover:bg-red-950/40 border border-red-500/25 hover:border-red-500/45 text-xs font-semibold rounded-lg self-center transition-colors"
                    >
                      Leave Waitlist
                    </button>
                  </div>
                </div>
              ))
            )
          )}
        </div>
      )}
    </div>
  );
}

// Sub-component: Empty State
function EmptyState({ message, action }: { message: string; action: () => void }) {
  return (
    <div className="bg-brand-card/40 border border-dashed border-brand-slate/20 rounded-2xl py-12 px-6 text-center max-w-sm mx-auto flex flex-col items-center justify-center space-y-4">
      <Calendar className="w-10 h-10 text-brand-slate" />
      <div>
        <p className="text-xs font-semibold text-white">{message}</p>
        <p className="text-[11px] text-brand-slate mt-1">Ready to book your next session?</p>
      </div>
      <button 
        onClick={action}
        className="px-4 py-2 bg-brand-accent hover:bg-brand-accent/90 text-xs font-semibold text-white rounded-lg transition-colors flex items-center"
      >
        <Search className="w-3.5 h-3.5 mr-1" />
        Find Facility
      </button>
    </div>
  );
}

// Sub-component: Booking Card
function BookingCard({ 
  booking, 
  onCancel, 
  canCancel = false, 
  isCancelled = false 
}: { 
  booking: any; 
  onCancel?: (id: string) => void; 
  canCancel?: boolean;
  isCancelled?: boolean;
}) {
  return (
    <div className="bg-brand-card border border-brand-slate/20 hover:border-brand-slate/30 rounded-xl p-5 md:p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-lg transition-all">
      <div className="flex items-start space-x-4">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
          isCancelled 
            ? 'bg-red-950/30 text-red-400 border border-red-500/20' 
            : 'bg-emerald-950/30 text-emerald-400 border border-emerald-500/20'
        }`}>
          <Calendar className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <h4 className="font-bold text-white text-sm">{booking.facility_name}</h4>
            <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
              isCancelled 
                ? 'bg-red-950 text-red-400 border border-red-500/20' 
                : 'bg-emerald-950 text-emerald-400 border border-emerald-500/20'
            }`}>
              {booking.status}
            </span>
          </div>
          <p className="text-[11px] text-brand-slate flex items-center">
            <MapPin className="w-3.5 h-3.5 mr-0.5" />
            {booking.location} · {booking.sport}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-4 text-xs w-full md:w-auto items-center justify-between md:justify-end">
        <div className="p-2.5 bg-brand-navy/55 border border-brand-slate/15 rounded-lg flex items-center space-x-3.5">
          <div>
            <span className="text-brand-slate text-[9px] block">Date</span>
            <span className="font-semibold text-white">
              {new Date(booking.booking_date).toLocaleDateString('en-US', { day: 'numeric', month: 'short' })}
            </span>
          </div>
          <div className="border-l border-brand-slate/20 pl-3.5">
            <span className="text-brand-slate text-[9px] block">Time Slot</span>
            <span className="font-semibold text-white">{booking.slot_time}</span>
          </div>
        </div>

        <div className="flex items-center space-x-4">
          <span className="text-[10px] text-brand-slate font-mono">
            ID: {booking.id}
          </span>
          {canCancel && onCancel && (
            <button
              onClick={() => onCancel(booking.id)}
              className="px-4 py-2 bg-red-950/20 text-red-400 hover:bg-red-950/40 border border-red-500/25 hover:border-red-500/45 text-xs font-semibold rounded-lg transition-colors animate-fadeIn"
            >
              Cancel Slot
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
