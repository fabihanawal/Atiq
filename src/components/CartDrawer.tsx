import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  MessageCircle,
  Minus,
  Plus,
  Printer,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import {
  BADALGACHHI_AREAS,
  DELIVERY_SLOTS,
  SCHEMA_LIMITS,
  type CartItem,
  type Order,
  type PaymentMethod,
  type StoreSettings,
} from '../types';
import { placeCustomerOrder } from '../lib/storeService';
import {
  buildWhatsAppOrderUrl,
  formatBDT,
  generateOrderCode,
  sanitizePhone,
  saveLocalOrder,
  toBnDigits,
} from '../lib/utils';
import { ProductImage } from './ProductImage';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  settings: StoreSettings;
  onUpdateQty: (productId: string, qty: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
  onOrderPlaced: (order: Order) => void;
  onOpenInvoice: (order: Order) => void;
  onTrackOrder: (orderCode: string) => void;
}

export function CartDrawer({
  open,
  onClose,
  items,
  settings,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onOrderPlaced,
  onOpenInvoice,
  onTrackOrder,
}: CartDrawerProps) {
  const [step, setStep] = useState<'cart' | 'checkout' | 'confirmed'>('cart');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [area, setArea] = useState(BADALGACHHI_AREAS[0]);
  const [address, setAddress] = useState('');
  const [deliverySlot, setDeliverySlot] = useState(DELIVERY_SLOTS[0]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD');
  const [paymentNote, setPaymentNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const handleClose = () => {
    setErrorMsg('');
    if (step === 'confirmed') {
      setStep('cart');
      setConfirmedOrder(null);
    }
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanPhone = sanitizePhone(phone);
    if (!customerName.trim()) {
      setErrorMsg('অনুগ্রহ করে আপনার নাম লিখুন।');
      return;
    }
    if (!SCHEMA_LIMITS.PHONE_PATTERN.test(cleanPhone)) {
      setErrorMsg('অনুগ্রহ করে সঠিক মোবাইল নম্বর লিখুন (যেমন: 017XXXXXXXX)।');
      return;
    }
    if (!address.trim()) {
      setErrorMsg('অনুগ্রহ করে বাসার ঠিকানা বা চেনা ল্যান্ডমার্ক লিখুন।');
      return;
    }

    setSubmitting(true);
    try {
      const orderCode = generateOrderCode();
      const placed = await placeCustomerOrder({
        orderCode,
        customerName,
        phone: cleanPhone,
        area,
        address,
        deliverySlot,
        paymentMethod,
        paymentNote,
        cartItems: items,
      });

      saveLocalOrder({
        orderCode: placed.orderCode,
        customerName: placed.customerName,
        phone: placed.phone,
        area: placed.area,
        address: placed.address,
        deliverySlot: placed.deliverySlot,
        items: placed.items,
        totalAmount: placed.totalAmount,
        paymentMethod: placed.paymentMethod,
        paymentNote: placed.paymentNote,
        status: placed.status,
        createdAtIso: (placed.createdAt ?? new Date()).toISOString(),
      });

      setConfirmedOrder(placed);
      onOrderPlaced(placed);
      onClearCart();
      setStep('confirmed');
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'অর্ডার জমা দিতে সমস্যা হয়েছে।';
      if (raw.includes('permission') || raw.includes('Permission')) {
        setErrorMsg('অর্ডার সংরক্ষণে অনুমতি সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন অথবা কল করুন।');
      } else {
        try {
          const parsed = JSON.parse(raw);
          setErrorMsg(parsed.error || 'অর্ডার জমা দেওয়া যায়নি। আবার চেষ্টা করুন।');
        } catch {
          setErrorMsg(raw);
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end no-print"
      role="dialog"
      aria-modal="true"
      aria-label="শপিং কার্ট ও চেকআউট"
    >
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
        onClick={handleClose}
      />

      <div className="relative z-10 w-full max-w-md bg-white h-full flex flex-col shadow-2xl border-l border-slate-200">
        {/* Drawer Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-[#0B1F5B] text-white shrink-0">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5" />
            <h2 className="text-lg font-bold">
              {step === 'cart' && `আপনার কার্ট (${toBnDigits(items.length)})`}
              {step === 'checkout' && 'ডেলিভারির তথ্য ও অর্ডার'}
              {step === 'confirmed' && 'অর্ডার সফল হয়েছে'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="কার্ট বন্ধ করুন"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {step === 'cart' && (
            <>
              {items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <div className="w-16 h-16 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mb-4">
                    <ShoppingBag className="w-8 h-8" />
                  </div>
                  <h3 className="text-lg font-semibold text-slate-800">আপনার কার্ট খালি</h3>
                  <p className="text-sm text-slate-500 mt-1 max-w-xs">
                    এলপিজি গ্যাস সিলিন্ডার বা জ্বালানি তেল কার্টে যোগ করে ফ্রি হোম ডেলিভারির জন্য
                    অর্ডার করুন।
                  </p>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="mt-6 px-5 py-2.5 rounded-lg bg-[#0B1F5B] text-white text-sm font-semibold hover:bg-[#16307f] transition-colors cursor-pointer"
                  >
                    পণ্য দেখুন
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200/80 rounded-lg px-3.5 py-2.5">
                    <Truck className="w-4 h-4 shrink-0" />
                    <span>{settings.deliveryNoticeBn}</span>
                  </div>

                  <div className="divide-y divide-slate-200">
                    {items.map((item) => (
                      <div key={item.productId} className="py-4 flex gap-3.5 items-start">
                        <div className="w-20 h-16 rounded-lg overflow-hidden bg-slate-100 shrink-0 border border-slate-200/70">
                          <ProductImage
                            src={item.imageUrl}
                            alt={item.nameBn}
                            category={item.category}
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="text-sm font-semibold text-slate-900 leading-snug">
                            {item.nameBn}
                          </h4>
                          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                            {formatBDT(item.price)} / {item.unit}
                          </p>
                          <div className="mt-2.5 flex items-center justify-between gap-2">
                            <div className="inline-flex items-center border border-slate-300 rounded-lg overflow-hidden">
                              <button
                                type="button"
                                onClick={() => onUpdateQty(item.productId, item.quantity - 1)}
                                className="w-8 h-8 flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
                                aria-label="পরিমাণ কমান"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="px-3 text-sm font-semibold tabular-nums text-slate-900">
                                {toBnDigits(item.quantity)}
                              </span>
                              <button
                                type="button"
                                onClick={() => onUpdateQty(item.productId, item.quantity + 1)}
                                className="w-8 h-8 flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
                                aria-label="পরিমাণ বাড়ান"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-[#0B1F5B] tabular-nums">
                                {formatBDT(item.price * item.quantity)}
                              </span>
                              <button
                                type="button"
                                onClick={() => onRemoveItem(item.productId)}
                                className="p-1.5 text-slate-400 hover:text-[#C81E1E] transition-colors cursor-pointer"
                                aria-label="মুছে ফেলুন"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {step === 'checkout' && (
            <form id="checkout-form" onSubmit={handleSubmit} className="space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#C81E1E] font-medium">
                  {errorMsg}
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                  গ্রাহকের নাম <span className="text-[#C81E1E]">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={SCHEMA_LIMITS.CUSTOMER_NAME_MAX}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="যেমন: মোঃ রফিকুল ইসলাম"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1F5B]/30 focus:border-[#0B1F5B]"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                  মোবাইল নম্বর <span className="text-[#C81E1E]">*</span>
                </label>
                <input
                  type="tel"
                  required
                  maxLength={SCHEMA_LIMITS.PHONE_MAX}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="017XX-XXXXXX"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0B1F5B]/30 focus:border-[#0B1F5B]"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                  ডেলিভারি এলাকা / পাড়া (বদলগাছী) <span className="text-[#C81E1E]">*</span>
                </label>
                <select
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1F5B]/30 focus:border-[#0B1F5B]"
                >
                  {BADALGACHHI_AREAS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                  বিস্তারিত ঠিকানা ও পরিচিত স্থান (ল্যান্ডমার্ক){' '}
                  <span className="text-[#C81E1E]">*</span>
                </label>
                <textarea
                  required
                  rows={2}
                  maxLength={SCHEMA_LIMITS.ADDRESS_MAX}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="বাসা/দোকানের নাম, রাস্তা বা মসজিদের পাশে..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1F5B]/30 focus:border-[#0B1F5B]"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                  পছন্দের ডেলিভারি সময়
                </label>
                <select
                  value={deliverySlot}
                  onChange={(e) => setDeliverySlot(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1F5B]/30 focus:border-[#0B1F5B]"
                >
                  {DELIVERY_SLOTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-2">
                  পেমেন্ট পদ্ধতি
                </label>
                <div className="space-y-2">
                  <label
                    className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                      paymentMethod === 'COD'
                        ? 'border-[#0B1F5B] bg-blue-50/40'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === 'COD'}
                      onChange={() => setPaymentMethod('COD')}
                      className="mt-1 accent-[#0B1F5B]"
                    />
                    <div className="text-sm">
                      <div className="font-semibold text-slate-900">ক্যাশ অন ডেলিভারি (COD)</div>
                      <div className="text-xs text-slate-500">পণ্য বুঝে পেয়ে নগদ টাকা পরিশোধ করুন</div>
                    </div>
                  </label>

                  <label
                    className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                      paymentMethod === 'MobileBanking'
                        ? 'border-[#0B1F5B] bg-blue-50/40'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === 'MobileBanking'}
                      onChange={() => setPaymentMethod('MobileBanking')}
                      className="mt-1 accent-[#0B1F5B]"
                    />
                    <div className="text-sm">
                      <div className="font-semibold text-slate-900">মোবাইল ব্যাংকিং (বিকাশ / নগদ)</div>
                      <div className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                        {settings.bkashNagadNoteBn}
                      </div>
                    </div>
                  </label>
                </div>
              </div>

              {paymentMethod === 'MobileBanking' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ট্রানজেকশন নোট (ঐচ্ছিক)
                  </label>
                  <input
                    type="text"
                    maxLength={SCHEMA_LIMITS.PAYMENT_NOTE_MAX}
                    value={paymentNote}
                    onChange={(e) => setPaymentNote(e.target.value)}
                    placeholder="যেমন: বিকাশ শেষ ৪ সংখ্যা বা রেফারেন্স"
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1F5B]/30 focus:border-[#0B1F5B]"
                  />
                </div>
              )}

              {/* Compact Order Review */}
              <div className="pt-3 border-t border-slate-200 text-sm space-y-1.5">
                <div className="flex justify-between text-slate-600">
                  <span>মোট পণ্য ({toBnDigits(items.length)} ধরন)</span>
                  <span className="tabular-nums">{formatBDT(subtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>ডেলিভারি চার্জ</span>
                  <span className="font-semibold text-emerald-700">ফ্রি</span>
                </div>
                <div className="flex justify-between text-base font-bold text-[#0B1F5B] pt-1.5 border-t border-slate-200">
                  <span>সর্বমোট</span>
                  <span className="tabular-nums">{formatBDT(subtotal)}</span>
                </div>
              </div>
            </form>
          )}

          {step === 'confirmed' && confirmedOrder && (
            <div className="space-y-5 py-2">
              <div className="text-center pb-4 border-b border-slate-200">
                <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto mb-3">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-bold text-[#0B1F5B]">
                  আপনার অর্ডারটি গ্রহণ করা হয়েছে!
                </h3>
                <p className="text-sm text-slate-600 mt-1">
                  দ্রুত নিশ্চিতকরণের জন্য নিচের বাটনে ক্লিক করে WhatsApp-এ অর্ডারটি পাঠিয়ে দিন।
                </p>
                <div className="mt-4 py-2.5 px-4 bg-slate-50 border border-slate-200 rounded-lg inline-block">
                  <span className="text-xs text-slate-500 block">আপনার অর্ডার আইডি</span>
                  <span className="font-mono text-lg font-bold text-[#0B1F5B] tabular-nums">
                    {confirmedOrder.orderCode}
                  </span>
                </div>
              </div>

              <div className="space-y-2.5">
                <a
                  href={buildWhatsAppOrderUrl(confirmedOrder, settings)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-[#15803D] text-white text-sm font-bold hover:bg-[#166534] transition-colors"
                >
                  <MessageCircle className="w-5 h-5" />
                  WhatsApp-এ অর্ডার পাঠান
                </a>

                <button
                  type="button"
                  onClick={() => onOpenInvoice(confirmedOrder)}
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B1F5B] text-white text-sm font-semibold hover:bg-[#16307f] transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  ইনভয়েস প্রিন্ট / PDF সেভ করুন
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const code = confirmedOrder.orderCode;
                    handleClose();
                    onTrackOrder(code);
                  }}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 text-slate-800 text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  অর্ডার স্ট্যাটাস ট্র্যাক করুন
                </button>
              </div>

              <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-1">
                <div className="font-semibold text-slate-900">{confirmedOrder.customerName}</div>
                <div className="tabular-nums">মোবাইল: {toBnDigits(confirmedOrder.phone)}</div>
                <div>
                  {confirmedOrder.area} — {confirmedOrder.address}
                </div>
                <div className="pt-1 font-semibold text-[#0B1F5B] tabular-nums">
                  মোট বিল: {formatBDT(confirmedOrder.totalAmount)} (ফ্রি হোম ডেলিভারি)
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Drawer Footer */}
        {step === 'cart' && items.length > 0 && (
          <div className="p-5 border-t border-slate-200 bg-slate-50 space-y-3 shrink-0">
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-600">সর্বমোট (ফ্রি ডেলিভারি)</span>
              <span className="text-xl font-bold text-[#0B1F5B] tabular-nums">
                {formatBDT(subtotal)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setStep('checkout')}
              className="w-full min-h-[48px] rounded-lg bg-[#C81E1E] text-white text-base font-bold hover:bg-[#a11717] transition-colors cursor-pointer"
            >
              অর্ডার সম্পন্ন করতে এগিয়ে যান
            </button>
          </div>
        )}

        {step === 'checkout' && (
          <div className="p-5 border-t border-slate-200 bg-slate-50 flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setStep('cart')}
              className="px-4 py-3 rounded-lg border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
            >
              ফিরে যান
            </button>
            <button
              type="submit"
              form="checkout-form"
              disabled={submitting}
              className="flex-1 min-h-[48px] rounded-lg bg-[#C81E1E] text-white text-sm sm:text-base font-bold hover:bg-[#a11717] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting ? 'অর্ডার জমা হচ্ছে...' : 'অর্ডার নিশ্চিত করুন'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
