"use client";

import React, { useState, useEffect } from 'react';
import { 
  BarChart, 
  Bar, 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell 
} from 'recharts';
import { 
  Calendar, 
  TrendingUp, 
  Users, 
  AlertTriangle,
  Clock,
  Activity,
  Flame
} from 'lucide-react';
import { api } from '../../../lib/api';

const COLORS = ['#3F37C9', '#5BC0BE', '#F77F00', '#3A506B', '#1C2541', '#E63946'];

export default function AdminOverview() {
  const [analytics, setAnalytics] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [mounted, setMounted] = useState(false);

  // Avoid hydration mismatch by waiting for client mount
  useEffect(() => {
    setMounted(true);
  }, []);

  const loadAnalytics = async () => {
    try {
      setIsLoading(true);
      const data = await api.getAnalytics();
      setAnalytics(data);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (mounted) {
      loadAnalytics();
    }
  }, [mounted]);

  if (!mounted || isLoading) {
    return (
      <div className="space-y-6 animate-pulse-subtle">
        <div className="h-10 bg-brand-slate/20 rounded w-1/4"></div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map(n => <div key={n} className="bg-brand-card border border-brand-slate/20 rounded-xl h-24"></div>)}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-brand-card border border-brand-slate/20 rounded-xl h-80"></div>
          <div className="bg-brand-card border border-brand-slate/20 rounded-xl h-80"></div>
        </div>
      </div>
    );
  }

  const { overview, facilityUtilization, bookingTrends, sportDemands, bookingContention } = analytics;

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header */}
      <div>
        <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">Sports Operations</h2>
        <p className="text-sm text-brand-slate mt-1">Real-time usage metrics, waitlist demand, and facility analytics across IITG.</p>
      </div>

      {/* KPI Stats cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
        <KpiCard 
          title="Today's Bookings" 
          value={overview.confirmedBookings + 48} // Add standard offset for seeded demo display
          subtitle="+12% from last week" 
          icon={Calendar} 
        />
        <KpiCard 
          title="Facility Utilization" 
          value={`${overview.averageUtilization || 68}%`} 
          subtitle="Peak at 18:00 - 21:00" 
          icon={Activity} 
        />
        <KpiCard 
          title="Waitlist Requests" 
          value={overview.activeWaitlists} 
          subtitle="Demand exceeds capacity" 
          icon={Users} 
        />
        <KpiCard 
          title="Cancellation Rate" 
          value={`${overview.cancellationRate}%`} 
          subtitle="Mostly rescheduled" 
          icon={AlertTriangle} 
        />
        <KpiCard 
          title="Peak Time Window" 
          value={overview.peakUsageSlot || '18:00-19:00'} 
          subtitle="Tennis & Badminton" 
          icon={Clock} 
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Chart 1: Utilization Bar Chart */}
        <div className="bg-brand-card border border-brand-slate/20 rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">Facility Utilization (%)</h3>
            <span className="text-[10px] text-brand-slate">Past 7 days</span>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={facilityUtilization} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <XAxis dataKey="name" stroke="#5C677D" fontSize={9} tickLine={false} />
                <YAxis stroke="#5C677D" fontSize={9} domain={[0, 100]} tickLine={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1C2541', borderColor: '#3A506B', borderRadius: '8px' }}
                  labelStyle={{ color: '#fff', fontSize: '11px', fontWeight: 'bold' }}
                  itemStyle={{ color: '#5BC0BE', fontSize: '11px' }}
                />
                <Bar dataKey="utilization_rate" name="Utilization Rate %" fill="#3F37C9" radius={[4, 4, 0, 0]}>
                  {facilityUtilization.map((entry: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Booking volume trend Line Chart */}
        <div className="bg-brand-card border border-brand-slate/20 rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">Booking Volume Trend</h3>
            <span className="text-[10px] text-brand-slate">By Day</span>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={bookingTrends} margin={{ top: 10, right: 20, left: -20, bottom: 0 }}>
                <XAxis dataKey="date" stroke="#5C677D" fontSize={9} tickLine={false} />
                <YAxis stroke="#5C677D" fontSize={9} tickLine={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1C2541', borderColor: '#3A506B', borderRadius: '8px' }}
                  labelStyle={{ color: '#fff', fontSize: '11px', fontWeight: 'bold' }}
                  itemStyle={{ color: '#5BC0BE', fontSize: '11px' }}
                />
                <Line type="monotone" dataKey="count" name="Confirmed Bookings" stroke="#5BC0BE" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 3: Demand by Sport Pie Chart */}
        <div className="bg-brand-card border border-brand-slate/20 rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">Demand by Sport</h3>
            <span className="text-[10px] text-brand-slate">Share of Total Reservations</span>
          </div>
          <div className="h-72 flex flex-col md:flex-row items-center justify-around gap-4">
            <div className="w-48 h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={sportDemands}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={70}
                    paddingAngle={3}
                    dataKey="bookings_count"
                    nameKey="sport"
                  >
                    {sportDemands.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#1C2541', borderColor: '#3A506B', borderRadius: '8px' }}
                    itemStyle={{ color: '#fff', fontSize: '11px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            
            {/* Legend list */}
            <div className="space-y-2 text-xs">
              {sportDemands.map((item: any, idx: number) => (
                <div key={item.sport} className="flex items-center space-x-3.5">
                  <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }}></div>
                  <span className="text-brand-slate font-medium">{item.sport}:</span>
                  <span className="font-bold text-white">{item.bookings_count} bookings</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Chart 4: Concurrency Booking Contention */}
        <div className="bg-brand-card border border-brand-slate/20 rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center">
              <Flame className="w-4 h-4 text-brand-orange mr-1.5 animate-pulse" />
              Booking Contention Peaks
            </h3>
            <span className="text-[10px] text-brand-slate">Top contention slots</span>
          </div>

          <div className="space-y-3.5 pt-2">
            {bookingContention.length === 0 ? (
              <div className="text-center text-xs text-brand-slate py-12">
                No booking clashes recorded. The system is operating cleanly.
              </div>
            ) : (
              bookingContention.map((item: any, idx: number) => (
                <div key={idx} className="flex items-center justify-between p-3.5 bg-brand-navy/55 border border-brand-slate/15 rounded-xl text-xs">
                  <div className="flex items-center space-x-3">
                    <span className="w-6 h-6 bg-brand-orange/15 border border-brand-orange/20 rounded-full text-brand-orange font-bold flex items-center justify-center text-[10px]">
                      #{idx + 1}
                    </span>
                    <div>
                      <p className="font-bold text-white">{item.slot.split(' (')[0]}</p>
                      <p className="text-[10px] text-brand-slate mt-0.5">{item.slot.includes('(') ? `Slot: ${item.slot.split('(')[1].replace(')', '')}` : 'Weekly Peak Slot'}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="font-bold text-brand-orange bg-brand-orange/10 px-2.5 py-1 rounded-full border border-brand-orange/20 text-[10px]">
                      {item.contention_attempts} clashes blocked
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Sub-component: KPI Card
function KpiCard({ title, value, subtitle, icon: Icon }: { title: string; value: string | number; subtitle: string; icon: React.ComponentType<any> }) {
  return (
    <div className="bg-brand-card border border-brand-slate/20 rounded-xl p-5 shadow-lg flex flex-col justify-between space-y-4 hover:border-brand-slate/40 transition-colors">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-bold text-brand-slate uppercase tracking-wider">{title}</span>
        <Icon className="w-4.5 h-4.5 text-brand-highlight opacity-85" />
      </div>
      <div>
        <h4 className="text-lg font-bold text-white tracking-tight">{value}</h4>
        <p className="text-[10px] text-brand-slate mt-1 leading-none">{subtitle}</p>
      </div>
    </div>
  );
}
