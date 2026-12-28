import { esc } from '../layout.mjs';
import { icon } from '../icons.mjs';

/** The privacy notice. Until RRF approves it (status "approved"), it is marked as a draft and kept out of Google. */
export default function legal({ site, privacy }) {
  if (!privacy?.sections?.length) return [];
  const draft = privacy.status !== 'approved';
  const date = privacy.updated ? new Date(`${privacy.updated}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '';
  const body = `
<section class="legal">
  <div class="wrap narrow">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="index.html">Home</a><span>/</span><span aria-current="page">Privacy notice</span></nav>
    <h1>Privacy notice</h1>
    ${date ? `<p class="legal-date">Last updated: ${date}</p>` : ''}
    ${draft ? `<p class="legal-draft">Draft: waiting for approval by ${esc(site.legalName)}.</p>` : ''}
    <p class="legal-intro">${esc(privacy.intro)}</p>
    ${privacy.sections.map((s) => `<h2>${esc(s.title)}</h2>\n    ${s.body.map((p) => `<p>${esc(p)}</p>`).join('\n    ')}`).join('\n    ')}
    <h2>Contact us about your information</h2>
    <p>${esc(site.legalName)}, ${esc(site.address.join(', '))}.</p>
    <p class="legal-contact"><a href="mailto:${esc(site.email)}">${icon('mail')} ${esc(site.email)}</a><a href="tel:${esc(site.phoneRaw)}">${icon('phone')} ${esc(site.phone)}</a></p>
  </div>
</section>`;
  return [{ path: 'privacy.html', title: 'Privacy notice', description: `How ${site.legalName} handles information you share through this website.`, body, noindex: draft }];
}
