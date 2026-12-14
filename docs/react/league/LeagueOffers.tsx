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
interface Offer {
  send: Asset[];
  receive: Asset[];
  partner: string;
  more: number;
  youGetMore: boolean;
  give: number;
  get: number;
  need: { rank: number; position: string };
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
  const positions = receive.map((a) => a.position).filter(Boolean).join(" and ");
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
        Their {need.position}s rank {ordinal(need.rank)} of {totalTeams} by starter value.{" "}
        {positions ? `You gain ${positions} starter value.` : "You add draft picks."}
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

export function LeagueOffers({
  players, selected, offers, totalTeams, status, chooseTeam, onSelect,
}: {
  players: Asset[];
  selected?: Asset;
  offers: Offer[];
  totalTeams: number;
  status: string;
  chooseTeam?: () => void;
  onSelect: (id: string) => void;
}) {
  return (
    <section className="league-offers" aria-labelledby="league-offers-heading">
      <h2 id="league-offers-heading">Trade offers</h2>
      {status ? (
        <>
          <p role="status">{status}</p>
          {chooseTeam && <button type="button" onClick={chooseTeam}>Choose my team</button>}
        </>
      ) : (
        <>
          <label htmlFor="league-offer-player">Find offers for</label>
          <LeagueSelect id="league-offer-player" selectedValue={selected?.id ?? ""} onChange={(e) => onSelect(e.target.value)}>
            <option value="">Choose a player</option>
            {["QB", "RB", "WR", "TE"].map((position) => {
              const group = players.filter((a) => a.position === position);
              return group.length > 0 && (
                <optgroup key={position} label={position}>
                  {group.map((a) => (
                    <option key={a.id} value={a.id}>{a.name} · {formatNumber(a.value)}</option>
                  ))}
                </optgroup>
              );
            })}
          </LeagueSelect>
          {selected && (
            <div className="league-offer-list">
              {offers.length === 0 && <NoOffers key={selected.id} selected={selected} players={players} />}
              {offers.length > 0 && <span className="sr-only" role="status">{offers.length} possible offers for {selected.name}</span>}
              {offers.map((offer) => (
                <OfferCard key={offer.partner + [...offer.send, ...offer.receive].map(a => a.id).join(",")} offer={offer} totalTeams={totalTeams} />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
