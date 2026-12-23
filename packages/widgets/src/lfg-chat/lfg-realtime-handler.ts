import { LfgAd } from "./lfg-ad.model";

export interface LfgRealtimeHandler<TAd extends LfgAd = LfgAd> {
    created(ad: TAd): void;
    deleted(publicId: string, byAuthor: boolean): void;
}
