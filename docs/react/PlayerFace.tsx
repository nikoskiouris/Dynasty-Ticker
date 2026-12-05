import { playerInitials, sleeperPlayerThumbUrl } from "../modules/player-face.js";

interface PlayerFaceProps {
  playerId?: string | number | null;
  name?: string;
  size?: "xs" | "sm" | "md";
}

function faceId(playerId: PlayerFaceProps["playerId"]) {
  const id = String(playerId || "")
    .replace(/^player:/, "")
    .trim();
  return id && id !== "0" && !id.startsWith("pick:") ? id : "";
}

export function PlayerFace({ playerId, name = "", size = "sm" }: PlayerFaceProps) {
  const id = faceId(playerId);
  if (!id) return null;
  const src = sleeperPlayerThumbUrl(id);
  return (
    <span className={`player-face player-face-${size}`} aria-hidden="true">
      {src && (
        <img
          className="player-face-photo"
          src={src}
          alt=""
          width={40}
          height={40}
          loading="lazy"
          decoding="async"
        />
      )}
      <span className="player-face-initials">{playerInitials(name)}</span>
    </span>
  );
}

export function PlayerLabel({
  playerId,
  name = "",
  size,
  tag: Tag = "span",
}: PlayerFaceProps & { tag?: "strong" | "span" }) {
  if (!faceId(playerId)) return Tag === "strong" ? <strong>{name}</strong> : <>{name}</>;
  return (
    <Tag className="player-name">
      <PlayerFace playerId={playerId} name={name} size={size} />
      <span className="player-name-text">{name}</span>
    </Tag>
  );
}
