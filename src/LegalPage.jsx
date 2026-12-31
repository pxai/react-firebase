import React, { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { Scale } from "lucide-react";
import { LEGAL_OWNER, LEGAL_UPDATED } from "./legalInfo";

// Legal notice (LSSI-CE), privacy policy (RGPD / LOPDGDD) and cookie policy,
// on one page: /legal, with #notice, #privacy and #cookies anchors.
//
// Keep this honest: it must describe what the site really does. If you add a
// tracker, a new Firebase product, a new collection that holds personal data
// or new local storage, update the matching section.

const LABELS = {
  name: "owner's name",
  taxId: "NIF",
  address: "postal address",
  email: "contact email",
};

function Owner({ field }) {
  const value = LEGAL_OWNER[field];
  if (!value) return <mark className="legal-pending">[pending: {LABELS[field]}]</mark>;
  if (field === "email") return <a href={`mailto:${value}`}>{value}</a>;
  return <>{value}</>;
}

const External = ({ href, children }) => (
  <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
);

function LegalPage() {
  // The router does not jump to #privacy / #cookies by itself (e.g. after the
  // /privacy redirect), so do it here.
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  return (
    <div className="legal">
      <h1><Scale className="icon" aria-hidden="true" />Legal</h1>
      <p className="legal-updated">Last updated: {LEGAL_UPDATED}</p>

      <nav aria-label="Legal sections" className="legal-toc">
        <a href="#notice">Legal notice</a>
        <a href="#privacy">Privacy policy</a>
        <a href="#cookies">Cookies and local storage</a>
      </nav>

      <section id="notice" aria-labelledby="notice-title">
        <h2 id="notice-title">Legal notice</h2>
        <p>
          In compliance with article 10 of Spanish Law 34/2002 on Information
          Society Services and Electronic Commerce (LSSI-CE), the owner of the
          website txokas.com is:
        </p>
        <ul>
          <li>Owner: <Owner field="name" /></li>
          <li>NIF: <Owner field="taxId" /></li>
          <li>Address: <Owner field="address" /></li>
          <li>Email: <Owner field="email" /></li>
        </ul>
        <p>
          Txokas is a free browser game, made by Pello &amp; Josu. Players can
          play the built-in stages, build their own stages, publish them and rate
          stages made by others. The site has no advertising and sells nothing.
        </p>
        <h3>Intellectual property</h3>
        <p>
          The game, its code, graphics, sounds and texts belong to their authors.
          Stages published by players remain theirs; by publishing a stage, a
          player allows Txokas to show it on the site and let others play it.
        </p>
        <h3>User content and liability</h3>
        <p>
          Players are responsible for the names and descriptions they give their
          stages and for their chosen handle. We may remove content or handles
          that are offensive, unlawful or impersonate someone. The site is
          offered as is; we do our best to keep it available but cannot
          guarantee it will always work without interruptions.
        </p>
        <h3>Applicable law</h3>
        <p>
          These terms are governed by Spanish law. Where the law allows a choice,
          disputes will go to the courts of the owner&apos;s domicile; consumers
          keep their right to go to the courts of their own domicile.
        </p>
      </section>

      <section id="privacy" aria-labelledby="privacy-title">
        <h2 id="privacy-title">Privacy policy</h2>
        <p>
          This policy explains what personal data Txokas processes and why, as
          required by the EU General Data Protection Regulation (RGPD / GDPR) and
          Spanish Organic Law 3/2018 (LOPDGDD).
        </p>

        <h3>Data controller</h3>
        <p>
          <Owner field="name" />, <Owner field="address" />. Contact for any
          privacy matter: <Owner field="email" />.
        </p>

        <h3>What we process, why, and on what basis</h3>
        <dl>
          <dt>Your Google account, if you sign in</dt>
          <dd>
            Signing in with Google gives us your Google account identifier,
            name, email address and profile picture. They are kept by Firebase
            Authentication and used only to identify your account and let you
            save, edit and delete your stages. We never show your name, email
            or picture on the site: other players only see your initials or the
            handle you choose. Legal basis: providing the service you asked for
            (art. 6.1.b RGPD).
          </dd>

          <dt>What you publish</dt>
          <dd>
            Your stages (name, description, layout, preview image, date), your
            initials, your handle, your page at txokas.com/&lt;handle&gt; and,
            when you ring a stage&apos;s bell while signed in, a note under that
            stage of how many attempts it took you and when, are public: anyone
            can see them. Attempts are counted in your browser until then. Your handle is optional and you can
            change it at any time in your profile. Legal basis: providing the
            service (art. 6.1.b RGPD).
          </dd>

          <dt>Ratings</dt>
          <dd>
            When you rate a stage we store your star rating with your account
            identifier, or with a random anonymous identifier if you are not
            signed in, so each person rates a stage only once. Individual votes
            are never shown: only each stage&apos;s average and number of votes.
            Legal basis: our legitimate interest in fair ratings
            (art. 6.1.f RGPD).
          </dd>

          <dt>Play statistics</dt>
          <dd>
            When a published stage is opened or played we record which stage,
            when, whether it was completed and how long it took, so we can see
            which stages are played and how hard they are. If you are signed in
            the record includes your account identifier; it never includes your
            name or email. Legal basis: our legitimate interest in improving the
            game (art. 6.1.f RGPD).
          </dd>

          <dt>Protection against bots</dt>
          <dd>
            Saving stages and rating are protected by Google reCAPTCHA
            Enterprise (through Firebase App Check), which analyses technical
            information about your browser and device to tell people from bots.
            This is subject to the{" "}
            <External href="https://policies.google.com/privacy">Google Privacy Policy</External>{" "}
            and{" "}
            <External href="https://policies.google.com/terms">Terms of Service</External>.
            Legal basis: our legitimate interest in keeping the site secure
            (art. 6.1.f RGPD).
          </dd>

          <dt>Hosting and fonts</dt>
          <dd>
            Like any website, the servers that deliver the pages (Firebase
            Hosting) receive your IP address and browser details, and may keep
            them in technical logs. The site&apos;s font is loaded from Google
            Fonts, so your browser also sends your IP address to Google when it
            downloads it. Legal basis: our legitimate interest in delivering the
            site (art. 6.1.f RGPD).
          </dd>

          <dt>Donations</dt>
          <dd>
            The &quot;Buy me a coffee&quot; button is loaded from Buy Me a
            Coffee, so your browser sends your IP address and browser details
            to them on every page. If you open it or donate, what you enter
            goes to them under the{" "}
            <External href="https://www.buymeacoffee.com/privacy-policy">Buy Me a Coffee privacy policy</External>.
          </dd>
        </dl>
        <p>
          We do not sell your data, show advertising, build advertising
          profiles or make automated decisions about you.
        </p>

        <h3>Who else receives the data</h3>
        <p>
          Except for donations, handled by Buy Me a Coffee, all of the above is
          stored and processed by Google (Google Ireland
          Limited and Google LLC) as our provider of Firebase services, under
          their data processing terms. Some of it may be processed in the United
          States; those transfers are covered by the EU–US Data Privacy
          Framework and the European Commission&apos;s standard contractual
          clauses. We do not give your data to anyone else unless the law
          requires it.
        </p>

        <h3>How long we keep it</h3>
        <p>
          Account data, your stages, your handle and your ratings are kept while
          your account exists, or until you ask us to delete them. Play
          statistics are kept while they are useful to improve the game. Google
          keeps technical logs for the periods set out in its own policies.
        </p>

        <h3>Your rights</h3>
        <p>
          You can ask to access, correct or delete your data, to restrict or
          object to its processing, and to receive it in a portable format, by
          writing to <Owner field="email" />. We may need to confirm that the
          account is yours. If you think we have not handled your data properly,
          you can complain to the Spanish Data Protection Agency (
          <External href="https://www.aepd.es">www.aepd.es</External>).
        </p>

        <h3>Children</h3>
        <p>
          Under Spanish law, children under 14 need a parent or guardian to
          consent for them before signing in. Playing without signing in needs
          no account.
        </p>
      </section>

      <section id="cookies" aria-labelledby="cookies-title">
        <h2 id="cookies-title">Cookies and local storage</h2>
        <p>
          Txokas does not use advertising, tracking or analytics cookies, so it
          does not ask for cookie consent. Apart from the donation button&apos;s
          cookie, listed last, it only stores what is strictly necessary for the
          site to work, which article 22.2 of the LSSI-CE exempts from consent:
        </p>
        <ul>
          <li>
            <strong>Sign-in session</strong> (browser storage, set by Firebase
            Authentication): keeps you signed in, or remembers the anonymous
            identifier used for your ratings.
          </li>
          <li>
            <strong>Security</strong> (cookies set by Google reCAPTCHA): tell
            people from bots when saving stages and rating.
          </li>
          <li>
            <strong>Game data</strong> (your browser&apos;s local storage): the
            stage you are building, the stage you are playing, and your sound
            settings (mute and volume). It never leaves your device.
          </li>
          <li>
            <strong>Donation button</strong> (cookie <code>visited</code>, one
            day, set by the Buy Me a Coffee button): avoids showing its message
            again on every page. Opening the button loads Buy Me a Coffee&apos;s
            own page, which may set its own cookies.
          </li>
        </ul>
        <p>
          You can delete all of this from your browser&apos;s settings at any
          time; you will be signed out and lose any unsaved stage.
        </p>
      </section>
    </div>
  );
}

export default LegalPage;
