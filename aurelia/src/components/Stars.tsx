import {Star} from 'lucide-react';

type StarsProps = {
  rating: number;
  reviews?: number;
  size?: number;
};

export function Stars({rating, reviews, size = 12}: StarsProps) {
  return (
    <div className="stars" aria-label={`Rated ${rating} out of 5${reviews ? ` from ${reviews} reviews` : ''}`}>
      <span className="stars__icons" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((index) => (
          <Star
            key={index}
            size={size}
            strokeWidth={1}
            fill={index + 0.5 < rating ? 'currentColor' : 'none'}
          />
        ))}
      </span>
      <span className="stars__label">
        {rating.toFixed(1)}
        {reviews ? ` (${reviews})` : ''}
      </span>
    </div>
  );
}
