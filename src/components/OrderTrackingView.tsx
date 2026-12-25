import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Clock,
  MessageCircle,
  Package,
  Printer,
  Search,
  Truck,
  XCircle,
} from 'lucide-react';
import {
  ORDER_STATUS_BN,
  PAYMENT_METHOD_BN,
  type LocalOrderReceipt,
  type OrderStatus,
  type OrderTracking,
  type StoreSettings,
} from '../types';
import { fetchOrderTracking } from '../lib/storeService';
import {
  buildWhatsAppOrderUrl,
  formatBDT,
  formatDateTimeBn,
  loadLocalOrders,
  phoneDigitsOnly,
  toBnDigits,
  updateLocalOrderStatus,
} from '../lib/utils';

interface OrderTrackingViewProps {
  initialCode?: string;
  settings: StoreSettings;
  onOpenInvoice: (order: LocalOrderReceipt) => void;
  onBackToStore: () => void;
}

const PROGRESS_STEPS: { key: OrderStatus; label: string }[] = [
  { key: 'Pending', label: 'অপেক্ষমান' },
  { key: 'Confirmed', label: 'নিশ্চিত' },
  { key: 'Out for Delivery', label: 'ডেলিভারির পথে' },
  { key: 'Delivered', label: 'সম্পন্ন' },
];

export function OrderTrackingView({
  initialCode = '',
  settings,
  onOpenInvoice,
  onBackToStore,
}: OrderTrackingViewProps) {
  const [queryInput, setQueryInput] = useState(initialCode);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [tracked, setTracked] = useState<OrderTracking | null>(null);
  const [matchedReceipt, setMatchedReceipt] = useState<LocalOrderReceipt | null>(null);
  const [myOrders, setMyOrders] = useState<LocalOrderReceipt[]>(() => loadLocalOrders());

  const runSearch = async (rawValue: string) => {
    const clean = rawValue.trim();
    if (!clean) return;
    setLoading(true);
    setErrorMsg('');
    setTracked(null);
    setMatchedReceipt(null);

    try {
      const upper = clean.toUpperCase();
      // 1. Check if matches Order Code pattern
      if (upper.startsWith('AT-')) {
        const result = await fetchOrderTracking(upper);
        const local = myOrders.find((o) => o.orderCode.toUpperCase() === upper) ?? null;
        if (result) {
          setTracked(result);
          if (local) {
            updateLocalOrderStatus(local.orderCode, result.status);
            setMatchedReceipt({ ...local, status: result.status });
            setMyOrders(loadLocalOrders());
          }
        } else {
          setErrorMsg('এই অর্ডার আইডি দিয়ে কোনো অর্ডার পাওয়া যায়নি।');
        }
        return;
      }

      // 2. Otherwise search local saved orders by phone number and refresh live Firestore status
      const digits = phoneDigitsOnly(clean);
      const localMatches = myOrders.filter(
        (o) => digits.length >= 6 && phoneDigitsOnly(o.phone).includes(digits),
      );

      if (localMatches.length > 0) {
        const first = localMatches[0];
        const live = await fetchOrderTracking(first.orderCode);
        if (live) {
          setTracked(live);
          updateLocalOrderStatus(first.orderCode, live.status);
          setMatchedReceipt({ ...first, status: live.status });
          setMyOrders(loadLocalOrders());
        } else {
          setMatchedReceipt(first);
        }
      } else {
        // Fallback: try direct lookup in case user typed code without AT-
        const direct = await fetchOrderTracking(upper);
        if (direct) {
          setTracked(direct);
        } else {
          setErrorMsg(
            'এই ডিভাইসে এই মোবাইল নম্বরের কোনো অর্ডার পাওয়া যায়নি। দয়া করে আপনার সঠিক অর্ডার আইডি (যেমন: AT-261225-1234) দিয়ে খুঁজুন।',
          );
        }
      }
    } catch {
      setErrorMsg('তথ্য লোড করতে সমস্যা হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialCode) {
      setQueryInput(initialCode);
      void runSearch(initialCode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCode]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runSearch(queryInput);
  };

  const statusOrderIndex = tracked
    ? PROGRESS_STEPS.findIndex((s) => s.key === tracked.status)
    : matchedReceipt
      ? PROGRESS_STEPS.findIndex((s) => s.key === matchedReceipt.status)
      : -1;
  const activeStatus = tracked?.status ?? matchedReceipt?.status ?? 'Pending';

  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="mb-8">
        <button
          type="button"
          onClick={onBackToStore}
          className="text-sm font-medium text-[#0B1F5B] hover:underline mb-3 cursor-pointer"
        >
          ← স্টোরে ফিরে যান
        </button>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0B1F5B]">অর্ডার স্ট্যাটাস ট্র্যাক করুন</h1>
        <p className="text-sm sm:text-base text-slate-600 mt-1.5">
          আপনার অর্ডার আইডি (যেমন: AT-261225-1234) অথবা মোবাইল নম্বর লিখে লাইভ ডেলিভারি অবস্থা দেখুন।
        </p>
      </div>

      {/* Search Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row gap-3 mb-8"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="অর্ডার আইডি (AT-...) অথবা মোবাইল নম্বর"
            className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1F5B]/30 focus:border-[#0B1F5B]"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="min-h-[44px] px-6 py-2.5 rounded-lg bg-[#0B1F5B] text-white text-sm font-semibold hover:bg-[#16307f] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
        >
          {loading ? 'খোঁজা হচ্ছে...' : 'স্ট্যাটাস দেখুন'}
        </button>
      </form>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-[#C81E1E] mb-8">
          {errorMsg}
        </div>
      )}

      {/* Tracking Result Card */}
      {(tracked || matchedReceipt) && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 mb-10">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200">
            <div>
              <div className="text-xs text-slate-500">অর্ডার আইডি</div>
              <div className="font-mono text-xl font-bold text-[#0B1F5B] mt-0.5">
                {tracked?.orderCode ?? matchedReceipt?.orderCode}
              </div>
              <div className="text-xs text-slate-500 mt-1 tabular-nums">
                {formatDateTimeBn(tracked?.createdAt ?? matchedReceipt?.createdAtIso)}
              </div>
            </div>

            <div className="sm:text-right">
              <div className="text-xs text-slate-500">বর্তমান অবস্থা</div>
              <div
                className={`text-lg font-bold mt-0.5 ${
                  activeStatus === 'Cancelled'
                    ? 'text-[#C81E1E]'
                    : activeStatus === 'Delivered'
                      ? 'text-emerald-700'
                      : 'text-[#0B1F5B]'
                }`}
              >
                {ORDER_STATUS_BN[activeStatus]}
              </div>
              <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
                মোট বিল: {formatBDT(tracked?.totalAmount ?? matchedReceipt?.totalAmount ?? 0)}
              </div>
            </div>
          </div>

          {/* Step Progress Bar */}
          {activeStatus === 'Cancelled' ? (
            <div className="my-6 flex items-center gap-3 p-4 rounded-lg bg-red-50 text-[#C81E1E] text-sm font-medium">
              <XCircle className="w-5 h-5 shrink-0" />
              <span>
                এই অর্ডারটি বাতিল করা হয়েছে। বিস্তারিত জানতে কল করুন:{' '}
                {toBnDigits(settings.phonePrimary)}
              </span>
            </div>
          ) : (
            <div className="my-8 grid grid-cols-2 sm:grid-cols-4 gap-4">
              {PROGRESS_STEPS.map((stepItem, index) => {
                const completed = index <= statusOrderIndex;
                const current = index === statusOrderIndex;
                const Icon =
                  stepItem.key === 'Pending'
                    ? Clock
                    : stepItem.key === 'Confirmed'
                      ? Package
                      : stepItem.key === 'Out for Delivery'
                        ? Truck
                        : CheckCircle2;

                return (
                  <div
                    key={stepItem.key}
                    className={`flex flex-col items-center text-center p-3 rounded-lg border transition-colors ${
                      current
                        ? 'border-[#0B1F5B] bg-blue-50/50 text-[#0B1F5B]'
                        : completed
                          ? 'border-emerald-200 bg-emerald-50/50 text-emerald-800'
                          : 'border-slate-200 bg-slate-50 text-slate-400'
                    }`}
                  >
                    <Icon className="w-6 h-6 mb-1.5" />
                    <span className="text-xs font-bold whitespace-nowrap">{stepItem.label}</span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Details Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-5 border-t border-slate-200 text-sm">
            <div>
              <div className="text-xs font-semibold text-slate-500 mb-2">অর্ডারকৃত পণ্যসমূহ</div>
              <ul className="space-y-1 text-slate-800">
                {(tracked?.itemsSummary ??
                  matchedReceipt?.items.map((it) => `${it.nameBn} (${it.quantity} ${it.unit})`) ??
                  []
                ).map((line, i) => (
                  <li key={i} className="tabular-nums">
                    {toBnDigits(i + 1)}. {line}
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-1.5 text-slate-700">
              <div className="text-xs font-semibold text-slate-500 mb-2">ডেলিভারির বিবরণ</div>
              <div>এলাকা: {tracked?.area ?? matchedReceipt?.area}</div>
              <div>সময়: {tracked?.deliverySlot ?? matchedReceipt?.deliverySlot}</div>
              <div>
                পেমেন্ট:{' '}
                {PAYMENT_METHOD_BN[tracked?.paymentMethod ?? matchedReceipt?.paymentMethod ?? 'COD']}
              </div>
              {tracked?.phoneLast4 && (
                <div className="text-xs text-slate-500 tabular-nums">
                  মোবাইল নম্বর (শেষ ৪ সংখ্যা): ****{toBnDigits(tracked.phoneLast4)}
                </div>
              )}
            </div>
          </div>

          {matchedReceipt && (
            <div className="mt-6 pt-5 border-t border-slate-200 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onOpenInvoice(matchedReceipt)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B1F5B] text-white text-sm font-semibold hover:bg-[#16307f] transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                ইনভয়েস প্রিন্ট / PDF
              </button>
              <a
                href={buildWhatsAppOrderUrl(matchedReceipt, settings)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#15803D] text-white text-sm font-semibold hover:bg-[#166534] transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp-এ যোগাযোগ
              </a>
            </div>
          )}
        </div>
      )}

      {/* Recent Orders Stored on This Device */}
      <div>
        <h2 className="text-lg font-bold text-[#0B1F5B] mb-3">এই ডিভাইসে আপনার সাম্প্রতিক অর্ডারসমূহ</h2>
        {myOrders.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
            এখনও এই ডিভাইস থেকে কোনো অর্ডার করা হয়নি।
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {myOrders.map((order) => (
              <div
                key={order.orderCode}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-mono font-bold text-[#0B1F5B] text-sm">
                      {order.orderCode}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs font-semibold text-slate-700">
                      {ORDER_STATUS_BN[order.status]}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {formatDateTimeBn(order.createdAtIso)}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900 tabular-nums">
                    {formatBDT(order.totalAmount)} · {toBnDigits(order.items.length)} ধরনের পণ্য
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setQueryInput(order.orderCode);
                      void runSearch(order.orderCode);
                    }}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    লাইভ স্ট্যাটাস
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenInvoice(order)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B1F5B] text-white text-xs font-semibold hover:bg-[#16307f] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    ইনভয়েস
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
