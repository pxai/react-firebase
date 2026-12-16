import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { RatingSummary, StarInput } from '../StarRating';

describe('RatingSummary', () => {
  test('says so when a stage has no ratings', () => {
    render(<RatingSummary stage={{}} />);
    expect(screen.getByText('No ratings yet')).toBeInTheDocument();
  });

  test('shows the average and the number of votes', () => {
    render(<RatingSummary stage={{ ratingSum: 21, ratingCount: 5 }} />);
    expect(screen.getByRole('img', { name: 'Rated 4.2 out of 5 by 5 players' })).toBeInTheDocument();
    expect(screen.getByText('4.2')).toBeInTheDocument();
    expect(screen.getByText('(5)')).toBeInTheDocument();
  });
});

describe('StarInput', () => {
  test('marks the current vote and reports clicks', () => {
    const onChange = jest.fn();
    render(<StarInput value={3} onChange={onChange} />);
    expect(screen.getByRole('radio', { name: '3 stars' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('radio', { name: '5 stars' }));
    expect(onChange).toHaveBeenCalledWith(5);
  });
});
