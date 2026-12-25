export type ProductCategory = 'lpg' | 'fuel';

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled';

export type PaymentMethod = 'COD' | 'MobileBanking';

export type StaffRole = 'admin' | 'editor' | 'moderator';

export interface Product {
  id: string;
  nameBn: string;
  nameEn?: string;
  category: ProductCategory;
  unit: string;
  price: number;
  stock: number;
  descriptionBn: string;
  safetyNoteBn?: string;
  imageUrl: string;
  isAvailable: boolean;
  sortOrder: number;
  updatedAt?: Date | null;
}

export interface CartItem {
  productId: string;
  nameBn: string;
  category: ProductCategory;
  unit: string;
  price: number;
  quantity: number;
  imageUrl: string;
}

export interface OrderItem {
  productId: string;
  nameBn: string;
  unit: string;
  price: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  orderCode: string;
  customerName: string;
  phone: string;
  area: string;
  address: string;
  deliverySlot: string;
  items: OrderItem[];
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentNote?: string;
  status: OrderStatus;
  assignedTo: string;
  notes: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface OrderTracking {
  orderCode: string;
  status: OrderStatus;
  totalAmount: number;
  itemCount: number;
  itemsSummary: string[];
  area: string;
  deliverySlot: string;
  paymentMethod: PaymentMethod;
  phoneLast4: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface LocalOrderReceipt {
  orderCode: string;
  customerName: string;
  phone: string;
  area: string;
  address: string;
  deliverySlot: string;
  items: OrderItem[];
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentNote?: string;
  status: OrderStatus;
  createdAtIso: string;
}

export interface StoreSettings {
  businessNameBn: string;
  proprietorBn: string;
  credibilityBn: string;
  addressBn: string;
  phonePrimary: string;
  phoneSecondary: string;
  whatsappNumber: string;
  deliveryNoticeBn: string;
  announcementBannerBn: string;
  showAnnouncement: boolean;
  bkashNagadNoteBn: string;
  deliveryHoursBn: string;
  updatedAt?: Date | null;
}

export interface UserRoleDoc {
  email: string;
  role: StaffRole;
  active: boolean;
  addedBy: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export const ORDER_STATUS_LIST: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

export const ORDER_STATUS_BN: Record<OrderStatus, string> = {
  Pending: 'অপেক্ষমান',
  Confirmed: 'নিশ্চিত',
  'Out for Delivery': 'ডেলিভারির পথে',
  Delivered: 'সম্পন্ন',
  Cancelled: 'বাতিল',
};

export const ROLE_LABELS_BN: Record<StaffRole, string> = {
  admin: 'অ্যাডমিন (পূর্ণ নিয়ন্ত্রণ)',
  editor: 'এডিটর (পণ্য ও ব্যানার)',
  moderator: 'মডারেটর (অর্ডার ও ডেলিভারি)',
};

export const PAYMENT_METHOD_BN: Record<PaymentMethod, string> = {
  COD: 'ক্যাশ অন ডেলিভারি (পণ্য হাতে পেয়ে টাকা)',
  MobileBanking: 'মোবাইল ব্যাংকিং (বিকাশ / নগদ)',
};

export const BADALGACHHI_AREAS: string[] = [
  'ডাক বাংলো ও সদর বাজার',
  'বদলগাছী কলেজ রোড',
  'হাসপাতাল রোড / উত্তর পাড়া',
  'থানা রোড / পূর্ব পাড়া',
  'চৌরাস্তা / বাস স্ট্যান্ড',
  'লাবণ্য প্রভা হাইস্কুল এলাকা',
  'মিঠাপুর / কোলা রোড',
  'পাহাড়পুর রোড / আধাইপুর',
  'অন্যান্য এলাকা (বদলগাছী উপজেলা)',
];

export const DELIVERY_SLOTS: string[] = [
  'দ্রুত ডেলিভারি (৩০–৬০ মিনিটের মধ্যে)',
  'সকাল (৮:০০ – ১২:০০)',
  'দুপুর / বিকাল (১২:০০ – ৫:০০)',
  'সন্ধ্যা (৫:০০ – ৯:০০)',
];

// Synced verbatim with firebase-blueprint.json
export const SCHEMA_LIMITS = {
  PRODUCT_NAME_MAX: 140,
  PRODUCT_UNIT_MAX: 40,
  PRODUCT_DESC_MAX: 600,
  PRODUCT_SAFETY_MAX: 300,
  IMAGE_URL_MAX: 500,
  ORDER_CODE_MAX: 32,
  CUSTOMER_NAME_MAX: 120,
  PHONE_MAX: 24,
  PHONE_PATTERN: /^[0-9+\-\s]{7,20}$/,
  AREA_MAX: 120,
  ADDRESS_MAX: 300,
  SLOT_MAX: 80,
  ITEMS_MAX: 25,
  TOTAL_MAX: 500000,
  PAYMENT_NOTE_MAX: 200,
  ASSIGNED_TO_MAX: 120,
  NOTES_MAX: 500,
  EMAIL_MAX: 160,
  EMAIL_PATTERN: /^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/,
  WHATSAPP_PATTERN: /^[0-9]{10,15}$/,
} as const;
