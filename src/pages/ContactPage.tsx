import React, { useState } from 'react';
import { Copy, Check, ExternalLink, Mail } from 'lucide-react';

export function ContactPage() {
  const [senderName, setSenderName] = useState('');
  const [affiliation, setAffiliation] = useState('');
  const [roleType, setRoleType] = useState('Marine Biology Advisor');
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);

  const composedBody = [
    `Name: ${senderName || '(not provided)'}`,
    `Affiliation / Lab: ${affiliation || '(not provided)'}`,
    `Interest: ${roleType}`,
    '',
    message || 'Hello Gayatri, I would like to connect regarding Talassico.',
  ].join('\n');

  const mailtoHref = `mailto:parimigayatri5@gmail.com?subject=${encodeURIComponent(
    `[Talassico] ${roleType} — ${senderName || 'Inquiry'}`
  )}&body=${encodeURIComponent(composedBody)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`To: parimigayatri5@gmail.com\n\n${composedBody}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-10 space-y-8">
      <header className="space-y-3 border-b border-[var(--t-border)] pb-6">
        <p className="text-xs font-mono text-[var(--t-secondary)]">Collaborate &amp; Feedback</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[var(--t-ink)]">
          Contact Talassico
        </h1>
        <p className="text-base text-[var(--t-ink-muted)] leading-relaxed">
          Solo founder based in Ahmedabad, Gujarat, India—actively looking for a marine biology
          advisor, aquaculture lab partners, and early researcher feedback.
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
        <div className="md:col-span-5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface-alt)] p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-[var(--t-ink)]">Direct Channels</h2>
          <div className="space-y-3 text-sm">
            <div>
              <p className="text-xs text-[var(--t-ink-muted)]">Developer &amp; Founder</p>
              <p className="font-medium text-[var(--t-ink)]">Parimi Gayatri Srivarshini</p>
            </div>
            <div>
              <p className="text-xs text-[var(--t-ink-muted)]">Email</p>
              <a
                href="mailto:parimigayatri5@gmail.com"
                className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--t-secondary)] underline underline-offset-4"
              >
                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                parimigayatri5@gmail.com
              </a>
            </div>
            <div>
              <p className="text-xs text-[var(--t-ink-muted)]">GitHub</p>
              <a
                href="https://github.com/GayatriParimiDev"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--t-ink)] underline underline-offset-4"
              >
                github.com/GayatriParimiDev
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            </div>
            <div>
              <p className="text-xs text-[var(--t-ink-muted)]">Portfolio</p>
              <a
                href="https://gayatrianimeportfolio.vercel.app"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--t-ink)] underline underline-offset-4"
              >
                gayatrianimeportfolio.vercel.app
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>

        <div className="md:col-span-7 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-[var(--t-ink)]">
            Compose Advisor or Lab Partner Note
          </h2>
          <p className="text-xs text-[var(--t-ink-muted)]">
            This MVP has no background email server—submitting opens your email client or lets you
            copy the formatted message directly.
          </p>

          <div className="space-y-3">
            <div>
              <label htmlFor="contact-name" className="block text-xs font-semibold text-[var(--t-ink)] mb-1">
                Your Name
              </label>
              <input
                id="contact-name"
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="Dr. / Researcher Name"
                className="w-full rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-canvas)] px-3.5 py-2 text-sm text-[var(--t-ink)] focus:border-[var(--t-accent)] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="contact-aff" className="block text-xs font-semibold text-[var(--t-ink)] mb-1">
                Lab / University / Organization
              </label>
              <input
                id="contact-aff"
                type="text"
                value={affiliation}
                onChange={(e) => setAffiliation(e.target.value)}
                placeholder="e.g. Coastal Aquaculture Pathology Lab"
                className="w-full rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-canvas)] px-3.5 py-2 text-sm text-[var(--t-ink)] focus:border-[var(--t-accent)] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="contact-role" className="block text-xs font-semibold text-[var(--t-ink)] mb-1">
                Topic
              </label>
              <select
                id="contact-role"
                value={roleType}
                onChange={(e) => setRoleType(e.target.value)}
                className="w-full rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-canvas)] px-3.5 py-2 text-sm text-[var(--t-ink)] focus:border-[var(--t-accent)] focus:outline-none"
              >
                <option value="Marine Biology Advisor">Marine Biology Advisor</option>
                <option value="Aquaculture / Lab Partner">Aquaculture / Lab Partner</option>
                <option value="Bug Report or API Feedback">Bug Report or API Feedback</option>
                <option value="General Collaboration">General Collaboration</option>
              </select>
            </div>

            <div>
              <label htmlFor="contact-msg" className="block text-xs font-semibold text-[var(--t-ink)] mb-1">
                Message
              </label>
              <textarea
                id="contact-msg"
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share your research focus, species of interest, or feedback..."
                className="w-full rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-canvas)] p-3 text-sm text-[var(--t-ink)] focus:border-[var(--t-accent)] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href={mailtoHref}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--t-accent)] bg-[var(--t-accent)] px-5 py-2.5 text-xs font-semibold text-[var(--t-accent-contrast)] hover:bg-[var(--t-accent-hover)]"
            >
              <Mail className="w-3.5 h-3.5" aria-hidden="true" />
              Open in Email App
            </a>

            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-surface-alt)] px-4 py-2.5 text-xs font-medium text-[var(--t-ink)] hover:border-[var(--t-accent)]"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[var(--t-secondary)]" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
              {copied ? 'Copied inquiry' : 'Copy inquiry text'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
