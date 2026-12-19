import React, { useEffect, useRef, useState } from 'react';
import { Check, Link2, Share2 } from 'lucide-react';
import { stagePath } from './stageUrls';

// Share links for the stage being played. The address is the readable one
// (stageUrls.js), and its preview image on social sites comes from the page
// scripts/og-pages.mjs writes for it at build time (see AGENTS.md).
//
// Two forms over the same options: ShareStage, the open row under the game,
// and ShareMenu, the small button at the top that opens them in a pop-up.
export const shareUrl = (stage, origin = window.location.origin) => `${origin}${stagePath(stage)}`;

export const shareText = (stage) => `Can you ring the bell in “${stage.name || 'this stage'}”? A Txokas stage`;

export const shareTargets = (url, text) => [
  { name: 'X', href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}` },
  { name: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}` },
  { name: 'WhatsApp', href: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}` },
];

// The buttons themselves. `onDone` runs after one is used (the menu closes).
function ShareOptions({ stage, onDone = () => {} }) {
  const [copied, setCopied] = useState(false);
  const url = shareUrl(stage);
  const text = shareText(stage);
  // The phone's own share sheet, which has every app the player uses.
  const canShareNatively = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const shareNatively = async () => {
    try {
      await navigator.share({ title: stage.name, text, url });
      onDone();
    } catch (error) {
      // Closing the sheet rejects with AbortError: nothing to report.
      if (error?.name !== 'AbortError') console.warn('Could not share:', error);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.warn('Could not copy the link:', error);
      window.prompt?.('Copy this link:', url);
    }
  };

  return (
    <>
      {canShareNatively && (
        <button type="button" onClick={shareNatively}>Share…</button>
      )}
      <button type="button" onClick={copy} aria-live="polite">
        {copied
          ? <><Check className="icon" aria-hidden="true" />Copied</>
          : <><Link2 className="icon" aria-hidden="true" />Copy link</>}
      </button>
      {shareTargets(url, text).map((target) => (
        <a
          key={target.name}
          className="button-link ghost"
          href={target.href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onDone}
        >
          {target.name}
        </a>
      ))}
    </>
  );
}

function ShareStage({ stage }) {
  return (
    <div className="share-stage" role="group" aria-label="Share this stage">
      <Share2 className="icon" aria-hidden="true" />
      <span className="share-label">Share</span>
      <ShareOptions stage={stage} />
    </div>
  );
}

export function ShareMenu({ stage }) {
  const [open, setOpen] = useState(false);
  const menu = useRef(null);

  // Closes on a click anywhere else, or Escape.
  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event) => {
      if (!menu.current?.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="share-menu" ref={menu}>
      <button
        type="button"
        className="icon-button"
        aria-label="Share this stage"
        title="Share this stage"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((value) => !value)}
      >
        <Share2 className="icon" aria-hidden="true" />
      </button>
      {open && (
        <div className="share-popover" role="group" aria-label="Share options">
          {/* Copy link keeps it open, to show "Copied". */}
          <ShareOptions stage={stage} onDone={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}

export default ShareStage;
