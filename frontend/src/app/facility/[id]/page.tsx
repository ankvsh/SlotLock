"use client";

import React, { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { 
  MapPin, 
  Clock, 
  CheckCircle, 
  AlertCircle, 
  ChevronLeft,
  Calendar,
  Sparkles,
  Info,
  Users,
  AlertTriangle,
  Users2
} from 'lucide-react';
import { api } from '../../../lib/api';
import { useSocket } from '../../../hooks/useSocket';

export default function FacilityDetail() {
  const router = useRouter();
  const params = useParams();
  const facilityId = params.id as string;
  const userId = 'student_1'; // Active student user ID
  
  // Date Selection (Today, Tomorrow, Day After)
  const todayStr = new Date().toISOString().split('T')[0];
  const tomorrowStr = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const dayAfterStr = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [facility, setFacility] = useState<any>(null);
  const [grid, setGrid] = useState<any[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [bookingProgress, setBookingProgress] = useState(false);
  const [successBookingId, setSuccessBookingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [alternativeRecs, setAlternativeRecs] = useState<any[]>([]);

  // Load facility info and slots availability
  const loadData = async () => {
    try {
      setIsLoading(true);
      const res = await api.getAvailability(facilityId, selectedDate, userId);
      setFacility(res.facility);
      setGrid(res.grid);
      setErrorMessage(null);
    } catch (error: any) {
      console.error(error);
      setErrorMessage(error.message || 'Failed to load availability grid.');
    } finally {
      setIsLoading(false);
    }
  };

  // Re-fetch recommendations when availability grid changes
  const loadRecommendations = async () => {
    if (!facility) return;
    try {
      const allFacilities = await api.getFacilities();
      // Filter other facilities of same sport or same location
      const otherFacs = allFacilities.filter((f: any) => f.id !== facilityId);
      
      const recs: any[] = [];

      // Rec 1: Same sport, same time, alternative facility
      const sameSportFac = otherFacs.find((f: any) => f.sport === facility.sport);
      if (sameSportFac && selectedSlot) {
        recs.push({
          type: 'Same sport · Same time',
          facilityId: sameSportFac.id,
          facilityName: sameSportFac.name,
          slot: selectedSlot,
          tag: 'RECOMMENDED'
        });
      }

      // Rec 2: Same facility, next hour
      if (selectedSlot) {
        const slotIdx = grid.findIndex(g => g.slot === selectedSlot);
        if (slotIdx > -1 && slotIdx < grid.length - 1) {
          const nextSlot = grid[slotIdx + 1].slot;
          recs.push({
            type: 'Same facility · +1 hour',
            facilityId: facilityId,
            facilityName: facility.name,
            slot: nextSlot,
            tag: 'LATER SLOT'
          });
        }
      }

      // Rec 3: Same sport, alternative facility, next hour
      if (sameSportFac && selectedSlot) {
        const slotIdx = grid.findIndex(g => g.slot === selectedSlot);
        if (slotIdx > -1 && slotIdx < grid.length - 1) {
          const nextSlot = grid[slotIdx + 1].slot;
          recs.push({
            type: 'Same sport · +1 hour',
            facilityId: sameSportFac.id,
            facilityName: sameSportFac.name,
            slot: nextSlot,
            tag: 'ALTERNATIVE'
          });
        }
      }

      setAlternativeRecs(recs.slice(0, 3));
    } catch (e) {
      // ignore
    }
  };

  useEffect(() => {
    loadData();
    setSelectedSlot(null);
  }, [selectedDate, facilityId]);

  useEffect(() => {
    if (facility) {
      loadRecommendations();
    }
  }, [facility, selectedSlot]);

  // Live WebSocket updates
  useSocket(
    userId,
    (update) => {
      // If the update matches the facility and date we are viewing
      if (update.facilityId === facilityId && update.date === selectedDate) {
        setGrid((prevGrid) =>
          prevGrid.map((item) => {
            if (item.slot === update.slotTime) {
              // If it was just booked, show notification state
              return {
                ...item,
                status: update.status === 'FULL' ? 'FULL' : 'AVAILABLE',
                // If it becomes full and we had it selected, we clear selection and trigger alternatives recommendation
                ...(update.status === 'FULL' && selectedSlot === item.slot ? { status: 'FULL' } : {}),
              };
            }
            return item;
          })
        );

        if (update.status === 'FULL' && selectedSlot === update.slotTime) {
          // Alert user that slot was just taken
          setErrorMessage('Sorry, this slot was just booked by another student.');
          setSelectedSlot(null);
        }
      }
    },
    (notif) => {
      // Reload on waitlist promotions or updates
      loadData();
    }
  );

  const handleSlotClick = (slot: any) => {
    if (slot.status === 'MAINTENANCE') return;
    
    if (slot.status === 'BOOKED') {
      // Offer cancel booking option directly
      if (confirm('You have already booked this slot. Do you want to cancel it?')) {
        handleCancel(slot.bookingId);
      }
      return;
    }

    if (slot.status === 'FULL') {
      // Set slot as selected to show "Join Waitlist"
      setSelectedSlot(slot.slot);
      setErrorMessage(null);
      return;
    }

    setSelectedSlot(slot.slot);
    setErrorMessage(null);
  };

  const handleCancel = async (bookingId: string) => {
    try {
      await api.cancelBooking(bookingId, userId);
      loadData();
      setSelectedSlot(null);
    } catch (error: any) {
      alert(error.message);
    }
  };

  const handleConfirmBooking = async () => {
    if (!selectedSlot) return;
    
    setBookingProgress(true);
    setErrorMessage(null);

    // Generate unique client idempotency key
    const uniqueId = `key-${userId}-${facilityId}-${selectedDate}-${selectedSlot.replace(':', '')}-${Date.now()}`;

    try {
      const result = await api.createBooking(userId, facilityId, selectedDate, selectedSlot, uniqueId);
      setSuccessBookingId(result.id);
      
      // Emit update via socket is handled server-side, but let's refresh locally
      // After confirmation, we can show booking success card or redirect
    } catch (error: any) {
      // Handle conflict 409
      setErrorMessage(error.message || 'This slot is no longer available. Please select an alternative.');
      // Refresh list to show slot status updated (concurrency result)
      const res = await api.getAvailability(facilityId, selectedDate, userId);
      setGrid(res.grid);
    } finally {
      setBookingProgress(false);
    }
  };

  const handleJoinWaitlist = async () => {
    if (!selectedSlot) return;
    setBookingProgress(true);
    try {
      await api.joinWaitlist(userId, facilityId, selectedDate, selectedSlot);
      alert('You have successfully joined the waitlist! You will be automatically booked and notified if the slot becomes available.');
      loadData();
      setSelectedSlot(null);
    } catch (error: any) {
      setErrorMessage(error.message);
    } finally {
      setBookingProgress(false);
    }
  };

  const handleLeaveWaitlist = async () => {
    if (!selectedSlot) return;
    setBookingProgress(true);
    try {
      await api.leaveWaitlist(userId, facilityId, selectedDate, selectedSlot);
      alert('You have left the waitlist.');
      loadData();
      setSelectedSlot(null);
    } catch (error: any) {
      setErrorMessage(error.message);
    } finally {
      setBookingProgress(false);
    }
  };

  const selectedSlotData = grid.find(g => g.slot === selectedSlot);

  // Render Success Page
  if (successBookingId) {
    return (
      <div className="max-w-md mx-auto bg-brand-card border border-brand-slate/30 rounded-2xl p-8 text-center shadow-2xl animate-fadeIn space-y-6">
        <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mx-auto text-emerald-400">
          <CheckCircle className="w-8 h-8" />
        </div>
        
        <div className="space-y-2">
          <h2 className="text-xl font-bold text-white">Booking Confirmed</h2>
          <p className="text-xs text-brand-slate">Your booking has been successfully secured.</p>
        </div>

        <div className="bg-brand-navy/60 rounded-xl p-5 border border-brand-slate/15 space-y-3.5 text-xs text-left">
          <div className="flex justify-between border-b border-brand-slate/10 pb-2.5">
            <span className="text-brand-slate">Facility:</span>
            <span className="font-semibold text-white">{facility?.name}</span>
          </div>
          <div className="flex justify-between border-b border-brand-slate/10 pb-2.5">
            <span className="text-brand-slate">Date:</span>
            <span className="font-semibold text-white">
              {new Date(selectedDate).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' })}
            </span>
          </div>
          <div className="flex justify-between border-b border-brand-slate/10 pb-2.5">
            <span className="text-brand-slate">Time Slot:</span>
            <span className="font-semibold text-white">{selectedSlot}</span>
          </div>
          <div className="flex justify-between border-b border-brand-slate/10 pb-2.5">
            <span className="text-brand-slate">Student:</span>
            <span className="font-semibold text-white">Ankush</span>
          </div>
          <div className="flex justify-between">
            <span className="text-brand-slate">Booking ID:</span>
            <span className="font-mono font-bold text-brand-highlight">{successBookingId}</span>
          </div>
        </div>

        <div className="flex gap-4 pt-2">
          <button 
            onClick={() => {
              // Add to calendar simulation
              alert('Calendar event (.ics) generated!');
            }}
            className="flex-1 py-2.5 bg-brand-navy hover:bg-brand-slate/30 border border-brand-slate/30 text-xs font-semibold rounded-lg transition-colors"
          >
            Add to Calendar
          </button>
          
          <button 
            onClick={() => router.push('/bookings')}
            className="flex-1 py-2.5 bg-brand-accent hover:bg-brand-accent/90 text-xs font-semibold text-white rounded-lg shadow-md transition-colors"
          >
            View My Bookings
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Back button */}
      <button 
        onClick={() => router.back()}
        className="flex items-center text-xs font-semibold text-brand-slate hover:text-white transition-colors"
      >
        <ChevronLeft className="w-4.5 h-4.5 mr-1" />
        Back to search
      </button>

      {/* Main Grid: Details & Slot Selection */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left 2 Columns: Facility Info & Slots Grid */}
        <div className="lg:col-span-2 space-y-6">
          {isLoading ? (
            <div className="bg-brand-card border border-brand-slate/20 rounded-xl p-8 h-[500px] animate-pulse-subtle">
              <div className="h-6 bg-brand-slate/30 rounded w-1/3 mb-4"></div>
              <div className="h-4 bg-brand-slate/20 rounded w-1/4 mb-8"></div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {[1, 2, 3, 4, 5, 6].map(n => <div key={n} className="h-16 bg-brand-slate/20 rounded-lg"></div>)}
              </div>
            </div>
          ) : (
            <div className="bg-brand-card border border-brand-slate/25 rounded-2xl overflow-hidden shadow-xl">
              {/* Cover Image */}
              <div className="h-56 relative bg-brand-navy/80">
                <img 
                  src={facility?.image_url} 
                  alt={facility?.name} 
                  className="w-full h-full object-cover opacity-60"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-brand-card to-transparent"></div>
                <div className="absolute bottom-6 left-6 space-y-1">
                  <span className="text-[10px] text-brand-highlight bg-brand-highlight/10 border border-brand-highlight/25 px-2.5 py-0.5 rounded-full font-bold uppercase tracking-widest">
                    {facility?.sport}
                  </span>
                  <h2 className="text-xl md:text-2xl font-bold text-white tracking-tight mt-1">{facility?.name}</h2>
                  <p className="text-xs text-brand-slate flex items-center">
                    <MapPin className="w-3.5 h-3.5 mr-1" />
                    {facility?.location}
                  </p>
                </div>
              </div>

              {/* Facility Body */}
              <div className="p-6 md:p-8 space-y-8">
                {/* Description & Rules */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-xs leading-relaxed text-brand-text/80">
                  <div className="space-y-2.5">
                    <h4 className="font-bold text-white flex items-center">
                      <Info className="w-4 h-4 text-brand-highlight mr-2" />
                      About the Facility
                    </h4>
                    <p className="text-brand-slate">{facility?.description}</p>
                    <div className="flex items-center space-x-4 pt-3 text-[11px]">
                      <div className="flex items-center text-brand-highlight font-semibold">
                        <Users className="w-4 h-4 mr-1.5" />
                        Capacity: {facility?.capacity} Players
                      </div>
                    </div>
                  </div>

                  <div className="p-4 bg-brand-navy/60 border border-brand-slate/15 rounded-xl space-y-2.5">
                    <h4 className="font-bold text-white flex items-center">
                      <AlertTriangle className="w-4 h-4 text-brand-orange mr-2" />
                      Rules & Guidelines
                    </h4>
                    <p className="text-[11px] text-brand-slate whitespace-pre-line leading-relaxed">
                      {facility?.rules}
                    </p>
                  </div>
                </div>

                {/* Slots Area */}
                <div className="space-y-4 pt-4 border-t border-brand-slate/10">
                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center">
                      <Calendar className="w-4 h-4 text-brand-highlight mr-2" />
                      Slot Availability
                    </h3>

                    {/* Date Selector Row */}
                    <div className="flex bg-brand-navy p-1 rounded-lg border border-brand-slate/20">
                      {[
                        { label: 'Today', date: todayStr },
                        { label: 'Tomorrow', date: tomorrowStr },
                        { label: 'Day After', date: dayAfterStr },
                      ].map((d) => (
                        <button
                          key={d.label}
                          onClick={() => setSelectedDate(d.date)}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                            selectedDate === d.date 
                              ? 'bg-brand-card text-brand-highlight font-bold' 
                              : 'text-brand-slate hover:text-white'
                          }`}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Slots Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5">
                    {grid.map((s) => {
                      const isSelected = selectedSlot === s.slot;
                      const isAvailable = s.status === 'AVAILABLE';
                      const isBooked = s.status === 'BOOKED';
                      const isFull = s.status === 'FULL';
                      const isMaintenance = s.status === 'MAINTENANCE';

                      let bgClass = 'bg-brand-navy/40 hover:bg-brand-card text-brand-slate border-brand-slate/25';
                      let label = 'AVAILABLE';
                      let labelColor = 'text-emerald-400';

                      if (isSelected) {
                        bgClass = 'bg-brand-accent text-white border-brand-accent shadow-md shadow-brand-accent/20';
                      } else if (isBooked) {
                        bgClass = 'bg-emerald-950/20 border-emerald-500/30 text-emerald-400 font-medium cursor-pointer';
                        label = '✓ BOOKED BY YOU';
                        labelColor = 'text-emerald-400';
                      } else if (isFull) {
                        bgClass = 'bg-brand-card/70 border-brand-slate/15 text-brand-slate hover:bg-brand-card';
                        label = s.waitlistCount > 0 ? `FULL (Waitlist: ${s.waitlistCount})` : 'FULL';
                        labelColor = 'text-brand-slate';
                      } else if (isMaintenance) {
                        bgClass = 'bg-brand-orange/5 border-brand-orange/20 text-brand-orange/60 cursor-not-allowed';
                        label = 'MAINTENANCE';
                        labelColor = 'text-brand-orange/80';
                      }

                      return (
                        <button
                          key={s.slot}
                          onClick={() => handleSlotClick(s)}
                          disabled={isMaintenance}
                          className={`border p-3.5 rounded-xl flex flex-col items-center justify-center space-y-1.5 transition-all text-center leading-none ${bgClass}`}
                        >
                          <span className={`text-xs font-bold ${isSelected ? 'text-white' : 'text-white/95'}`}>
                            {s.slot}
                          </span>
                          {!isSelected && (
                            <span className={`text-[8px] font-bold tracking-wider uppercase ${labelColor}`}>
                              {label}
                            </span>
                          )}
                          {isSelected && (
                            <span className="text-[8px] font-bold tracking-widest text-brand-highlight uppercase animate-pulse-subtle">
                              SELECTED
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Alternatives Section */}
          {selectedSlotData && (selectedSlotData.status === 'FULL' || selectedSlotData.status === 'MAINTENANCE') && alternativeRecs.length > 0 && (
            <div className="bg-brand-card/50 border border-brand-slate/20 rounded-2xl p-6 space-y-4 animate-fadeIn shadow-xl">
              <div className="space-y-1">
                <h4 className="text-xs text-brand-orange font-bold uppercase tracking-wider flex items-center">
                  <AlertTriangle className="w-4 h-4 mr-1.5" />
                  This slot is no longer available.
                </h4>
                <p className="text-[11px] text-brand-slate">Here are other recommended options around this time:</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {alternativeRecs.map((rec, idx) => (
                  <div 
                    key={idx}
                    onClick={() => {
                      router.push(`/facility/${rec.facilityId}`);
                    }}
                    className="bg-brand-card border border-brand-slate/25 hover:border-brand-highlight/40 p-4 rounded-xl cursor-pointer text-left transition-all hover:-translate-y-0.5 group space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] text-brand-highlight bg-brand-highlight/10 px-2 py-0.5 rounded font-bold uppercase tracking-wider">
                        {rec.tag}
                      </span>
                      <span className="text-[9px] text-brand-slate">{rec.type}</span>
                    </div>

                    <div>
                      <h5 className="text-xs font-bold text-white group-hover:text-brand-highlight transition-colors">
                        {rec.facilityName}
                      </h5>
                      <p className="text-[10px] text-brand-slate mt-1 flex items-center">
                        <Clock className="w-3.5 h-3.5 mr-1" />
                        {rec.slot}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right 1 Column: Checkout Sidebar / Action Panel */}
        <div className="lg:col-span-1">
          {selectedSlot ? (
            <div className="bg-brand-card border border-brand-slate/30 rounded-2xl p-6 space-y-6 shadow-xl sticky top-6 animate-fadeIn">
              <div className="border-b border-brand-slate/15 pb-4">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center">
                  <Sparkles className="w-4.5 h-4.5 text-brand-highlight mr-2" />
                  {selectedSlotData?.status === 'FULL' ? 'Slot Waitlist' : 'Slot Booking'}
                </h3>
                <p className="text-[11px] text-brand-slate mt-1">Review the slot details and confirm below.</p>
              </div>

              {/* Slot card */}
              <div className="bg-brand-navy/60 border border-brand-slate/15 rounded-xl p-4.5 space-y-3.5 text-xs text-left">
                <div className="flex justify-between">
                  <span className="text-brand-slate">Facility:</span>
                  <span className="font-semibold text-white">{facility?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-brand-slate">Sport:</span>
                  <span className="font-semibold text-white">{facility?.sport}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-brand-slate">Date:</span>
                  <span className="font-semibold text-white">
                    {new Date(selectedDate).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-brand-slate">Time Slot:</span>
                  <span className="font-bold text-brand-highlight">{selectedSlot}</span>
                </div>
                <div className="flex justify-between border-t border-brand-slate/10 pt-3 mt-1.5">
                  <span className="text-brand-slate">User Name:</span>
                  <span className="font-semibold text-white">Ankush</span>
                </div>
              </div>

              {/* Errors & Alerts */}
              {errorMessage && (
                <div className="bg-red-950/20 border border-red-500/30 text-red-200 text-xs px-3.5 py-3 rounded-lg flex items-start space-x-2 animate-shake">
                  <AlertCircle className="w-4.5 h-4.5 text-red-400 flex-shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{errorMessage}</span>
                </div>
              )}

              {/* Policy Notes */}
              <div className="text-[10px] text-brand-slate bg-brand-navy/30 p-3 rounded-lg border border-brand-slate/10 leading-relaxed">
                {selectedSlotData?.status === 'FULL' ? (
                  <span>
                    <strong>Waitlist Queue</strong>: You will be placed in the waitlist queue. If the current slot owner cancels their booking, the next eligible student will be automatically promoted and notified.
                  </span>
                ) : (
                  <span>
                    <strong>Booking Policy</strong>: Student slot reservations are locked immediately. Cancellations are permitted up to 1 hour prior to play. Your slot is secured only after successful database transaction confirmation.
                  </span>
                )}
              </div>

              {/* Button */}
              {selectedSlotData?.status === 'FULL' ? (
                <button
                  onClick={handleJoinWaitlist}
                  disabled={bookingProgress}
                  className="w-full py-3 bg-brand-highlight hover:bg-brand-highlight/95 text-brand-navy font-bold text-xs rounded-xl shadow-lg shadow-brand-highlight/10 flex items-center justify-center transition-colors disabled:opacity-50"
                >
                  {bookingProgress ? 'Processing...' : 'JOIN WAITLIST'}
                </button>
              ) : (
                <button
                  onClick={handleConfirmBooking}
                  disabled={bookingProgress}
                  className="w-full py-3 bg-brand-accent hover:bg-brand-accent/90 text-white font-bold text-xs rounded-xl shadow-lg shadow-brand-accent/15 flex items-center justify-center transition-colors disabled:opacity-50"
                >
                  {bookingProgress ? 'Securing slot...' : 'CONFIRM BOOKING'}
                </button>
              )}
            </div>
          ) : (
            <div className="bg-brand-card/40 border border-dashed border-brand-slate/20 rounded-2xl p-8 text-center text-brand-slate flex flex-col items-center justify-center h-80 sticky top-6">
              <Calendar className="w-8 h-8 text-brand-slate/50 mb-2.5" />
              <p className="text-xs font-semibold text-white">Select a Time Slot</p>
              <p className="text-[11px] text-brand-slate mt-1 max-w-[200px]">
                Choose an available slot from the calendar grid on the left to see booking details.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
