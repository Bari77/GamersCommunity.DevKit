import { PlatformGameRole } from "./platform-game-role.model";

export interface PlatformSession {
    id: number;
    publicId: string;
    nickname: string;
    discriminator: string;
    avatarUrl: string;
    siteRoles?: string[];
    gameRoles?: PlatformGameRole[];
    activeMute: { reason: string; endDate: string } | null;
}
