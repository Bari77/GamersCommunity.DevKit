import { computed, signal } from "@angular/core";
import { DtoConvertibleClass } from "@gamerscommunity-dev/gc-sdk";
import * as signalR from "@microsoft/signalr";
import { LfgAdDeletedPayloadDto } from "./lfg-ad-deleted-payload.dto";
import { LfgAdPayloadDto } from "./lfg-ad-payload.dto";
import { LfgAdDto } from "./lfg-ad.dto";
import { LfgAd } from "./lfg-ad.model";
import { LfgRealtimeHandler } from "./lfg-realtime-handler";

export type LfgRealtimeStatus = "offline" | "connecting" | "connected";

/** Past this delay a connection still pending is reported as unavailable. */
export const LFG_CONNECT_TIMEOUT_MS = 10_000;

/** Connection to the hub announcing the ads, shared by the chats of a page. */
export abstract class LfgRealtimeService<TAd extends LfgAd = LfgAd> {
    public readonly status = computed(() => this.$status());
    public readonly isLive = computed(() => this.$status() === "connected");

    private readonly $status = signal<LfgRealtimeStatus>("connecting");

    private connection: signalR.HubConnection | null = null;
    private readonly handlers = new Set<LfgRealtimeHandler<TAd>>();

    public abstract readonly connectingMessage: string;
    public abstract readonly offlineMessage: string;

    /** Without a hub address, the chats stay offline and only show what they read. */
    protected constructor(
        private readonly hubUrl: string | null | undefined,
        private readonly adClass: DtoConvertibleClass<LfgAdDto, TAd>,
    ) {}

    public async connect(handler: LfgRealtimeHandler<TAd>): Promise<void> {
        this.handlers.add(handler);
        if (!this.hubUrl) {
            this.$status.set("offline");
            return;
        }

        if (this.connection && this.connection.state !== signalR.HubConnectionState.Disconnected) {
            return;
        }

        this.$status.set("connecting");
        void this.teardown();

        const connection = new signalR.HubConnectionBuilder()
            .withUrl(this.hubUrl)
            .withAutomaticReconnect([0, 2_000, 5_000, 10_000])
            .build();
        this.connection = connection;

        connection.on("lfg.message.created", (payload: LfgAdPayloadDto) => {
            const ad = this.adClass.fromDto({ ...payload, expiresAt: payload.expiresAt ?? payload.creationDate });
            for (const handler of this.handlers) {
                handler.created(ad);
            }
        });

        connection.on("lfg.message.deleted", (payload: LfgAdDeletedPayloadDto) => {
            for (const handler of this.handlers) {
                handler.deleted(payload.publicId, payload.byAuthor ?? false);
            }
        });

        // A connection dropped by a page change must not speak for the one that replaced it.
        const report = (status: LfgRealtimeStatus): void => {
            if (this.connection === connection) {
                this.$status.set(status);
            }
        };
        connection.onreconnected(() => report("connected"));
        connection.onclose(() => report("offline"));

        // The attempt goes on after the deadline: a slow server still ends up connected.
        const deadline = setTimeout(() => report("offline"), LFG_CONNECT_TIMEOUT_MS);
        try {
            await connection.start();
            report("connected");
        } catch {
            report("offline");
        } finally {
            clearTimeout(deadline);
        }
    }

    public async disconnect(handler: LfgRealtimeHandler<TAd>): Promise<void> {
        this.handlers.delete(handler);
        if (this.handlers.size > 0) {
            return;
        }

        this.$status.set("offline");
        await this.teardown();
    }

    private async teardown(): Promise<void> {
        const connection = this.connection;
        this.connection = null;
        try {
            await connection?.stop();
        } catch {
            // ignore
        }
    }
}
