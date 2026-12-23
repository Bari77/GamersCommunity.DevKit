import { Directive, inject, input, TemplateRef } from "@angular/core";
import { PlayerSheetApi } from "./player-sheet-api";
import { PlayerSheetRecord } from "./player-sheet-record.model";
import { PlayerSheetWidgetsContext } from "./player-sheet-widgets-context";

/**
 * Template holding the `gcWidget` declarations of the game, drawn once the sheet is there.
 * It takes the same api as the sheet, which is what types its variables.
 */
@Directive({
    standalone: true,
    selector: "ng-template[gcPlayerSheetWidgets]",
})
export class PlayerSheetWidgetsDirective<
    TSheet extends PlayerSheetRecord,
    TPatch extends { layoutJson?: string | null },
> {
    public readonly api = input.required<PlayerSheetApi<TSheet, TPatch>>({ alias: "gcPlayerSheetWidgets" });

    public readonly template = inject<TemplateRef<PlayerSheetWidgetsContext<TSheet, TPatch>>>(TemplateRef);

    public static ngTemplateContextGuard<
        TSheet extends PlayerSheetRecord,
        TPatch extends { layoutJson?: string | null },
    >(
        _directive: PlayerSheetWidgetsDirective<TSheet, TPatch>,
        _context: unknown,
    ): _context is PlayerSheetWidgetsContext<TSheet, TPatch> {
        return true;
    }
}
