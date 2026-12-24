import { inject } from "@angular/core";
import { BaseService, DtoConvertibleClass, GAME_MEMBERSHIP_CONFIG } from "@gamerscommunity-dev/gc-sdk";
import { ConductReason } from "@gamerscommunity-dev/gc-ui";
import { Observable } from "rxjs";
import { LfgAdCreateRequestDto } from "./lfg-ad-create-request.dto";
import { LfgAdDeleteRequestDto } from "./lfg-ad-delete-request.dto";
import { LfgAdPageRequestDto } from "./lfg-ad-page-request.dto";
import { LfgAdReportRequestDto } from "./lfg-ad-report-request.dto";
import { LfgAdTargetRequestDto } from "./lfg-ad-target-request.dto";
import { LfgAdDto } from "./lfg-ad.dto";
import { LfgAd } from "./lfg-ad.model";

export const LFG_ADS_PAGE_SIZE = 50;

/**
 * Client of the `LfgAds` resource every game exposes. A game extends it with its model:
 * `super(LfgMessage)`.
 */
export abstract class LfgAdsService<
    TAd extends LfgAd = LfgAd,
    TCreate extends LfgAdCreateRequestDto = LfgAdCreateRequestDto,
> extends BaseService {
    protected constructor(private readonly adClass: DtoConvertibleClass<LfgAdDto, TAd>) {
        super(`/${inject(GAME_MEMBERSHIP_CONFIG).apiSegment}/LfgAds`);
    }

    public listRecent(kind: string): Observable<TAd[]> {
        return this.postList(this.adClass, "actions/ListRecent", { kind });
    }

    public listBefore(kind: string, before: TAd): Observable<TAd[]> {
        const payload: LfgAdPageRequestDto = {
            kind,
            beforeCreationDate: before.creationDate.toISOString(),
            beforePublicId: before.publicId,
            take: LFG_ADS_PAGE_SIZE,
        };
        return this.postList(this.adClass, "actions/ListBefore", payload);
    }

    public send(data: TCreate): Observable<TAd> {
        return this.post(this.adClass, "actions/Create", data);
    }

    /** For the author, and the moderators of the site and of the game. */
    public remove(publicId: string, reason?: ConductReason | null): Observable<LfgAdTargetRequestDto> {
        const payload: LfgAdDeleteRequestDto = {
            publicId,
            ...(reason ? { rule: reason.rule, explanation: reason.text } : {}),
        };
        return this.http.post<LfgAdTargetRequestDto>(this.getURL("actions/Delete"), payload);
    }

    public report(publicId: string, reason?: ConductReason | null): Observable<LfgAdTargetRequestDto> {
        const payload: LfgAdReportRequestDto = {
            publicId,
            ...(reason ? { rule: reason.rule, details: reason.text } : {}),
        };
        return this.http.post<LfgAdTargetRequestDto>(this.getURL("actions/Report"), payload);
    }
}
