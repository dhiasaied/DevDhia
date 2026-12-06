import { Component, inject } from "@angular/core";
import { RouterLink } from "@angular/router";
import { Site } from "../core/site";
import { ContactLinksComponent, SiteHeaderComponent } from "../shared/public";

/** GDPR information notice (Art. 13). Keep PRIVACY_VERSION in the API in step when this text changes. */
@Component({
  selector: "dd-privacy",
  imports: [RouterLink, SiteHeaderComponent, ContactLinksComponent],
  template: `
    <dd-site-header />
    <main class="content-page narrow prose" id="main">
      <p class="kicker">Privacy policy</p>
      <h1>How DevDhia handles your personal data</h1>
      <p class="mut small">Version {{ site.info()?.privacyVersion || '—' }}</p>

      <h2>1. Who is responsible</h2>
      <p>DevDhia is the data controller for the personal data collected on this website. You can reach us about privacy at any time:</p>
      <dd-contact-links />

      <h2>2. What we collect and why</h2>
      <table class="table">
        <thead><tr><th scope="col">Data</th><th scope="col">Purpose</th><th scope="col">Legal basis</th></tr></thead>
        <tbody>
          <tr><td>Project request: name, e-mail, company, project details, budget, target date</td>
            <td>Answering your request and preparing a proposal; sending you a confirmation with your reference</td>
            <td>Steps prior to a contract at your request (Art. 6(1)(b) GDPR) and your consent (Art. 6(1)(a))</td></tr>
          <tr><td>Questions typed into the website assistant</td>
            <td>Answering your question. Conversations are not stored in our database and are not linked to you.</td>
            <td>Legitimate interest in answering visitors (Art. 6(1)(f))</td></tr>
          <tr><td>Anonymous page statistics (page path and day only)</td>
            <td>Knowing which pages are useful. No cookies, no IP addresses stored, no cross-site tracking; Do-Not-Track and Global Privacy Control are respected.</td>
            <td>Legitimate interest (Art. 6(1)(f))</td></tr>
          <tr><td>Technical logs (IP address, browser, errors)</td>
            <td>Security, abuse prevention (rate limiting) and fixing errors</td>
            <td>Legitimate interest (Art. 6(1)(f))</td></tr>
        </tbody>
      </table>

      <h2>3. AI-assisted analysis</h2>
      <p>To reply faster, the text of a project request may be analysed by an AI model (Claude, by Anthropic) that suggests the departments, team size and questions for our sales team. A person always reads your request and makes every decision; nothing is decided automatically about you. The website assistant is also powered by Claude and clearly identifies itself as an AI.</p>

      <h2>4. Who receives your data</h2>
      <ul>
        <li><b>Anthropic</b> (AI analysis and assistant), acting as a processor. Anthropic does not use API data to train its models by default.</li>
        <li><b>Cloudflare Turnstile</b> (bot protection on our forms), which processes technical browser signals to tell humans from robots.</li>
        <li>Our <b>e-mail provider</b> (sending confirmations and notifications) and our <b>hosting provider</b>.</li>
      </ul>
      <p>Some of these providers may process data outside your country, including in the United States. Where this happens, transfers rely on appropriate safeguards such as the European Commission's Standard Contractual Clauses. We never sell your data or share it for advertising.</p>

      <h2>5. How long we keep it</h2>
      <p>Project requests that do not lead to a contract are deleted automatically <b>{{ site.info()?.retentionMonths ?? 24 }} months</b> after they were received. Technical logs are kept for a short period for security. Encrypted backups are rotated every 14 days.</p>

      <h2>6. Cookies</h2>
      <p>The public website sets no advertising or analytics cookies. A strictly necessary session cookie is used for the back-office sign-in and to remember that you passed the assistant's security check. Cloudflare Turnstile may set its own technical cookies to protect forms. Because these are strictly necessary, no consent banner is required; we simply inform you.</p>

      <h2>7. Your rights</h2>
      <p>You can ask to access, correct, delete or receive a copy (portability) of your data, object to processing based on legitimate interest, restrict processing, and withdraw your consent at any time — withdrawal does not affect past processing. Contact us with your request reference (DD-xxxxx) if you have one; we answer within one month. You can also lodge a complaint with your data protection authority.</p>

      <h2>8. Security</h2>
      <p>The site is served over HTTPS only. Access to the back-office requires a strong password and two-factor authentication for administrators, every action is logged, and API keys are encrypted at rest.</p>

      <p><a routerLink="/contact">Contact us</a> with any question about this policy.</p>
    </main>`,
})
export default class PrivacyComponent {
  site = inject(Site);
  constructor() {
    void this.site.load();
  }
}
