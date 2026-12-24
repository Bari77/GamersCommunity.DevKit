import { LfgAdTargetRequestDto } from "./lfg-ad-target-request.dto";

/** The rule and the explanation are asked from anyone but the author, who reads them. */
export interface LfgAdDeleteRequestDto extends LfgAdTargetRequestDto {
    rule?: string;
    explanation?: string;
}
