import React, { useState } from 'react';
import { Star } from 'lucide-react';
import { MAX_STARS, ratingSummary, formatAverage } from './rating';

const STARS = Array.from({ length: MAX_STARS }, (_, i) => i + 1);

// Read-only: "★★★★☆ 4.2 (13)". The gold row is clipped to the average, so 4.2
// shows a fifth of the last star.
export function RatingSummary({ stage }) {
  const { count, average } = ratingSummary(stage);

  if (count === 0) {
    return <span className="rating-summary is-empty">No ratings yet</span>;
  }

  const label = `Rated ${formatAverage(average)} out of ${MAX_STARS} by ${count} player${count === 1 ? '' : 's'}`;

  return (
    <span className="rating-summary" role="img" aria-label={label} title={label}>
      <span className="stars" aria-hidden="true">
        <span className="stars-empty">
          {STARS.map((n) => <Star key={n} className="star" />)}
        </span>
        <span className="stars-full" style={{ width: `${(average / MAX_STARS) * 100}%` }}>
          {STARS.map((n) => <Star key={n} className="star" />)}
        </span>
      </span>
      <span className="rating-average" aria-hidden="true">{formatAverage(average)}</span>
      <span className="rating-count" aria-hidden="true">({count})</span>
    </span>
  );
}

// Picker: five star buttons acting as a radio group, previewing on hover.
export function StarInput({ value, onChange, disabled }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;

  return (
    <div className="star-input" role="radiogroup" aria-label="Your rating" onMouseLeave={() => setHover(0)}>
      {STARS.map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n === 1 ? '' : 's'}`}
          className={`star-button${n <= shown ? ' is-on' : ''}`}
          disabled={disabled}
          onMouseEnter={() => setHover(n)}
          onFocus={() => setHover(n)}
          onBlur={() => setHover(0)}
          onClick={() => onChange(n)}
        >
          <Star className="star" aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
