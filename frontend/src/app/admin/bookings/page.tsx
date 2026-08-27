"use client";

import React, { useState, useEffect } from 'react';
import { 
  Search, 
  MapPin, 
  Calendar, 
  Trash2, 
  XCircle, 
  CheckCircle,
  Users2
} from 'lucide-react';
import { api } from '../../../lib/api';

export default function AdminBookings() {
  const [bookings, setBookings] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const loadBookings = async () => {
    try {
      setIsLoading(true);
      const data = await api.getAllBookings();
      setBookings(data);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadBookings();
  }, []);

  const handleCancelBooking = async (bookingId: string) => {
    if (confirm('Are you sure you want to cancel this booking? The user will be notified, and any waitlisted user will be promoted immediately.')) {
      try {
        // Admin acts on behalf, passing system role 'ADMIN'
        await api.cancelBooking(bookingId, 'admin_1', 'ADMIN');
        loadBookings();
      } catch (error: any) {
        alert(error.message);
      }
    }
  };

  const filteredBookings = bookings.filter(b => 
    b.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
    b.facility_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    b.user_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    b.user_email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-4 sm:space-y-0">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">Active Reservations</h2>
          <p className="text-sm text-brand-slate mt-1">Monitor all bookings, cancel slots, and audit active users.</p>
        </div>
        <div className="flex items-center bg-brand-card border border-brand-slate/20 rounded-lg px-3 py-1.5 focus-within:border-brand-accent w-full sm:w-64 transition-colors">
          <Search className="w-4 h-4 text-brand-slate mr-2 flex-shrink-0" />
          <input 
            type="text" 
            placeholder="Search booking ID, student..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="bg-transparent border-none outline-none text-xs text-brand-text placeholder-brand-slate w-full"
          />
        </div>
      </div>

      {/* Bookings Table */}
      {isLoading ? (
        <div className="bg-brand-card border border-brand-slate/20 rounded-xl p-8 h-80 animate-pulse-subtle"></div>
      ) : filteredBookings.length === 0 ? (
        <div className="bg-brand-card/30 border border-brand-slate/20 rounded-xl p-16 text-center max-w-sm mx-auto flex flex-col items-center justify-center space-y-3">
          <Users2 className="w-8 h-8 text-brand-slate" />
          <p className="text-xs font-semibold text-white">No Reservations Found</p>
          <p className="text-[11px] text-brand-slate leading-normal">
            No bookings match your query or have been created yet.
          </p>
        </div>
      ) : (
        <div className="bg-brand-card border border-brand-slate/25 rounded-2xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-brand-navy/60 border-b border-brand-slate/20 text-brand-slate uppercase font-bold tracking-widest text-[10px]">
                  <th className="p-4.5 pl-6">Booking ID</th>
                  <th className="p-4.5">Facility</th>
                  <th className="p-4.5">Date</th>
                  <th className="p-4.5">Time Slot</th>
                  <th className="p-4.5">Student Info</th>
                  <th className="p-4.5">Status</th>
                  <th className="p-4.5">Created At</th>
                  <th className="p-4.5 pr-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-slate/10">
                {filteredBookings.map((b) => {
                  const isConfirmed = b.status === 'CONFIRMED';
                  return (
                    <tr key={b.id} className="hover:bg-brand-navy/20 transition-colors">
                      <td className="p-4.5 pl-6 font-mono font-bold text-brand-highlight">{b.id}</td>
                      <td className="p-4.5 font-semibold text-white">{b.facility_name}</td>
                      <td className="p-4.5 text-brand-text">
                        {new Date(b.booking_date).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </td>
                      <td className="p-4.5 font-medium text-white">{b.slot_time}</td>
                      <td className="p-4.5">
                        <p className="font-semibold text-white">{b.user_name}</p>
                        <p className="text-[10px] text-brand-slate mt-0.5">{b.user_email}</p>
                      </td>
                      <td className="p-4.5">
                        {isConfirmed ? (
                          <span className="bg-emerald-950 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded text-[10px] font-bold">
                            CONFIRMED
                          </span>
                        ) : (
                          <span className="bg-red-950 text-red-400 border border-red-500/20 px-2 py-0.5 rounded text-[10px] font-bold">
                            CANCELLED
                          </span>
                        )}
                      </td>
                      <td className="p-4.5 text-brand-slate">
                        {new Date(b.created_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                      </td>
                      <td className="p-4.5 pr-6 text-right">
                        {isConfirmed ? (
                          <button
                            onClick={() => handleCancelBooking(b.id)}
                            className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-red-950/20 text-red-400 border border-red-500/20 hover:bg-red-950/40 hover:border-red-500/40 rounded-lg font-semibold text-[11px] transition-colors"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Cancel Slot</span>
                          </button>
                        ) : (
                          <span className="text-brand-slate text-[11px] font-medium italic">Cancelled</span>
                        )}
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
