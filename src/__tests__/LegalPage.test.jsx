import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LegalPage from '../LegalPage';
import Footer from '../Footer';
import { LEGAL_OWNER, LEGAL_PAGE_VISIBLE, missingLegalFields } from '../legalInfo';

test('has the legal notice, privacy policy and cookie sections', () => {
  render(<MemoryRouter><LegalPage /></MemoryRouter>);
  for (const name of [/Legal notice/, /Privacy policy/, /Cookies and local storage/]) {
    expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument();
  }
  expect(screen.getByRole('link', { name: 'www.aepd.es' })).toHaveAttribute('href', 'https://www.aepd.es');
});

test('shows any owner detail still missing as a visible marker', () => {
  render(<MemoryRouter><LegalPage /></MemoryRouter>);
  const pending = screen.queryAllByText(/^\[pending:/);
  expect(pending.length > 0).toBe(missingLegalFields().length > 0);
  if (missingLegalFields().length) {
    // Not a failure, so the build does not block, but impossible to miss.
    console.warn(`legalInfo.js still needs: ${missingLegalFields().join(', ')}`);
  }
  expect(Object.keys(LEGAL_OWNER)).toEqual(['name', 'taxId', 'address', 'email']);
});

test('the footer links to it next to About, only once it is made visible', () => {
  render(<MemoryRouter><Footer /></MemoryRouter>);
  expect(screen.getByRole('link', { name: /About/ })).toHaveAttribute('href', '/about');
  const legal = screen.queryByRole('link', { name: /Legal & privacy/ });
  if (LEGAL_PAGE_VISIBLE) expect(legal).toHaveAttribute('href', '/legal');
  else expect(legal).toBeNull();
});

test('is never made visible with owner details missing', () => {
  if (LEGAL_PAGE_VISIBLE) expect(missingLegalFields()).toEqual([]);
});
