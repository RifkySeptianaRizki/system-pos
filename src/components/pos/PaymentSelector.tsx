import React from 'react';
import { Banknote, QrCode, CreditCard } from 'lucide-react';

type PaymentMethod = 'Cash' | 'QRIS' | 'Bank Transfer';

interface PaymentSelectorProps {
  paymentMethod: PaymentMethod;
  setPaymentMethod: (method: PaymentMethod) => void;
}

export default function PaymentSelector({
  paymentMethod,
  setPaymentMethod,
}: PaymentSelectorProps) {
  
  const paymentTabs: { id: PaymentMethod; label: string; icon: React.ReactNode }[] = [
    { id: 'Cash', label: 'Tunai', icon: <Banknote className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'QRIS', label: 'QRIS', icon: <QrCode className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'Bank Transfer', label: 'Transfer', icon: <CreditCard className="w-3.5 h-3.5 shrink-0" /> },
  ];

  return (
    <div className="border-t border-[#E4DDD3] bg-white font-sans px-4 py-2">
      <div className="grid grid-cols-3 gap-1 bg-[#F6F1EA] p-1 rounded-full border border-[#E4DDD3]">
        {paymentTabs.map((tab) => {
          const isActive = paymentMethod === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPaymentMethod(tab.id)}
              className={`min-h-[38px] px-2 rounded-full transition-colors duration-150 inline-flex items-center justify-center gap-1.5 cursor-pointer text-[11px] leading-none ${
                isActive
                  ? 'bg-[#F2C9B8] border border-[#121212]/20 text-[#121212] font-extrabold shadow-xs'
                  : 'text-[#6F6A63] hover:text-[#121212] font-semibold'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}