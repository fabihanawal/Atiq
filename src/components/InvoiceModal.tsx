import { useEffect, useState } from 'react';
import { Printer, X, FileText, Receipt } from 'lucide-react';
import {
  ORDER_STATUS_BN,
  PAYMENT_METHOD_BN,
  type LocalOrderReceipt,
  type Order,
  type StoreSettings,
} from '../types';
import { formatBDT, formatDateTimeBn, toBnDigits } from '../lib/utils';

export type PrintableOrder = Order | LocalOrderReceipt;

interface InvoiceModalProps {
  order: PrintableOrder | null;
  settings: StoreSettings;
  onClose: () => void;
}

export function InvoiceModal({ order, settings, onClose }: InvoiceModalProps) {
  const [paperMode, setPaperMode] = useState<'a4' | 'thermal'>('a4');

  useEffect(() => {
    if (!order) return;
    if (paperMode === 'thermal') {
      document.body.classList.add('thermal-print');
    } else {
      document.body.classList.remove('thermal-print');
    }
    return () => {
      document.body.classList.remove('thermal-print');
    };
  }, [order, paperMode]);

  useEffect(() => {
    if (!order) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [order, onClose]);

  if (!order) return null;

  const createdDate = 'createdAtIso' in order ? order.createdAtIso : order.createdAt;
  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-start justify-center p-4 sm:p-6 overflow-y-auto print-only-root"
      role="dialog"
      aria-modal="true"
      aria-label="বাংলা অর্ডার ইনভয়েস"
    >
      <div className="w-full max-w-3xl my-4 bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden print-only-root">
        {/* Top Action Bar (Hidden when printing) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-slate-50 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-[#0B1F5B] whitespace-nowrap">
              অর্ডার ইনভয়েস প্রিভিউ
            </span>
            <div className="flex items-center gap-1 p-0.5 bg-slate-200/80 rounded-lg ml-2">
              <button
                type="button"
                onClick={() => setPaperMode('a4')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  paperMode === 'a4'
                    ? 'bg-white text-[#0B1F5B] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                A4 সাইজ
              </button>
              <button
                type="button"
                onClick={() => setPaperMode('thermal')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  paperMode === 'thermal'
                    ? 'bg-white text-[#0B1F5B] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Receipt className="w-3.5 h-3.5" />
                থার্মাল (৮০মিমি)
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#C81E1E] text-white text-xs sm:text-sm font-semibold hover:bg-[#a11717] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              প্রিন্ট / PDF সেভ করুন
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer"
              aria-label="বন্ধ করুন"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Invoice Content */}
        <div
          className={`p-6 sm:p-10 bg-white mx-auto invoice-sheet ${
            paperMode === 'thermal' ? 'max-w-[360px] text-xs px-5 py-6' : 'max-w-full'
          }`}
        >
          {/* Store Header */}
          <div className="border-b-2 border-[#0B1F5B] pb-5 mb-6 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div>
              <h2
                className={`font-bold text-[#0B1F5B] tracking-tight ${
                  paperMode === 'thermal' ? 'text-xl' : 'text-2xl sm:text-3xl'
                }`}
              >
                {settings.businessNameBn}
              </h2>
              <p className="text-sm font-semibold text-slate-800 mt-1">
                প্রোপ্রাইটর: {settings.proprietorBn}
              </p>
              <p className="text-xs text-slate-600 mt-0.5 max-w-md leading-relaxed">
                {settings.credibilityBn}
              </p>
              <p className="text-xs text-slate-700 mt-1.5">{settings.addressBn}</p>
              <p className="text-xs text-slate-800 font-medium mt-1 tabular-nums">
                মোবাইল: {toBnDigits(settings.phonePrimary)}
                {settings.phoneSecondary ? `, ${toBnDigits(settings.phoneSecondary)}` : ''}
              </p>
            </div>
            <div className="sm:text-right shrink-0">
              <div className="inline-block border border-[#C81E1E] text-[#C81E1E] px-3 py-1 text-xs font-bold tracking-wide">
                ফ্রি হোম ডেলিভারি
              </div>
              <div className="mt-3 text-xs text-slate-500">ক্যাশ মেমো / অর্ডার ইনভয়েস</div>
              <div className="font-mono text-sm font-semibold text-[#0B1F5B] mt-0.5 tabular-nums">
                #{order.orderCode}
              </div>
            </div>
          </div>

          {/* Invoice & Customer Info Grid */}
          <div
            className={`grid gap-5 pb-5 mb-6 border-b border-slate-200 ${
              paperMode === 'thermal' ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
            }`}
          >
            <div className="space-y-1.5 text-sm">
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                গ্রাহকের তথ্য
              </div>
              <div className="font-bold text-slate-900">{order.customerName}</div>
              <div className="text-slate-700 tabular-nums">মোবাইল: {toBnDigits(order.phone)}</div>
              <div className="text-slate-700">এলাকা: {order.area}</div>
              <div className="text-slate-600 text-xs leading-relaxed">
                ঠিকানা: {order.address}
              </div>
            </div>
            <div
              className={`space-y-1.5 text-sm ${
                paperMode === 'thermal' ? '' : 'sm:text-right'
              }`}
            >
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                অর্ডারের বিবরণ
              </div>
              <div className="text-slate-800">
                <span className="text-slate-500">অর্ডার আইডি: </span>
                <span className="font-mono font-semibold text-[#0B1F5B]">{order.orderCode}</span>
              </div>
              <div className="text-slate-700 text-xs">
                <span className="text-slate-500">তারিখ ও সময়: </span>
                <span className="tabular-nums">{formatDateTimeBn(createdDate)}</span>
              </div>
              <div className="text-slate-800">
                <span className="text-slate-500">স্ট্যাটাস: </span>
                <span className="font-semibold text-[#0B1F5B]">
                  {ORDER_STATUS_BN[order.status]}
                </span>
              </div>
              <div className="text-slate-600 text-xs">
                <span className="text-slate-500">ডেলিভারি সময়: </span>
                {order.deliverySlot}
              </div>
            </div>
          </div>

          {/* Itemized Bengali Table */}
          <div className="overflow-x-auto mb-6">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-[#0B1F5B] text-white">
                  <th className="text-left py-2.5 px-3 font-semibold text-xs">পণ্য</th>
                  <th className="text-center py-2.5 px-2 font-semibold text-xs whitespace-nowrap">
                    পরিমাণ
                  </th>
                  <th className="text-right py-2.5 px-2 font-semibold text-xs whitespace-nowrap">
                    একক মূল্য
                  </th>
                  <th className="text-right py-2.5 px-3 font-semibold text-xs whitespace-nowrap">
                    মোট
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 border-b border-slate-300">
                {order.items.map((item, idx) => (
                  <tr key={`${item.productId}-${idx}`} className="text-slate-800">
                    <td className="py-3 px-3 font-medium">
                      {toBnDigits(idx + 1)}. {item.nameBn}
                    </td>
                    <td className="py-3 px-2 text-center tabular-nums whitespace-nowrap">
                      {toBnDigits(item.quantity)} {item.unit}
                    </td>
                    <td className="py-3 px-2 text-right tabular-nums whitespace-nowrap">
                      {formatBDT(item.price)}
                    </td>
                    <td className="py-3 px-3 text-right font-semibold tabular-nums whitespace-nowrap">
                      {formatBDT(item.lineTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals Summary */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-6 border-b border-slate-200">
            <div className="text-xs text-slate-600 space-y-1 max-w-sm">
              <div>
                <span className="font-semibold text-slate-800">পেমেন্ট পদ্ধতি: </span>
                {PAYMENT_METHOD_BN[order.paymentMethod]}
              </div>
              {order.paymentNote && (
                <div>
                  <span className="font-semibold text-slate-800">পেমেন্ট নোট: </span>
                  {order.paymentNote}
                </div>
              )}
            </div>

            <div className="w-full sm:w-64 space-y-2 text-sm">
              <div className="flex items-center justify-between text-slate-600">
                <span>উপমোট</span>
                <span className="tabular-nums">{formatBDT(order.totalAmount)}</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>ডেলিভারি চার্জ</span>
                <span className="font-semibold text-emerald-700">ফ্রি (৳ ০)</span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t-2 border-[#0B1F5B] text-base font-bold text-[#0B1F5B]">
                <span>সর্বমোট টাকা</span>
                <span className="tabular-nums">{formatBDT(order.totalAmount)}</span>
              </div>
            </div>
          </div>

          {/* Signatures (A4 only) */}
          {paperMode === 'a4' && (
            <div className="grid grid-cols-2 gap-8 pt-10 pb-6 text-xs text-slate-600">
              <div className="text-left">
                <div className="border-t border-slate-400 pt-1.5 inline-block min-w-[140px]">
                  গ্রাহকের স্বাক্ষর
                </div>
              </div>
              <div className="text-right">
                <div className="border-t border-slate-400 pt-1.5 inline-block min-w-[140px]">
                  কর্তৃপক্ষের স্বাক্ষর ({settings.businessNameBn})
                </div>
              </div>
            </div>
          )}

          {/* Footer Note */}
          <div className="mt-4 pt-4 border-t border-dashed border-slate-300 text-center">
            <p className="text-sm font-semibold text-[#0B1F5B]">
              ধন্যবাদ! নিরাপদ ও দ্রুত ডেলিভারির জন্য আমাদের সাথেই থাকুন।
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              {settings.businessNameBn} · {settings.addressBn} · {toBnDigits(settings.phonePrimary)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
