import { guides } from "./guides.js";
import { notes } from "./notes.js";
import { profiles } from "./profiles.js";
import { trades } from "./trades.js";

// The publication record is versioned with the writing. Never derive publication
// dates, historical prices or author approval from build time or the daily feed.
export const authors = {
  publisher: { status: "published", type: "Organization", name: "Dynasty Ticker", path: "/about" },
  niko: {
    status: "published",
    name: "Niko Skiouris",
    role: "Creator of Dynasty Ticker",
    bio: "Niko Skiouris created Dynasty Ticker to help dynasty fantasy football managers make more informed trade and roster decisions. His approach combines historical NFL production, player projections and completed fantasy trades to help managers understand player value and evaluate offers.",
    type: "Person",
    path: "/about",
  },
};

export const privateContact = {
  status: "published",
  email: "nikoskiouris@gmail.com",
};

const issueTracker = "https://github.com/nikoskiouris/Dynasty-Ticker/issues";
const sitePages = [
  {
    slug: "analysis",
    type: "CollectionPage",
    title: "Dynasty football analysis",
    description: "What would change your mind about a trade? Work through real offers, compare player timelines and check the assumptions behind a pick price.",
    sources: [],
    related: [],
  },
  {
    slug: "about",
    type: "AboutPage",
    title: "About Dynasty Ticker",
    description: "Dynasty Ticker is an independent fantasy football site for managers deciding what a player is worth and whether a trade fits their lineup.",
    sections: [
      {
        heading: "What we measure",
        paragraphs: [
          "The rankings and calculator share one estimate of what a player can add above a replacement starter. We use a 12-team Superflex league with one point per reception. If your rules put more quarterbacks or tight ends into starting lineups, check how scarce those positions are in your league before using our prices.",
          "We build the board from football production, projections and historical outcomes. Trade Tape answers a different question. It shows what changed hands in completed Sleeper trades. A return on Tape can disagree with the model, and either side of that deal might have made sense for a particular roster.",
        ],
      },
      {
        heading: "How to check our work",
        paragraphs: [
          "The board refreshes daily. Each analysis keeps the date of its original data and links to the evidence behind the calculation. A link into the calculator uses current prices, so you can see whether the same offer still works after the board moves.",
          "If you spot a mistake, use the Contact page to send us the page link, the date on the board and the calculation in question. Corrections belong on the original page with a revised date. A change in today’s board alone leaves a dated example intact.",
        ],
      },
    ],
    sources: [
      { label: "Valuation research and release history", href: "/methodology" },
      { label: "Public code and data", href: "https://github.com/nikoskiouris/Dynasty-Ticker" },
    ],
    related: [{ label: "Read the analysis", href: "/analysis" }, { label: "Contact us", href: "/contact" }],
  },
  {
    slug: "contact",
    type: "ContactPage",
    title: "Contact Dynasty Ticker",
    description: "Get help with a trade calculation, suggest a correction, report a broken feature or make a privacy request.",
    sections: [
      {
        heading: "Support and privacy requests",
        paragraphs: [
          "For help with a calculation or a request to access, correct or delete your data, tell us which page you used and what you need. Please leave out passwords and private league links.",
        ],
        links: [
          ...(privateContact.status === "published" ? [{ label: privateContact.email, href: "mailto:" + privateContact.email }] : []),
          { label: "Read the privacy policy", href: "/privacy" },
        ],
      },
      {
        heading: "Report a problem",
        paragraphs: [
          "You can also use GitHub for public reports. Keep usernames, league IDs, screenshots with personal details and private links out of public issues.",
          "For a pricing issue, include the player or pick and the date on the board. For an article correction, give the headline and the passage in question. A link to a public source or the steps you used to check the math will help us reproduce it.",
        ],
        links: [
          { label: "Search public issues", href: issueTracker },
          { label: "Open a public issue on GitHub", href: issueTracker + "/new" },
        ],
      },
    ],
    sources: [],
    related: [{ label: "About Dynasty Ticker", href: "/about" }],
  },
];

// Explicit opt-in. New writing stays out of HTML, links and the sitemap until
// it has a publication record. Dates here belong to the article, not the board.
const firstEdition = { status: "published", authorId: "niko", published: "2026-12-16", updated: "2026-12-16" };
const publication = {
  "pricing-a-2027-first": { ...firstEdition, next: "2027-first-trade-tape" },
  "2027-first-trade-tape": { ...firstEdition, next: "reading-trade-tape" },
  "jahmyr-gibbs-for-walker-and-mccaffrey": { ...firstEdition, next: "jahmyr-gibbs" },
  "reading-trade-tape": { ...firstEdition, next: "carnell-tate" },
  "two-for-one-roster-space": { ...firstEdition, next: "puka-nacua-for-nabers-and-a-second" },
  "puka-nacua-for-nabers-and-a-second": { ...firstEdition, next: "two-for-one-roster-space" },
  "justin-jefferson-for-egbuka-and-a-first": { ...firstEdition, next: "pricing-a-2027-first" },
  "josh-jacobs-december-move": { ...firstEdition, next: "josh-jacobs" },
  "jahmyr-gibbs": { ...firstEdition, next: "jahmyr-gibbs-for-walker-and-mccaffrey" },
  "josh-jacobs": { ...firstEdition, next: "josh-jacobs-december-move" },
  "carnell-tate": { ...firstEdition, next: "reading-trade-tape" },
  "jeremiyah-love": { ...firstEdition, next: "pricing-a-2027-first" },
  "jeremiyah-love-for-a-2027-first": {
    status: "draft", authorId: "publisher", published: null, updated: "2026-12-16",
    review: "Needs editorial review. Two same-league receipts less than 44 minutes apart could describe a reversal.",
  },
};

export const manifest = {
  version: 1,
  pages: sitePages.map(page => ({
    ...firstEdition, authorId: "publisher", ...page, path: "/" + page.slug,
  })),
  articles: [...guides, ...notes, ...trades, ...profiles].map(story => ({
    ...story,
    path: "/analysis/" + story.slug,
    ...(publication[story.slug] ?? { status: "draft", review: "Needs editorial review" }),
  })),
};

function eligible(entry) {
  return entry.status === "published" && authors[entry.authorId]?.status === "published";
}

const order = Object.keys(publication);
export const articles = manifest.articles.filter(eligible).sort((a, b) =>
  b.published.localeCompare(a.published) || order.indexOf(a.slug) - order.indexOf(b.slug)
);
export const pages = manifest.pages.filter(eligible);
export const publishedPaths = [...pages, ...articles].map(entry => entry.path);

// The interactive rankings only need link text. Keep story bodies, editorial
// notes and all unpublished entries out of client bundles.
export const readingList = articles.map(({ title, path, playerId }) => ({ title, path, playerId }));

export function validatePublication() {
  if (authors.niko.status === "published" && (!authors.niko.name.trim() || !authors.niko.bio.trim())) {
    throw new Error("A personal byline needs an approved name and bio");
  }
  if (privateContact.status === "published" && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(privateContact.email)) {
    throw new Error("Contact needs a valid public support address");
  }
  const slugs = new Set(manifest.articles.map(story => story.slug));
  if (slugs.size !== manifest.articles.length || order.some(slug => !slugs.has(slug))) {
    throw new Error("Duplicate or missing analysis slug in publication record");
  }
  for (const story of articles) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(story.slug) || !story.title || !story.description ||
        !story.sections?.length || !story.sources?.length || !story.related?.length ||
        !story.published || !story.updated || story.updated < story.published ||
        (story.next && !slugs.has(story.next))) {
      throw new Error("Incomplete publication or invalid next article for " + story.slug);
    }
  }
}
