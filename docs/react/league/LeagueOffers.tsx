import { LeagueSelect } from "./LeagueSelect";
import { formatNumber } from "../../modules/html.js";
import { tradeHref } from "../../modules/history-route.js";
import { ordinal } from "../../modules/standings.js";
import { displayMore, TIER_BANDS } from "../../modules/verdict-copy.js";

interface Asset {
  id: string;
  priceId: string;
  name: string;
  position: string;
}
interface Offer {
  items: Asset[];
  partner: string;
  more: number;
  sendTotal: number;
  receiveTotal: number;
  need: { rank: number };
  adjustment?: { amount: number; side: string };
}
function Package({ label, items, total }: { label: string; items: Asset[]; total: number }) {
  return (
    <div className="league-offer-package">
      <dt>{label}</dt>
      <dd>
        <ul>
          {items.map((asset) => (
            <li key={asset.id}>{asset.name}</li>
          ))}
        </ul>
        <span className="league-offer-total">
          Model total <strong>{formatNumber(total)}</strong>
        </span>
      </dd>
    </div>
  );
}
export function LeagueOffers({
  players,
  selected,
  offers,
  totalTeams,
  status,
}: {
  players: Asset[];
  selected?: Asset;
  offers: Offer[];
  totalTeams: number;
  status: string;
}) {
  return (
    <section className="league-offers" aria-labelledby="league-offers-heading">
      <h2 id="league-offers-heading">Trade offers</h2>
      {status ? (
        <p>{status}</p>
      ) : (
        <>
          <label htmlFor="league-offer-player">Find offers for</label>
          <LeagueSelect id="league-offer-player" selectedValue={selected?.id ?? ""}>
            <option value="">Choose a player</option>
            {players.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} · {a.position}
              </option>
            ))}
          </LeagueSelect>
          {selected && (
            <div className="league-offer-list" aria-live="polite">
              {offers.length === 0 && <p>No close offers from teams that could use this player.</p>}
              {offers.map((offer, i) => {
                const href = tradeHref(
                  [selected.priceId],
                  offer.items.map((a) => a.priceId),
                );
                const positions = offer.items
                  .map((a) => a.position)
                  .filter(Boolean)
                  .join(" and ");
                const gap =
                  offer.more <= TIER_BANDS.even
                    ? "Within 5% on DT"
                    : `${offer.receiveTotal > offer.sendTotal ? "You receive" : "They receive"} ${displayMore(offer.more)}% more value`;
                return (
                  <article className="league-offer-card" key={offer.partner + i}>
                    <h3>{offer.partner}</h3>
                    <p className="league-offer-gap">{gap}</p>
                    <dl className="league-offer-packages">
                      <Package label="You send" items={[selected]} total={offer.sendTotal} />
                      <Package label="You get" items={offer.items} total={offer.receiveTotal} />
                    </dl>
                    <div className="league-offer-actions">
                      <a href={href} target="_blank" rel="noopener noreferrer">
                        Edit offer <span aria-hidden="true">↗</span>
                        <span className="sr-only"> with {offer.partner} in a new tab</span>
                      </a>
                      <details>
                        <summary>Why this fits</summary>
                        <p>
                          Their {selected.position}s rank {ordinal(offer.need.rank)} of {totalTeams} by dynasty value.{" "}
                          {positions ? `You gain ${positions} starter value.` : "You add draft capital."}
                        </p>
                        {offer.adjustment && (
                          <p>
                            Roster-space credit adds {formatNumber(offer.adjustment.amount)} to what you{" "}
                            {offer.adjustment.side === "left" ? "send" : "get"}.
                          </p>
                        )}
                      </details>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}
