import React, { useState, useEffect } from 'react';
import { doc, onSnapshot, collection } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import OpenDaysEditor from './OpenDaysEditor';
import BlockedDatesManager from './BlockedDatesManager';
import TimeSlotsEditor from './TimeSlotsEditor';
import { CalendarDays, Clock, Lock } from 'lucide-react';

const DEFAULT_TIME_SLOTS = [
  '9:00 am', '10:00 am', '11:15 am', '12:30 pm',
  '1:45 pm', '3:00 pm', '4:15 pm', '5:30 pm'
];

export default function AvailabilitySection() {
  const [timeSlots, setTimeSlots] = useState<string[]>(DEFAULT_TIME_SLOTS);
  const [blockedDates, setBlockedDates] = useState<Record<string, { reason: string; blockedSlots: string[]; blockedSlotSources?: Record<string, 'manual' | 'occupancy' | 'buffer'>; source?: string }>>({});

  // Single onSnapshot for availabilitySettings/config — shared between
  // TimeSlotsEditor and BlockedDatesManager via props. Eliminates duplicate reads.
  // This is admin-only so a live listener is appropriate here.
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'availabilitySettings', 'config'),
      (snap) => {
        if (snap.exists() && Array.isArray(snap.data().timeSlots)) {
          setTimeSlots(snap.data().timeSlots);
        }
      },
      (err) => console.warn('AvailabilitySection config listener error:', err)
    );
    return () => unsub();
  }, []);

  // Live onSnapshot listener for blockedDates to show updates in real-time
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'blockedDates'),
      (snapshot) => {
        const mapped: Record<string, { reason: string; blockedSlots: string[]; blockedSlotSources?: Record<string, 'manual' | 'occupancy' | 'buffer'>; source?: string }> = {};
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          mapped[docSnap.id] = {
            reason: data.reason || '',
            blockedSlots: Array.isArray(data.blockedSlots) ? data.blockedSlots : [],
            blockedSlotSources: data.blockedSlotSources || {},
            source: data.source || '',
          };
        });
        setBlockedDates(mapped);
      },
      (err) => console.warn('AvailabilitySection blockedDates listener error:', err)
    );
    return () => unsub();
  }, []);

  const scrollToSection = (id: string) => {
    const elem = document.getElementById(id);
    if (elem) {
      const offset = 95;
      const elementPosition = elem.getBoundingClientRect().top;
      const offsetPosition = elementPosition + window.scrollY - offset;
      window.scrollTo({ top: offsetPosition, behavior: 'smooth' });
    }
  };

  return (
    <div className="space-y-12">

      {/* FLOATING SUB-NAVBAR CHIPS */}
      <div className="sticky top-0 sm:top-4 z-30 bg-[#FAF7F2]/90 backdrop-blur-md py-4 border-b border-cream-dark/25 flex flex-wrap gap-2.5">
        <button
          type="button"
          onClick={() => scrollToSection('open-days-scroll-mt')}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[10px] font-sans font-bold uppercase tracking-wider text-charcoal hover:text-sage transition-all bg-white border border-cream-dark/45 rounded-full cursor-pointer hover:border-sage shadow-3xs"
        >
          <CalendarDays className="w-3.5 h-3.5 text-rose" />
          <span>Open Days & Hours</span>
        </button>
        <button
          type="button"
          onClick={() => scrollToSection('blocked-dates-scroll-mt')}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[10px] font-sans font-bold uppercase tracking-wider text-charcoal hover:text-sage transition-all bg-white border border-cream-dark/45 rounded-full cursor-pointer hover:border-sage shadow-3xs"
        >
          <Lock className="w-3.5 h-3.5 text-sage" />
          <span>Blocked Dates</span>
        </button>
        <button
          type="button"
          onClick={() => scrollToSection('time-slots-scroll-mt')}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[10px] font-sans font-bold uppercase tracking-wider text-charcoal hover:text-sage transition-all bg-white border border-cream-dark/45 rounded-full cursor-pointer hover:border-sage shadow-3xs"
        >
          <Clock className="w-3.5 h-3.5 text-rose" />
          <span>Time Slots</span>
        </button>
      </div>

      {/* SECTION 1: OPEN DAYS & HOURS */}
      <div id="open-days-scroll-mt" className="scroll-mt-28">
        <OpenDaysEditor />
      </div>

      <div className="border-t border-cream-dark/35" />

      {/* SECTION 2: BLOCKED DATES */}
      <div id="blocked-dates-scroll-mt" className="scroll-mt-28">
        <BlockedDatesManager timeSlots={timeSlots} blockedDates={blockedDates} />
      </div>

      <div className="border-t border-cream-dark/35" />

      {/* SECTION 3: TIME SLOTS */}
      <div id="time-slots-scroll-mt" className="scroll-mt-28">
        <TimeSlotsEditor timeSlots={timeSlots} />
      </div>

    </div>
  );
}
