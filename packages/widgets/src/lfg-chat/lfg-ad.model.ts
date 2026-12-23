import { LfgAdDto } from "./lfg-ad.dto";

const EMPTY_GUID = "00000000-0000-0000-0000-000000000000";

/** A message of the public chats. Each game extends it with its own fields. */
export abstract class LfgAd {
    public readonly publicId: string;
    public readonly kind: string;
    public readonly body: string;
    public readonly senderNickname: string;
    public readonly senderDiscriminator: string;
    public readonly creationDate: Date;
    public readonly expiresAt: Date;
    public readonly playerPublicId: string;
    public readonly platformUserPublicId: string;
    public readonly senderAvatarUrl: string;
    public readonly isDeleted: boolean;

    protected constructor(dto: LfgAdDto) {
        this.publicId = dto.publicId;
        this.kind = dto.kind;
        this.body = dto.body;
        this.senderNickname = dto.senderNickname;
        this.senderDiscriminator = dto.senderDiscriminator;
        this.creationDate = new Date(dto.creationDate);
        this.expiresAt = new Date(dto.expiresAt);
        this.playerPublicId = dto.playerPublicId;
        this.platformUserPublicId = dto.platformUserPublicId;
        this.senderAvatarUrl = dto.senderAvatarUrl ?? "";
        this.isDeleted = dto.isDeleted ?? false;
    }

    /**
     * An ad published for a group is displayed under the handle of the group; the author stays
     * reachable through {@link playerPublicId} for moderation.
     */
    public handleLabel(): string {
        return this.groupHandle() ?? `${this.senderNickname}#${this.senderDiscriminator}`;
    }

    /** Letter shown in place of a missing picture. */
    public initial(): string {
        return this.handleLabel().charAt(0);
    }

    /** The same place in the thread, with nothing left to read. Its author still waits for the cooldown. */
    public asDeleted(): this {
        const copy = Object.create(Object.getPrototypeOf(this) as object) as this;
        return Object.assign(copy, this, { body: "", isDeleted: true });
    }

    public hasPlatformProfile(): boolean {
        return !!this.platformUserPublicId && this.platformUserPublicId !== EMPTY_GUID;
    }

    public isMine(sessionPublicId: string | null | undefined, playerPublicId?: string | null): boolean {
        if (playerPublicId && this.playerPublicId === playerPublicId) {
            return true;
        }
        return !!sessionPublicId && this.hasPlatformProfile() && this.platformUserPublicId === sessionPublicId;
    }

    /** Handle of the group (guild, team…) the ad is published for, or null when a player speaks for themselves. */
    protected abstract groupHandle(): string | null;
}
