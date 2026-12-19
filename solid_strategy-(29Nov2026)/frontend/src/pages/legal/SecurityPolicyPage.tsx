import LegalLayout, { TOCItem } from './components/LegalLayout';
import { SH, Li } from './components/LegalHelpers';

const TOC: TOCItem[] = [
  { id: 'sec-1', title: '1. Zero-Trust Architecture & Security Philosophy' },
  { id: 'sec-2', title: '2. Hardware Vault & AES-256-GCM Key Encryption' },
  { id: 'sec-3', title: '3. Zero-Withdrawal Permission Scope Enforcement' },
  { id: 'sec-4', title: '4. Authentication Security, OAuth 2.0 & Argon2id' },
  { id: 'sec-5', title: '5. Network Security, Cloudflare WAF & Edge Shielding' },
  { id: 'sec-6', title: '6. Data Encryption Standards (In-Transit & At-Rest)' },
  { id: 'sec-7', title: '7. Vulnerability Scanning & Penetration Testing' },
  { id: 'sec-8', title: '8. Responsible Disclosure & Bug Bounty Program' },
  { id: 'sec-9', title: '9. Security Incident Response & 72-Hour SLA' },
  { id: 'sec-10', title: '10. Contact Security & Compliance Department' },
];

export default function SecurityPolicyPage() {
  return (
    <LegalLayout
      title="Security Policy"
      subtitle="Technical breakdown of Solid Strategy's zero-trust security architecture, AES-256-GCM hardware key vault, Cloudflare DDoS protection, penetration testing program, and Bug Bounty responsible disclosure procedures."
      lastUpdated="August 1, 2026"
      readTime="9 min"
      icon="ri-lock-password-line"
      toc={TOC}
    >
      <div className="mb-8 p-4 rounded-xl border border-background-200/40 bg-background-100/50 text-xs text-foreground-400 leading-relaxed uppercase tracking-wider font-semibold">
        Institutional Security Disclosure — Built on Zero-Trust Cloud Architecture, Bank-Grade Vault Encryption, and Continuous Penetration Auditing.
      </div>

      <section id="sec-1" className="scroll-mt-32">
        <SH num="01" title="Zero-Trust Architecture & Security Philosophy" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-3">
          Solid Strategy is engineered under a strict Zero-Trust security model — every request, microservice call, and administrative access event is continuously authenticated, authorized, and logged regardless of origin. We assume breach posture: internal microservices do not implicitly trust each other and require signed JWT verification for inter-service communication.
        </p>
      </section>

      <section id="sec-2" className="scroll-mt-32">
        <SH num="02" title="Hardware Vault & AES-256-GCM Key Encryption" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-5">
          Exchange API Keys are stored in an isolated Hardware Security Module (HSM) vault encrypted with AES-256-GCM at rest. Key derivation uses PBKDF2 with per-user random salt stretching. Plaintext secrets are never logged, displayed, or stored in application memory beyond the immediate API dispatch call.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
          {[
            { icon: 'ri-lock-password-line', label: 'AES-256-GCM', sub: 'Encrypted at rest in HSM' },
            { icon: 'ri-shield-keyhole-line', label: 'PBKDF2 Salt', sub: 'Per-user key derivation' },
            { icon: 'ri-cpu-line', label: 'Isolated HSM', sub: 'Hardware vault module' },
          ].map((item) => (
            <div key={item.label} className="p-4 rounded-xl border border-background-200/40 bg-background-100/50 text-center hover:border-primary-500/20 transition-all duration-300">
              <i className={`${item.icon} text-lg text-foreground-300 mb-1.5 block`} />
              <span className="block text-sm font-semibold text-foreground-200">{item.label}</span>
              <span className="text-[11px] text-foreground-500">{item.sub}</span>
            </div>
          ))}
        </div>
      </section>

      <section id="sec-3" className="scroll-mt-32">
        <SH num="03" title="Zero-Withdrawal Permission Scope Enforcement" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          All API keys connected to Solid Strategy are strictly limited to <strong className="text-foreground-200 font-semibold">read and trading permissions only</strong>. Withdrawal, transfer, and address whitelisting permissions are never accepted or stored.
        </p>
        <div className="p-5 rounded-xl border border-background-200/40 bg-background-100/50 text-xs text-foreground-400 leading-relaxed hover:border-primary-500/20 transition-all duration-300">
          <strong className="text-foreground-200 font-semibold block mb-1 text-sm">Enforcement Guarantee:</strong>
          Our system validates permission scopes on API key onboarding and rejects any key carrying withdrawal or transfer capabilities. This protects user funds against unauthorized withdrawals even in the event of a platform security incident.
        </div>
      </section>

      <section id="sec-4" className="scroll-mt-32">
        <SH num="04" title="Authentication Security, OAuth 2.0 & Argon2id" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          All authentication sessions are managed through signed, short-lived JWT tokens with rolling refresh cycles. Additional security measures include:
        </p>
        <div className="space-y-3">
          <Li>Argon2id password hashing with per-user random salts (memory-hard algorithm resistant to GPU cracking).</Li>
          <Li>OAuth 2.0 social login flows with strict redirect URI validation to prevent open redirect attacks.</Li>
          <Li>CSRF protection on all state-changing API routes via SameSite=Strict cookie attributes.</Li>
          <Li>Suspicious login detection and automatic forced reauthentication for new devices or geolocations.</Li>
          <Li>Optional TOTP-based Two-Factor Authentication (2FA) available for all accounts.</Li>
        </div>
      </section>

      <section id="sec-5" className="scroll-mt-32">
        <SH num="05" title="Network Security, Cloudflare WAF & Edge Shielding" />
        <p className="text-sm text-foreground-400 leading-relaxed">
          All platform endpoints are routed through Cloudflare's enterprise-grade Web Application Firewall (WAF) and DDoS protection layer. Automated threat scoring, bot fingerprinting, rate limiting, and CAPTCHA challenges are applied to suspicious API traffic. Cloudflare's network absorbs volumetric attacks at the edge before they reach our origin infrastructure.
        </p>
      </section>

      <section id="sec-6" className="scroll-mt-32">
        <SH num="06" title="Data Encryption Standards (In-Transit & At-Rest)" />
        <p className="text-sm text-foreground-400 leading-relaxed">
          All data transmitted between your browser and our servers is protected by TLS 1.3 with HSTS preloading enabled (preventing protocol downgrade attacks). Database volumes are encrypted at rest using provider-managed AES-256 encryption with quarterly key rotation cycles.
        </p>
      </section>

      <section id="sec-7" className="scroll-mt-32">
        <SH num="07" title="Vulnerability Scanning & Penetration Testing" />
        <p className="text-sm text-foreground-400 leading-relaxed">
          Solid Strategy conducts quarterly third-party penetration testing by certified security professionals (OSCP/CEH certified). Critical and high-severity vulnerabilities are patched within 48 hours of discovery. Routine automated DAST scanning runs continuously against our staging environment.
        </p>
      </section>

      <section id="sec-8" className="scroll-mt-32">
        <SH num="08" title="Responsible Disclosure & Bug Bounty Program" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Solid Strategy maintains a responsible disclosure Bug Bounty program for security researchers. In-scope issues include authentication bypasses, SSRF, API injection vulnerabilities, and data leakage affecting user accounts or API key vaults.
        </p>
        <div className="overflow-x-auto rounded-xl border border-background-200/40">
          <table className="w-full text-left text-xs text-foreground-400">
            <thead className="bg-background-100/50 text-foreground-300 uppercase text-[10px] tracking-wider font-semibold">
              <tr>
                <th className="p-4">Severity</th>
                <th className="p-4">Bounty Reward</th>
                <th className="p-4">SLA Response</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-background-200/40">
              {[
                ['Critical', 'Up to $5,000', '24 hours'],
                ['High', 'Up to $1,500', '48 hours'],
                ['Medium', 'Up to $500', '5 business days'],
                ['Low / Informational', 'Acknowledgment & Hall of Fame', '14 business days'],
              ].map(([severity, reward, sla]) => (
                <tr key={severity} className="hover:bg-background-100/30 transition-colors">
                  <td className="p-4 font-bold text-foreground-50 font-heading">{severity}</td>
                  <td className="p-4">{reward}</td>
                  <td className="p-4">{sla}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="sec-9" className="scroll-mt-32">
        <SH num="09" title="Security Incident Response & 72-Hour SLA" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          In the event of a confirmed security incident impacting user data or API key vault integrity, Solid Strategy will:
        </p>
        <div className="space-y-3">
          <Li>Notify affected users via registered email within 72 hours of confirmation.</Li>
          <Li>Report to relevant data protection supervisory authorities in compliance with GDPR Article 33.</Li>
          <Li>Publish a public incident post-mortem within 14 days of full resolution.</Li>
        </div>
      </section>

      <section id="sec-10" className="scroll-mt-32">
        <SH num="10" title="Contact Security & Compliance Department" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          To report a security vulnerability, please contact our security team via encrypted email:
        </p>
        <div className="p-5 rounded-xl border border-background-200/40 bg-background-100/50 text-xs space-y-1.5 hover:border-primary-500/20 transition-all duration-300">
          <p className="font-semibold text-foreground-200">Solid Strategy Technologies — Security Research & Bug Bounty</p>
          <a href="mailto:security@solid-strategy.com" className="text-primary-400 hover:text-primary-300 font-medium transition-colors block">security@solid-strategy.com</a>
          <p className="text-foreground-500 pt-1.5">Please include: affected URL, vulnerability description, proof-of-concept steps, and your contact details for reward coordination.</p>
        </div>
      </section>
    </LegalLayout>
  );
}
