import { useState, useEffect } from 'react';
import { doc, collection, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';

const DEFAULT_OPEN_DAYS = [3, 4, 5, 6, 0];
const DEFAULT_TIME_SLOTS = [
  '9:00 am', '10:00 am', '11:15 am', '12:30 pm',
  '1:45 pm', '3:00 pm', '4:15 pm', '5:30 pm'
];

export const AVAILABILITY_CACHE_KEY = 'bloom_availability_cache';

function readLocalCache() {
  try {
    const raw = localStorage.getItem(AVAILABILITY_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed.data;
  } catch {
    return null;
  }
}

export function bustAvailabilityCache() {
  try {
    localStorage.removeItem(AVAILABILITY_CACHE_KEY);
  } catch {}
}

export function useAvailability() {
  const [openDays, setOpenDays] = useState<number[]>(DEFAULT_OPEN_DAYS);
  const [timeSlots, setTimeSlots] = useState<string[]>(DEFAULT_TIME_SLOTS);
  const [bufferMinutes, setBufferMinutes] = useState<number>(15);
  const [maxBookingsPerSlot, setMaxBookingsPerSlot] = useState<number>(1);
  const [blockedDates, setBlockedDates] = useState<Record<string, { reason: string; blockedSlots: string[]; blockedSlotSources?: Record<string, 'manual' | 'occupancy' | 'buffer'>; source?: string }>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 1. Initial load from local cache if possible to minimize perceived load latency
    const cached = readLocalCache();
    if (cached) {
      if (Array.isArray(cached.openDays)) setOpenDays(cached.openDays);
      if (Array.isArray(cached.timeSlots)) setTimeSlots(cached.timeSlots);
      if (typeof cached.bufferMinutes === 'number') setBufferMinutes(cached.bufferMinutes);
      if (typeof cached.maxBookingsPerSlot === 'number') setMaxBookingsPerSlot(cached.maxBookingsPerSlot);
      if (cached.blockedDates) setBlockedDates(cached.blockedDates);
      setLoading(false);
    }

    let isConfigLoaded = false;
    let isBlockedLoaded = false;

    // Helper to update both state and local storage cache
    const updateCacheAndResolve = (updates: {
      openDays?: number[];
      timeSlots?: string[];
      bufferMinutes?: number;
      maxBookingsPerSlot?: number;
      blockedDates?: Record<string, { reason: string; blockedSlots: string[]; blockedSlotSources?: Record<string, 'manual' | 'occupancy' | 'buffer'>; source?: string }>;
    }) => {
      let currentCache: any = {};
      try {
        const raw = localStorage.getItem(AVAILABILITY_CACHE_KEY);
        if (raw) currentCache = JSON.parse(raw).data || {};
      } catch {}

      const newData = {
        openDays: updates.openDays ?? currentCache.openDays ?? DEFAULT_OPEN_DAYS,
        timeSlots: updates.timeSlots ?? currentCache.timeSlots ?? DEFAULT_TIME_SLOTS,
        bufferMinutes: updates.bufferMinutes ?? currentCache.bufferMinutes ?? 15,
        maxBookingsPerSlot: updates.maxBookingsPerSlot ?? currentCache.maxBookingsPerSlot ?? 1,
        blockedDates: updates.blockedDates ?? currentCache.blockedDates ?? {}
      };

      try {
        localStorage.setItem(AVAILABILITY_CACHE_KEY, JSON.stringify({
          ts: Date.now(),
          data: newData
        }));
      } catch {}

      if (isConfigLoaded && isBlockedLoaded) {
        setLoading(false);
      }
    };

    // 2. Set up real-time listener for Settings Config
    const unsubConfig = onSnapshot(
      doc(db, 'availabilitySettings', 'config'),
      (docSnap) => {
        const settings = docSnap.exists() ? docSnap.data() : null;
        const resolvedOpenDays = Array.isArray(settings?.openDays) ? settings.openDays : DEFAULT_OPEN_DAYS;
        const resolvedTimeSlots = Array.isArray(settings?.timeSlots) ? settings.timeSlots : DEFAULT_TIME_SLOTS;
        const resolvedBuffer = typeof settings?.bufferMinutes === 'number' ? settings.bufferMinutes : 15;
        const resolvedMax = typeof settings?.maxBookingsPerSlot === 'number' ? settings.maxBookingsPerSlot : 1;

        setOpenDays(resolvedOpenDays);
        setTimeSlots(resolvedTimeSlots);
        setBufferMinutes(resolvedBuffer);
        setMaxBookingsPerSlot(resolvedMax);

        isConfigLoaded = true;
        updateCacheAndResolve({
          openDays: resolvedOpenDays,
          timeSlots: resolvedTimeSlots,
          bufferMinutes: resolvedBuffer,
          maxBookingsPerSlot: resolvedMax
        });
      },
      (err) => {
        console.warn('Real-time listener config error:', err);
        isConfigLoaded = true;
        if (isBlockedLoaded) setLoading(false);
      }
    );

    // 3. Set up real-time listener for Blocked Dates
    const unsubBlocked = onSnapshot(
      collection(db, 'blockedDates'),
      (snapshot) => {
        const mapped: Record<string, { reason: string; blockedSlots: string[]; blockedSlotSources?: Record<string, 'manual' | 'occupancy' | 'buffer'>; source?: string }> = {};
        snapshot.forEach((d) => {
          const data = d.data();
          mapped[d.id] = {
            reason: data.reason || '',
            blockedSlots: Array.isArray(data.blockedSlots) ? data.blockedSlots : [],
            blockedSlotSources: data.blockedSlotSources || {},
            source: data.source || '',
          };
        });

        setBlockedDates(mapped);
        isBlockedLoaded = true;
        updateCacheAndResolve({ blockedDates: mapped });
      },
      (err) => {
        console.warn('Real-time listener blockedDates error:', err);
        isBlockedLoaded = true;
        if (isConfigLoaded) setLoading(false);
      }
    );

    return () => {
      unsubConfig();
      unsubBlocked();
    };
  }, []);

  return { openDays, timeSlots, blockedDates, bufferMinutes, maxBookingsPerSlot, loading };
}
