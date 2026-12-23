import { Component, input } from "@angular/core";
import { WidgetDefDirective } from "@gamerscommunity-dev/gc-widgets";

@Component({
    selector: "gc-widget-template-host",
    standalone: true,
    imports: [WidgetDefDirective],
    templateUrl: "./widget-template-host.component.html",
})
export class WidgetTemplateHostComponent {
    public readonly preview = input(false);
}
