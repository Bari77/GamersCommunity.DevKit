import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ActivatedRouteSnapshot, NavigationEnd, Router, RouterLink } from "@angular/router";
import { BreadcrumbComponent } from "@gamerscommunity-dev/gc-ui";
import { NbFormFieldModule, NbIconModule, NbInputModule } from "@nebular/theme";
import { PlaygroundContextBarLabels } from "./playground-context-bar-labels.model";
import { PlaygroundContextBarState } from "./playground-context-bar-state.model";
import { PlaygroundNavLink } from "./playground-nav-link.model";

export const DEFAULT_PLAYGROUND_CONTEXT_BAR_LABELS: PlaygroundContextBarLabels = {
    home: "Home",
    sections: "Game sections",
};

function isNavLink(value: unknown): value is PlaygroundNavLink {
    return (
        typeof value === "object" &&
        value !== null &&
        typeof (value as PlaygroundNavLink).path === "string" &&
        typeof (value as PlaygroundNavLink).label === "string"
    );
}

function isNavLinkList(value: unknown): value is PlaygroundNavLink[] {
    return Array.isArray(value) && value.every(isNavLink);
}

function isNavLinkActive(link: PlaygroundNavLink, url: string): boolean {
    const [path, query = ""] = url.split("#")[0].split("?");
    const params = new URLSearchParams(query);

    if (link.activePrefix && (path === link.activePrefix || path.startsWith(`${link.activePrefix}/`))) {
        return true;
    }

    if (path !== link.path) {
        return false;
    }

    if (!link.queryParams) {
        return true;
    }

    return Object.entries(link.queryParams).every(([key, value]) => params.get(key) === value);
}

/**
 * Playground stand-in for Platform's context bar: breadcrumb, sections of the game, and search,
 * all read from the route data (`breadcrumb`, `gameNav`, `gameSearch`).
 * Collapses on routes that declare none of that data.
 */
@Component({
    standalone: true,
    selector: "gc-playground-context-bar",
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [FormsModule, RouterLink, BreadcrumbComponent, NbFormFieldModule, NbIconModule, NbInputModule],
    templateUrl: "./playground-context-bar.component.html",
    styleUrl: "./playground-context-bar.component.scss",
    host: {
        "[class.context-bar--empty]": "!hasTrail() && !gameSearch() && gameNav().length === 0",
    },
})
export class PlaygroundContextBarComponent {
    public readonly homeLink = input.required<string>();
    public readonly labels = input<Partial<PlaygroundContextBarLabels>>({});

    protected readonly text = computed<PlaygroundContextBarLabels>(() => ({
        ...DEFAULT_PLAYGROUND_CONTEXT_BAR_LABELS,
        ...this.labels(),
    }));
    protected readonly term = signal("");

    protected readonly hasTrail = computed(() => this.state().hasTrail);
    protected readonly gameNav = computed(() => this.state().nav);
    protected readonly gameSearch = computed(() => this.state().search);

    private readonly router = inject(Router);
    private readonly url = signal(this.router.url.split("#")[0]);
    private readonly state = signal<PlaygroundContextBarState>(this.read());

    public constructor() {
        const subscription = this.router.events.subscribe((event) => {
            if (event instanceof NavigationEnd) {
                this.url.set(this.router.url.split("#")[0]);
                this.state.set(this.read());
                this.syncTerm();
            }
        });

        inject(DestroyRef).onDestroy(() => subscription.unsubscribe());
    }

    protected linkActive(link: PlaygroundNavLink): boolean {
        return isNavLinkActive(link, this.url());
    }

    protected submit(): void {
        const target = this.gameSearch();
        const term = this.term().trim();

        if (!target || !term) {
            return;
        }

        const path = this.router.url.split("#")[0].split("?")[0];
        const current = path === target.path ? this.router.parseUrl(this.router.url).queryParams : {};
        void this.router.navigate([target.path], { queryParams: { ...current, q: term } });
    }

    private read(): PlaygroundContextBarState {
        let snapshot: ActivatedRouteSnapshot | null = this.router.routerState.snapshot.root;
        let hasTrail = false;
        let nav: PlaygroundNavLink[] = [];
        let search: PlaygroundNavLink | null = null;

        while (snapshot) {
            const data = snapshot.routeConfig?.data;
            const label: unknown = data?.["breadcrumb"];

            if (typeof label === "string" && label.length > 0) {
                hasTrail = true;
            }

            if (isNavLinkList(data?.["gameNav"])) {
                nav = data["gameNav"];
            }

            if (isNavLink(data?.["gameSearch"])) {
                search = data["gameSearch"];
            }

            snapshot = snapshot.firstChild;
        }

        return { hasTrail, nav, search };
    }

    private syncTerm(): void {
        const target = this.state().search;

        if (!target || !this.router.url.split("?")[0].startsWith(target.path)) {
            return;
        }

        this.term.set(this.router.routerState.snapshot.root.queryParamMap.get("q") ?? "");
    }
}
