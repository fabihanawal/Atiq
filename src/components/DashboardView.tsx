import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  LogIn,
  LogOut,
  MessageCircle,
  Package,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Settings,
  Shield,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  ORDER_STATUS_BN,
  ORDER_STATUS_LIST,
  PAYMENT_METHOD_BN,
  ROLE_LABELS_BN,
  type Order,
  type OrderStatus,
  type Product,
  type ProductCategory,
  type StaffRole,
  type StoreSettings,
  type UserRoleDoc,
} from '../types';
import { auth, googleProvider, isQuotaExceededError, FIREBASE_CONSOLE_DB_URL } from '../lib/firebase';
import { IMAGE_PRESETS, SUPER_ADMIN_EMAIL } from '../lib/defaults';
import {
  deleteOrder,
  deleteProduct,
  deleteTeamRole,
  fetchStaffOrders,
  fetchTeamRoles,
  quickUpdateProductStockPrice,
  saveStoreSettings,
  seedStarterCatalog,
  updateOrderStatusAndNotes,
  upsertProduct,
  upsertTeamRole,
} from '../lib/storeService';
import {
  buildWhatsAppStaffFollowUpUrl,
  formatBDT,
  formatDateTimeBn,
  toBnDigits,
} from '../lib/utils';
import { ProductImage } from './ProductImage';

interface DashboardViewProps {
  user: User | null;
  authReady: boolean;
  userRole: StaffRole | null;
  roleLoading: boolean;
  products: Product[];
  settings: StoreSettings;
  onRefreshProducts: () => Promise<void>;
  onRefreshSettings: () => Promise<void>;
  onOpenInvoice: (order: Order) => void;
  onBackToStore: () => void;
  onToast: (message: string) => void;
}

type DashTab = 'orders' | 'products' | 'settings' | 'team';

export function DashboardView({
  user,
  authReady,
  userRole,
  roleLoading,
  products,
  settings,
  onRefreshProducts,
  onRefreshSettings,
  onOpenInvoice,
  onBackToStore,
  onToast,
}: DashboardViewProps) {
  const [activeTab, setActiveTab] = useState<DashTab>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<OrderStatus>('Pending');
  const [draftNotes, setDraftNotes] = useState('');
  const [draftAssigned, setDraftAssigned] = useState('');
  const [savingOrder, setSavingOrder] = useState(false);

  const [team, setTeam] = useState<UserRoleDoc[]>([]);
  const [teamLoading, setTeamLoading] = useState(false);
  const [newMemberEmail, setNewMemberEmail] = useState('');
  const [newMemberRole, setNewMemberRole] = useState<StaffRole>('moderator');
  const [savingTeam, setSavingTeam] = useState(false);

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [pNameBn, setPNameBn] = useState('');
  const [pNameEn, setPNameEn] = useState('');
  const [pCategory, setPCategory] = useState<ProductCategory>('lpg');
  const [pUnit, setPUnit] = useState('সিলিন্ডার');
  const [pPrice, setPPrice] = useState('1450');
  const [pStock, setPStock] = useState('20');
  const [pDesc, setPDesc] = useState('');
  const [pSafety, setPSafety] = useState('');
  const [pImageUrl, setPImageUrl] = useState<string>(IMAGE_PRESETS[0].url);
  const [pAvailable, setPAvailable] = useState(true);
  const [pSortOrder, setPSortOrder] = useState('1');
  const [savingProduct, setSavingProduct] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [settingsDraft, setSettingsDraft] = useState<StoreSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);

  const [dashError, setDashError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const isAdmin = userRole === 'admin';
  const isEditorOrAdmin = userRole === 'admin' || userRole === 'editor';

  useEffect(() => {
    setSettingsDraft(settings);
  }, [settings]);

  const formatErr = (err: unknown): string => {
    if (isQuotaExceededError(err)) {
      return `Firestore দৈনিক কোটা পূর্ণ হয়েছে। আগামীকাল পুনরায় চালু হবে। (${FIREBASE_CONSOLE_DB_URL})`;
    }
    const raw = err instanceof Error ? err.message : String(err);
    try {
      const parsed = JSON.parse(raw);
      return parsed.error || raw;
    } catch {
      return raw;
    }
  };

  const loadOrders = useCallback(async () => {
    if (!user || !userRole) return;
    setOrdersLoading(true);
    setDashError('');
    try {
      const list = await fetchStaffOrders();
      setOrders(list);
    } catch (err) {
      setDashError(formatErr(err));
    } finally {
      setOrdersLoading(false);
    }
  }, [user, userRole]);

  const loadTeam = useCallback(async () => {
    if (!user || userRole !== 'admin') return;
    setTeamLoading(true);
    setDashError('');
    try {
      const list = await fetchTeamRoles();
      setTeam(list);
    } catch (err) {
      setDashError(formatErr(err));
    } finally {
      setTeamLoading(false);
    }
  }, [user, userRole]);

  useEffect(() => {
    if (!authReady || !user || !userRole) return;
    void loadOrders();
    if (userRole === 'admin') {
      void loadTeam();
    }
  }, [authReady, user, userRole, loadOrders, loadTeam]);

  const handleSignIn = async () => {
    setAuthBusy(true);
    setDashError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setDashError(formatErr(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setOrders([]);
    setTeam([]);
  };

  // KPI calculations
  const kpis = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayOrders = orders.filter(
      (o) => o.createdAt && o.createdAt.getTime() >= startOfToday.getTime(),
    ).length;
    const pendingDeliveries = orders.filter(
      (o) => o.status === 'Pending' || o.status === 'Confirmed' || o.status === 'Out for Delivery',
    ).length;
    const activeProducts = products.filter((p) => p.isAvailable && p.stock > 0).length;
    return {
      todayOrders,
      pendingDeliveries,
      activeProducts,
      staffCount: team.filter((t) => t.active).length || (userRole ? 1 : 0),
    };
  }, [orders, products, team, userRole]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.orderCode.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.area.toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, orderSearch]);

  const openOrderEditor = (order: Order) => {
    setSelectedOrderId(order.id);
    setDraftStatus(order.status);
    setDraftNotes(order.notes);
    setDraftAssigned(order.assignedTo);
  };

  const handleSaveOrder = async (order: Order) => {
    setSavingOrder(true);
    setDashError('');
    try {
      await updateOrderStatusAndNotes(order.id, draftStatus, draftNotes, draftAssigned);
      setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id
            ? {
                ...o,
                status: draftStatus,
                notes: draftNotes.trim(),
                assignedTo: draftAssigned.trim(),
                updatedAt: new Date(),
              }
            : o,
        ),
      );
      setSelectedOrderId(null);
      onToast(`অর্ডার #${order.orderCode} আপডেট হয়েছে।`);
    } catch (err) {
      setDashError(formatErr(err));
    } finally {
      setSavingOrder(false);
    }
  };

  const handleDeleteOrder = async (order: Order) => {
    if (!isAdmin) return;
    setDashError('');
    try {
      await deleteOrder(order.id);
      setOrders((prev) => prev.filter((o) => o.id !== order.id));
      onToast(`অর্ডার #${order.orderCode} মুছে ফেলা হয়েছে।`);
    } catch (err) {
      setDashError(formatErr(err));
    }
  };

  // Product CRUD
  const openCreateProduct = () => {
    setEditingProduct(null);
    setPNameBn('');
    setPNameEn('');
    setPCategory('lpg');
    setPUnit('সিলিন্ডার');
    setPPrice('1450');
    setPStock('20');
    setPDesc('');
    setPSafety('');
    setPImageUrl(IMAGE_PRESETS[0].url);
    setPAvailable(true);
    setPSortOrder(String(products.length + 1));
    setProductModalOpen(true);
  };

  const openEditProduct = (product: Product) => {
    setEditingProduct(product);
    setPNameBn(product.nameBn);
    setPNameEn(product.nameEn ?? '');
    setPCategory(product.category);
    setPUnit(product.unit);
    setPPrice(String(product.price));
    setPStock(String(product.stock));
    setPDesc(product.descriptionBn);
    setPSafety(product.safetyNoteBn ?? '');
    setPImageUrl(product.imageUrl || IMAGE_PRESETS[0].url);
    setPAvailable(product.isAvailable);
    setPSortOrder(String(product.sortOrder));
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (!pNameBn.trim()) return;
    setSavingProduct(true);
    setDashError('');
    try {
      const id =
        editingProduct?.id ??
        `${pCategory}-${Date.now().toString(36)}`;
      await upsertProduct({
        id,
        nameBn: pNameBn,
        nameEn: pNameEn,
        category: pCategory,
        unit: pUnit,
        price: Number(pPrice) || 1,
        stock: Number(pStock) || 0,
        descriptionBn: pDesc,
        safetyNoteBn: pSafety,
        imageUrl: pImageUrl,
        isAvailable: pAvailable,
        sortOrder: Number(pSortOrder) || 1,
      });
      await onRefreshProducts();
      setProductModalOpen(false);
      onToast(editingProduct ? 'পণ্য আপডেট হয়েছে।' : 'নতুন পণ্য যোগ হয়েছে।');
    } catch (err) {
      setDashError(formatErr(err));
    } finally {
      setSavingProduct(false);
    }
  };

  const handleToggleAvailability = async (product: Product) => {
    setDashError('');
    try {
      await quickUpdateProductStockPrice(product.id, {
        isAvailable: !product.isAvailable,
      });
      await onRefreshProducts();
      onToast(`${product.nameBn} স্ট্যাটাস আপডেট হয়েছে।`);
    } catch (err) {
      setDashError(formatErr(err));
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    if (!isAdmin) return;
    setDashError('');
    try {
      await deleteProduct(product.id);
      await onRefreshProducts();
      onToast(`${product.nameBn} মুছে ফেলা হয়েছে।`);
    } catch (err) {
      setDashError(formatErr(err));
    }
  };

  const handleSeedCatalog = async () => {
    setSeeding(true);
    setDashError('');
    try {
      await seedStarterCatalog();
      await onRefreshProducts();
      onToast('প্রাথমিক ৬টি পণ্য Firestore-এ যোগ হয়েছে।');
    } catch (err) {
      setDashError(formatErr(err));
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setDashError('');
    try {
      await saveStoreSettings(settingsDraft, isAdmin);
      await onRefreshSettings();
      onToast('স্টোর সেটিংস সংরক্ষণ করা হয়েছে।');
    } catch (err) {
      setDashError(formatErr(err));
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddTeamMember = async (e: FormEvent) => {
    e.preventDefault();
    if (!user?.email) return;
    setSavingTeam(true);
    setDashError('');
    try {
      await upsertTeamRole(newMemberEmail, newMemberRole, true, user.email);
      setNewMemberEmail('');
      await loadTeam();
      onToast('টিম সদস্যের অ্যাক্সেস যুক্ত হয়েছে।');
    } catch (err) {
      setDashError(formatErr(err));
    } finally {
      setSavingTeam(false);
    }
  };

  const handleUpdateMember = async (member: UserRoleDoc, role: StaffRole, active: boolean) => {
    if (!user?.email) return;
    if (member.email === SUPER_ADMIN_EMAIL && (role !== 'admin' || !active)) {
      setDashError('সুপার অ্যাডমিনের ভূমিকা পরিবর্তন বা নিষ্ক্রিয় করা যাবে না।');
      return;
    }
    setDashError('');
    try {
      await upsertTeamRole(member.email, role, active, user.email);
      await loadTeam();
      onToast(`${member.email} আপডেট হয়েছে।`);
    } catch (err) {
      setDashError(formatErr(err));
    }
  };

  const handleDeleteMember = async (member: UserRoleDoc) => {
    setDashError('');
    try {
      await deleteTeamRole(member.email);
      await loadTeam();
      onToast(`${member.email} টিম থেকে সরানো হয়েছে।`);
    } catch (err) {
      setDashError(formatErr(err));
    }
  };

  // Auth loading state
  if (!authReady || (user && roleLoading)) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center text-slate-600 text-sm">
        অনুমতি যাচাই করা হচ্ছে...
      </div>
    );
  }

  // Signed-out gate
  if (!user) {
    return (
      <section className="max-w-md mx-auto px-4 py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <div className="w-12 h-12 rounded-full bg-blue-50 text-[#0B1F5B] flex items-center justify-center mx-auto mb-4">
            <Shield className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-[#0B1F5B]">স্টাফ ও অ্যাডমিন লগইন</h1>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            অর্ডার, পণ্য, সেটিংস ও টিম অ্যাক্সেস পরিচালনা করতে অনুমোদিত Google অ্যাকাউন্ট দিয়ে
            সাইন-ইন করুন।
          </p>

          {dashError && (
            <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#C81E1E] text-left">
              {dashError}
            </div>
          )}

          <button
            type="button"
            disabled={authBusy}
            onClick={handleSignIn}
            className="mt-6 w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B1F5B] text-white text-sm font-bold hover:bg-[#16307f] disabled:opacity-60 transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            {authBusy ? 'লগইন হচ্ছে...' : 'Google দিয়ে সাইন-ইন করুন'}
          </button>

          <button
            type="button"
            onClick={onBackToStore}
            className="mt-4 text-xs font-medium text-slate-500 hover:text-[#0B1F5B] cursor-pointer"
          >
            ← স্টোরে ফিরে যান
          </button>
        </div>
      </section>
    );
  }

  // Signed in, but not authorized staff
  if (!userRole) {
    return (
      <section className="max-w-lg mx-auto px-4 py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <div className="w-12 h-12 rounded-full bg-red-50 text-[#C81E1E] flex items-center justify-center mx-auto mb-4">
            <Shield className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-[#0B1F5B]">অ্যাক্সেস অনুমোদিত নয়</h1>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            আপনি <span className="font-mono font-semibold text-slate-900">{user.email}</span> দিয়ে
            লগইন করেছেন। এই ইমেইলটি টিম সদস্য তালিকায় সক্রিয় নেই। অ্যাডমিনকে আপনার ইমেইল যোগ করতে
            বলুন।
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleSignOut}
              className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              সাইন-আউট
            </button>
            <button
              type="button"
              onClick={onBackToStore}
              className="px-4 py-2 rounded-lg bg-[#0B1F5B] text-white text-sm font-semibold hover:bg-[#16307f] cursor-pointer"
            >
              স্টোরে ফিরে যান
            </button>
          </div>
        </div>
      </section>
    );
  }

  const navItems: { key: DashTab; label: string; icon: typeof ClipboardList; visible: boolean }[] = [
    { key: 'orders', label: 'অর্ডার সমূহ', icon: ClipboardList, visible: true },
    { key: 'products', label: 'পণ্য ব্যবস্থাপনা', icon: Package, visible: isEditorOrAdmin },
    { key: 'settings', label: 'স্টোর সেটিংস', icon: Settings, visible: isEditorOrAdmin },
    { key: 'team', label: 'টিম অ্যাক্সেস', icon: Users, visible: isAdmin },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <div className="flex flex-col lg:flex-row gap-6">
        {/* Sidebar */}
        <aside className="lg:w-64 shrink-0">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="pb-4 mb-4 border-b border-slate-200">
              <div className="text-xs font-semibold text-slate-500">ড্যাশবোর্ড</div>
              <div className="text-base font-bold text-[#0B1F5B] truncate mt-0.5">
                {user.displayName || user.email}
              </div>
              <div className="text-xs text-slate-600 mt-0.5">
                {ROLE_LABELS_BN[userRole]}
              </div>
            </div>

            <nav className="flex lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0">
              {navItems
                .filter((i) => i.visible)
                .map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setActiveTab(item.key)}
                      className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#0B1F5B] text-white'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      {item.label}
                    </button>
                  );
                })}
            </nav>

            <div className="mt-4 pt-4 border-t border-slate-200 flex lg:flex-col gap-2">
              <button
                type="button"
                onClick={onBackToStore}
                className="flex-1 text-left px-3 py-2 text-xs font-semibold text-slate-600 hover:text-[#0B1F5B] hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
              >
                ← স্টোরফ্রন্ট দেখুন
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[#C81E1E] hover:bg-red-50 rounded-lg cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                সাইন-আউট
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <div className="flex-1 min-w-0 space-y-6">
          {/* Summary KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">আজকের অর্ডার</div>
              <div className="text-2xl font-bold text-[#0B1F5B] mt-1 tabular-nums">
                {toBnDigits(kpis.todayOrders)}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">চলমান ডেলিভারি</div>
              <div className="text-2xl font-bold text-[#C81E1E] mt-1 tabular-nums">
                {toBnDigits(kpis.pendingDeliveries)}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">সক্রিয় পণ্য</div>
              <div className="text-2xl font-bold text-[#0B1F5B] mt-1 tabular-nums">
                {toBnDigits(kpis.activeProducts)}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">টিম সদস্য</div>
              <div className="text-2xl font-bold text-[#0B1F5B] mt-1 tabular-nums">
                {isAdmin ? toBnDigits(kpis.staffCount) : 'স্টাফ'}
              </div>
            </div>
          </div>

          {dashError && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-[#C81E1E] flex items-start justify-between gap-3">
              <span className="break-words">{dashError}</span>
              <button
                type="button"
                onClick={() => setDashError('')}
                className="text-red-500 hover:text-red-800 shrink-0 cursor-pointer"
                aria-label="বন্ধ করুন"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* TAB 1: ORDERS MANAGER */}
          {activeTab === 'orders' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-slate-200 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-[#0B1F5B]">অর্ডার ম্যানেজার</h2>
                    <p className="text-xs text-slate-500">
                      মোট {toBnDigits(orders.length)}টি অর্ডার লোড হয়েছে
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadOrders()}
                    disabled={ordersLoading}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${ordersLoading ? 'animate-spin' : ''}`} />
                    রিফ্রেশ
                  </button>
                </div>

                <div className="flex flex-col md:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="অর্ডার আইডি, মোবাইল বা নাম দিয়ে খুঁজুন..."
                      className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1F5B]/30 focus:border-[#0B1F5B]"
                    />
                  </div>
                  <div className="flex items-center gap-1 overflow-x-auto p-1 bg-slate-100 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setStatusFilter('all')}
                      className={`px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                        statusFilter === 'all'
                          ? 'bg-white text-[#0B1F5B] shadow-sm'
                          : 'text-slate-600'
                      }`}
                    >
                      সব
                    </button>
                    {ORDER_STATUS_LIST.map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatusFilter(st)}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                          statusFilter === st
                            ? 'bg-white text-[#0B1F5B] shadow-sm'
                            : 'text-slate-600'
                        }`}
                      >
                        {ORDER_STATUS_BN[st]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {ordersLoading ? (
                <div className="p-10 text-center text-sm text-slate-500">অর্ডার লোড হচ্ছে...</div>
              ) : filteredOrders.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  এই ফিল্টারে কোনো অর্ডার পাওয়া যায়নি।
                </div>
              ) : (
                <div className="divide-y divide-slate-200">
                  {filteredOrders.map((order) => {
                    const isEditing = selectedOrderId === order.id;
                    const isTerminal =
                      order.status === 'Delivered' || order.status === 'Cancelled';
                    const canModifyOrder = isAdmin || !isTerminal;

                    return (
                      <div key={order.id} className="p-4 sm:p-5 hover:bg-slate-50/60 transition-colors">
                        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                          <div className="space-y-1 flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                              <span className="font-mono font-bold text-[#0B1F5B]">
                                #{order.orderCode}
                              </span>
                              <span className="text-slate-300" aria-hidden="true">
                                ·
                              </span>
                              <span
                                className={`font-bold ${
                                  order.status === 'Cancelled'
                                    ? 'text-[#C81E1E]'
                                    : order.status === 'Delivered'
                                      ? 'text-emerald-700'
                                      : 'text-[#0B1F5B]'
                                }`}
                              >
                                {ORDER_STATUS_BN[order.status]}
                              </span>
                              <span className="text-slate-300" aria-hidden="true">
                                ·
                              </span>
                              <span className="text-xs text-slate-500 tabular-nums">
                                {formatDateTimeBn(order.createdAt)}
                              </span>
                            </div>

                            <div className="text-sm font-semibold text-slate-900">
                              {order.customerName}{' '}
                              <span className="text-slate-400 font-normal">·</span>{' '}
                              <span className="tabular-nums text-slate-700 font-medium">
                                {toBnDigits(order.phone)}
                              </span>
                            </div>
                            <div className="text-xs text-slate-600">
                              {order.area} — {order.address} ({order.deliverySlot})
                            </div>
                            <div className="text-xs text-slate-700 pt-1">
                              {order.items
                                .map(
                                  (it) =>
                                    `${it.nameBn} (${toBnDigits(it.quantity)} ${it.unit})`,
                                )
                                .join(' · ')}
                            </div>
                            <div className="text-xs text-slate-500">
                              পেমেন্ট: {PAYMENT_METHOD_BN[order.paymentMethod]}
                              {order.assignedTo ? ` · দায়িত্বে: ${order.assignedTo}` : ''}
                              {order.notes ? ` · নোট: ${order.notes}` : ''}
                            </div>
                          </div>

                          <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end gap-2 shrink-0">
                            <div className="text-lg font-bold text-[#0B1F5B] tabular-nums">
                              {formatBDT(order.totalAmount)}
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onOpenInvoice(order)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1F5B] text-white text-xs font-semibold hover:bg-[#16307f] cursor-pointer whitespace-nowrap"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                ইনভয়েস
                              </button>
                              <a
                                href={buildWhatsAppStaffFollowUpUrl(order, settings)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#15803D] text-white text-xs font-semibold hover:bg-[#166534] whitespace-nowrap"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                WhatsApp
                              </a>
                              {canModifyOrder && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    isEditing
                                      ? setSelectedOrderId(null)
                                      : openOrderEditor(order)
                                  }
                                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-white cursor-pointer whitespace-nowrap"
                                >
                                  {isEditing ? 'বন্ধ' : 'স্ট্যাটাস আপডেট'}
                                </button>
                              )}
                              {isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteOrder(order)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-[#C81E1E] hover:bg-red-50 cursor-pointer"
                                  aria-label="অর্ডার মুছুন"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        {isEditing && (
                          <div className="mt-4 pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                              <label className="block text-xs font-semibold text-slate-700 mb-1">
                                স্ট্যাটাস
                              </label>
                              <select
                                value={draftStatus}
                                onChange={(e) => setDraftStatus(e.target.value as OrderStatus)}
                                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                              >
                                {ORDER_STATUS_LIST.map((st) => (
                                  <option key={st} value={st}>
                                    {ORDER_STATUS_BN[st]}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-slate-700 mb-1">
                                ডেলিভারি দায়িত্বে (নাম/ইমেইল)
                              </label>
                              <input
                                type="text"
                                value={draftAssigned}
                                onChange={(e) => setDraftAssigned(e.target.value)}
                                placeholder="যেমন: করিম ডেলিভারিম্যান"
                                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-slate-700 mb-1">
                                অভ্যন্তরীণ নোট
                              </label>
                              <input
                                type="text"
                                value={draftNotes}
                                onChange={(e) => setDraftNotes(e.target.value)}
                                placeholder="কল করা হয়েছে, পথে আছে..."
                                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                              />
                            </div>
                            <div className="sm:col-span-3 flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedOrderId(null)}
                                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                              >
                                বাতিল
                              </button>
                              <button
                                type="button"
                                disabled={savingOrder}
                                onClick={() => void handleSaveOrder(order)}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C81E1E] text-white text-xs font-bold hover:bg-[#a11717] disabled:opacity-60 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                {savingOrder ? 'সংরক্ষণ হচ্ছে...' : 'পরিবর্তন সংরক্ষণ করুন'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PRODUCTS MANAGER */}
          {activeTab === 'products' && isEditorOrAdmin && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-[#0B1F5B]">পণ্য ব্যবস্থাপনা</h2>
                  <p className="text-xs text-slate-500">
                    এলপিজি গ্যাস ও জ্বালানি তেলের মূল্য, স্টক ও ছবি আপডেট করুন।
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={() => void handleSeedCatalog()}
                    className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                  >
                    {seeding ? 'সিড হচ্ছে...' : 'প্রাথমিক ক্যাটালগ সিড করুন'}
                  </button>
                  <button
                    type="button"
                    onClick={openCreateProduct}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C81E1E] text-white text-xs font-bold hover:bg-[#a11717] cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    নতুন পণ্য যোগ করুন
                  </button>
                </div>
              </div>

              <div className="divide-y divide-slate-200">
                {products.map((product) => (
                  <div
                    key={product.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center gap-4"
                  >
                    <div className="w-20 h-16 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                      <ProductImage
                        src={product.imageUrl}
                        alt={product.nameBn}
                        category={product.category}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-bold text-[#0B1F5B]">{product.nameBn}</div>
                      <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {product.category === 'lpg' ? 'এলপিজি গ্যাস' : 'জ্বালানি তেল'} · মূল্য:{' '}
                        {formatBDT(product.price)} / {product.unit} · স্টক:{' '}
                        {toBnDigits(product.stock)}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleToggleAvailability(product)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                          product.isAvailable
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-slate-100 border-slate-300 text-slate-600'
                        }`}
                      >
                        {product.isAvailable ? 'চালু আছে' : 'বন্ধ'}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditProduct(product)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                      >
                        সম্পাদনা
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteProduct(product)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-[#C81E1E] hover:bg-red-50 cursor-pointer"
                          aria-label="পণ্য মুছুন"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: STORE SETTINGS */}
          {activeTab === 'settings' && isEditorOrAdmin && (
            <form
              onSubmit={handleSaveSettings}
              className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
            >
              <div>
                <h2 className="text-lg font-bold text-[#0B1F5B]">স্টোর সেটিংস ও ঘোষণা ব্যানার</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isAdmin
                    ? 'ব্যবসার তথ্য, WhatsApp নম্বর ও ঘোষণা ব্যানার পরিবর্তন করুন।'
                    : 'এডিটর হিসেবে আপনি ঘোষণা ব্যানার ও ডেলিভারি নোটিশ আপডেট করতে পারবেন।'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    প্রতিষ্ঠানের নাম
                  </label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={settingsDraft.businessNameBn}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, businessNameBn: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    প্রোপ্রাইটর
                  </label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={settingsDraft.proprietorBn}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, proprietorBn: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm disabled:bg-slate-100"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    পরিচিতি / পদবি
                  </label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={settingsDraft.credibilityBn}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, credibilityBn: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm disabled:bg-slate-100"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ঠিকানা
                  </label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={settingsDraft.addressBn}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, addressBn: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    প্রধান মোবাইল নম্বর
                  </label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={settingsDraft.phonePrimary}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, phonePrimary: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm tabular-nums disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    দ্বিতীয় মোবাইল নম্বর
                  </label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={settingsDraft.phoneSecondary}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, phoneSecondary: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm tabular-nums disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    WhatsApp নম্বর (দেশের কোডসহ)
                  </label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={settingsDraft.whatsappNumber}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, whatsappNumber: e.target.value }))
                    }
                    placeholder="8801753683490"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ডেলিভারি সময়সূচি
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.deliveryHoursBn}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, deliveryHoursBn: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ফ্রি ডেলিভারি নোটিশ
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.deliveryNoticeBn}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, deliveryNoticeBn: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    শীর্ষ ঘোষণা ব্যানার
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.announcementBannerBn}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({
                        ...s,
                        announcementBannerBn: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                  <label className="inline-flex items-center gap-2 mt-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settingsDraft.showAnnouncement}
                      onChange={(e) =>
                        setSettingsDraft((s) => ({ ...s, showAnnouncement: e.target.checked }))
                      }
                      className="accent-[#0B1F5B]"
                    />
                    স্টোরের উপরে ঘোষণা ব্যানার দেখান
                  </label>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    বিকাশ / নগদ পেমেন্ট নির্দেশনা
                  </label>
                  <textarea
                    rows={2}
                    disabled={!isAdmin}
                    value={settingsDraft.bkashNagadNoteBn}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, bkashNagadNoteBn: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm disabled:bg-slate-100"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-6 py-2.5 rounded-lg bg-[#0B1F5B] text-white text-sm font-bold hover:bg-[#16307f] disabled:opacity-60 cursor-pointer"
                >
                  {savingSettings ? 'সংরক্ষণ হচ্ছে...' : 'সেটিংস সংরক্ষণ করুন'}
                </button>
              </div>
            </form>
          )}

          {/* TAB 4: TEAM ACCESS MANAGER (Admin Only) */}
          {activeTab === 'team' && isAdmin && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-5 border-b border-slate-200">
                <h2 className="text-lg font-bold text-[#0B1F5B]">টিম অ্যাক্সেস ম্যানেজার</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  ইমেইল দিয়ে নতুন এডিটর বা মডারেটর যুক্ত করুন। সুপার অ্যাডমিন:{' '}
                  <span className="font-mono font-semibold text-slate-700">
                    {SUPER_ADMIN_EMAIL}
                  </span>
                </p>

                <form
                  onSubmit={handleAddTeamMember}
                  className="mt-4 flex flex-col sm:flex-row gap-3"
                >
                  <input
                    type="email"
                    required
                    value={newMemberEmail}
                    onChange={(e) => setNewMemberEmail(e.target.value)}
                    placeholder="example@gmail.com"
                    className="flex-1 px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                  />
                  <select
                    value={newMemberRole}
                    onChange={(e) => setNewMemberRole(e.target.value as StaffRole)}
                    className="px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="moderator">মডারেটর</option>
                    <option value="editor">এডিটর</option>
                    <option value="admin">অ্যাডমিন</option>
                  </select>
                  <button
                    type="submit"
                    disabled={savingTeam}
                    className="px-5 py-2.5 rounded-lg bg-[#C81E1E] text-white text-sm font-bold hover:bg-[#a11717] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                  >
                    {savingTeam ? 'যুক্ত হচ্ছে...' : 'সদস্য যোগ করুন'}
                  </button>
                </form>
              </div>

              {teamLoading ? (
                <div className="p-8 text-center text-sm text-slate-500">তালিকা লোড হচ্ছে...</div>
              ) : (
                <div className="divide-y divide-slate-200">
                  {team.map((member) => {
                    const isSuper = member.email === SUPER_ADMIN_EMAIL;
                    return (
                      <div
                        key={member.email}
                        className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <div className="text-sm font-mono font-semibold text-slate-900">
                            {member.email}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {isSuper ? 'সুপার অ্যাডমিন (সুরক্ষিত)' : ROLE_LABELS_BN[member.role]} ·{' '}
                            {member.active ? 'সক্রিয়' : 'নিষ্ক্রিয়'}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {!isSuper && (
                            <>
                              <select
                                value={member.role}
                                onChange={(e) =>
                                  void handleUpdateMember(
                                    member,
                                    e.target.value as StaffRole,
                                    member.active,
                                  )
                                }
                                className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                              >
                                <option value="moderator">মডারেটর</option>
                                <option value="editor">এডিটর</option>
                                <option value="admin">অ্যাডমিন</option>
                              </select>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleUpdateMember(member, member.role, !member.active)
                                }
                                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                              >
                                {member.active ? 'বন্ধ করুন' : 'চালু করুন'}
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteMember(member)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-[#C81E1E] hover:bg-red-50 cursor-pointer"
                                aria-label="সদস্য সরান"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Product Add/Edit Modal */}
      {productModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveProduct}
            className="w-full max-w-lg bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden my-6"
          >
            <div className="px-5 py-4 bg-[#0B1F5B] text-white flex items-center justify-between">
              <h3 className="text-base font-bold">
                {editingProduct ? 'পণ্য সম্পাদনা করুন' : 'নতুন পণ্য যোগ করুন'}
              </h3>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="p-1 hover:bg-white/10 rounded cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3.5 max-h-[75vh] overflow-y-auto">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  পণ্যের নাম (বাংলা) *
                </label>
                <input
                  required
                  type="text"
                  value={pNameBn}
                  onChange={(e) => setPNameBn(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">বিভাগ</label>
                  <select
                    value={pCategory}
                    onChange={(e) => setPCategory(e.target.value as ProductCategory)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="lpg">এলপিজি গ্যাস</option>
                    <option value="fuel">জ্বালানি তেল</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">একক</label>
                  <input
                    required
                    type="text"
                    value={pUnit}
                    onChange={(e) => setPUnit(e.target.value)}
                    placeholder="সিলিন্ডার / লিটার"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    মূল্য (৳)
                  </label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={pPrice}
                    onChange={(e) => setPPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">স্টক</label>
                  <input
                    required
                    type="number"
                    min={0}
                    value={pStock}
                    onChange={(e) => setPStock(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ক্রম</label>
                  <input
                    type="number"
                    min={0}
                    value={pSortOrder}
                    onChange={(e) => setPSortOrder(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">বিবরণ</label>
                <textarea
                  rows={2}
                  value={pDesc}
                  onChange={(e) => setPDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  নিরাপত্তা নোট (ঐচ্ছিক)
                </label>
                <input
                  type="text"
                  value={pSafety}
                  onChange={(e) => setPSafety(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  পণ্যের ছবি নির্বাচন করুন
                </label>
                <select
                  value={IMAGE_PRESETS.some((x) => x.url === pImageUrl) ? pImageUrl : ''}
                  onChange={(e) => {
                    if (e.target.value) setPImageUrl(e.target.value);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white mb-2"
                >
                  {IMAGE_PRESETS.map((preset) => (
                    <option key={preset.url} value={preset.url}>
                      {preset.label}
                    </option>
                  ))}
                  <option value="">কাস্টম ছবির লিংক ব্যবহার করুন</option>
                </select>
                <input
                  type="text"
                  value={pImageUrl}
                  onChange={(e) => setPImageUrl(e.target.value)}
                  placeholder="/src/assets/... অথবা https://..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pAvailable}
                  onChange={(e) => setPAvailable(e.target.checked)}
                  className="accent-[#0B1F5B]"
                />
                স্টোরফ্রন্টে অর্ডার করার জন্য সক্রিয় রাখুন
              </label>
            </div>
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="submit"
                disabled={savingProduct}
                className="px-5 py-2 rounded-lg bg-[#C81E1E] text-white text-sm font-bold hover:bg-[#a11717] disabled:opacity-60 cursor-pointer"
              >
                {savingProduct ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ করুন'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
