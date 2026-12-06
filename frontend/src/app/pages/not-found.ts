import { Component } from "@angular/core";
import { RouterLink } from "@angular/router";

@Component({
  selector: "dd-not-found",
  imports: [RouterLink],
  template: `<main class="center-page" id="main"><p class="kicker">404</p><h1>This room doesn't exist.</h1><a class="btn" routerLink="/">Back to the building</a></main>`,
})
export default class NotFoundComponent {}
