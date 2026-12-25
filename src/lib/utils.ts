import {
  ORDER_STATUS_BN,
  PAYMENT_METHOD_BN,
  type LocalOrderReceipt,
  type Order,
  type StoreSettings,
} from '../types';

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
const EN_DIGITS_MAP: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function toBnDigits(value: string | number): string {
  return String(value).replace(/\d/g, (digit) => BN_DIGITS[Number(digit)] ?? digit);
}

export function normalizeDigits(value: string): string {
  return value.replace(/[০-৯]/g, (ch) => EN_DIGITS_MAP[ch] ?? ch);
}

export function sanitizePhone(phone: string): string {
  return normalizeDigits(phone).replace(/[^0-9+\-\s]/g, '').trim();
}

export function phoneDigitsOnly(phone: string): string {
  return normalizeDigits(phone).replace(/\D/g, '');
}

export function formatBDT(amount: number): string {
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
  return `৳ ${toBnDigits(formatted)}`;
}

export function formatDateTimeBn(date: Date | string | null | undefined): string {
  if (!date) return 'এখনই';
  const parsed = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(parsed.getTime())) return 'এখনই';
  try {
    return new Intl.DateTimeFormat('bn-BD', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(parsed);
  } catch {
    return parsed.toLocaleString();
  }
}

export function generateOrderCode(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const rand = String(Math.floor(1000 + Math.random() * 9000));
  return `AT-${yy}${mm}${dd}-${rand}`;
}

export function cleanWhatsAppNumber(raw: string): string {
  const digits = normalizeDigits(raw).replace(/\D/g, '');
  if (digits.startsWith('880')) return digits;
  if (digits.startsWith('01')) return `88${digits}`;
  return digits || '8801753683490';
}

export function telHref(raw: string): string {
  const digits = normalizeDigits(raw).replace(/\D/g, '');
  return `tel:${digits}`;
}

export function buildWhatsAppOrderUrl(
  order: Pick<
    Order | LocalOrderReceipt,
    | 'orderCode'
    | 'customerName'
    | 'phone'
    | 'area'
    | 'address'
    | 'deliverySlot'
    | 'items'
    | 'totalAmount'
    | 'paymentMethod'
  >,
  settings: StoreSettings,
): string {
  const lines: string[] = [
    `*নতুন অর্ডার — ${settings.businessNameBn}*`,
    `অর্ডার আইডি: ${order.orderCode}`,
    `গ্রাহকের নাম: ${order.customerName}`,
    `মোবাইল: ${order.phone}`,
    `এলাকা: ${order.area}`,
    `ঠিকানা: ${order.address}`,
    `সময়: ${order.deliverySlot}`,
    `------------------`,
    `*পণ্যের তালিকা:*`,
    ...order.items.map(
      (item, idx) =>
        `${toBnDigits(idx + 1)}. ${item.nameBn} — ${toBnDigits(item.quantity)} ${item.unit} × ${formatBDT(item.price)} = ${formatBDT(item.lineTotal)}`,
    ),
    `------------------`,
    `ডেলিভারি চার্জ: ফ্রি হোম ডেলিভারি`,
    `*সর্বমোট: ${formatBDT(order.totalAmount)}*`,
    `পেমেন্ট পদ্ধতি: ${PAYMENT_METHOD_BN[order.paymentMethod]}`,
  ];

  const number = cleanWhatsAppNumber(settings.whatsappNumber);
  return `https://wa.me/${number}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function buildWhatsAppStaffFollowUpUrl(
  order: Order,
  settings: StoreSettings,
): string {
  const digits = phoneDigitsOnly(order.phone);
  const target = digits.startsWith('880')
    ? digits
    : digits.startsWith('01')
      ? `88${digits}`
      : cleanWhatsAppNumber(settings.whatsappNumber);

  const lines: string[] = [
    `আসসালামু আলাইকুম ${order.customerName},`,
    `${settings.businessNameBn} থেকে আপনার অর্ডারের আপডেট:`,
    `অর্ডার আইডি: ${order.orderCode}`,
    `বর্তমান স্ট্যাটাস: ${ORDER_STATUS_BN[order.status]}`,
    `মোট বিল: ${formatBDT(order.totalAmount)} (ফ্রি হোম ডেলিভারি)`,
    `ঠিকানা: ${order.area}, ${order.address}`,
    `যেকোনো প্রয়োজনে কল করুন: ${toBnDigits(settings.phonePrimary)}`,
  ];
  return `https://wa.me/${target}?text=${encodeURIComponent(lines.join('\n'))}`;
}

const LOCAL_ORDERS_KEY = 'atik_traders_my_orders_v1';

export function loadLocalOrders(): LocalOrderReceipt[] {
  try {
    const raw = localStorage.getItem(LOCAL_ORDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalOrder(receipt: LocalOrderReceipt): LocalOrderReceipt[] {
  const existing = loadLocalOrders().filter((o) => o.orderCode !== receipt.orderCode);
  const updated = [receipt, ...existing].slice(0, 20);
  try {
    localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
  return updated;
}

export function updateLocalOrderStatus(orderCode: string, status: Order['status']): void {
  const existing = loadLocalOrders();
  const next = existing.map((o) => (o.orderCode === orderCode ? { ...o, status } : o));
  try {
    localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}
