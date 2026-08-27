"use client";

import React, { useState, useEffect } from 'react';
import { 
  Wrench, 
  AlertTriangle, 
  CheckCircle, 
  Clock, 
  MapPin, 
  Calendar,
  AlertCircle
} from 'lucide-react';
import { api } from '../../../lib/api';
import { CAMPUS_SLOTS } from '../../../../../backend/src/services/facility.service'; // We can just duplicate the array in code for frontend

const frontendSlots = [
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

export default function AdminMaintenance() {
  const [facilities, setFacilities] = useState<any[]>([]);
  const [selectedFacilityId, setSelectedFacilityId] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedSlot, setSelectedSlot] = useState(frontendSlots[0]);
  const [reason, setReason] = useState('Surface maintenance');
  const [affectedBooking, setAffectedBooking] = useState<any>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Load facilities on mount
  useEffect(() => {
    api.getFacilities().then((data) => {
      setFacilities(data);
      if (data.length > 0) {
        setSelectedFacilityId(data[0].id);
      }
    });
  }, []);

  // Check if slot has active booking that would be affected
  const checkAffectedBooking = async () => {
    if (!selectedFacilityId || !selectedDate || !selectedSlot) return;
    setIsChecking(true);
    try {
      const res = await api.getAvailability(selectedFacilityId, selectedDate);
      const slotData = res.grid.find((g: any) => g.slot === selectedSlot);
      if (slotData && slotData.status === 'FULL') {
        // Fetch bookings to find who owns it
        const allBookings = await api.getAllBookings();
        const found = allBookings.find(
          (b: any) => b.facility_id === selectedFacilityId && 
                      b.booking_date.startsWith(selectedDate) && 
                      b.slot_time === selectedSlot && 
                      b.status === 'CONFIRMED'
        );
        setAffectedBooking(found || { id: 'Unknown', user_name: 'A student' });
      } else {
        setAffectedBooking(null);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsChecking(false);
    }
  };

  useEffect(() => {
    checkAffectedBooking();
  }, [selectedFacilityId, selectedDate, selectedSlot]);

  const handleBlockSlot = async () => {
    if (!selectedFacilityId || !selectedDate || !selectedSlot || !reason) {
      alert('Please fill in all parameters.');
      return;
    }
    
    setIsSubmitting(true);
    setSuccessMsg(null);
    try {
      const res = await api.blockMaintenance(selectedFacilityId, selectedDate, selectedSlot, reason);
      const count = res.cancelledBookingsCount || 0;
      setSuccessMsg(
        count > 0 
          ? `Slot successfully blocked for maintenance. ${count} active booking was automatically cancelled and student notified.`
          : 'Slot successfully blocked for maintenance. No bookings were affected.'
      );
      setReason('Surface maintenance');
      setAffectedBooking(null);
      // Refresh check
      setTimeout(() => setSuccessMsg(null), 8000);
    } catch (error: any) {
      alert('Failed to block slot: ' + error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header */}
      <div>
        <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">Maintenance management</h2>
        <p className="text-sm text-brand-slate mt-1">Block court times, handle surface maintenance, and cancel conflicts.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Blocker Form */}
        <div className="lg:col-span-2 bg-brand-card border border-brand-slate/25 rounded-2xl p-6 md:p-8 space-y-6 shadow-xl">
          <div className="border-b border-brand-slate/15 pb-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center">
              <Wrench className="w-4.5 h-4.5 text-brand-orange mr-2" />
              Schedule Maintenance Block
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Facility */}
            <div className="flex flex-col text-left space-y-1.5">
              <label className="text-[10px] text-brand-slate uppercase font-bold tracking-wider">Select Facility</label>
              <select
                value={selectedFacilityId}
                onChange={(e) => setSelectedFacilityId(e.target.value)}
                className="bg-brand-navy border border-brand-slate/30 rounded-lg px-3 py-2.5 text-xs text-white outline-none cursor-pointer focus:border-brand-orange transition-colors"
              >
                {facilities.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </div>

            {/* Date */}
            <div className="flex flex-col text-left space-y-1.5">
              <label className="text-[10px] text-brand-slate uppercase font-bold tracking-wider">Date</label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-brand-navy border border-brand-slate/30 rounded-lg px-3 py-2.5 text-xs text-white outline-none cursor-pointer focus:border-brand-orange transition-colors"
              />
            </div>

            {/* Slot */}
            <div className="flex flex-col text-left space-y-1.5">
              <label className="text-[10px] text-brand-slate uppercase font-bold tracking-wider">Time Slot</label>
              <select
                value={selectedSlot}
                onChange={(e) => setSelectedSlot(e.target.value)}
                className="bg-brand-navy border border-brand-slate/30 rounded-lg px-3 py-2.5 text-xs text-white outline-none cursor-pointer focus:border-brand-orange transition-colors"
              >
                {frontendSlots.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          {/* Reason */}
          <div className="flex flex-col text-left space-y-1.5">
            <label className="text-[10px] text-brand-slate uppercase font-bold tracking-wider">Closure Reason</label>
            <input
              type="text"
              placeholder="e.g. Surface cleaning, net replacement, floodlight repair..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="bg-brand-navy border border-brand-slate/30 rounded-lg px-3 py-2.5 text-xs text-white outline-none focus:border-brand-orange transition-colors"
            />
          </div>

          {/* Conflict Warnings */}
          {affectedBooking && (
            <div className="bg-brand-orange/10 border border-brand-orange/30 text-brand-orange text-xs p-4 rounded-xl space-y-2 animate-shake">
              <div className="flex items-center font-bold uppercase tracking-wider text-[10px]">
                <AlertTriangle className="w-4.5 h-4.5 text-brand-orange mr-1.5" />
                Existing Booking Conflict Affected
              </div>
              <p className="leading-relaxed">
                Student <strong>{affectedBooking.user_name}</strong> (ID: {affectedBooking.user_id}) has a confirmed booking for this slot (ID: {affectedBooking.id}). 
                Blocking this slot will <strong>automatically cancel</strong> their booking and send an email/notification alert.
              </p>
            </div>
          )}

          {/* Success messages */}
          {successMsg && (
            <div className="bg-emerald-950/20 border border-emerald-500/30 text-emerald-300 text-xs p-4 rounded-xl flex items-start space-x-2">
              <CheckCircle className="w-5 h-5 text-emerald-400 flex-shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="pt-2 border-t border-brand-slate/15 flex justify-end">
            <button
              onClick={handleBlockSlot}
              disabled={isSubmitting || isChecking}
              className="px-6 py-2.5 bg-brand-orange hover:bg-brand-orange/90 text-brand-navy font-bold text-xs rounded-lg shadow-lg shadow-brand-orange/15 transition-all disabled:opacity-50"
            >
              {isSubmitting ? 'Blocking slot...' : 'BLOCK SLOT'}
            </button>
          </div>
        </div>

        {/* Informational sidebar */}
        <div className="lg:col-span-1 bg-brand-card/40 border border-brand-slate/20 rounded-2xl p-6 space-y-5 shadow-lg text-xs leading-relaxed">
          <h4 className="font-bold text-white uppercase tracking-wider text-[11px] flex items-center">
            <Clock className="w-4 h-4 text-brand-highlight mr-2" />
            Active Closures
          </h4>
          
          <p className="text-brand-slate text-[11px]">
            Once a slot is blocked for maintenance:
          </p>
          <ul className="list-disc list-inside space-y-2 text-[11px] text-brand-slate pl-1">
            <li>Any confirmed booking is cancelled.</li>
            <li>Affected students receive immediate push alerts.</li>
            <li>The slot state switches to <span className="text-brand-orange font-semibold">MAINTENANCE</span>.</li>
            <li>All active waitlist registrants for this slot are removed and notified.</li>
            <li>WebSocket signals are fired to update campus browsers instantly.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
