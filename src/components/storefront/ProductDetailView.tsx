/**
 * نمای جزئیات محصول — لایهٔ هماهنگ‌کننده روی ProductDetailModal
 */
import { ProductDetailModal } from '../ProductDetailModal';
import type { CategoryInfo, Product, Review, StoreSettings } from '../../types';

export interface ProductDetailViewProps {
  product: Product | null;
  allProducts: Product[];
  categories: CategoryInfo[];
  reviews: Review[];
  settings: StoreSettings;
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (productId: string, variantId: string | undefined, quantity: number) => void;
  onNotify: (msg: string) => void;
  presentation?: 'modal' | 'page';
}

export function ProductDetailView(props: ProductDetailViewProps) {
  return <ProductDetailModal {...props} />;
}
