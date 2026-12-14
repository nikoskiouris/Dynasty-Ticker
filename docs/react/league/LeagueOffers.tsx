import { useState } from "react";
import { LeagueSelect } from "./LeagueSelect";
import { copyTextToClipboard, formatNumber } from "../../modules/html.js";
import { tradeHref } from "../../modules/history-route.js";
import { ordinal } from "../../modules/standings.js";
import { displayMore, TIER_BANDS } from "../../modules/verdict-copy.js";
import "./LeagueOffers.css";

interface Asset {
  id: string;
  priceId: string;
  name: string;
  position: string;
  value: number;
}
type Rank = { rank: number; position: string };
type Move = { weakest?: Rank; strength?: Rank; shop?: Asset | null };
type Search = (id: string, position: string, reveal?: boolean) => void;
const positions = ["QB", "RB", "WR", "TE"];

interface Offer {
  buying: boolean;
  send: Asset[];
  receive: Asset[];
  partner: string;
  more: number;
  youGetMore: boolean;
  give: number;
  get: number;
  need: Rank;
  adjustment?: { amount: number; side: string };
}

function Package({ label, items, listed, bonus }: { label: string; items: Asset[]; listed: number; bonus?: number }) {
  return (
    <div className="league-offer-package">
      <dt>{label}</dt>
      <dd>
        <ul>
          {items.map((asset) => (
            <li key={asset.id}>
              {asset.name} {items.length > 1 && <small>· {formatNumber(asset.value)}</small>}
            </li>
          ))}
        </ul>
        <span className="league-offer-total">
          <strong>{formatNumber(listed)}</strong>
          {bonus && <> + {formatNumber(bonus)} best-player bonus</>}
        </span>
      </dd>
    </div>
  );
}

const names = (items: Asset[]) => items.map((a) => a.name).join(" + ");
const ids = (items: Asset[]) => items.map((a) => a.priceId);

function OfferCard({ offer, totalTeams }: { offer: Offer; totalTeams: number }) {
  const [copied, setCopied] = useState<boolean | null>(null);
  const { send, receive, partner, more, adjustment, need } = offer;
  const even = more <= TIER_BANDS.even;
  const supplied = (offer.buying ? send : receive).map((a) => a.position).filter(Boolean).join(" and ");
  const text = `I send ${names(send)} and get ${names(receive)}. Would that work for you?`;
  return (
    <article className="league-offer-card">
      <h3>{partner}</h3>
      <p className="league-offer-gap" data-even={even}>
        {even ? "Even · within 5%" : `${offer.youGetMore ? "You" : "They"} get ${displayMore(more)}% more`}
      </p>
      <dl className="league-offer-packages">
        <Package label="You send" items={send} listed={offer.give} bonus={adjustment?.side === "left" ? adjustment.amount : undefined} />
        <Package label="You get" items={receive} listed={offer.get} bonus={adjustment?.side === "right" ? adjustment.amount : undefined} />
      </dl>
      <p>
        {offer.buying ? "Your" : "Their"} {need.position}s rank {ordinal(need.rank)} of {totalTeams} by starter value.{" "}
        {offer.buying ? "They" : "You"} {supplied ? `gain ${supplied} starter value.` : "add draft picks."}
      </p>
      <div className="league-offer-actions">
        <a href={tradeHref(ids(send), ids(receive))}>Open in calculator<span className="sr-only"> with {partner}</span></a>
        <button type="button" className="ghost-btn" onClick={async () => setCopied(await copyTextToClipboard(text))}>
          Copy offer
        </button>
      </div>
      {copied !== null && <p role="status">{copied ? "Offer copied." : `Copy this offer manually. ${text}`}</p>}
    </article>
  );
}

function NoOffers({ selected, players }: { selected: Asset; players: Asset[] }) {
  const [second, setSecond] = useState("");
  return (
    <div>
      <p>No team needs {selected.name} at a fair price right now.</p>
      <details onToggle={(event) => { if (!event.currentTarget.open) setSecond(""); }}>
        <summary>Try a 2-for-1</summary>
        {players.length > 1 ? (
          <label>
            Pair {selected.name} with{" "}
            <select value={second} onChange={(event) => setSecond(event.target.value)}>
              <option value="">Choose a second player</option>
              {players.filter((a) => a.id !== selected.id).map((a) => (
                <option key={a.id} value={a.priceId}>{a.name} · {formatNumber(a.value)}</option>
              ))}
            </select>
          </label>
        ) : <p>Add a pick alongside {selected.name} in the calculator.</p>}
      </details>
      <div className="league-offer-actions">
        <a href={tradeHref([selected.priceId, second])}>Open in calculator</a>
        <button type="button" className="ghost-btn" onClick={() => document.getElementById("league-offer-player")?.focus()}>
          Pick another player
        </button>
      </div>
    </div>
  );
}

function NextMove({ move, total, onSelect }: { move: Move; total: number; onSelect: Search }) {
  const { weakest, strength, shop } = move;
  return (
    <section className="team-move-card">
      <p className="eyebrow">Your next move</p>
      <h2>
        {weakest ? `Your ${weakest.position}s rank ${ordinal(weakest.rank)} of ${total}.` : "Your lineup has no big holes."}
      </h2>
      <p className="muted">
        {weakest
          ? strength
            ? `Your ${strength.position}s rank ${ordinal(strength.rank)}. Trade from that depth to improve your weakest starter group.`
            : `Look for a ${weakest.position} who could raise your starter value.`
          : shop ? "Shop your oldest starter?" : "See what other managers could offer for your players."}
      </p>
      <div className="league-offer-actions">
        {weakest && <button type="button" onClick={() => onSelect("", weakest.position, true)}>Find a {weakest.position}</button>}
        {shop && (
          <button type="button" className={weakest ? "ghost-btn" : undefined} onClick={() => onSelect(shop.id, "", true)}>
            Shop {shop.name}
          </button>
        )}
        {!weakest && !shop && <button type="button" onClick={() => onSelect("", "", true)}>Find offers</button>}
      </div>
    </section>
  );
}

export function LeagueOffers({
  players, selected, position, offers, totalTeams, status, chooseTeam, onSelect, moveOnly, move, ranking,
}: {
  players: Asset[];
  selected?: Asset;
  position: string;
  offers: Offer[];
  totalTeams: number;
  status: string;
  chooseTeam?: () => void;
  onSelect: Search;
  moveOnly: boolean;
  move: Move | null;
  ranking: boolean;
}) {
  const card = ranking ? (
    <p className="team-move-card" role="status">
      <span className="name-skeleton" aria-hidden="true" /> Ranking your roster…
    </p>
  ) : move && <NextMove move={move} total={totalTeams} onSelect={onSelect} />;
  if (moveOnly || ranking) return card;
  return (
    <>
      {card}
      <section className="league-offers" aria-labelledby="league-offers-heading">
        <h2 id="league-offers-heading" tabIndex={-1}>Trade offers</h2>
        {status ? (
          <>
            <p role="status">{status}</p>
            {chooseTeam && <button type="button" onClick={chooseTeam}>Choose my team</button>}
          </>
        ) : (
          <>
            <div className="league-offer-mode" role="group" aria-label="Find offers">
              <button type="button" aria-pressed={!position} onClick={() => onSelect(selected?.id ?? "", "")}>
                Sell a player
              </button>
              <button type="button" aria-pressed={!!position} onClick={() => onSelect("", position || move?.weakest?.position || "QB")}>
                I need a…
              </button>
              {position ? (
                <LeagueSelect aria-label="Position needed" selectedValue={position} onChange={(e) => onSelect("", e.target.value)}>
                  {positions.map((pos) => <option key={pos}>{pos}</option>)}
                </LeagueSelect>
              ) : (
                <LeagueSelect
                  id="league-offer-player"
                  aria-label="Player to sell"
                  selectedValue={selected?.id ?? ""}
                  onChange={(e) => onSelect(e.target.value, "")}
                >
                  <option value="">Choose a player</option>
                  {positions.map((pos) => {
                    const group = players.filter((a) => a.position === pos);
                    return group.length > 0 && (
                      <optgroup key={pos} label={pos}>
                        {group.map((a) => (
                          <option key={a.id} value={a.id}>{a.name} · {formatNumber(a.value)}</option>
                        ))}
                      </optgroup>
                    );
                  })}
                </LeagueSelect>
              )}
            </div>
            {(selected || position) && (
              <div className="league-offer-list">
                {offers.length === 0 && (selected
                  ? <NoOffers key={selected.id} selected={selected} players={players} />
                  : <p role="status">No team has a spare {position} for a fair price. Try your bench and picks in the <a href="/trade">calculator</a>.</p>)}
                {offers.length > 0 && <span className="sr-only" role="status">{offers.length} possible offers for {selected?.name || position}</span>}
                {offers.map((offer) => (
                  <OfferCard key={offer.partner + [...offer.send, ...offer.receive].map(a => a.id).join(",")} offer={offer} totalTeams={totalTeams} />
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </>
  );
}
