// This entry is loaded by Vite's build-time renderer only. The complete reading
// experience, including navigation and tabular data, is in the response HTML.
import { renderToStaticMarkup } from "react-dom/server";
import { articles, authors, pages, privateContact } from "../../../content/manifest.js";
import { Masthead } from "./Masthead";
import { SiteFooter } from "./SiteFooter";

type Link = { href: string; label: string };
type Comparison = { caption: string; headers: string[]; rows: string[][] };
type Section = { heading: string; paragraphs: string[]; table?: Comparison; links?: Link[] };
type Entry = {
  path: string;
  type: string;
  title: string;
  description: string;
  authorId: keyof typeof authors;
  published: string;
  updated: string;
  snapshot?: string;
  modelVersion?: string;
  sections?: Section[];
  sources: Link[];
  related: Link[];
  next?: string;
};

const formatDate = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });
function DateLabel({ date }: { date: string }) {
  return <time dateTime={date}>{formatDate.format(new Date(date))}</time>;
}

function Links({ items }: { items: Link[] }) {
  return (
    <ul>
      {items.map(({ href, label }) => <li key={href}><a href={href}>{label}</a></li>)}
    </ul>
  );
}

function DataTable({ data }: { data: Comparison }) {
  return (
    <table>
      <caption>{data.caption}</caption>
      <thead><tr>{data.headers.map(name => <th scope="col" key={name}>{name}</th>)}</tr></thead>
      <tbody>
        {data.rows.map(([name, ...values]) => (
          <tr key={name}>
            <th scope="row">{name}</th>
            {values.map((value, index) => <td key={data.headers[index + 1]}>{value}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const categories = [
  ["Guide", "guides", "Guides"],
  ["Worked trade", "trades", "Worked trades"],
  ["Market note", "market", "Market notes"],
  ["Player study", "players", "Player studies"],
].filter(([type]) => articles.some(story => story.type === type));

function AnalysisIndex() {
  return (
    <>
      <nav className="jump" aria-label="Browse analysis">
        {categories.map(([, id, label]) => <a key={id} href={"#" + id}>{label}</a>)}
      </nav>
      {categories.map(([type, id, label]) => (
        <section className="collection" id={id} key={id}>
          <h2>{label}</h2>
          <div>
            {articles.filter(story => story.type === type).map(story => (
              <article key={story.path}>
                <h3><a href={story.path}>{story.title}</a></h3>
                <p>{story.description}</p>
                <DateLabel date={story.published} />
              </article>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}

function Body({ entry, story }: { entry: Entry; story: boolean }) {
  const next = articles.find(item => item.slug === entry.next);
  return (
    <>
      {entry.sections?.map(({ heading, paragraphs, table, links }) => (
        <section key={heading}>
          <h2>{heading}</h2>
          {paragraphs.map(text => <p key={text}>{text}</p>)}
          {table && <DataTable data={table} />}
          {links && <Links items={links} />}
        </section>
      ))}
      {entry.type === "AboutPage" && authors.niko.status === "published" && (
        <section><h2>{authors.niko.name}</h2><p>{authors.niko.bio}</p></section>
      )}
      {entry.type === "ContactPage" && privateContact.status === "published" && (
        <p>Email <a href={"mailto:" + privateContact.email}>{privateContact.email}</a> for private support.</p>
      )}
      <section className="references" id="links">
        {entry.related.length > 0 && <>
          <h2>{story ? "Check today’s prices" : "More from Dynasty Ticker"}</h2>
          {story && <p>Live tools use the latest available data. The figures above stay fixed.</p>}
          <Links items={entry.related} />
        </>}
        {entry.sources.length > 0 && <>
          <h2>Sources</h2>
          <Links items={entry.sources} />
        </>}
      </section>
      {story && (
        <nav className="jump" aria-label="Research tools">
          <a href="/players">Rankings</a>
          <a href="/trade">Trade calculator</a>
          <a href="/tape">Trade Tape</a>
          <a href="/methodology">Methodology</a>
        </nav>
      )}
      {next && <aside>Read next <a href={next.path}>{next.title}</a></aside>}
    </>
  );
}

function Publication({ entry }: { entry: Entry }) {
  const author = authors[entry.authorId];
  const index = entry.type === "CollectionPage";
  const story = entry.path.startsWith("/analysis/");
  const Wrapper = story ? "article" : "div";
  return (
    <>
      <Masthead analysis={story || index} />
      <main className={index ? "archive" : "reading"} id="reading" tabIndex={-1}>
        <Wrapper>
          <header>
            {story && <p className="kicker"><a href="/analysis">Analysis</a> / {entry.type}</p>}
            <h1>{entry.title}</h1>
            <p className="dek">{entry.description}</p>
            <p className="credit">
              <span>By {entry.path === author.path ? author.name : <a href={author.path} rel="author">{author.name}</a>}</span>
              <DateLabel date={entry.published} />
              {entry.updated !== entry.published && <span>Updated <DateLabel date={entry.updated} /></span>}
            </p>
            {entry.snapshot && (
              <div className="snapshot">
                <strong>Snapshot · <DateLabel date={entry.snapshot} /></strong>
                <span>12-team Superflex PPR · {entry.modelVersion}</span>
                <a href="#links">Live comparisons ↓</a>
              </div>
            )}
          </header>
          {index ? <AnalysisIndex /> : <Body entry={entry} story={story} />}
        </Wrapper>
      </main>
      <SiteFooter />
    </>
  );
}

export function editorialPages(origin: string) {
  return [...pages, ...articles].map((entry: Entry) => {
    const { path, title, description, type, authorId, published, updated } = entry;
    const author = authors[authorId];
    const story = path.startsWith("/analysis/");
    const url = origin + path;
    const schema = {
      "@context": "https://schema.org",
      "@type": story ? "Article" : type,
      url,
      headline: title,
      description,
      datePublished: published,
      dateModified: updated,
      author: { "@type": author.type, name: author.name, url: origin + author.path },
      publisher: { "@type": "Organization", name: "Dynasty Ticker", url: origin },
      ...(story && { mainEntityOfPage: url, articleSection: type, citation: entry.sources.map(link => link.href) }),
      ...(type === "CollectionPage" && { hasPart: articles.map(item => ({ "@type": "Article", url: origin + item.path, headline: item.title })) }),
    };
    return { path, title: title + " | Dynasty Ticker", description, schema, html: renderToStaticMarkup(<Publication entry={entry} />) };
  });
}
