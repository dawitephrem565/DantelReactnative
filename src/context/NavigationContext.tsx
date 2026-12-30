import { router } from 'expo-router';
import React, { createContext, useContext, useState } from 'react';

// 1. Define your screen identifier union type
export type ScreenType = 'home' | 'product' | 'shop_product' | 'search_results' | 'checkout' | 'challenge_search' | 'bulk_order_details' | 'transactions';

// 2. Define the product data shape structure
export interface Product {
  id: string;
  product_name: string;
  product_price: number;
  product_image: string;
  product_category?: string;
  product_old_price?: number;
  product_discount_percent?: number;
  // ... any other existing attributes
}

// 3. UPDATE THIS INTERFACE: Add searchKeyword and checkout price support
export interface NavigationContextType {
  currentScreen: ScreenType;
  selectedProduct: Product | null;
  searchKeyword: string;
  selectedCheckoutPrice: number | null;
  navigateTo: (screen: ScreenType, payload?: any) => void;
  goBack: () => void;
}

const NavigationContext = createContext<NavigationContextType | undefined>(undefined);

export function NavigationProvider({ children }: { children: React.ReactNode }) {
  const [currentScreen, setCurrentScreen] = useState<ScreenType>('home');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedCheckoutPrice, setSelectedCheckoutPrice] = useState<number | null>(null);

  // 4. Declare the state variable to store the text string internally
  const [searchKeyword, setSearchKeyword] = useState<string>('');

  // Track routing paths for clean backward transitions
  const [screenHistory, setScreenHistory] = useState<ScreenType[]>(['home']);

  const navigateTo = (screen: ScreenType, payload?: any) => {
    if (screen === 'product' && payload) {
      setSelectedProduct(payload);
      setSelectedCheckoutPrice(null);
      router.push({
        pathname: '/product/[id]',
        params: {
          id: payload.id,
          product: JSON.stringify(payload),
        },
      });
      return;
    }

    // Buyer (Shop) product detail — sets selectedProduct so the existing
    // /checkout screen runs the identical for-me order logic.
    if (screen === 'shop_product' && payload) {
      setSelectedProduct(payload);
      setSelectedCheckoutPrice(null);
      router.push({
        pathname: '/shop/product/[id]' as any,
        params: {
          id: payload.id,
          product: JSON.stringify(payload),
        },
      });
      return;
    }

    if (screen === 'search_results' && payload?.keyword) {
      setSearchKeyword(payload.keyword);
      setScreenHistory((prev) => [...prev, screen]);
      setCurrentScreen(screen);
      router.push('/search/results');
      return;
    }

    if (screen === 'challenge_search' && payload?.keyword) {
      setSearchKeyword(payload.keyword);
      setScreenHistory((prev) => [...prev, screen]);
      setCurrentScreen(screen);
      router.push('/challenge-search/results');
      return;
    }

    if (screen === 'checkout') {
      setSelectedCheckoutPrice(payload?.sellingPrice ?? null);
      setScreenHistory((prev) => [...prev, screen]);
      setCurrentScreen(screen);
      router.push(
        payload?.mode
          ? {
              pathname: '/checkout',
              params: {
                mode: payload.mode,
                ...(payload.shared_from ? { shared_from: payload.shared_from } : {}),
              },
            }
          : '/checkout'
      );
      return;
    }

    if (screen === 'bulk_order_details' && payload) {
      setSelectedProduct(payload);
      setScreenHistory((prev) => [...prev, screen]);
      setCurrentScreen(screen);
      router.push({
        pathname: '/bulk-order/[id]',
        params: { id: payload.id }
      });
      return;
    }

    if (screen === 'transactions') {
      setScreenHistory((prev) => [...prev, screen]);
      setCurrentScreen(screen);
      router.push('/transactions');
      return;
    }

    setScreenHistory((prev) => [...prev, screen]);
    setCurrentScreen(screen);
  };

  const goBack = () => {
    if (screenHistory.length > 1) {
      const newHistory = [...screenHistory];
      newHistory.pop();
      const previousScreen = newHistory[newHistory.length - 1];

      setScreenHistory(newHistory);
      setCurrentScreen(previousScreen);
    }
    router.back();
  };

  return (
    <NavigationContext.Provider
      value={{
        currentScreen,
        selectedProduct,
        searchKeyword,
        selectedCheckoutPrice,
        navigateTo,
        goBack,
      }}
    >
      {children}
    </NavigationContext.Provider>
  );
}

export function useNavigation() {
  const context = useContext(NavigationContext);
  if (!context) {
    throw new Error('useNavigation must be consumed within a NavigationProvider wrap layout element');
  }
  return context;
}