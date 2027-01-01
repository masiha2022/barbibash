/**
 * مدیریت سبد خرید — persistence + محاسبات + mutations
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import type { CartItem, Product } from '../types';
import { toPersianDigits } from '../utils/format';

export const CART_STORAGE_KEY = 'barbibash_cart_v1';

export function loadCartFromStorage(): CartItem[] {
  try {
    const saved = localStorage.getItem(CART_STORAGE_KEY);
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? (parsed as CartItem[]) : [];
  } catch {
    return [];
  }
}

export function useCart(products: Product[], showToast: (msg: string) => void) {
  const [cart, setCart] = useState<CartItem[]>(() =>
    typeof window !== 'undefined' ? loadCartFromStorage() : []
  );
  const [cartOpen, setCartOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      /* ignore */
    }
  }, [cart]);

  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);

  const cartTotal = useMemo(() => {
    return cart.reduce((sum, item) => {
      const product = products.find((p) => p.id === item.productId);
      if (!product) return sum;
      const variant = product.variants?.find((v) => v.id === item.variantId);
      const price = variant?.price ?? product.price;
      return sum + price * item.quantity;
    }, 0);
  }, [cart, products]);

  const cartLines = useMemo(() => {
    return cart.map((item) => {
      const product = products.find((p) => p.id === item.productId);
      return {
        name: product?.name || 'محصول',
        quantity: item.quantity,
        variantLabel: item.variantLabel,
        price: product?.price,
      };
    });
  }, [cart, products]);

  const handleAddToCart = useCallback(
    (productId: string, variantId: string | undefined, quantity: number) => {
      const product = products.find((p) => p.id === productId);
      if (!product || !product.inStock || product.stock <= 0) {
        showToast('این محصول در حال حاضر ناموجود است.');
        return;
      }
      const variant = product.variants?.find((v) => v.id === variantId);

      setCart((prev) => {
        const idx = prev.findIndex((i) => i.productId === productId && i.variantId === variantId);
        if (idx > -1) {
          const next = [...prev];
          next[idx] = {
            ...next[idx],
            quantity: Math.min(product.stock, next[idx].quantity + quantity),
          };
          return next;
        }
        return [...prev, { productId, variantId, variantLabel: variant?.label, quantity }];
      });
      api.trackEvent('cart', productId);
      showToast(`«${product.name}» به سبد خرید اضافه شد.`);
    },
    [products, showToast]
  );

  const handleAddMultiple = useCallback(
    (itemsToAdd: Product[]) => {
      const valid = itemsToAdd.filter((p) => p.inStock && p.stock > 0);
      if (valid.length === 0) return;
      setCart((prev) => {
        let next = [...prev];
        for (const product of valid) {
          const variantId = product.variants?.[0]?.id;
          const variantLabel = product.variants?.[0]?.label;
          const idx = next.findIndex((i) => i.productId === product.id && i.variantId === variantId);
          if (idx > -1) {
            next[idx] = {
              ...next[idx],
              quantity: Math.min(product.stock, next[idx].quantity + 1),
            };
          } else {
            next.push({ productId: product.id, variantId, variantLabel, quantity: 1 });
          }
        }
        return next;
      });
      valid.forEach((p) => api.trackEvent('cart', p.id));
      showToast(`${toPersianDigits(valid.length)} محصول برنامه پیشنهادی به سبد خرید اضافه شد.`);
      setCartOpen(true);
    },
    [showToast]
  );

  const handleUpdateQty = useCallback((productId: string, variantId: string | undefined, nextQty: number) => {
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((i) => !(i.productId === productId && i.variantId === variantId)));
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.productId === productId && i.variantId === variantId ? { ...i, quantity: nextQty } : i
      )
    );
  }, []);

  const handleRemoveItem = useCallback((productId: string, variantId: string | undefined) => {
    setCart((prev) => prev.filter((i) => !(i.productId === productId && i.variantId === variantId)));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  return {
    cart,
    setCart,
    cartOpen,
    setCartOpen,
    cartCount,
    cartTotal,
    cartLines,
    handleAddToCart,
    handleAddMultiple,
    handleUpdateQty,
    handleRemoveItem,
    clearCart,
  };
}
