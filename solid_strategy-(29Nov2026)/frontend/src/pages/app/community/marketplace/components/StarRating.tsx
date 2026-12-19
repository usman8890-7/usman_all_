interface StarRatingProps {
  rating: number;
  reviewCount?: number;
  size?: 'sm' | 'md';
  className?: string;
}

export default function StarRating({ rating, reviewCount, size = 'sm', className = '' }: StarRatingProps) {
  const iconSize = size === 'md' ? 'text-base' : 'text-xs';

  return (
    <div className={`flex items-center gap-1 ${className}`}>
      <div className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = rating >= star;
          const halfFilled = !filled && rating >= star - 0.5;
          return (
            <span key={star} className={iconSize}>
              {filled ? (
                <i className="ri-star-fill text-[#FFC107]" />
              ) : halfFilled ? (
                <i className="ri-star-half-fill text-[#FFC107]" />
              ) : (
                <i className="ri-star-fill text-foreground-700/50" />
              )}
            </span>
          );
        })}
      </div>
      {rating > 0 && (
        <span className="text-[11px] font-semibold text-foreground-300 ml-0.5">
          {rating.toFixed(1)}
        </span>
      )}
      {reviewCount !== undefined && reviewCount > 0 && (
        <span className="text-[11px] text-foreground-500">
          ({reviewCount})
        </span>
      )}
    </div>
  );
}