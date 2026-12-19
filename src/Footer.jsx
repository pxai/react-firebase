import React from 'react';
import { Link } from "react-router-dom";
import { Info, Scale } from 'lucide-react';
import { LEGAL_PAGE_VISIBLE } from './legalInfo';

function Footer () {
  return (<footer>
    <p>© 2024 Txokas Games</p>
    <nav className="footer-links" aria-label="Site information">
      <Link to="/about"><Info className="icon" aria-hidden="true" />About</Link>
      {LEGAL_PAGE_VISIBLE && (
        <Link to="/legal"><Scale className="icon" aria-hidden="true" />Legal &amp; privacy</Link>
      )}
    </nav>
    </footer>
  )
}

export default Footer;