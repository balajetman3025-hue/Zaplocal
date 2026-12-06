import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { API_BASE_URL, apiRequest, getApiToken, setApiToken } from '../lib/api.ts';
import { exchangeSupabaseToken, signOutSupabase, supabaseAuth } from '../lib/supabaseAuth.ts';
import type { AppNotification, CartItem, Driver, Product, Shop, User, UserRole } from '../types.ts';

export interface ToastMessage {
  id: string;
  title: string;
  message?: string;
  tone: 'success' | 'error' | 'info';
}

interface AppContextValue {
  user: User | null;
  shop: Shop | null;
  driver: Driver | null;
  token: string | null;
  activePortal: UserRole;
  setActivePortal: (portal: UserRole) => void;
  authLoading: boolean;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  loginWithPayload: (payload: { token: string; user: User; shop?: Shop | null; driver?: Driver | null }) => void;
  switchDemoPersona: (persona: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
  notifications: AppNotification[];
  unreadCount: number;
  markAllNotificationsRead: () => Promise<void>;
  toasts: ToastMessage[];
  pushToast: (title: string, message?: string, tone?: 'success' | 'error' | 'info') => void;
  dismissToast: (id: string) => void;
  cart: CartItem[];
  addToCart: (product: Product, variant?: string) => void;
  updateCartQty: (productId: string, variant: string, delta: number) => void;
  clearCart: () => void;
  cartShopId: string | null;
  cartSubtotal: number;
  cartCount: number;
  customerLocation: { label: string; address: string; lat: number; lng: number };
  setCustomerLocation: (loc: { label: string; address: string; lat: number; lng: number }) => void;
  socket: Socket | null;
  realtimeVersion: number;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [shop, setShop] = useState<Shop | null>(null);
  const [driver, setDriver] = useState<Driver | null>(null);
  const [token, setToken] = useState<string | null>(() => getApiToken());
  const [activePortal, setActivePortal] = useState<UserRole>('customer');
  const [authLoading, setAuthLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [realtimeVersion, setRealtimeVersion] = useState(0);

  const [customerLocation, setCustomerLocation] = useState({
    label: 'Indiranagar',
    address: '402 Violet Crest Apartments, HAL 2nd Stage, Indiranagar',
    lat: 12.9784,
    lng: 77.6408,
  });

  const socketRef = useRef<Socket | null>(null);

  const pushToast = useCallback((title: string, message?: string, tone: 'success' | 'error' | 'info' = 'info') => {
    const id = `tst_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await apiRequest<{ notifications: AppNotification[] }>('/notifications');
      setNotifications(res.notifications);
    } catch {
      // Ignore if unauthenticated
    }
  }, []);

  const loginWithPayload = useCallback(
    (payload: { token: string; user: User; shop?: Shop | null; driver?: Driver | null }) => {
      setApiToken(payload.token);
      setToken(payload.token);
      setUser(payload.user);
      setShop(payload.shop || null);
      setDriver(payload.driver || null);
      setActivePortal(payload.user.role);
      setAuthModalOpen(false);
    },
    []
  );

  const refreshProfile = useCallback(async () => {
    try {
      const data = await apiRequest<{ user: User; shop: Shop | null; driver: Driver | null }>('/auth/me');
      setUser(data.user);
      setShop(data.shop);
      setDriver(data.driver);
    } catch {
      // ignore
    }
  }, []);

  const switchDemoPersona = useCallback(
    async (persona: string) => {
      const res = await apiRequest<{ token: string; user: User; shop: Shop | null; driver: Driver | null }>(
        '/auth/demo-login',
        {
          method: 'POST',
          body: JSON.stringify({ persona }),
        }
      );
      loginWithPayload(res);
      pushToast(`Signed in as ${res.user.name}`, `Active portal: ${res.user.role.replace('_', ' ')}`, 'success');
    },
    [loginWithPayload, pushToast]
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    await signOutSupabase();
    setApiToken(null);
    setToken(null);
    setUser(null);
    setShop(null);
    setDriver(null);
    setNotifications([]);
    setActivePortal('customer');
  }, []);

  // Hydrate session on initial load (Supabase OAuth/Email session or existing JWT; otherwise browse as guest)
  useEffect(() => {
    let mounted = true;
    let inFlightToken: string | null = null;

    const completeSupabaseLogin = async (accessToken: string, closeModal = false) => {
      if (inFlightToken === accessToken) return;
      inFlightToken = accessToken;
      const exchanged = await exchangeSupabaseToken(accessToken, 'customer');
      if (mounted) {
        setApiToken(exchanged.token);
        setToken(exchanged.token);
        setUser(exchanged.user);
        setShop(exchanged.shop);
        setDriver(exchanged.driver);
        setActivePortal('customer');
        if (closeModal) setAuthModalOpen(false);
      }
    };

    (async () => {
      try {
        if (typeof window !== 'undefined') {
          const searchParams = new URLSearchParams(window.location.search);
          const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
          const oauthErr =
            searchParams.get('error_description') ||
            hashParams.get('error_description') ||
            searchParams.get('error') ||
            hashParams.get('error');
          if (oauthErr) {
            pushToast('Google Sign-In failed', oauthErr, 'error');
            setAuthModalOpen(true);
            window.history.replaceState({}, '', window.location.pathname);
          }
        }

        const { data: supaSessionData } = await supabaseAuth.auth.getSession();
        const supaAccess = supaSessionData.session?.access_token;
        if (supaAccess) {
          await completeSupabaseLogin(supaAccess, true);
          return;
        }
      } catch (err) {
        if (mounted) {
          pushToast('Sign-in failed', err instanceof Error ? err.message : 'Unable to complete sign-in.', 'error');
        }
      }

      try {
        const res = await apiRequest<{ user: User; shop: Shop | null; driver: Driver | null }>('/auth/me');
        if (res.user.role !== 'customer' && res.user.role !== 'shop_owner') {
          throw new Error('Customer portal requires a customer session');
        }
        if (mounted) {
          setUser(res.user);
          setShop(res.shop);
          setDriver(res.driver);
          setActivePortal('customer');
        }
      } catch {
        setApiToken(null);
      } finally {
        if (mounted) setAuthLoading(false);
      }
    })();

    const { data: authSub } = supabaseAuth.auth.onAuthStateChange(async (event, session) => {
      if (!mounted || event !== 'SIGNED_IN' || !session?.access_token) return;
      try {
        await completeSupabaseLogin(session.access_token, true);
      } catch (err) {
        if (mounted) {
          pushToast('Sign-in failed', err instanceof Error ? err.message : 'Unable to complete sign-in.', 'error');
        }
      }
    });

    return () => {
      mounted = false;
      authSub.subscription.unsubscribe();
    };
  }, [pushToast]);

  // Connect Socket.IO whenever user authenticates
  useEffect(() => {
    if (!user) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      return;
    }

    fetchNotifications();

    const activeToken = token || getApiToken();
    const s = io(API_BASE_URL || undefined, {
      auth: activeToken ? { token: activeToken } : undefined,
      withCredentials: true,
      transports: ['websocket', 'polling'],
    });

    s.on('notification:new', (ntf: AppNotification) => {
      setNotifications((prev) => (prev.some((p) => p.id === ntf.id) ? prev : [ntf, ...prev]));
      pushToast(ntf.title, ntf.message, 'info');
      setRealtimeVersion((v) => v + 1);
    });

    s.on('order:created', () => {
      setRealtimeVersion((v) => v + 1);
    });

    s.on('order:updated', () => {
      setRealtimeVersion((v) => v + 1);
    });

    s.on('delivery:assigned', () => {
      setRealtimeVersion((v) => v + 1);
    });

    s.on('driver:location', () => {
      setRealtimeVersion((v) => v + 1);
    });

    s.on('categories:updated', () => {
      setRealtimeVersion((v) => v + 1);
    });

    s.on('catalog:updated', () => {
      setRealtimeVersion((v) => v + 1);
    });

    s.on('shop:updated', () => {
      setRealtimeVersion((v) => v + 1);
    });

    socketRef.current = s;
    return () => {
      s.disconnect();
      socketRef.current = null;
    };
  }, [user, token, fetchNotifications, pushToast]);

  const markAllNotificationsRead = useCallback(async () => {
    await apiRequest('/notifications/read-all', { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
  }, []);

  const cartShopId = cart.length > 0 ? cart[0].product.shop_id : null;
  const cartSubtotal = Math.round(cart.reduce((sum, item) => sum + item.product.selling_price * item.quantity, 0) * 100) / 100;
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const addToCart = useCallback(
    (product: Product, variantArg?: string) => {
      const variants = (() => {
        try {
          const v = JSON.parse(product.variants_json);
          return Array.isArray(v) && v.length > 0 ? v : ['Standard'];
        } catch {
          return ['Standard'];
        }
      })();
      const variant = variantArg || variants[0];

      if (product.stock_qty <= 0 || !product.is_available) {
        pushToast('Out of stock', `${product.name} is currently unavailable.`, 'error');
        return;
      }

      setCart((prev) => {
        if (prev.length > 0 && prev[0].product.shop_id !== product.shop_id) {
          pushToast(
            'Replaced bag items',
            `Started a new bag from ${product.shop_name || 'this shop'} (orders are fulfilled per shop).`,
            'info'
          );
          return [{ product, variant, quantity: 1 }];
        }
        const existingIdx = prev.findIndex((i) => i.product.id === product.id && i.variant === variant);
        if (existingIdx >= 0) {
          const current = prev[existingIdx];
          if (current.quantity >= product.stock_qty) {
            pushToast('Stock limit reached', `Only ${product.stock_qty} available in stock.`, 'error');
            return prev;
          }
          const copy = [...prev];
          copy[existingIdx] = { ...current, quantity: current.quantity + 1 };
          return copy;
        }
        return [...prev, { product, variant, quantity: 1 }];
      });
    },
    [pushToast]
  );

  const updateCartQty = useCallback(
    (productId: string, variant: string, delta: number) => {
      setCart((prev) => {
        return prev
          .map((item) => {
            if (item.product.id === productId && item.variant === variant) {
              const nextQty = item.quantity + delta;
              if (nextQty > item.product.stock_qty) {
                pushToast('Stock limit reached', `Only ${item.product.stock_qty} available.`, 'error');
                return item;
              }
              return { ...item, quantity: nextQty };
            }
            return item;
          })
          .filter((item) => item.quantity > 0);
      });
    },
    [pushToast]
  );

  const clearCart = useCallback(() => setCart([]), []);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <AppContext.Provider
      value={{
        user,
        shop,
        driver,
        token,
        activePortal,
        setActivePortal,
        authLoading,
        authModalOpen,
        setAuthModalOpen,
        loginWithPayload,
        switchDemoPersona,
        refreshProfile,
        logout,
        notifications,
        unreadCount,
        markAllNotificationsRead,
        toasts,
        pushToast,
        dismissToast,
        cart,
        addToCart,
        updateCartQty,
        clearCart,
        cartShopId,
        cartSubtotal,
        cartCount,
        customerLocation,
        setCustomerLocation,
        socket: socketRef.current,
        realtimeVersion,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
