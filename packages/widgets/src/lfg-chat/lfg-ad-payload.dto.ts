import { LfgAdDto } from "./lfg-ad.dto";

/** An ad as the hub announces it, along with the fields of the game. */
export type LfgAdPayloadDto = Omit<LfgAdDto, "expiresAt"> & { expiresAt?: string };
