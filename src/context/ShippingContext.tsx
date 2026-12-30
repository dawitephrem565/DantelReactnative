import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';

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

const SHIPPING_STORAGE_KEY = '@dantel_shipping_info';

const ShippingContext = createContext<ShippingContextType | undefined>(undefined);

export function ShippingProvider({ children }: { children: ReactNode }) {
  const [shippingInfo, setShippingInfo] = useState<ShippingInfo | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(SHIPPING_STORAGE_KEY);
        if (stored) {
          setShippingInfo(JSON.parse(stored));
        }
      } catch {}
      setLoaded(true);
    })();
  }, []);

  const saveShippingInfo = async (info: ShippingInfo) => {
    setShippingInfo(info);
    try {
      await AsyncStorage.setItem(SHIPPING_STORAGE_KEY, JSON.stringify(info));
    } catch {}
  };

  const clearShippingInfo = async () => {
    setShippingInfo(null);
    try {
      await AsyncStorage.removeItem(SHIPPING_STORAGE_KEY);
    } catch {}
  };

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
