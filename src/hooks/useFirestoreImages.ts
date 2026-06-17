import { useState, useEffect, createContext, useContext, ReactNode, createElement } from 'react';
import { collection, getDocs, query, orderBy, writeBatch, doc, getDocsFromCache } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { IMAGES, SERVICES } from '../data';
import { Service } from '../types';

const DEFAULT_SITE_IMAGES: Record<string, { url: string; updatedAt?: any }> = {
  hero:             { url: IMAGES.hero },
  secondary:        { url: IMAGES.secondary },
  leticia:          { url: IMAGES.leticia },
  studio:           { url: IMAGES.studio },
  lamination:       { url: IMAGES.lamination },
  dyeSculpt:        { url: IMAGES.dyeSculpt },
  cozyStudio:       { url: IMAGES.cozyStudio },
  eyeMask:          { url: IMAGES.eyeMask },
  beforeLamination: { url: IMAGES.beforeLamination },
  beforeSculpt:     { url: IMAGES.beforeSculpt },
};

const FALLBACK_GALLERY_ITEMS = [
  {
    id: 'g1',
    title: 'Full Face Lami — The Complete Transformation',
    serviceName: 'Full Face Lami',
    categories: ['lamination', 'tint'],
    type: 'slider' as const,
    isSlider: true,
    afterImg: IMAGES.lamination,
    beforeImg: IMAGES.beforeLamination,
    order: 1,
  },
  {
    id: 'g2',
    title: 'Classy Sculpt — Timeless Precision',
    serviceName: 'Classy Sculpt',
    categories: ['sculpt'],
    type: 'slider' as const,
    isSlider: true,
    afterImg: IMAGES.dyeSculpt,
    beforeImg: IMAGES.beforeSculpt,
    order: 2,
  },
  {
    id: 'g3',
    title: 'Signature Sculpt — Bespoke Tint & Shape',
    serviceName: 'Signature Sculpt',
    categories: ['tint', 'sculpt'],
    type: 'single' as const,
    imageUrl: IMAGES.dyeSculpt,
    order: 3,
  },
  {
    id: 'g4',
    title: 'Bare Lami — Fluffy Natural Lift',
    serviceName: 'Bare Lami',
    categories: ['lamination', 'sculpt'],
    type: 'single' as const,
    imageUrl: IMAGES.lamination,
    order: 4,
  },
  {
    id: 'g5',
    title: 'Under-Eye Mask — Luxury Collagen Indulgence',
    serviceName: 'Under-Eye Mask',
    categories: ['addon'],
    type: 'single' as const,
    imageUrl: IMAGES.eyeMask,
    order: 5,
  },
  {
    id: 'g6',
    title: 'Classy Sculpt — Refined Detail Work',
    serviceName: 'Classy Sculpt',
    categories: ['sculpt'],
    type: 'single' as const,
    imageUrl: IMAGES.hero,
    order: 6,
  },
];

const FALLBACK_INSTAGRAM_POSTS = [
  {
    id: 'ig1',
    img: IMAGES.lamination,
    link: 'https://www.instagram.com/thebrowmanorr/',
    caption: 'The Full Face Lami — lifted, set, and finished with a bespoke tint. This is brow artistry at its most refined. ✨ #TheBrowManor #BrowLamination',
    likes: '143',
    order: 1,
  },
  {
    id: 'ig2',
    img: IMAGES.dyeSculpt,
    link: 'https://www.instagram.com/thebrowmanorr/',
    caption: 'Every detail considered. Every hair intentional. The Signature Sculpt — Leticia\'s most beloved treatment. #TheBrowManor #SignatureSculpt',
    likes: '98',
    order: 2,
  },
  {
    id: 'ig3',
    img: IMAGES.eyeMask,
    link: 'https://www.instagram.com/thebrowmanorr/',
    caption: 'Brows perfected above, skin restored below. Our Under-Eye Mask luxury indulgence — because every detail matters. 🌿 #TheBrowManor #LuxuryIndulgence',
    likes: '185',
    order: 3,
  },
  {
    id: 'ig4',
    img: IMAGES.cozyStudio,
    link: 'https://www.instagram.com/thebrowmanorr/',
    caption: 'Step inside The Manor. North Lakes, QLD. One client. One artist. One unhurried hour entirely for you. 🏛️ #TheBrowManor #NorthLakes',
    likes: '112',
    order: 4,
  },
  {
    id: 'ig5',
    img: IMAGES.leticia,
    link: 'https://www.instagram.com/thebrowmanorr/',
    caption: 'Bare Lami before & after — the same brows, simply lifted and set into their most beautiful form. No tint, pure natural elegance. ☁️ #TheBrowManor #BareLami',
    likes: '231',
    order: 5,
  },
  {
    id: 'ig6',
    img: IMAGES.hero,
    link: 'https://www.instagram.com/thebrowmanorr/',
    caption: 'There are salons. And then there is The Manor. Precision brow artistry in North Lakes & Bongaree, QLD. Book your place. 👑 #TheBrowManor',
    likes: '154',
    order: 6,
  },
];

export function useFirestoreImages() {
  const [siteImages, setSiteImages] = useState<Record<string, { url: string; updatedAt?: any }>>(DEFAULT_SITE_IMAGES);
  const [galleryItems, setGalleryItems] = useState<any[]>(FALLBACK_GALLERY_ITEMS);
  const [instagramPosts, setInstagramPosts] = useState<any[]>(FALLBACK_INSTAGRAM_POSTS);
  const [instagramUsername, setInstagramUsername] = useState<string>('thebrowmanorr');
  const [services, setServices] = useState<Service[]>(SERVICES);
  const [loading, setLoading] = useState(false);
  const [silentRefreshing, setSilentRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);


  const fetchAll = async (forceNetwork = false) => {
    let resolvedCount = 0;
    const total = 4;
    const checkDone = () => {
      resolvedCount += 1;
      if (resolvedCount >= total) {
        setLoading(false);
        setSilentRefreshing(false);
      }
    };

    // ── siteImages ──────────────────────────────────────────────────────────────
    try {
      let snap;
      try {
        // Try cache first on repeat loads — skip if force refresh
        snap = forceNetwork
          ? await getDocs(collection(db, 'siteImages'))
          : await getDocsFromCache(collection(db, 'siteImages'));
      } catch {
        snap = await getDocs(collection(db, 'siteImages'));
      }
      const loaded: Record<string, { url: string; updatedAt?: any }> = { ...DEFAULT_SITE_IMAGES };
      let loadedUsername = 'thebrowmanorr';
      snap.forEach((docSnap) => {
        const data = docSnap.data();
        if (docSnap.id === 'instagramUsername') {
          if (data.username) loadedUsername = data.username;
        } else if (data.url) {
          loaded[docSnap.id] = { url: data.url, updatedAt: data.updatedAt };
        }
      });
      setSiteImages(loaded);
      setInstagramUsername(loadedUsername);
    } catch (err) {
      console.warn('siteImages fetch error — using defaults:', err);
    }
    checkDone();

    // ── galleryItems ────────────────────────────────────────────────────────────
    try {
      let snap;
      try {
        snap = forceNetwork
          ? await getDocs(collection(db, 'galleryItems'))
          : await getDocsFromCache(collection(db, 'galleryItems'));
      } catch {
        snap = await getDocs(collection(db, 'galleryItems'));
      }
      if (!snap.empty) {
        const items = snap.docs.map((d) => ({ id: d.id, ...d.data(), isSlider: d.data().type === 'slider' } as any));
        items.sort((a, b) => (Number(a.order) || 99) - (Number(b.order) || 99));
        setGalleryItems(items);
      } else {
        setGalleryItems(FALLBACK_GALLERY_ITEMS);
      }
    } catch (err) {
      console.warn('galleryItems fetch error — using fallback:', err);
    }
    checkDone();

    // ── instagramPosts ──────────────────────────────────────────────────────────
    try {
      let snap;
      try {
        snap = forceNetwork
          ? await getDocs(collection(db, 'instagramPosts'))
          : await getDocsFromCache(collection(db, 'instagramPosts'));
      } catch {
        snap = await getDocs(collection(db, 'instagramPosts'));
      }
      if (!snap.empty) {
        const items = snap.docs.map((d) => ({ id: d.id, ...d.data() } as any));
        items.sort((a, b) => (Number(a.order) || 99) - (Number(b.order) || 99));
        setInstagramPosts(items);
      } else {
        setInstagramPosts(FALLBACK_INSTAGRAM_POSTS);
      }
    } catch (err) {
      console.warn('instagramPosts fetch error — using fallback:', err);
    }
    checkDone();

    // ── services ────────────────────────────────────────────────────────────────
    try {
      let snap;
      try {
        snap = forceNetwork
          ? await getDocs(collection(db, 'services'))
          : await getDocsFromCache(collection(db, 'services'));
      } catch {
        snap = await getDocs(collection(db, 'services'));
      }
      if (!snap.empty) {
        const items = snap.docs.map((d) => ({ id: d.id, ...d.data() } as any));
        items.sort((a, b) => (Number(a.order) || 99) - (Number(b.order) || 99));
        setServices(items as Service[]);
      } else {
        // Seed defaults if collection is empty
        try {
          const batch = writeBatch(db);
          SERVICES.forEach((service, index) => {
            const { id, ...serviceData } = service;
            const serviceRef = doc(db, 'services', id);
            batch.set(serviceRef, { ...serviceData, order: index + 1 });
          });
          await batch.commit();
          if (import.meta.env.DEV) console.log('[useFirestoreImages] Default services seeded.');
        } catch (writeErr) {
          console.error('[useFirestoreImages] Error seeding default services:', writeErr);
        }
        setServices(SERVICES);
      }
    } catch (err) {
      console.warn('services fetch error — using fallback:', err);
    }
    checkDone();
  };

  useEffect(() => {
    fetchAll(true);
  }, []);

  // Exposed refresh — forces a network fetch, bypassing cache
  // Call this after any admin write to siteImages, galleryItems, instagramPosts, or services
  const refresh = () => {
    setSilentRefreshing(true);
    fetchAll(true);
  };

  return { siteImages, galleryItems, instagramPosts, instagramUsername, services, loading, error, refresh, silentRefreshing };
}

// ─── Shared Context ────────────────────────────────────────────────────────
// Wraps the entire public site so useFirestoreImages() reads from a single
// shared fetch instead of each component fetching independently.

interface FirestoreImagesContextValue {
  siteImages: Record<string, { url: string; updatedAt?: any }>;
  galleryItems: any[];
  instagramPosts: any[];
  instagramUsername: string;
  services: Service[];
  loading: boolean;
  error: string | null;
  refresh: () => void;
  silentRefreshing: boolean;
}

const FirestoreImagesContext = createContext<FirestoreImagesContextValue | null>(null);

export function FirestoreImagesProvider({
  children,
  value,
}: {
  children: ReactNode;
  value?: FirestoreImagesContextValue;
}) {
  const internal = useFirestoreImages();
  return createElement(
    FirestoreImagesContext.Provider,
    { value: value ?? internal },
    children
  );
}

export function useFirestoreImagesContext(): FirestoreImagesContextValue {
  const ctx = useContext(FirestoreImagesContext);
  if (!ctx) throw new Error('useFirestoreImagesContext must be used inside FirestoreImagesProvider');
  return ctx;
}
