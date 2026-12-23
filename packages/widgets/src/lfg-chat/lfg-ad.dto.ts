/** What every game sends of an ad, from its API and through the hub. */
export interface LfgAdDto {
    publicId: string;
    kind: string;
    body: string;
    senderNickname: string;
    senderDiscriminator: string;
    creationDate: string;
    expiresAt: string;
    /** Such an ad comes without its text or its author. */
    isDeleted?: boolean;
    playerPublicId: string;
    platformUserPublicId: string;
    senderAvatarUrl?: string;
}
