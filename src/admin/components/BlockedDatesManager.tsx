import React, { useState, useEffect } from 'react';
import { doc, setDoc, deleteDoc, writeBatch, serverTimestamp, onSnapshot, collection, query, where } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { bustAvailabilityCache } from '../../hooks/useAvailability';
import { BlockedDate } from '../../types';
import InlineForm from './InlineForm';
import ConfirmDelete from './ConfirmDelete';
import { Calendar, Plus, Edit2, AlertCircle, RefreshCw, X, Check, Lock, Unlock } from 'lucide-react';

const parseTimeSlotToMinutes = (timeStr: string): number => {
  const match = timeStr.match(/(\d+):(\d+)\s*(am|pm)/i);
  if (!match) return 0;
  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const period = match[3].toLowerCase();
  if (period === 'pm' && hours !== 12) hours += 12;
  if (period === 'am' && hours === 12) hours = 0;
  return hours * 60 + minutes;
};

interface Props {
  timeSlots: string[];
  blockedDates: Record<
    string,
    {
      reason: string;
      blockedSlots: string[];
      blockedSlotSources?: Record<string, 'manual' | 'occupancy' | 'buffer'>;
      source?: string;
    }
  >;
}

export default function BlockedDatesManager({ timeSlots, blockedDates }: Props) {
  const [isLoading, setIsLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Subscription states
  const [maxBookingsPerSlot, setMaxBookingsPerSlot] = useState<number>(1);
  const [bufferMinutes, setBufferMinutes] = useState<number>(15);
  const [bookings, setBookings] = useState<any[]>([]);

  useEffect(() => {
    // Listen to availability settings config to get current maxBookingsPerSlot & bufferMinutes
    const unsubConfig = onSnapshot(
      doc(db, 'availabilitySettings', 'config'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (typeof data.maxBookingsPerSlot === 'number') {
            setMaxBookingsPerSlot(data.maxBookingsPerSlot);
          }
          if (typeof data.bufferMinutes === 'number') {
            setBufferMinutes(data.bufferMinutes);
          }
        }
      },
      (err) => console.warn('BlockedDatesManager config error:', err)
    );

    // Listen to all confirmed bookings
    const unsubBookings = onSnapshot(
      query(collection(db, 'bookings'), where('status', '==', 'confirmed')),
      (snap) => {
        const list: any[] = [];
        snap.forEach((docSnap) => {
          list.push({
            id: docSnap.id,
            ...docSnap.data()
          });
        });
        setBookings(list);
      },
      (err) => console.warn('BlockedDatesManager bookings error:', err)
    );

    return () => {
      unsubConfig();
      unsubBookings();
    };
  }, []);

  // Accordion form state
  const [isOpen, setIsOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);

  // Form Fields
  const [dateStr, setDateStr] = useState('');
  const [reason, setReason] = useState('');
  const [blockType, setBlockType] = useState<'full' | 'partial'>('full');
  const [blockedSlots, setBlockedSlots] = useState<string[]>([]);

  // Calculate today in local YYYY-MM-DD
  const getTodayLocalDateStr = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const todayStr = getTodayLocalDateStr();

  // Combine dates from prop (blockedDates collection in firestore) and bookings
  const blockedDatesKeys = Object.keys(blockedDates);
  const bookedDatesKeys = Array.from(new Set<string>(bookings.map(b => b.date as string)));
  const allDateKeys: string[] = Array.from(new Set<string>([...blockedDatesKeys, ...bookedDatesKeys])).sort();

  const unifiedItems = allDateKeys.map((dateKey) => {
    const dbBlock = blockedDates[dateKey];
    
    // Group confirmed bookings for this date
    const dateBookings = bookings.filter((b) => b.date === dateKey);

    // Is there a manual full day block?
    const isManualFullDay = !!dbBlock && dbBlock.source !== 'booking' && dbBlock.blockedSlots.length === 0;

    // All unique time slots on this date that are either manually blocked, buffer-blocked, OR booked
    const manualBlockedSlots = dbBlock && dbBlock.blockedSlots
      ? dbBlock.blockedSlots.filter((slot) => {
          const bs = dbBlock.blockedSlotSources?.[slot] || (dbBlock?.source === 'booking' ? 'occupancy' : 'manual');
          return bs === 'manual';
        })
      : [];

    const bufferBlockedSlots = dbBlock && dbBlock.blockedSlots
      ? dbBlock.blockedSlots.filter((slot) => {
          const bs = dbBlock.blockedSlotSources?.[slot] || (dbBlock?.source === 'booking' ? 'occupancy' : 'manual');
          return bs === 'buffer';
        })
      : [];

    const bookedSlotsOnDate = Array.from(new Set<string>(dateBookings.map((b) => b.startTime as string)));

    const obedienceSlots = Array.from(new Set<string>([
      ...manualBlockedSlots,
      ...bufferBlockedSlots,
      ...bookedSlotsOnDate
    ])).sort((a, b) => {
      const idxA = timeSlots.indexOf(a);
      const idxB = timeSlots.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      return a.localeCompare(b);
    });

    const slotsInfo = obedienceSlots.map((slotTime) => {
      const isBlockedInDoc = !!dbBlock && dbBlock.blockedSlots.includes(slotTime);
      const blockSource = dbBlock?.blockedSlotSources?.[slotTime] || (dbBlock?.source === 'booking' ? 'occupancy' : 'manual');
      
      const slotBookings = dateBookings.filter((b) => b.startTime === slotTime);
      const count = slotBookings.length;

      // Determine displayState
      let displayState: 'open' | 'fully_booked' | 'manual' | 'buffer' = 'open';
      if (isBlockedInDoc) {
        if (blockSource === 'manual') {
          displayState = 'manual';
        } else if (blockSource === 'buffer') {
          if (count >= maxBookingsPerSlot && count > 0) {
            displayState = 'fully_booked';
          } else {
            displayState = 'buffer';
          }
        } else {
          // blockSource === 'occupancy'
          if (count >= maxBookingsPerSlot && count > 0) {
            displayState = 'fully_booked';
          } else {
            displayState = 'open';
          }
        }
      } else {
        if (count >= maxBookingsPerSlot && count > 0) {
          displayState = 'fully_booked';
        } else {
          displayState = 'open';
        }
      }

      let precedingTime: string | null = null;
      if (displayState === 'buffer') {
        const precedingBooking = dateBookings.find((b) => {
          const bStart = parseTimeSlotToMinutes(b.startTime as string);
          const bEndWithBuffer = bStart + (b.totalDuration || 45) + (bufferMinutes || 15);
          const slotStart = parseTimeSlotToMinutes(slotTime);
          return slotStart > bStart && slotStart < bEndWithBuffer;
        });
        precedingTime = precedingBooking ? precedingBooking.startTime : null;
      }

      return {
        time: slotTime,
        bookings: slotBookings,
        count,
        displayState,
        isManual: displayState === 'manual',
        isFull: displayState === 'fully_booked' || displayState === 'manual' || displayState === 'buffer',
        precedingTime,
      };
    });

    // Check lock icon condition: show lock only when at least one slot is fully booked
    // or when the date was manually blocked via "BLOCK A DATE"
    const isManuallyBlockedEntire = isManualFullDay || (!!dbBlock && dbBlock.source !== 'booking');
    const hasFullyBookedSlot = slotsInfo.some((s) => s.isFull && !s.isManual);
    const hasLockIcon = isManuallyBlockedEntire || hasFullyBookedSlot;

    // Get display reason
    let reasonText = '';
    if (dbBlock) {
      reasonText = dbBlock.reason || '';
    } else if (dateBookings.length > 0) {
      reasonText = 'Active client appointments';
    }

    return {
      id: dateKey,
      date: dateKey,
      isManualFullDay,
      slots: slotsInfo,
      hasLockIcon,
      reason: reasonText,
      dbBlockExists: !!dbBlock,
      dbBlockBlockedSlots: dbBlock ? dbBlock.blockedSlots : [],
    };
  });

  const upcomingBlocks = unifiedItems.filter((b) => b.date >= todayStr);
  const pastBlocks = unifiedItems.filter((b) => b.date < todayStr);

  const handleStartEdit = (item: any) => {
    startEditBlock({
      id: item.id,
      date: item.date,
      reason: item.reason,
      blockedSlots: item.dbBlockBlockedSlots || [],
    } as any);
  };

  const resetForm = () => {
    setDateStr('');
    setReason('');
    setBlockType('full');
    setBlockedSlots([]);
    setFormError(null);
    setEditId(null);
    setIsOpen(false);
  };

  const startAddBlock = () => {
    resetForm();
    setIsOpen(true);
  };

  const startEditBlock = (item: BlockedDate) => {
    setDateStr(item.date);
    setReason(item.reason || '');
    setBlockType(item.blockedSlots.length === 0 ? 'full' : 'partial');
    setBlockedSlots(item.blockedSlots);
    setFormError(null);
    setEditId(item.id);
    setIsOpen(true);
  };

  const handleToggleSlot = (slot: string) => {
    setBlockedSlots((prev) => {
      if (prev.includes(slot)) {
        return prev.filter((s) => s !== slot);
      } else {
        return [...prev, slot];
      }
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!dateStr) {
      setFormError('Please select a date.');
      return;
    }

    if (blockType === 'partial' && blockedSlots.length === 0) {
      setFormError('Please select at least one time slot to block, or switch to "Entire Day".');
      return;
    }

    // If editId is provided, the primary document key is target date. If editing date, deletes old doc
    const finalDocId = dateStr; // Format is YYYY-MM-DD
    setIsLoading(true);

    try {
      const batch = writeBatch(db);

      // If editing and date changed, delete the old document
      if (editId && editId !== finalDocId) {
        batch.delete(doc(db, 'blockedDates', editId));
      }

      // Build block sources map for newly/updated manual slots
      const sourcesMap: Record<string, 'manual'> = {};
      blockedSlots.forEach((s) => {
        sourcesMap[s] = 'manual';
      });

      // Set new/updated block definition
      batch.set(doc(db, 'blockedDates', finalDocId), {
        date: dateStr,
        reason: reason.trim(),
        blockedSlots: blockType === 'full' ? [] : blockedSlots,
        blockedSlotSources: sourcesMap,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      bustAvailabilityCache(); // invalidate public-site localStorage cache
      resetForm();
    } catch (err: any) {
      console.error(err);
      setFormError(err.message || 'Error occurred storing blocked date.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteBlock = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'blockedDates', id));
      bustAvailabilityCache(); // invalidate public-site localStorage cache
    } catch (err: any) {
      console.warn('Failed to delete blocked date document:', err);
    }
  };

  // Human date formatting avoiding TZ issues
  const formatBlockDate = (dateString: string) => {
    const parts = dateString.split('-');
    if (parts.length === 3) {
      const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      return d.toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    }
    return dateString;
  };



  if (isLoading) {
    return (
      <div className="bg-white border border-cream-dark/50 rounded-xs p-6 flex items-center justify-center py-12">
        <RefreshCw className="w-5 h-5 text-sage animate-spin mr-2" />
        <span className="text-sm font-sans font-light text-charcoal-light">Loading blocked calendar events...</span>
      </div>
    );
  }

  return (
    <section id="blocked-dates-section" className="scroll-mt-24 space-y-6">
      
      {/* HEADER SECTION */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-serif text-lg text-charcoal font-normal">Blocked Calendar Dates</h3>
          <p className="text-xs text-charcoal-light/80 font-light mt-0.5">
            Temporarily block full days or selected hourly time slots. Blocked times will hide from clients automatically.
          </p>
        </div>
        {!isOpen && (
          <button
            type="button"
            onClick={startAddBlock}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-sage hover:bg-sage-dark text-cream text-xs font-sans font-semibold uppercase tracking-wider rounded-xs transition-colors cursor-pointer self-start sm:self-center"
          >
            <Plus className="w-4 h-4" />
            <span>Block a Date</span>
          </button>
        )}
      </div>

      {/* BLOCK DATE ACTIVE ACCORDION FORM */}
      <InlineForm isOpen={isOpen} onClose={resetForm} title={editId ? `Edit Closed Schedule for ${formatBlockDate(editId)}` : 'Block Studio Date / Slot'}>
        <form onSubmit={handleSubmit} className="space-y-4 max-w-xl font-sans text-sm text-charcoal">
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* DATE INPUT */}
            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-charcoal-light">Select Date</label>
              <input
                type="date"
                required
                min={todayStr}
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-cream-dark rounded-xs bg-cream-light/35 focus:border-sage focus:outline-hidden"
              />
            </div>

            {/* OPTIONAL REASON */}
            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-charcoal-light">Reason (e.g. holiday, event) — Optional</label>
              <input
                type="text"
                placeholder="e.g. Public holiday or Personal day"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-cream-dark rounded-xs bg-cream-light/35 focus:border-sage focus:outline-hidden"
              />
            </div>
          </div>

          {/* BLOCK TYPE CHOICE */}
          <div className="space-y-1.5 pt-1">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-charcoal-light">Block Level Scope</label>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setBlockType('full')}
                className={`px-4 py-2 border rounded-xs text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                  blockType === 'full'
                    ? 'bg-sage border-sage text-cream'
                    : 'bg-cream-light border-cream-dark text-charcoal-light hover:bg-cream'
                }`}
              >
                Entire Day Unavailable
              </button>
              <button
                type="button"
                onClick={() => setBlockType('partial')}
                className={`px-4 py-2 border rounded-xs text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                  blockType === 'partial'
                    ? 'bg-sage border-sage text-cream'
                    : 'bg-cream-light border-cream-dark text-charcoal-light hover:bg-cream'
                }`}
              >
                Specific Appointment Slots Only
              </button>
            </div>
          </div>

          {/* SPECIFIC SLOTS CHECKBOX SELECTS */}
          {blockType === 'partial' && (
            <div className="p-4 border border-cream-dark/60 rounded-xs bg-cream-light/10 space-y-3 animate-fade-in">
              <span className="block text-xs font-bold uppercase tracking-wider text-charcoal">Select Slots to Disable</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {timeSlots.map((slot) => {
                  const isChecked = blockedSlots.includes(slot);
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => handleToggleSlot(slot)}
                      className={`p-2 border text-center transition-all cursor-pointer rounded-xs text-xs select-none ${
                        isChecked
                          ? 'bg-rose/10 border-rose/40 text-rose font-bold'
                          : 'bg-white border-cream-dark/60 text-charcoal-light hover:border-sage'
                      }`}
                    >
                      <span>{slot}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {formError && (
            <div className="p-3 bg-rose/5 border border-rose/10 text-rose rounded-xs text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={isLoading}
              onClick={resetForm}
              className="px-4 py-2 border border-cream-dark/60 text-xs font-sans font-semibold uppercase tracking-wider rounded-xs hover:bg-cream-light cursor-pointer text-charcoal"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-6 py-2 bg-sage hover:bg-sage-dark text-cream text-xs font-sans font-semibold uppercase tracking-wider rounded-xs transition-colors cursor-pointer flex items-center gap-2"
            >
              {isLoading && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
              <span>{editId ? 'Update Block' : 'Create Block'}</span>
            </button>
          </div>
        </form>
      </InlineForm>

      {/* ITEMS LIST RENDERING */}
      <div className="space-y-4">
        {unifiedItems.length === 0 ? (
          <div className="bg-cream-light/20 border border-dashed border-cream-dark/70 rounded-xs p-8 text-center text-charcoal-light/70 font-sans font-light">
            No calendar dates blocked currently. Studio availability is governed solely by the base open days.
          </div>
        ) : (
          <div className="space-y-6">
            
            {/* UPCOMING BLOCKS */}
            {upcomingBlocks.length > 0 && (
              <div className="space-y-3">
                <span className="block text-[10px] font-sans font-bold uppercase tracking-widest text-[#CFA39F] border-b border-cream-dark/25 pb-1">
                  Active & Upcoming Blocked Dates
                </span>
                <div className="grid grid-cols-1 gap-3">
                  {upcomingBlocks.map((item) => (
                    <div key={item.id} className="bg-white border border-cream-dark/50 rounded-xs p-4 flex flex-col md:flex-row items-stretch md:items-start justify-between gap-4 shadow-3xs">
                      
                      <div className="flex items-start gap-3.5 flex-1 min-w-0">
                        {item.hasLockIcon ? (
                          <div className="w-9 h-9 bg-rose/5 flex items-center justify-center rounded-xs shrink-0 border border-rose/15 text-rose self-start md:self-center">
                            <Lock className="w-4 h-4" />
                          </div>
                        ) : (
                          <div className="w-9 h-9 bg-amber-500/5 flex items-center justify-center rounded-xs shrink-0 border border-amber-500/15 text-amber-600 self-start md:self-center">
                            <Calendar className="w-4 h-4" />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="font-serif text-charcoal font-semibold text-md leading-tight">{formatBlockDate(item.date)}</p>
                          <div className="flex flex-wrap items-center gap-2 mt-1.5 mb-1">
                            
                            {/* Reason Tag */}
                            {item.reason && (
                              <span className="text-[10px] bg-charcoal/5 px-2 py-0.5 rounded-full font-semibold text-charcoal-light">
                                {item.reason}
                              </span>
                            )}

                            {/* Block Type tag */}
                            {item.isManualFullDay ? (
                              <span className="text-[9px] bg-rose/10 border border-rose/25 text-rose rounded-full px-2 py-0.5 font-bold uppercase tracking-wider">
                                Full Day block
                              </span>
                            ) : null}
                          </div>

                          {/* Specific list of slots and occupancies */}
                          {!item.isManualFullDay && item.slots.length > 0 && (
                            <div className="mt-3.5 space-y-2 border-t border-cream-dark/15 pt-3">
                              {item.slots.map((slot) => {
                                return (
                                  <div key={slot.time} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#FAF7F2]/40 p-2.5 rounded-xs border border-cream-dark/15">
                                    {/* Slot and Booking Information */}
                                    <div className="flex items-center gap-2.5 flex-wrap flex-1 min-w-0">
                                      <span className="text-[10px] font-sans font-bold bg-cream border border-cream-dark text-charcoal px-2 py-0.5 rounded-xs shrink-0">
                                        {slot.time}
                                      </span>
                                      {slot.displayState === 'buffer' ? (
                                        <span className="text-[11px] text-charcoal-light/50 font-sans italic font-light">
                                          Reserved as buffer after {slot.precedingTime || 'previous'} appointment
                                        </span>
                                      ) : slot.bookings.length > 0 ? (
                                        <span className="text-[11px] text-charcoal-light font-sans font-normal truncate">
                                          Booked — {slot.bookings.map(b => `${b.clientName} (${b.serviceName})`).join(', ')}
                                        </span>
                                      ) : (
                                        <span className="text-[11px] text-charcoal-light/50 font-sans italic font-light">
                                          Manually Blocked Slot
                                        </span>
                                      )}
                                    </div>

                                    {/* Action Status Badge */}
                                    <div className="shrink-0">
                                      {slot.displayState === 'manual' ? (
                                        <span className="text-[9px] bg-rose/10 border border-rose/25 text-rose rounded-full px-2.5 py-0.5 font-bold uppercase tracking-wider block w-fit whitespace-nowrap">
                                          MANUALLY BLOCKED{slot.count > 0 ? ` · ${slot.count}/${maxBookingsPerSlot} BOOKED` : ''}
                                        </span>
                                      ) : slot.displayState === 'fully_booked' ? (
                                        <span className="text-[9px] bg-orange-50 border border-orange-200 text-orange-800 rounded-full px-2.5 py-0.5 font-bold uppercase tracking-wider block w-fit whitespace-nowrap">
                                          SLOT FULLY BOOKED ({slot.count}/{maxBookingsPerSlot})
                                        </span>
                                      ) : slot.displayState === 'buffer' ? (
                                        <span className="text-[9px] bg-slate-100/70 border border-slate-200 text-slate-500 rounded-full px-2.5 py-0.5 font-bold uppercase tracking-wider block w-fit whitespace-nowrap">
                                          BUFFER GAP
                                        </span>
                                      ) : (
                                        <span className="text-[9px] bg-amber-500/10 border border-amber-500/25 text-amber-600 rounded-full px-2.5 py-0.5 font-bold uppercase tracking-wider block w-fit whitespace-nowrap">
                                          {slot.count}/{maxBookingsPerSlot} BOOKED — SLOT OPEN
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                        </div>
                      </div>

                      {item.dbBlockExists && (
                        <div className="flex items-center gap-2.5 shrink-0 self-end md:self-center">
                          <button
                            type="button"
                            onClick={() => handleStartEdit(item)}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-sans font-semibold uppercase tracking-wider rounded-xs border border-sage text-sage hover:bg-sage/5 transition-all cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <ConfirmDelete
                            onDelete={() => handleDeleteBlock(item.id)}
                            title="Remove block"
                          />
                        </div>
                      )}

                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* PAST BLOCKS DIVIDER & LIST */}
            {pastBlocks.length > 0 && (
              <div className="space-y-3 pt-2">
                <span className="block text-[10px] font-sans font-bold uppercase tracking-widest text-charcoal-light/40 border-b border-cream-dark/20 pb-1">
                  Muted History (Older Blocked Dates)
                </span>
                <div className="grid grid-cols-1 gap-2">
                  {pastBlocks.map((item) => (
                    <div key={item.id} className="bg-[#FAF7F2]/45 border border-cream-dark/30 rounded-xs p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 opacity-60">
                      
                      <div className="flex items-center gap-3">
                        <Unlock className="w-4 h-4 text-charcoal-light/35 shrink-0" />
                        <div>
                          <p className="font-serif text-charcoal-light font-normal text-sm line-through">{formatBlockDate(item.date)}</p>
                          <p className="text-[11px] font-light text-charcoal-light/50">{item.reason || 'Past blocked day'}</p>
                        </div>
                      </div>

                      {/* Simple deletion for past items */}
                      {item.dbBlockExists && (
                        <button
                          type="button"
                          onClick={() => handleDeleteBlock(item.id)}
                          className="text-[11px] font-sans font-semibold uppercase tracking-wider text-rose/70 hover:text-rose cursor-pointer self-end sm:self-center transition-colors"
                        >
                          Delete history
                        </button>
                      )}

                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>
        )}
      </div>

    </section>
  );
}
