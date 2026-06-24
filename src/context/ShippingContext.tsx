import React, { createContext, useContext, useState, ReactNode } from 'react';

export interface ShippingInfo {
  fullName: string;
  phone: string;
  city: string;
  areaName: string;
}

interface ShippingContextType {
  shippingInfo: ShippingInfo | null;
  saveShippingInfo: (info: ShippingInfo) => void;
  clearShippingInfo: () => void;
}

const ShippingContext = createContext<ShippingContextType | undefined>(undefined);

export function ShippingProvider({ children }: { children: ReactNode }) {
  const [shippingInfo, setShippingInfo] = useState<ShippingInfo | null>(null);

  const saveShippingInfo = (info: ShippingInfo) => setShippingInfo(info);
  const clearShippingInfo = () => setShippingInfo(null);

  return (
    <ShippingContext.Provider value={{ shippingInfo, saveShippingInfo, clearShippingInfo }}>
      {children}
    </ShippingContext.Provider>
  );
}

export function useShipping() {
  const ctx = useContext(ShippingContext);
  if (!ctx) throw new Error('useShipping must be used within ShippingProvider');
  return ctx;
}
