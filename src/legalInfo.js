// Who runs txokas.com, for the legal notice and privacy policy (/legal).
//
// Spanish law (LSSI-CE art. 10, RGPD art. 13) requires the site owner's
// identity and contact details to be published. FILL THESE IN before
// deploying: anything still null shows on the page as a visible
// "[pending: ...]" marker, and src/__tests__/LegalPage.test.jsx lists them.
export const LEGAL_OWNER = {
  // Full legal name of the person (or company) responsible for the site.
  name: null,
  // NIF / NIE (or CIF for a company).
  taxId: null,
  // Postal address.
  address: null,
  // Email for legal and privacy requests (data access, deletion, ...).
  email: null,
};

// Hidden until the owner details above are filled in: no footer link and no
// /legal, /privacy, /cookies routes. Flip to true to publish the page.
export const LEGAL_PAGE_VISIBLE = false;

export const LEGAL_UPDATED = '16 December 2026';

export const missingLegalFields = () =>
  Object.entries(LEGAL_OWNER).filter(([, value]) => !value).map(([key]) => key);
