/**
 * فیلتر/مرتب‌سازی کاتالوگ + علاقه‌مندی‌ها + بازدید اخیر
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CategoryId, Product } from '../types';
import { getProductTags } from '../utils/format';

export const WISHLIST_STORAGE_KEY = 'barbibash_wishlist_v1';
export const RECENT_STORAGE_KEY = 'barbibash_recent_v1';

export type SortBy = 'featured' | 'price-asc' | 'price-desc' | 'discount-desc' | 'newest';
export type TagFilter = 'all' | 'پرفروش' | 'محبوب' | 'تخفیف ویژه';

function loadStringArray(key: string): string[] {
  try {
    const saved = localStorage.getItem(key);
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function useCatalog(products: Product[], showToast: (msg: string) => void) {
  const [selectedCategory, setSelectedCategory] = useState<'all' | CategoryId>('all');
  const [selectedTag, setSelectedTag] = useState<TagFilter>('all');
  const [selectedOrigin, setSelectedOrigin] = useState<string>('all');
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [onlyWishlist, setOnlyWishlist] = useState(false);
  const [priceMax, setPriceMax] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [sortBy, setSortBy] = useState<SortBy>('featured');
  const [visibleCount, setVisibleCount] = useState(6);

  const [wishlistIds, setWishlistIds] = useState<string[]>(() =>
    typeof window !== 'undefined' ? loadStringArray(WISHLIST_STORAGE_KEY) : []
  );
  const [recentIds, setRecentIds] = useState<string[]>(() =>
    typeof window !== 'undefined' ? loadStringArray(RECENT_STORAGE_KEY) : []
  );

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds));
    } catch {
      /* ignore */
    }
  }, [wishlistIds]);

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(recentIds.slice(0, 12)));
    } catch {
      /* ignore */
    }
  }, [recentIds]);

  const pushRecent = useCallback((productId: string) => {
    setRecentIds((prev) => [productId, ...prev.filter((id) => id !== productId)].slice(0, 12));
  }, []);

  const clearRecent = useCallback(() => setRecentIds([]), []);

  const publishedProducts = useMemo(
    () => products.filter((p) => p.published !== false),
    [products]
  );

  const availableOrigins = useMemo(() => {
    const set = new Set<string>();
    publishedProducts.forEach((p) => {
      if (p.origin?.trim()) set.add(p.origin.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fa'));
  }, [publishedProducts]);

  const instantMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [] as Product[];
    return publishedProducts
      .filter((p) => {
        const tags = getProductTags(p).join(' ');
        const blob = `${p.name} ${p.shortDescription || ''} ${tags} ${p.origin || ''}`.toLowerCase();
        return blob.includes(q);
      })
      .slice(0, 8);
  }, [publishedProducts, searchQuery]);

  const tagCounts = useMemo(() => {
    const counts: Record<string, number> = { پرفروش: 0, محبوب: 0, 'تخفیف ویژه': 0 };
    publishedProducts.forEach((p) => {
      getProductTags(p).forEach((t) => {
        if (t in counts) counts[t] += 1;
      });
    });
    return counts;
  }, [publishedProducts]);

  const filteredProducts = useMemo(() => {
    let list = publishedProducts.filter((p) => {
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
      if (selectedTag !== 'all' && !getProductTags(p).includes(selectedTag)) return false;
      if (selectedOrigin !== 'all' && (p.origin || '').trim() !== selectedOrigin) return false;
      if (onlyInStock && !(p.inStock && p.stock > 0)) return false;
      if (onlyWishlist && !wishlistIds.includes(p.id)) return false;
      if (priceMax != null && p.price > priceMax) return false;
      const q = searchQuery.trim().toLowerCase();
      if (q) {
        const tags = getProductTags(p).join(' ');
        const blob = `${p.name} ${p.shortDescription || ''} ${p.description || ''} ${tags} ${p.origin || ''}`.toLowerCase();
        if (!blob.includes(q)) return false;
      }
      return true;
    });

    const discountOf = (p: Product) => {
      if (!p.compareAtPrice || p.compareAtPrice <= p.price) return 0;
      return Math.round(((p.compareAtPrice - p.price) / p.compareAtPrice) * 100);
    };

    list = [...list].sort((a, b) => {
      switch (sortBy) {
        case 'price-asc':
          return a.price - b.price;
        case 'price-desc':
          return b.price - a.price;
        case 'discount-desc':
          return discountOf(b) - discountOf(a);
        case 'newest':
          return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
        default:
          if (a.featured !== b.featured) return a.featured ? -1 : 1;
          return 0;
      }
    });

    return list;
  }, [
    publishedProducts,
    selectedCategory,
    selectedTag,
    selectedOrigin,
    onlyInStock,
    onlyWishlist,
    wishlistIds,
    searchQuery,
    sortBy,
    priceMax,
  ]);

  const visibleProducts = useMemo(
    () => filteredProducts.slice(0, visibleCount),
    [filteredProducts, visibleCount]
  );

  const toggleWishlist = useCallback(
    (id: string) => {
      const product = products.find((p) => p.id === id);
      setWishlistIds((prev) => {
        if (prev.includes(id)) {
          if (product) showToast(`«${product.name}» از علاقه‌مندی‌ها حذف شد.`);
          return prev.filter((item) => item !== id);
        }
        if (product) showToast(`«${product.name}» به علاقه‌مندی‌ها اضافه شد.`);
        return [...prev, id];
      });
    },
    [products, showToast]
  );

  const resetFilters = useCallback(() => {
    setSelectedCategory('all');
    setSelectedTag('all');
    setSelectedOrigin('all');
    setOnlyInStock(false);
    setOnlyWishlist(false);
    setPriceMax(null);
    setSearchQuery('');
    setSortBy('featured');
    setVisibleCount(6);
  }, []);

  return {
    selectedCategory,
    setSelectedCategory,
    selectedTag,
    setSelectedTag,
    selectedOrigin,
    setSelectedOrigin,
    onlyInStock,
    setOnlyInStock,
    onlyWishlist,
    setOnlyWishlist,
    priceMax,
    setPriceMax,
    searchQuery,
    setSearchQuery,
    searchFocused,
    setSearchFocused,
    sortBy,
    setSortBy,
    visibleCount,
    setVisibleCount,
    wishlistIds,
    toggleWishlist,
    recentIds,
    pushRecent,
    clearRecent,
    setRecentIds,
    publishedProducts,
    availableOrigins,
    instantMatches,
    tagCounts,
    filteredProducts,
    visibleProducts,
    resetFilters,
  };
}
