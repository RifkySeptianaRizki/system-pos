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
    { id: 'Cash', label: 'Tunai', icon: <Banknote className="w-5 h-5" /> },
    { id: 'QRIS', label: 'QRIS', icon: <QrCode className="w-5 h-5" /> },
    { id: 'Bank Transfer', label: 'Transfer', icon: <CreditCard className="w-5 h-5" /> },
  ];

  return (
    <div className="border-t border-[#EEEEEE] bg-white font-sans px-4 pt-3 pb-2">
      <div className="grid grid-cols-3 gap-2">
        {paymentTabs.map((tab) => {
          const isActive = paymentMethod === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPaymentMethod(tab.id)}
              className={`min-h-[64px] py-2.5 px-2 rounded-2xl transition-all duration-150 flex flex-col items-center justify-center gap-1.5 cursor-pointer ${
                isActive
                  ? 'bg-[#E6E2D3] border-2 border-[#000000] text-[#000000] font-extrabold'
                  : 'bg-[#EEEEEE]/70 border border-[#E5E5E5] text-zinc-600 hover:border-[#000000] hover:text-[#000000] font-bold'
              }`}
            >
              {tab.icon}
              <span className="text-[11px] leading-none">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}