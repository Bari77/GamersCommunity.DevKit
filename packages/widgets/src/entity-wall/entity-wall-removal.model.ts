import { ConductReason } from "@gamerscommunity-dev/gc-ui";
import { EntityWallPost } from "./entity-wall-post.model";

export interface EntityWallRemoval {
    post: EntityWallPost;
    /** Null when authors delete their own post. */
    reason: ConductReason | null;
}
