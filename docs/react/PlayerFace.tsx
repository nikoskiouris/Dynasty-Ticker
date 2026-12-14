import { useEffect, useRef, useState } from "react";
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

export function PlayerFace({
  playerId,
  name = "",
  size = "sm",
  loading = "lazy",
}: PlayerFaceProps & { loading?: "lazy" | "eager" | "nearby" }) {
  const frame = useRef<HTMLSpanElement>(null);
  const [nearby, setNearby] = useState(false);
  useEffect(() => {
    // Native lazy loading can fetch several screens of portraits on a phone.
    if (loading !== "nearby" || nearby || !frame.current) return;
    if (typeof IntersectionObserver === "undefined") { setNearby(true); return; }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setNearby(true);
    }, { rootMargin: "112px" });
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, [loading, nearby]);
  const id = faceId(playerId);
  if (!id) return null;
  const src = sleeperPlayerThumbUrl(id);
  return (
    <span ref={frame} className={`player-face player-face-${size}`} aria-hidden="true">
      {src && (loading !== "nearby" || nearby) && (
        <img
          className="player-face-photo"
          src={src}
          alt=""
          width={40}
          height={40}
          loading={loading === "eager" ? "eager" : "lazy"}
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
