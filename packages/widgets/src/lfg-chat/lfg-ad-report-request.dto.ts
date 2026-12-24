import { LfgAdTargetRequestDto } from "./lfg-ad-target-request.dto";

export interface LfgAdReportRequestDto extends LfgAdTargetRequestDto {
    rule?: string;
    details?: string;
}
