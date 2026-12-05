import type { CSSProperties } from "react";
import { sleeperAvatarUrl } from "../../modules/sleeper.js";
import { hashHue } from "../../modules/roster-markup.js";
export interface Manager {
  displayName?: string;
  name?: string;
  teamName?: string;
  avatar?: string;
}
export function ManagerAvatar({
  manager,
  size = "md",
}: {
  manager: Manager;
  size?: "xs" | "sm" | "md" | "lg";
}) {
  const name = manager.displayName || manager.name || "?";
  const url = sleeperAvatarUrl(manager.avatar);
  return (
    <span className={`avatar avatar-${size}`} style={{ "--hue": hashHue(name) } as CSSProperties}>
      {url ? (
        <img src={url} alt={name} loading="lazy" />
      ) : (
        <span>{name.trim().charAt(0).toUpperCase() || "?"}</span>
      )}
    </span>
  );
}
