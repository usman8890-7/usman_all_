import { useState } from 'react';
import SolidSpinner from '@/components/common/SolidSpinner';

interface ReviewModalProps {
  isOpen: boolean;
  strategyName: string;
  onClose: () => void;
  onSubmit: (rating: number, comment: string) => void;
}

export default function ReviewModal({ isOpen, strategyName, onClose, onSubmit }: ReviewModalProps) {
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = () => {
    if (rating === 0) return;
    setSubmitting(true);
    setTimeout(() => {
      onSubmit(rating, comment);
      setRating(0);
      setComment('');
      setSubmitting(false);
      onClose();
    }, 400);
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in">
      <div className="glass-card w-full max-w-md mx-4 p-6 animate-scale-in" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-bold text-foreground-50">Write a Review</h3>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-background-200/60 flex items-center justify-center hover:bg-background-300/60 transition-colors cursor-pointer"
          >
            <i className="ri-close-line text-foreground-400" />
          </button>
        </div>

        {/* Strategy info */}
        <div className="p-3 rounded-xl bg-background-200/40 border border-background-300/50 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-primary-500/15 flex items-center justify-center">
              <i className="ri-node-tree text-primary-400 text-sm" />
            </div>
            <span className="text-sm font-semibold text-foreground-100 truncate">{strategyName}</span>
          </div>
        </div>

        {/* Star Rating */}
        <div className="mb-5">
          <label className="text-xs text-foreground-400 mb-2 block">Your Rating</label>
          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                onClick={() => setRating(star)}
                onMouseEnter={() => setHoverRating(star)}
                onMouseLeave={() => setHoverRating(0)}
                className="cursor-pointer transition-all duration-150 hover:scale-110"
              >
                <i
                  className={`text-2xl ${
                    (hoverRating || rating) >= star
                      ? 'ri-star-fill text-[#FFC107]'
                      : 'ri-star-line text-foreground-600'
                  }`}
                />
              </button>
            ))}
            {rating > 0 && (
              <span className="ml-2 text-xs text-foreground-500">
                {rating === 5 ? 'Excellent!' : rating === 4 ? 'Great!' : rating === 3 ? 'Good' : rating === 2 ? 'Okay' : 'Poor'}
              </span>
            )}
          </div>
        </div>

        {/* Comment */}
        <div className="mb-5">
          <label className="text-xs text-foreground-400 mb-2 block">Your Review (optional)</label>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={500}
            placeholder="Share your experience with this strategy..."
            className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-3 text-sm text-foreground-100 placeholder-foreground-500 focus:outline-none focus:border-primary-500/40 resize-none h-24 transition-colors"
          />
          <p className="text-[10px] text-foreground-600 text-right mt-1">{comment.length}/500</p>
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm hover:text-foreground-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={rating === 0 || submitting}
            className="flex-1 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {submitting ? (
              <>
                <SolidSpinner size="xs" />
                Submitting...
              </>
            ) : (
              <>
                <i className="ri-send-plane-line mr-1.5" />
                Submit Review
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}