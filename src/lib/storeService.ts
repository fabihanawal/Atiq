import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_STORE_SETTINGS, STARTER_PRODUCTS, SUPER_ADMIN_EMAIL } from './defaults';
import { db, handleFirestoreError, OperationType } from './firebase';
import { phoneDigitsOnly, sanitizePhone } from './utils';
import {
  SCHEMA_LIMITS,
  type CartItem,
  type Order,
  type OrderItem,
  type OrderStatus,
  type OrderTracking,
  type PaymentMethod,
  type Product,
  type StaffRole,
  type StoreSettings,
  type UserRoleDoc,
} from '../types';

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return null;
}

function mapProduct(id: string, data: Record<string, unknown>): Product {
  return {
    id,
    nameBn: String(data.nameBn ?? ''),
    nameEn: typeof data.nameEn === 'string' ? data.nameEn : '',
    category: data.category === 'fuel' ? 'fuel' : 'lpg',
    unit: String(data.unit ?? 'টি'),
    price: Number(data.price ?? 0),
    stock: Number(data.stock ?? 0),
    descriptionBn: String(data.descriptionBn ?? ''),
    safetyNoteBn: typeof data.safetyNoteBn === 'string' ? data.safetyNoteBn : '',
    imageUrl: String(data.imageUrl ?? ''),
    isAvailable: Boolean(data.isAvailable),
    sortOrder: Number(data.sortOrder ?? 0),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapOrder(id: string, data: Record<string, unknown>): Order {
  const rawItems = Array.isArray(data.items) ? data.items : [];
  const items: OrderItem[] = rawItems.map((it: Record<string, unknown>) => ({
    productId: String(it.productId ?? ''),
    nameBn: String(it.nameBn ?? ''),
    unit: String(it.unit ?? 'টি'),
    price: Number(it.price ?? 0),
    quantity: Number(it.quantity ?? 1),
    lineTotal: Number(it.lineTotal ?? Number(it.price ?? 0) * Number(it.quantity ?? 1)),
  }));

  return {
    id,
    orderCode: String(data.orderCode ?? id),
    customerName: String(data.customerName ?? ''),
    phone: String(data.phone ?? ''),
    area: String(data.area ?? ''),
    address: String(data.address ?? ''),
    deliverySlot: String(data.deliverySlot ?? ''),
    items,
    totalAmount: Number(data.totalAmount ?? 0),
    paymentMethod: data.paymentMethod === 'MobileBanking' ? 'MobileBanking' : 'COD',
    paymentNote: typeof data.paymentNote === 'string' ? data.paymentNote : '',
    status: (data.status as OrderStatus) || 'Pending',
    assignedTo: String(data.assignedTo ?? ''),
    notes: String(data.notes ?? ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapTracking(data: Record<string, unknown>): OrderTracking {
  return {
    orderCode: String(data.orderCode ?? ''),
    status: (data.status as OrderStatus) || 'Pending',
    totalAmount: Number(data.totalAmount ?? 0),
    itemCount: Number(data.itemCount ?? 0),
    itemsSummary: Array.isArray(data.itemsSummary)
      ? data.itemsSummary.map((s) => String(s))
      : [],
    area: String(data.area ?? ''),
    deliverySlot: String(data.deliverySlot ?? ''),
    paymentMethod: data.paymentMethod === 'MobileBanking' ? 'MobileBanking' : 'COD',
    phoneLast4: String(data.phoneLast4 ?? '0000'),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapSettings(data: Record<string, unknown>): StoreSettings {
  return {
    businessNameBn: String(data.businessNameBn ?? DEFAULT_STORE_SETTINGS.businessNameBn),
    proprietorBn: String(data.proprietorBn ?? DEFAULT_STORE_SETTINGS.proprietorBn),
    credibilityBn: String(data.credibilityBn ?? DEFAULT_STORE_SETTINGS.credibilityBn),
    addressBn: String(data.addressBn ?? DEFAULT_STORE_SETTINGS.addressBn),
    phonePrimary: String(data.phonePrimary ?? DEFAULT_STORE_SETTINGS.phonePrimary),
    phoneSecondary: String(data.phoneSecondary ?? DEFAULT_STORE_SETTINGS.phoneSecondary),
    whatsappNumber: String(data.whatsappNumber ?? DEFAULT_STORE_SETTINGS.whatsappNumber),
    deliveryNoticeBn: String(data.deliveryNoticeBn ?? DEFAULT_STORE_SETTINGS.deliveryNoticeBn),
    announcementBannerBn: String(
      data.announcementBannerBn ?? DEFAULT_STORE_SETTINGS.announcementBannerBn,
    ),
    showAnnouncement:
      typeof data.showAnnouncement === 'boolean'
        ? data.showAnnouncement
        : DEFAULT_STORE_SETTINGS.showAnnouncement,
    bkashNagadNoteBn: String(data.bkashNagadNoteBn ?? DEFAULT_STORE_SETTINGS.bkashNagadNoteBn),
    deliveryHoursBn: String(data.deliveryHoursBn ?? DEFAULT_STORE_SETTINGS.deliveryHoursBn),
    updatedAt: toDate(data.updatedAt),
  };
}

// ---------------------------------------------------------------------------
// Public Storefront Reads
// ---------------------------------------------------------------------------
export async function fetchProducts(): Promise<Product[]> {
  const path = 'products';
  try {
    // Explicit category clause satisfies rules allow list static verification
    const q = query(
      collection(db, path),
      where('category', 'in', ['lpg', 'fuel']),
      limit(50),
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => mapProduct(d.id, d.data() as Record<string, unknown>));
    return list.sort((a, b) => a.sortOrder - b.sortOrder || a.nameBn.localeCompare(b.nameBn));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchStoreSettings(): Promise<StoreSettings | null> {
  const path = 'settings/storeInfo';
  try {
    const snap = await getDoc(doc(db, 'settings', 'storeInfo'));
    if (!snap.exists()) return null;
    return mapSettings(snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchOrderTracking(orderCodeRaw: string): Promise<OrderTracking | null> {
  const orderCode = orderCodeRaw.trim().toUpperCase().replace(/[^A-Z0-9\-]/g, '');
  if (orderCode.length < 4 || orderCode.length > SCHEMA_LIMITS.ORDER_CODE_MAX) {
    return null;
  }
  const path = `order_tracking/${orderCode}`;
  try {
    const snap = await getDoc(doc(db, 'order_tracking', orderCode));
    if (!snap.exists()) return null;
    return mapTracking(snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

// ---------------------------------------------------------------------------
// Customer Atomic Order Creation (orders/{orderCode} + order_tracking/{orderCode})
// ---------------------------------------------------------------------------
export interface PlaceOrderInput {
  orderCode: string;
  customerName: string;
  phone: string;
  area: string;
  address: string;
  deliverySlot: string;
  paymentMethod: PaymentMethod;
  paymentNote?: string;
  cartItems: CartItem[];
}

export async function placeCustomerOrder(input: PlaceOrderInput): Promise<Order> {
  const orderCode = input.orderCode.trim().toUpperCase().replace(/[^A-Z0-9\-]/g, '');
  const customerName = input.customerName.trim().slice(0, SCHEMA_LIMITS.CUSTOMER_NAME_MAX);
  const cleanPhone = sanitizePhone(input.phone).slice(0, SCHEMA_LIMITS.PHONE_MAX);
  const digits = phoneDigitsOnly(cleanPhone);
  const phoneLast4 = digits.slice(-4).padStart(4, '0');
  const area = input.area.trim().slice(0, SCHEMA_LIMITS.AREA_MAX);
  const address = input.address.trim().slice(0, SCHEMA_LIMITS.ADDRESS_MAX);
  const deliverySlot = input.deliverySlot.trim().slice(0, SCHEMA_LIMITS.SLOT_MAX);
  const paymentNote = (input.paymentNote ?? '').trim().slice(0, SCHEMA_LIMITS.PAYMENT_NOTE_MAX);

  if (!customerName || !SCHEMA_LIMITS.PHONE_PATTERN.test(cleanPhone) || !area || !address) {
    throw new Error('দয়া করে নাম, সঠিক মোবাইল নম্বর, এলাকা ও ঠিকানা পূরণ করুন।');
  }

  const slicedCart = input.cartItems.slice(0, SCHEMA_LIMITS.ITEMS_MAX);
  if (slicedCart.length === 0) {
    throw new Error('কার্ট খালি আছে।');
  }

  const items: OrderItem[] = slicedCart.map((c) => ({
    productId: c.productId.slice(0, 100),
    nameBn: c.nameBn.slice(0, SCHEMA_LIMITS.PRODUCT_NAME_MAX),
    unit: c.unit.slice(0, SCHEMA_LIMITS.PRODUCT_UNIT_MAX),
    price: Number(c.price),
    quantity: Number(c.quantity),
    lineTotal: Math.round(Number(c.price) * Number(c.quantity)),
  }));

  const totalAmount = items.reduce((sum, it) => sum + it.lineTotal, 0);
  if (totalAmount <= 0 || totalAmount > SCHEMA_LIMITS.TOTAL_MAX) {
    throw new Error('অর্ডারের মোট মূল্য সঠিক নয়।');
  }

  const itemCount = Math.max(
    1,
    Math.min(1000, Math.round(items.reduce((sum, it) => sum + it.quantity, 0))),
  );
  const itemsSummary = items.map(
    (it) => `${it.nameBn} (${it.quantity} ${it.unit})`.slice(0, 120),
  );

  const batch = writeBatch(db);
  const orderRef = doc(db, 'orders', orderCode);
  const trackingRef = doc(db, 'order_tracking', orderCode);

  const orderPayload: Record<string, unknown> = {
    orderCode,
    customerName,
    phone: cleanPhone,
    area,
    address,
    deliverySlot,
    items,
    totalAmount,
    paymentMethod: input.paymentMethod,
    status: 'Pending',
    assignedTo: '',
    notes: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (paymentNote) {
    orderPayload.paymentNote = paymentNote;
  }

  const trackingPayload = {
    orderCode,
    status: 'Pending',
    totalAmount,
    itemCount,
    itemsSummary,
    area,
    deliverySlot,
    paymentMethod: input.paymentMethod,
    phoneLast4,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  batch.set(orderRef, orderPayload);
  batch.set(trackingRef, trackingPayload);

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${orderCode}`);
  }

  const now = new Date();
  return {
    id: orderCode,
    orderCode,
    customerName,
    phone: cleanPhone,
    area,
    address,
    deliverySlot,
    items,
    totalAmount,
    paymentMethod: input.paymentMethod,
    paymentNote,
    status: 'Pending',
    assignedTo: '',
    notes: '',
    createdAt: now,
    updatedAt: now,
  };
}

// ---------------------------------------------------------------------------
// Staff Auth & RBAC Management
// ---------------------------------------------------------------------------
export async function syncSuperAdminRole(email: string): Promise<void> {
  const emailLower = email.trim().toLowerCase();
  if (emailLower !== SUPER_ADMIN_EMAIL) return;
  const path = `users_roles/${emailLower}`;
  try {
    const ref = doc(db, 'users_roles', emailLower);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        email: emailLower,
        role: 'admin',
        active: true,
        addedBy: emailLower,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function getUserRole(email: string): Promise<StaffRole | null> {
  const emailLower = email.trim().toLowerCase();
  if (emailLower === SUPER_ADMIN_EMAIL) {
    return 'admin';
  }
  const path = `users_roles/${emailLower}`;
  try {
    const snap = await getDoc(doc(db, 'users_roles', emailLower));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    if (data.active !== true) return null;
    if (data.role === 'admin' || data.role === 'editor' || data.role === 'moderator') {
      return data.role;
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchTeamRoles(): Promise<UserRoleDoc[]> {
  const path = 'users_roles';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          email: String(data.email ?? d.id),
          role: (data.role as StaffRole) || 'moderator',
          active: Boolean(data.active),
          addedBy: String(data.addedBy ?? ''),
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      })
      .sort((a, b) => a.email.localeCompare(b.email));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertTeamRole(
  emailRaw: string,
  role: StaffRole,
  active: boolean,
  addedByEmail: string,
): Promise<void> {
  const email = emailRaw.trim().toLowerCase();
  if (!SCHEMA_LIMITS.EMAIL_PATTERN.test(email) || email.length > SCHEMA_LIMITS.EMAIL_MAX) {
    throw new Error('দয়া করে একটি সঠিক ইমেইল ঠিকানা লিখুন।');
  }
  const path = `users_roles/${email}`;
  try {
    const ref = doc(db, 'users_roles', email);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        role,
        active,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        email,
        role,
        active,
        addedBy: addedByEmail.trim().toLowerCase(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteTeamRole(emailRaw: string): Promise<void> {
  const email = emailRaw.trim().toLowerCase();
  if (email === SUPER_ADMIN_EMAIL) {
    throw new Error('সুপার অ্যাডমিনের অ্যাক্সেস মুছে ফেলা যাবে না।');
  }
  const path = `users_roles/${email}`;
  try {
    await deleteDoc(doc(db, 'users_roles', email));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Staff Orders Management
// ---------------------------------------------------------------------------
export async function fetchStaffOrders(): Promise<Order[]> {
  const path = 'orders';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => mapOrder(d.id, d.data() as Record<string, unknown>));
    return list.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateOrderStatusAndNotes(
  orderId: string,
  status: OrderStatus,
  notes: string,
  assignedTo: string,
): Promise<void> {
  const cleanNotes = notes.trim().slice(0, SCHEMA_LIMITS.NOTES_MAX);
  const cleanAssigned = assignedTo.trim().slice(0, SCHEMA_LIMITS.ASSIGNED_TO_MAX);
  const batch = writeBatch(db);
  batch.update(doc(db, 'orders', orderId), {
    status,
    notes: cleanNotes,
    assignedTo: cleanAssigned,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'order_tracking', orderId), {
    status,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function deleteOrder(orderId: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'orders', orderId));
  batch.delete(doc(db, 'order_tracking', orderId));
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `orders/${orderId}`);
  }
}

// ---------------------------------------------------------------------------
// Products Management (Admin & Editor)
// ---------------------------------------------------------------------------
export async function seedStarterCatalog(): Promise<void> {
  const batch = writeBatch(db);
  for (const item of STARTER_PRODUCTS) {
    batch.set(doc(db, 'products', item.id), {
      nameBn: item.nameBn,
      nameEn: item.nameEn ?? '',
      category: item.category,
      unit: item.unit,
      price: item.price,
      stock: item.stock,
      descriptionBn: item.descriptionBn,
      safetyNoteBn: item.safetyNoteBn ?? '',
      imageUrl: item.imageUrl,
      isAvailable: item.isAvailable,
      sortOrder: item.sortOrder,
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}

export async function upsertProduct(product: Omit<Product, 'updatedAt'>): Promise<void> {
  const id = product.id.trim().replace(/[^a-zA-Z0-9_\-]/g, '') || `prod-${Date.now()}`;
  const path = `products/${id}`;
  const payload = {
    nameBn: product.nameBn.trim().slice(0, SCHEMA_LIMITS.PRODUCT_NAME_MAX),
    nameEn: (product.nameEn ?? '').trim().slice(0, SCHEMA_LIMITS.PRODUCT_NAME_MAX),
    category: product.category,
    unit: product.unit.trim().slice(0, SCHEMA_LIMITS.PRODUCT_UNIT_MAX),
    price: Math.max(1, Math.min(SCHEMA_LIMITS.TOTAL_MAX, Number(product.price))),
    stock: Math.max(0, Math.min(100000, Math.round(Number(product.stock)))),
    descriptionBn: product.descriptionBn.trim().slice(0, SCHEMA_LIMITS.PRODUCT_DESC_MAX),
    safetyNoteBn: (product.safetyNoteBn ?? '').trim().slice(0, SCHEMA_LIMITS.PRODUCT_SAFETY_MAX),
    imageUrl: product.imageUrl.trim().slice(0, SCHEMA_LIMITS.IMAGE_URL_MAX),
    isAvailable: Boolean(product.isAvailable),
    sortOrder: Math.max(0, Math.min(10000, Number(product.sortOrder) || 0)),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'products', id), payload, { merge: false });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function quickUpdateProductStockPrice(
  productId: string,
  updates: { price?: number; stock?: number; isAvailable?: boolean },
): Promise<void> {
  const path = `products/${productId}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (typeof updates.price === 'number') {
    payload.price = Math.max(1, Math.min(SCHEMA_LIMITS.TOTAL_MAX, updates.price));
  }
  if (typeof updates.stock === 'number') {
    payload.stock = Math.max(0, Math.min(100000, Math.round(updates.stock)));
  }
  if (typeof updates.isAvailable === 'boolean') {
    payload.isAvailable = updates.isAvailable;
  }
  try {
    await updateDoc(doc(db, 'products', productId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProduct(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Store Settings (Admin full write; Editor announcement/notice write)
// ---------------------------------------------------------------------------
export async function saveStoreSettings(
  settings: StoreSettings,
  isAdminUser: boolean,
): Promise<void> {
  const path = 'settings/storeInfo';
  try {
    const ref = doc(db, 'settings', 'storeInfo');
    if (isAdminUser) {
      await setDoc(ref, {
        businessNameBn: settings.businessNameBn.trim().slice(0, 120),
        proprietorBn: settings.proprietorBn.trim().slice(0, 120),
        credibilityBn: settings.credibilityBn.trim().slice(0, 240),
        addressBn: settings.addressBn.trim().slice(0, 240),
        phonePrimary: settings.phonePrimary.trim().slice(0, 30),
        phoneSecondary: settings.phoneSecondary.trim().slice(0, 30),
        whatsappNumber: settings.whatsappNumber.replace(/\D/g, '').slice(0, 20),
        deliveryNoticeBn: settings.deliveryNoticeBn.trim().slice(0, 300),
        announcementBannerBn: settings.announcementBannerBn.trim().slice(0, 260),
        showAnnouncement: Boolean(settings.showAnnouncement),
        bkashNagadNoteBn: settings.bkashNagadNoteBn.trim().slice(0, 300),
        deliveryHoursBn: settings.deliveryHoursBn.trim().slice(0, 120),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        announcementBannerBn: settings.announcementBannerBn.trim().slice(0, 260),
        showAnnouncement: Boolean(settings.showAnnouncement),
        deliveryNoticeBn: settings.deliveryNoticeBn.trim().slice(0, 300),
        deliveryHoursBn: settings.deliveryHoursBn.trim().slice(0, 120),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
