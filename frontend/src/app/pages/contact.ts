import { Component } from "@angular/core";
import { RouterLink } from "@angular/router";
import { ContactLinksComponent, SiteHeaderComponent } from "../shared/public";

@Component({
  selector: "dd-contact",
  imports: [RouterLink, SiteHeaderComponent, ContactLinksComponent],
  template: `
    <dd-site-header />
    <main class="content-page narrow" id="main">
      <p class="kicker">Contact</p>
      <h1>Let's talk about your project.</h1>
      <p class="lead">Write to us, send a WhatsApp message or connect on LinkedIn. We answer within two working days.</p>
      <section class="card">
        <h2>Reach us directly</h2>
        <dd-contact-links [big]="true" />
        <p class="mut small">The e-mail address is shown on request to keep it away from spam robots.</p>
      </section>
      <section class="card">
        <h2>Prefer a structured brief?</h2>
        <p>The project form takes two minutes. You get a reference number by e-mail and the right team reviews it.</p>
        <a class="btn" routerLink="/project">Start a project</a>
      </section>
    </main>`,
})
export default class ContactComponent {}
