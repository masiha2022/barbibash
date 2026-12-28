/**
 * کارت محصول بهینه‌شده با hover سه‌بعدی ملایم + micro-interaction
 * مسیر پیشنهادی: src/components/ProductCard.tsx
 * (می‌تواند جایگزین یا تکمیل‌کننده کارت فعلی باشد)
 */
import { memo } from 'react';
import { ShoppingCart, Heart, Scale } from 'lucide-react';
import { OptimizedImage } from './OptimizedImage'; // یا مسیر واقعی
import { Badge } from './Badge';

interface ProductCardProps {
  product: {
    id: string;
    name: string;
    price: number;
    compareAtPrice?: number;
    imageUrl?: string;
    tag?: string;
    tags?: string[];
    stock: number;
    origin?: string;
    packCount?: string;
  };
  onAdd: (id: string) => void;
  onOpen: (id: string) => void;
  onToggleWishlist?: (id: string) => void;
  onCompare?: (id: string) => void;
  isWishlisted?: boolean;
  formatToman: (n: number) => string;
}

function ProductCardInner({
  product,
  onAdd,
  onOpen,
  onToggleWishlist,
  onCompare,
  isWishlisted,
  formatToman,
}: ProductCardProps) {
  const discount =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
      : 0;

  const isLowStock = product.stock > 0 && product.stock <= 5;

  return (
    <article
      className="group relative bg-white rounded-2xl border border-[#F1DBE4] overflow-hidden
                 shadow-sm hover:shadow-xl hover:-translate-y-1 hover:border-[#E8B4C8]
                 transition-all duration-300 ease-out cursor-pointer"
      onClick={() => onOpen(product.id)}
    >
      {/* Image */}
      <div className="relative aspect-square overflow-hidden">
        <OptimizedImage
          src={product.imageUrl || '/placeholder.webp'}
          alt={product.name}
          className="group-hover:scale-105 transition-transform duration-500"
          aspectRatio="1/1"
        />

        {/* Badges */}
        <div className="absolute top-2 right-2 flex flex-col gap-1 z-10">
          {product.tag === 'پرفروش' && <Badge variant="bestseller">پرفروش</Badge>}
          {product.tag === 'جدید' && <Badge variant="new">جدید</Badge>}
          {product.tag === 'محبوب' && <Badge variant="popular">محبوب</Badge>}
          {discount > 0 && <Badge variant="discount">{discount}٪</Badge>}
          {isLowStock && (
            <Badge variant="lowstock" pulse>
              فقط {product.stock} عدد
            </Badge>
          )}
        </div>

        {/* Quick actions */}
        <div className="absolute top-2 left-2 flex flex-col gap-1 opacity-0 group-hover:opacity-100 transition-opacity z-10">
          {onToggleWishlist && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleWishlist(product.id);
              }}
              className="w-8 h-8 rounded-full bg-white/90 backdrop-blur flex items-center justify-center shadow-sm hover:bg-white"
            >
              <Heart
                size={14}
                className={isWishlisted ? 'fill-[#C62872] text-[#C62872]' : 'text-[#6C4F5E]'}
              />
            </button>
          )}
          {onCompare && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCompare(product.id);
              }}
              className="w-8 h-8 rounded-full bg-white/90 backdrop-blur flex items-center justify-center shadow-sm hover:bg-white"
            >
              <Scale size={14} className="text-[#6C4F5E]" />
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="p-3 space-y-2">
        <div className="text-[10px] text-[#9A7A88] flex gap-1">
          {product.origin && <span>{product.origin}</span>}
          {product.packCount && <span>· {product.packCount}</span>}
        </div>

        <h3 className="text-sm font-semibold text-[#2A1320] line-clamp-2 leading-snug min-h-[2.5rem]">
          {product.name}
        </h3>

        <div className="flex items-end justify-between gap-2">
          <div>
            <div className="text-base font-bold text-[#C62872]">{formatToman(product.price)}</div>
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <div className="text-[11px] text-[#9A7A88] line-through">
                {formatToman(product.compareAtPrice)}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onAdd(product.id);
            }}
            className="flex items-center justify-center w-9 h-9 rounded-xl bg-[#C62872] text-white
                       hover:bg-[#A91E5C] active:scale-90 transition-all shadow-md shadow-[#C62872]/30"
            aria-label="افزودن به سبد"
          >
            <ShoppingCart size={16} />
          </button>
        </div>
      </div>
    </article>
  );
}

export const ProductCard = memo(ProductCardInner);
export default ProductCard;