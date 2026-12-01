import { Component } from "@angular/core";
import { RouterLink } from "@angular/router";

@Component({
  selector: "dd-not-found",
  imports: [RouterLink],
  template: `<main class="center-page"><p class="kicker">404</p><h1>Cette salle n'existe pas.</h1><a class="btn" routerLink="/">Retour au bâtiment</a></main>`,
})
export default class NotFoundComponent {}
