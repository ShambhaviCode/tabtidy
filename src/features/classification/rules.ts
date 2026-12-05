import type { CategoryId } from '@/types';

/**
 * Built-in knowledge for the deterministic classifier. These are starting
 * points, not an exhaustive directory: the engine also reads URL shape and
 * page titles, and user rules always win.
 *
 * `soft` domains host many kinds of content (YouTube has lectures as well as
 * music videos), so their hostname vote is weaker and a strong title signal can
 * outvote it.
 */
export interface DomainRule {
  domain: string; // exact registrable or subdomain; "amazon.*" matches any TLD
  category: CategoryId;
  soft?: boolean;
}

const D = (category: CategoryId, domains: string[], soft = false): DomainRule[] =>
  domains.map((domain) => ({ domain, category, soft }));

export const DOMAIN_RULES: DomainRule[] = [
  ...D('development', [
    'github.com', 'gist.github.com', 'gitlab.com', 'bitbucket.org', 'stackoverflow.com', 'stackexchange.com', 'serverfault.com',
    'superuser.com', 'developer.mozilla.org', 'npmjs.com', 'pypi.org', 'crates.io', 'pkg.go.dev', 'rubygems.org', 'packagist.org',
    'hub.docker.com', 'docs.docker.com', 'kubernetes.io', 'vercel.com', 'netlify.com', 'render.com', 'fly.io', 'railway.app',
    'heroku.com', 'console.aws.amazon.com', 'console.cloud.google.com', 'portal.azure.com', 'cloudflare.com', 'dash.cloudflare.com',
    'codepen.io', 'codesandbox.io', 'stackblitz.com', 'replit.com', 'jsfiddle.net', 'leetcode.com', 'hackerrank.com', 'codeforces.com',
    'devdocs.io', 'caniuse.com', 'regex101.com', 'typescriptlang.org', 'react.dev', 'nodejs.org', 'python.org', 'docs.python.org',
    'rust-lang.org', 'doc.rust-lang.org', 'go.dev', 'vitejs.dev', 'vite.dev', 'tailwindcss.com', 'nextjs.org', 'svelte.dev', 'vuejs.org',
    'angular.dev', 'developer.chrome.com', 'web.dev', 'sentry.io', 'datadoghq.com', 'grafana.com', 'postman.com', 'supabase.com',
    'firebase.google.com', 'jira.atlassian.com', 'circleci.com', 'travis-ci.com', 'readthedocs.io', 'readthedocs.org', 'jsdelivr.com',
    'unpkg.com', 'bundlephobia.com', 'huggingface.co', 'kaggle.com', 'colab.research.google.com', 'localhost', '127.0.0.1',
    'chatgpt.com', 'claude.ai', 'platform.openai.com', 'console.anthropic.com', 'docs.anthropic.com', 'docs.claude.com',
  ]),
  ...D('design', [
    'figma.com', 'dribbble.com', 'behance.net', 'canva.com', 'framer.com', 'sketch.com', 'coolors.co', 'fonts.google.com',
    'fontshare.com', 'unsplash.com', 'pexels.com', 'lucide.dev', 'fontawesome.com', 'mobbin.com', 'awwwards.com', 'spline.design',
    'adobe.com', 'color.adobe.com', 'pinterest.com', 'miro.com', 'excalidraw.com', 'tldraw.com', 'webflow.com',
  ]),
  ...D('work', [
    'docs.google.com', 'sheets.google.com', 'slides.google.com', 'drive.google.com', 'mail.google.com', 'calendar.google.com',
    'meet.google.com', 'outlook.office.com', 'outlook.live.com', 'office.com', 'teams.microsoft.com', 'onedrive.live.com',
    'sharepoint.com', 'slack.com', 'app.slack.com', 'notion.so', 'notion.site', 'linear.app', 'atlassian.net', 'trello.com',
    'asana.com', 'monday.com', 'clickup.com', 'basecamp.com', 'airtable.com', 'zoom.us', 'calendly.com', 'dropbox.com',
    'box.com', 'hubspot.com', 'salesforce.com', 'zendesk.com', 'intercom.com', 'loom.com', 'docusign.com', 'coda.io',
    'quip.com', 'workday.com', 'greenhouse.io', 'lever.co', 'todoist.com', 'evernote.com', 'obsidian.md',
  ]),
  ...D('research', [
    'scholar.google.com', 'arxiv.org', 'semanticscholar.org', 'pubmed.ncbi.nlm.nih.gov', 'ncbi.nlm.nih.gov', 'researchgate.net',
    'jstor.org', 'sciencedirect.com', 'springer.com', 'link.springer.com', 'nature.com', 'science.org', 'ieeexplore.ieee.org',
    'acm.org', 'dl.acm.org', 'ssrn.com', 'doi.org', 'biorxiv.org', 'medrxiv.org', 'openreview.net', 'paperswithcode.com',
    'wolframalpha.com', 'statista.com', 'ourworldindata.org', 'perplexity.ai', 'zotero.org', 'connectedpapers.com',
  ]),
  ...D('research', ['wikipedia.org', 'google.com', 'bing.com', 'duckduckgo.com', 'kagi.com'], true),
  ...D('learning', [
    'coursera.org', 'udemy.com', 'edx.org', 'khanacademy.org', 'skillshare.com', 'pluralsight.com', 'frontendmasters.com',
    'egghead.io', 'freecodecamp.org', 'codecademy.com', 'brilliant.org', 'duolingo.com', 'nptel.ac.in', 'swayam.gov.in',
    'classroom.google.com', 'canvas.instructure.com', 'instructure.com', 'blackboard.com', 'moodle.org', 'quizlet.com',
    'chegg.com', 'w3schools.com', 'geeksforgeeks.org', 'javatpoint.com', 'tutorialspoint.com', 'ocw.mit.edu', 'byjus.com',
    'unacademy.com', 'physicswallah.live', 'masterclass.com', 'datacamp.com', 'scrimba.com',
  ]),
  ...D('reading', [
    'medium.com', 'substack.com', 'dev.to', 'hashnode.com', 'hashnode.dev', 'smashingmagazine.com', 'css-tricks.com',
    'alistapart.com', 'longreads.com', 'aeon.co', 'theatlantic.com', 'newyorker.com', 'wired.com', 'pocket.com', 'getpocket.com',
    'instapaper.com', 'goodreads.com', 'kindle.amazon.com', 'read.amazon.com', 'paulgraham.com', 'lesswrong.com', 'quora.com',
    'every.to', 'stratechery.com', 'blog.google', 'ghost.io', 'wordpress.com', 'blogspot.com', 'tumblr.com',
  ]),
  ...D('news', [
    'news.ycombinator.com', 'nytimes.com', 'theguardian.com', 'bbc.com', 'bbc.co.uk', 'cnn.com', 'reuters.com', 'apnews.com',
    'bloomberg.com', 'ft.com', 'wsj.com', 'economist.com', 'washingtonpost.com', 'theverge.com', 'techcrunch.com', 'arstechnica.com',
    'engadget.com', 'thehindu.com', 'indianexpress.com', 'hindustantimes.com', 'timesofindia.indiatimes.com', 'ndtv.com',
    'livemint.com', 'economictimes.indiatimes.com', 'moneycontrol.com', 'scroll.in', 'thewire.in', 'theprint.in', 'aljazeera.com',
    'npr.org', 'axios.com', 'politico.com', 'news.google.com', 'lobste.rs', 'producthunt.com',
  ]),
  ...D('shopping', [
    'amazon.*', 'flipkart.com', 'myntra.com', 'ajio.com', 'meesho.com', 'nykaa.com', 'tatacliq.com', 'croma.com', 'reliancedigital.in',
    'snapdeal.com', 'bigbasket.com', 'blinkit.com', 'zeptonow.com', 'swiggy.com', 'zomato.com', 'ebay.com', 'etsy.com', 'walmart.com',
    'target.com', 'bestbuy.com', 'aliexpress.com', 'temu.com', 'shein.com', 'ikea.com', 'apple.com', 'store.google.com',
    'shopify.com', 'costco.com', 'newegg.com', 'wayfair.com', 'zara.com', 'hm.com', 'uniqlo.com', 'nike.com', 'adidas.com',
    'decathlon.in', 'decathlon.com', 'lenskart.com', 'pepperfry.com', 'urbanladder.com', 'firstcry.com', 'pricehistory.app',
    'camelcamelcamel.com', 'smartprix.com', '91mobiles.com',
  ]),
  ...D('entertainment', [
    'netflix.com', 'primevideo.com', 'hotstar.com', 'jiocinema.com', 'jiohotstar.com', 'sonyliv.com', 'zee5.com', 'disneyplus.com',
    'hulu.com', 'max.com', 'twitch.tv', 'spotify.com', 'open.spotify.com', 'music.youtube.com', 'soundcloud.com', 'music.apple.com',
    'gaana.com', 'jiosaavn.com', 'wynk.in', 'imdb.com', 'letterboxd.com', 'rottentomatoes.com', 'crunchyroll.com', 'steampowered.com',
    'store.steampowered.com', 'epicgames.com', 'chess.com', 'lichess.org', 'bookmyshow.com', '9gag.com', 'vimeo.com',
  ]),
  ...D('entertainment', ['youtube.com'], true),
  ...D('social', [
    'twitter.com', 'x.com', 'instagram.com', 'facebook.com', 'threads.net', 'bsky.app', 'mastodon.social', 'tiktok.com',
    'snapchat.com', 'web.whatsapp.com', 'web.telegram.org', 'discord.com', 'messenger.com', 'tumblr.com',
  ]),
  ...D('social', ['reddit.com', 'linkedin.com'], true),
  ...D('personal', [
    'hdfcbank.com', 'icicibank.com', 'onlinesbi.sbi', 'sbi.co.in', 'axisbank.com', 'kotak.com', 'paytm.com', 'phonepe.com',
    'paypal.com', 'chase.com', 'bankofamerica.com', 'wellsfargo.com', 'americanexpress.com', 'wise.com', 'revolut.com',
    'zerodha.com', 'kite.zerodha.com', 'groww.in', 'upstox.com', 'coinbase.com', 'mint.intuit.com', 'cred.club', 'policybazaar.com',
    'incometax.gov.in', 'irctc.co.in', 'makemytrip.com', 'goibibo.com', 'cleartrip.com', 'ixigo.com', 'booking.com', 'airbnb.com',
    'expedia.com', 'tripadvisor.com', 'skyscanner.net', 'skyscanner.co.in', 'kayak.com', 'uber.com', 'olacabs.com', 'maps.google.com',
    'photos.google.com', 'practo.com', '1mg.com', 'pharmeasy.in', 'apollo247.com', 'healthifyme.com', 'myfitnesspal.com', 'strava.com',
    'allrecipes.com', 'seriouseats.com', 'nytcooking.com', 'icloud.com', 'airtel.in', 'jio.com',
  ]),
];

/** URL-shape signals. Checked against `host + pathname` (lowercased). */
export interface PatternRule {
  pattern: RegExp;
  category: CategoryId;
  weight: number;
  detail: string;
}

export const URL_PATTERNS: PatternRule[] = [
  { pattern: /\/(pull|pulls|issues|commit|commits|compare|blob|tree|merge_requests|actions)\//, category: 'development', weight: 0.6, detail: 'looks like a code repository page' },
  { pattern: /^(docs|developer|developers|dev|api|devdocs)\./, category: 'development', weight: 0.45, detail: 'is a developer documentation site' },
  { pattern: /\/(api|sdk|reference|api-reference|changelog)(\/|$)/, category: 'development', weight: 0.35, detail: 'has an API or reference path' },
  { pattern: /^(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?\//, category: 'development', weight: 0.8, detail: 'is a local development server' },
  { pattern: /\.(local|test|internal)(:\d+)?\//, category: 'development', weight: 0.5, detail: 'is a local or internal host' },
  { pattern: /\/(cart|checkout|basket|bag|wishlist)(\/|$|\?)/, category: 'shopping', weight: 0.7, detail: 'is a cart or checkout page' },
  { pattern: /\/(dp|gp\/product|product|products|item|itm|p)\/[\w-]+/, category: 'shopping', weight: 0.4, detail: 'looks like a product page' },
  { pattern: /\/(course|courses|lesson|lessons|lecture|lectures|learn|tutorial|tutorials|classroom)(\/|$)/, category: 'learning', weight: 0.45, detail: 'looks like course material' },
  { pattern: /\/(abs|pdf|paper|papers|article|doi)\/[\w.\-/]+/, category: 'research', weight: 0.25, detail: 'looks like a paper or reference' },
  { pattern: /\.(edu|ac\.[a-z]{2})(:\d+)?\//, category: 'learning', weight: 0.35, detail: 'is an academic site' },
  { pattern: /^(blog|blogs|engineering|eng)\.|\/(blog|blogs|posts?|essays?|newsletter)\//, category: 'reading', weight: 0.4, detail: 'looks like a blog post' },
  { pattern: /^news\.|\/(news|world|politics|business|opinion)\//, category: 'news', weight: 0.35, detail: 'looks like a news section' },
  { pattern: /\/(watch|shorts|reel|reels|video|videos)(\/|\?|$)/, category: 'entertainment', weight: 0.1, detail: 'is a video page' },
  { pattern: /^(app|dashboard|console|admin|portal)\.|\/(dashboard|admin|workspace)(\/|$)/, category: 'work', weight: 0.3, detail: 'looks like an app dashboard' },
  { pattern: /\/search(\/|\?|$)|[?&](q|query|search)=/, category: 'research', weight: 0.25, detail: 'is a search results page' },
  { pattern: /\/(flights?|hotels?|trains?|bookings?|trips?|itinerary)(\/|$)/, category: 'personal', weight: 0.4, detail: 'looks like travel booking' },
  { pattern: /\/(recipe|recipes)(\/|$)/, category: 'personal', weight: 0.4, detail: 'is a recipe' },
];

/** Title keyword families. Each family can contribute once per tab. */
export interface TitleRule {
  words: string[];
  category: CategoryId;
  weight: number;
}

export const TITLE_RULES: TitleRule[] = [
  { category: 'development', weight: 0.35, words: ['documentation', 'api reference', 'pull request', 'merge request', 'stack trace', 'typeerror', 'npm', 'github', 'repository', 'changelog', 'release notes', 'sdk', 'cli', 'typescript', 'javascript', 'python', 'rust', 'golang', 'react', 'docker', 'kubernetes', 'localhost', 'debug', 'error:', 'exception'] },
  { category: 'learning', weight: 0.4, words: ['tutorial', 'course', 'lecture', 'lesson', 'for beginners', 'crash course', 'full course', 'how to', 'learn ', 'explained', 'syllabus', 'assignment', 'homework', 'exam', 'quiz', 'class notes', 'module '] },
  { category: 'research', weight: 0.35, words: ['paper', 'journal', 'abstract', 'study', 'survey of', 'proceedings', 'arxiv', 'dataset', 'thesis', 'citation', 'literature review', 'et al'] },
  { category: 'shopping', weight: 0.4, words: ['buy ', 'price', 'deal', 'deals', 'sale', 'offer', 'add to cart', 'shopping cart', 'checkout', 'free delivery', 'order', 'coupon', '₹'] },
  { category: 'reading', weight: 0.25, words: ['blog', 'essay', 'newsletter', 'read', 'opinion', 'long read', 'guide to'] },
  { category: 'news', weight: 0.3, words: ['breaking', 'live updates', 'news', 'headlines', 'election', 'reported'] },
  { category: 'entertainment', weight: 0.3, words: ['official trailer', 'trailer', 'music video', 'official video', 'episode', 'season', 'full movie', 'lyrics', 'playlist', 'live stream', 'gameplay', 'watch'] },
  { category: 'work', weight: 0.35, words: ['inbox', 'meeting', 'agenda', 'roadmap', 'sprint', 'standup', 'okr', 'spec', 'proposal', 'invoice', 'quarterly', 'q1', 'q2', 'q3', 'q4', 'calendar', 'untitled document', 'spreadsheet'] },
  { category: 'design', weight: 0.35, words: ['figma', 'mockup', 'wireframe', 'prototype', 'design system', 'typography', 'color palette', 'ui kit', 'moodboard', 'inspiration'] },
  { category: 'personal', weight: 0.35, words: ['bank', 'statement', 'flight', 'hotel', 'booking', 'itinerary', 'recipe', 'appointment', 'prescription', 'insurance', 'rent', 'bill payment'] },
];
