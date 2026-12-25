import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ShoppingBag, X } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StorefrontView } from './components/StorefrontView';
import { CartDrawer } from './components/CartDrawer';
import { OrderTrackingView } from './components/OrderTrackingView';
import { DashboardView } from './components/DashboardView';
import { InvoiceModal, type PrintableOrder } from './components/InvoiceModal';
import { auth, testConnection } from './lib/firebase';
import { DEFAULT_STORE_SETTINGS, STARTER_PRODUCTS, SUPER_ADMIN_EMAIL } from './lib/defaults';
import {
  fetchProducts,
  fetchStoreSettings,
  getUserRole,
  syncSuperAdminRole,
} from './lib/storeService';
import { toBnDigits } from './lib/utils';
import type { CartItem, Product, StaffRole, StoreSettings } from './types';

type AppView = 'storefront' | 'track' | 'dashboard';

const CART_STORAGE_KEY = 'atik_traders_cart_v1';

function loadSavedCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [view, setView] = useState<AppView>('storefront');
  const [trackCode, setTrackCode] = useState('');
  const [cartOpen, setCartOpen] = useState(false);
  const [invoiceOrder, setInvoiceOrder] = useState<PrintableOrder | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [announcementDismissed, setAnnouncementDismissed] = useState(false);

  const [products, setProducts] = useState<Product[]>(STARTER_PRODUCTS);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);

  const [cart, setCart] = useState<CartItem[]>(loadSavedCart);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<StaffRole | null>(null);
  const [roleLoading, setRoleLoading] = useState(false);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2800);
  }, []);

  // Persist cart locally
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore quota errors
    }
  }, [cart]);

  // Initial Firestore connectivity & public catalog load
  const refreshProducts = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const live = await fetchProducts();
      if (live.length > 0) {
        setProducts(live);
      } else {
        setProducts(STARTER_PRODUCTS);
      }
    } catch {
      // Keep starter catalog visible gracefully if catalog is empty or offline
      setProducts(STARTER_PRODUCTS);
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  const refreshSettings = useCallback(async () => {
    try {
      const live = await fetchStoreSettings();
      if (live) setSettings(live);
    } catch {
      setSettings(DEFAULT_STORE_SETTINGS);
    }
  }, []);

  useEffect(() => {
    void testConnection();
    void refreshProducts();
    void refreshSettings();
  }, [refreshProducts, refreshSettings]);

  // Auth readiness gate & RBAC role sync
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);

      if (!currentUser?.email) {
        setUserRole(null);
        setRoleLoading(false);
        return;
      }

      setRoleLoading(true);
      try {
        const lower = currentUser.email.trim().toLowerCase();
        if (lower === SUPER_ADMIN_EMAIL && currentUser.emailVerified) {
          await syncSuperAdminRole(lower);
          setUserRole('admin');
        } else {
          const role = await getUserRole(lower);
          setUserRole(role);
        }
      } catch {
        setUserRole(null);
      } finally {
        setRoleLoading(false);
      }
    });
    return unsub;
  }, []);

  const handleAddToCart = (product: Product, qty: number) => {
    setCart((prev) => {
      const existing = prev.find((it) => it.productId === product.id);
      if (existing) {
        return prev.map((it) =>
          it.productId === product.id
            ? { ...it, quantity: Math.min(100, it.quantity + qty), price: product.price }
            : it,
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          nameBn: product.nameBn,
          category: product.category,
          unit: product.unit,
          price: product.price,
          quantity: qty,
          imageUrl: product.imageUrl,
        },
      ];
    });
    showToast(`${product.nameBn} কার্টে যোগ হয়েছে।`);
  };

  const handleUpdateQty = (productId: string, qty: number) => {
    if (qty <= 0) {
      setCart((prev) => prev.filter((it) => it.productId !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((it) =>
        it.productId === productId ? { ...it, quantity: Math.min(100, qty) } : it,
      ),
    );
  };

  const handleRemoveItem = (productId: string) => {
    setCart((prev) => prev.filter((it) => it.productId !== productId));
  };

  const cartCount = cart.reduce((sum, it) => sum + it.quantity, 0);

  const navigate = (next: AppView, anchorId?: string) => {
    setView(next);
    if (anchorId) {
      window.setTimeout(() => {
        document.getElementById(anchorId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
        {/* Slim Optional Announcement Strip (<= 40px) */}
        {settings.showAnnouncement &&
          settings.announcementBannerBn &&
          !announcementDismissed && (
            <div className="no-print bg-[#0B1F5B] text-white text-xs sm:text-[13px] px-4 h-9 flex items-center justify-center relative">
              <p className="truncate max-w-4xl pr-6">{settings.announcementBannerBn}</p>
              <button
                type="button"
                onClick={() => setAnnouncementDismissed(true)}
                className="absolute right-3 text-white/75 hover:text-white cursor-pointer"
                aria-label="নোটিশ বন্ধ করুন"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

        {/* Strict 3-Zone Top Bar Contract */}
        <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
            {/* Zone 1: Single-line Brand Wordmark */}
            <button
              type="button"
              onClick={() => navigate('storefront')}
              className="text-xl sm:text-2xl font-bold tracking-tight text-[#0B1F5B] whitespace-nowrap shrink-0 cursor-pointer"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {settings.businessNameBn}
            </button>

            {/* Zone 2: Concise single-line navigation links */}
            <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-slate-600">
              <button
                type="button"
                onClick={() => navigate('storefront', 'products')}
                className="hover:text-[#0B1F5B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                পণ্যসমূহ
              </button>
              <button
                type="button"
                onClick={() => navigate('track')}
                className={`hover:text-[#0B1F5B] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  view === 'track' ? 'text-[#0B1F5B] underline underline-offset-8' : ''
                }`}
              >
                ট্র্যাক অর্ডার
              </button>
              <button
                type="button"
                onClick={() => navigate('storefront', 'contact')}
                className="hover:text-[#0B1F5B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                যোগাযোগ
              </button>
              <button
                type="button"
                onClick={() => navigate('dashboard')}
                className={`hover:text-[#0B1F5B] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  view === 'dashboard' ? 'text-[#0B1F5B] underline underline-offset-8' : ''
                }`}
              >
                ড্যাশবোর্ড
              </button>
            </nav>

            {/* Zone 3: Single Primary Action (Cart) */}
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0B1F5B] text-white text-sm font-semibold hover:bg-[#16307f] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>কার্ট ({toBnDigits(cartCount)})</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 no-print">
          {view === 'storefront' && (
            <StorefrontView
              products={products}
              loadingProducts={loadingProducts}
              settings={settings}
              onAddToCart={handleAddToCart}
              onOpenCart={() => setCartOpen(true)}
              onGoToTrack={() => navigate('track')}
            />
          )}

          {view === 'track' && (
            <OrderTrackingView
              initialCode={trackCode}
              settings={settings}
              onOpenInvoice={(order) => setInvoiceOrder(order)}
              onBackToStore={() => navigate('storefront')}
            />
          )}

          {view === 'dashboard' && (
            <DashboardView
              user={user}
              authReady={authReady}
              userRole={userRole}
              roleLoading={roleLoading}
              products={products}
              settings={settings}
              onRefreshProducts={refreshProducts}
              onRefreshSettings={refreshSettings}
              onOpenInvoice={(order) => setInvoiceOrder(order)}
              onBackToStore={() => navigate('storefront')}
              onToast={showToast}
            />
          )}
        </main>

        {/* Clean Footer */}
        <footer className="no-print bg-white border-t border-slate-200 py-8 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-sm text-slate-600">
            <div className="text-center sm:text-left">
              © {toBnDigits(new Date().getFullYear())} {settings.businessNameBn} · বদলগাছী, নওগাঁ।
            </div>
            <div className="flex flex-wrap items-center justify-center gap-5">
              <button
                type="button"
                onClick={() => navigate('storefront', 'products')}
                className="hover:text-[#0B1F5B] cursor-pointer whitespace-nowrap"
              >
                পণ্যসমূহ
              </button>
              <button
                type="button"
                onClick={() => navigate('track')}
                className="hover:text-[#0B1F5B] cursor-pointer whitespace-nowrap"
              >
                অর্ডার ট্র্যাক
              </button>
              <button
                type="button"
                onClick={() => navigate('dashboard')}
                className="hover:text-[#0B1F5B] cursor-pointer whitespace-nowrap"
              >
                অ্যাডমিন / স্টাফ
              </button>
            </div>
          </div>
        </footer>

        {/* Slide-Over Cart & Checkout Drawer */}
        <CartDrawer
          open={cartOpen}
          onClose={() => setCartOpen(false)}
          items={cart}
          settings={settings}
          onUpdateQty={handleUpdateQty}
          onRemoveItem={handleRemoveItem}
          onClearCart={() => setCart([])}
          onOrderPlaced={(order) => showToast(`অর্ডার #${order.orderCode} নিশ্চিত হয়েছে।`)}
          onOpenInvoice={(order) => setInvoiceOrder(order)}
          onTrackOrder={(code) => {
            setTrackCode(code);
            navigate('track');
          }}
        />

        {/* Print / PDF Bengali Invoice Modal */}
        <InvoiceModal
          order={invoiceOrder}
          settings={settings}
          onClose={() => setInvoiceOrder(null)}
        />

        {/* Subtle Non-blocking Toast */}
        {toast && (
          <div className="no-print fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-lg bg-[#0B1F5B] text-white text-sm font-medium shadow-lg whitespace-nowrap">
            {toast}
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}
