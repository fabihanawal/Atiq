import { useState } from 'react';
import {
  Check,
  Clock,
  Flame,
  Fuel,
  MapPin,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import type { Product, StoreSettings } from '../types';
import { HERO_IMAGE_URL } from '../lib/defaults';
import { cleanWhatsAppNumber, formatBDT, telHref, toBnDigits } from '../lib/utils';
import { ProductImage } from './ProductImage';

interface StorefrontViewProps {
  products: Product[];
  loadingProducts: boolean;
  settings: StoreSettings;
  onAddToCart: (product: Product, qty: number) => void;
  onOpenCart: () => void;
  onGoToTrack: () => void;
}

export function StorefrontView({
  products,
  loadingProducts,
  settings,
  onAddToCart,
  onOpenCart,
  onGoToTrack,
}: StorefrontViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'lpg' | 'fuel'>('all');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [recentlyAdded, setRecentlyAdded] = useState<string | null>(null);

  const visibleProducts = products.filter((p) =>
    categoryFilter === 'all' ? true : p.category === categoryFilter,
  );

  const getQty = (product: Product) => {
    if (quantities[product.id]) return quantities[product.id];
    return product.category === 'fuel' ? 2 : 1;
  };

  const setQty = (productId: string, nextQty: number) => {
    setQuantities((prev) => ({
      ...prev,
      [productId]: Math.max(1, Math.min(100, nextQty)),
    }));
  };

  const handleAdd = (product: Product) => {
    const qty = getQty(product);
    onAddToCart(product, qty);
    setRecentlyAdded(product.id);
    window.setTimeout(() => {
      setRecentlyAdded((prev) => (prev === product.id ? null : prev));
    }, 1200);
  };

  const waGeneralUrl = `https://wa.me/${cleanWhatsAppNumber(settings.whatsappNumber)}?text=${encodeURIComponent(
    `আসসালামু আলাইকুম, আমি ${settings.businessNameBn} থেকে গ্যাস বা জ্বালানি অর্ডার করতে চাই।`,
  )}`;

  return (
    <div>
      {/* 1. Authoritative Hero Split */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 lg:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            {/* Left Copy Column */}
            <div className="lg:col-span-6 flex flex-col justify-center">
              <div className="text-xs sm:text-sm font-bold text-[#C81E1E] tracking-wide mb-2.5">
                ফ্রি হোম ডেলিভারি · বদলগাছী, নওগাঁ
              </div>

              <h1
                className="text-3xl sm:text-4xl lg:text-[44px] font-bold text-[#0B1F5B] leading-[1.2] tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                {settings.businessNameBn} — নিরাপদ এলপিজি গ্যাস ও খাঁটি জ্বালানি
              </h1>

              <p className="mt-4 text-base text-slate-700 font-semibold leading-relaxed">
                প্রোপ্রাইটর: {settings.proprietorBn}
              </p>
              <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
                {settings.credibilityBn}
              </p>

              <p className="mt-3 text-sm text-slate-600 flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#C81E1E] shrink-0 mt-0.5" />
                <span>{settings.addressBn}</span>
              </p>

              {/* Single Dominant CTA + Quiet Contact Links */}
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <a
                  href="#products"
                  className="min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#C81E1E] text-white text-base font-bold hover:bg-[#a11717] transition-colors whitespace-nowrap shrink-0"
                >
                  <ShoppingBag className="w-4 h-4" />
                  এখনই অর্ডার করুন
                </a>

                <a
                  href={telHref(settings.phonePrimary)}
                  className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg border border-slate-300 bg-white text-[#0B1F5B] text-sm font-semibold hover:bg-slate-50 transition-colors tabular-nums whitespace-nowrap shrink-0"
                >
                  <Phone className="w-4 h-4" />
                  {toBnDigits(settings.phonePrimary)}
                </a>

                <a
                  href={waGeneralUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-800 text-sm font-semibold hover:bg-emerald-100 transition-colors whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp
                </a>
              </div>
            </div>

            {/* Right Full-Bleed Visual */}
            <div className="lg:col-span-6 relative rounded-xl overflow-hidden bg-[#0B1F5B] min-h-[260px] sm:min-h-[340px] lg:min-h-[390px]">
              <img
                src={HERO_IMAGE_URL}
                alt="আতিক ট্রেডার্স এলপিজি গ্যাস সিলিন্ডার ও দ্রুত হোম ডেলিভারি সেবা"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover lg:h-full"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B1F5B]/80 via-[#0B1F5B]/20 to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 text-white flex flex-wrap items-end justify-between gap-2">
                <div>
                  <div className="text-sm font-bold">সঠিক ওজন ও সিল করা নিরাপদ সিলিন্ডার</div>
                  <div className="text-xs text-white/85 mt-0.5 tabular-nums">
                    {settings.deliveryHoursBn}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onGoToTrack}
                  className="text-xs font-semibold text-white underline underline-offset-4 hover:text-red-200 cursor-pointer whitespace-nowrap"
                >
                  অর্ডার ট্র্যাক করুন →
                </button>
              </div>
            </div>
          </div>

          {/* 4-Column Trust Strip Below Hero */}
          <div className="mt-10 pt-7 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="flex items-start gap-3">
              <Truck className="w-5 h-5 text-[#C81E1E] shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-bold text-[#0B1F5B]">ফ্রি হোম ডেলিভারি</div>
                <div className="text-xs text-slate-600 mt-0.5">বদলগাছী সদর ও আশপাশে বিনামূল্যে</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#0B1F5B] shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-bold text-[#0B1F5B]">সিল ও ওজন নিশ্চিত</div>
                <div className="text-xs text-slate-600 mt-0.5">ডেলিভারির সময় যাচাইয়ের সুবিধা</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-[#0B1F5B] shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-bold text-[#0B1F5B]">৩০–৬০ মিনিটে ডেলিভারি</div>
                <div className="text-xs text-slate-600 mt-0.5">জরুরি প্রয়োজনে দ্রুত পৌঁছানো</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="w-5 h-5 text-[#C81E1E] shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-bold text-[#0B1F5B]">সরাসরি ফোন ও WhatsApp</div>
                <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
                  {toBnDigits(settings.phonePrimary)}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Categorized Product Catalog */}
      <section id="products" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0B1F5B]">আমাদের পণ্যসমূহ</h2>
            <p className="text-sm text-slate-600 mt-1">
              এলপিজি গ্যাস সিলিন্ডার ও প্রতি লিটার জ্বালানি তেল সহজেই অর্ডার করুন।
            </p>
          </div>

          {/* Interactive Category Segmented Control */}
          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                categoryFilter === 'all'
                  ? 'bg-white text-[#0B1F5B] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              সব পণ্য ({toBnDigits(products.length)})
            </button>
            <button
              type="button"
              onClick={() => setCategoryFilter('lpg')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                categoryFilter === 'lpg'
                  ? 'bg-white text-[#0B1F5B] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Flame className="w-3.5 h-3.5 text-[#C81E1E]" />
              এলপিজি গ্যাস
            </button>
            <button
              type="button"
              onClick={() => setCategoryFilter('fuel')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                categoryFilter === 'fuel'
                  ? 'bg-white text-[#0B1F5B] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Fuel className="w-3.5 h-3.5 text-[#0B1F5B]" />
              জ্বালানি তেল
            </button>
          </div>
        </div>

        {/* Loading Skeletons */}
        {loadingProducts ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden animate-pulse"
              >
                <div className="aspect-[4/3] bg-slate-200" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-24 bg-slate-200 rounded" />
                  <div className="h-5 w-3/4 bg-slate-200 rounded" />
                  <div className="h-4 w-full bg-slate-100 rounded" />
                  <div className="h-10 w-full bg-slate-200 rounded mt-4" />
                </div>
              </div>
            ))}
          </div>
        ) : visibleProducts.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-slate-600">
            এই বিভাগে বর্তমানে কোনো পণ্য তালিকাভুক্ত নেই।
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleProducts.map((product) => {
              const inStock = product.isAvailable && product.stock > 0;
              const qty = getQty(product);
              const isAdded = recentlyAdded === product.id;

              return (
                <article
                  key={product.id}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="aspect-[4/3] bg-slate-100 overflow-hidden border-b border-slate-100">
                    <ProductImage
                      src={product.imageUrl}
                      alt={product.nameBn}
                      category={product.category}
                    />
                  </div>

                  <div className="p-5 flex-1 flex flex-col">
                    {/* Unboxed quiet metadata line */}
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-medium text-slate-600">
                        {product.category === 'lpg' ? 'এলপিজি গ্যাস' : 'জ্বালানি তেল'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-semibold ${
                          inStock ? 'text-emerald-700' : 'text-[#C81E1E]'
                        }`}
                      >
                        {inStock
                          ? `স্টকে আছে (${toBnDigits(product.stock)} ${product.unit})`
                          : 'স্টক শেষ'}
                      </span>
                    </div>

                    <h3 className="text-lg font-bold text-[#0B1F5B] mt-1.5 leading-snug">
                      {product.nameBn}
                    </h3>

                    <p className="text-sm text-slate-600 mt-1.5 leading-relaxed line-clamp-2">
                      {product.descriptionBn}
                    </p>

                    {product.safetyNoteBn && (
                      <p className="text-xs text-slate-500 mt-2 pt-2 border-t border-slate-100">
                        {product.safetyNoteBn}
                      </p>
                    )}

                    {/* Price + Qty + Add CTA anchored to bottom */}
                    <div className="mt-auto pt-4 flex items-center justify-between gap-2">
                      <div>
                        <span className="text-xl font-bold text-[#0B1F5B] tabular-nums">
                          {formatBDT(product.price)}
                        </span>
                        <span className="text-xs text-slate-500 ml-1">/ {product.unit}</span>
                      </div>

                      {inStock && (
                        <div className="inline-flex items-center border border-slate-300 rounded-lg overflow-hidden">
                          <button
                            type="button"
                            onClick={() => setQty(product.id, qty - 1)}
                            className="w-8 h-8 flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
                            aria-label="পরিমাণ কমান"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-2.5 text-sm font-semibold tabular-nums">
                            {toBnDigits(qty)}
                          </span>
                          <button
                            type="button"
                            onClick={() => setQty(product.id, qty + 1)}
                            className="w-8 h-8 flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
                            aria-label="পরিমাণ বাড়ান"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={!inStock}
                      onClick={() => handleAdd(product)}
                      className={`mt-3 w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        !inStock
                          ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                          : isAdded
                            ? 'bg-emerald-700 text-white'
                            : 'bg-[#0B1F5B] text-white hover:bg-[#16307f]'
                      }`}
                    >
                      {!inStock ? (
                        'স্টক শেষ'
                      ) : isAdded ? (
                        <>
                          <Check className="w-4 h-4" />
                          কার্টে যোগ হয়েছে
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="w-4 h-4" />
                          কার্টে যোগ করুন
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Quick Fuel Safety Note */}
        <div className="mt-10 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-6 h-6 text-[#C81E1E] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-base font-bold text-[#0B1F5B]">জ্বালানি ও গ্যাস নিরাপত্তা নির্দেশনা</h3>
              <p className="text-sm text-slate-600 mt-0.5 leading-relaxed">
                সকল পেট্রোল, অকটেন ও ডিজেল নির্ভুল মাপে নিরাপদ ও সিল করা পাত্রে সরবরাহ করা হয়। গ্যাস
                সিলিন্ডার ডেলিভারির পর ভালোভাবে রেগুলেটর সংযোগ ও লিক পরীক্ষা করে ব্যবহার করুন।
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenCart}
            className="min-h-[44px] px-5 py-2.5 rounded-lg border border-[#0B1F5B] text-[#0B1F5B] text-sm font-semibold hover:bg-blue-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            কার্ট দেখুন
          </button>
        </div>
      </section>

      {/* 3. Contact & Credibility Band */}
      <section id="contact" className="bg-[#0B1F5B] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-2.5">
              <div className="text-xs font-semibold text-red-300 tracking-wide">
                বিশ্বস্ত স্থানীয় প্রতিষ্ঠান · বদলগাছী, নওগাঁ
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold">{settings.businessNameBn}</h2>
              <p className="text-base font-semibold text-white/95">
                প্রোপ্রাইটর: {settings.proprietorBn}
              </p>
              <p className="text-sm text-white/80 max-w-xl leading-relaxed">
                {settings.credibilityBn}
              </p>
              <p className="text-sm text-white/90 pt-1">{settings.addressBn}</p>
              <p className="text-xs text-white/75">ডেলিভারি সময়: {settings.deliveryHoursBn}</p>
            </div>

            <div className="lg:col-span-5 flex flex-col gap-3">
              <a
                href={telHref(settings.phonePrimary)}
                className="min-h-[48px] flex items-center justify-between px-5 py-3 rounded-lg bg-white text-[#0B1F5B] font-bold hover:bg-slate-100 transition-colors"
              >
                <span className="inline-flex items-center gap-2.5 text-sm">
                  <Phone className="w-4 h-4 text-[#C81E1E]" />
                  প্রধান হটলাইন
                </span>
                <span className="tabular-nums text-base">{toBnDigits(settings.phonePrimary)}</span>
              </a>

              {settings.phoneSecondary && (
                <a
                  href={telHref(settings.phoneSecondary)}
                  className="min-h-[48px] flex items-center justify-between px-5 py-3 rounded-lg bg-white/10 border border-white/20 text-white font-semibold hover:bg-white/20 transition-colors"
                >
                  <span className="inline-flex items-center gap-2.5 text-sm">
                    <Phone className="w-4 h-4" />
                    বিকল্প নম্বর
                  </span>
                  <span className="tabular-nums text-base">
                    {toBnDigits(settings.phoneSecondary)}
                  </span>
                </a>
              )}

              <a
                href={waGeneralUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[48px] flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#C81E1E] text-white font-bold hover:bg-[#a11717] transition-colors"
              >
                <MessageCircle className="w-5 h-5" />
                WhatsApp-এ সরাসরি অর্ডার করুন
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
