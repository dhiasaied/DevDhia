import { Component } from "@angular/core";
import { RouterOutlet } from "@angular/router";
import { ConfirmComponent, ToastsComponent } from "./shared/ui";

@Component({
  selector: "app-root",
  imports: [RouterOutlet, ToastsComponent, ConfirmComponent],
  template: `<router-outlet /><dd-toasts /><dd-confirm />`,
})
export class App {}
