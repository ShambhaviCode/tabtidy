import type { FakeWindowSeed } from './fakeBrowser';

/**
 * A realistic browser for the demo: a final-year CS student juggling a
 * capstone project, coursework, a laptop purchase and a weekend trip.
 */
export function demoSeed(now = Date.now()): FakeWindowSeed[] {
  let t = now - 1000 * 60 * 60 * 6;
  const at = () => (t += 1000 * 60 * 7);
  const tab = (url: string, title: string, extra: Partial<{ pinned: boolean; active: boolean }> = {}) => ({ url, title, lastAccessed: at(), ...extra });
  return [
    {
      focused: true,
      tabs: [
        tab('https://mail.google.com/mail/u/0/#inbox', 'Inbox (12) - Gmail', { pinned: true }),
        tab('https://calendar.google.com/calendar/u/0/r/week', 'Google Calendar - Week of Dec 7', { pinned: true }),
        tab('https://github.com/ShambhaviCode/capstone/pull/42', 'Add offline sync queue by ShambhaviCode · Pull Request #42'),
        tab('https://www.amazon.in/dp/B0CX23V2ZK/ref=sr_1_3?keywords=laptop&qid=1733400000', 'ASUS Vivobook 15, Intel Core i5 13th Gen : Amazon.in: Computers'),
        tab('https://stackoverflow.com/questions/57612337/indexeddb-transaction-inactive', 'javascript - IndexedDB transaction is not active - Stack Overflow'),
        tab('https://www.youtube.com/watch?v=Ke90Tje7VS0', 'React Full Course for Beginners — Learn React in 2025 - YouTube'),
        tab('https://docs.google.com/document/d/1x9Fq/edit', 'Capstone Report — Draft 3 - Google Docs'),
        tab('https://arxiv.org/abs/2310.06825', '[2310.06825] Conflict-free Replicated Data Types: An Overview'),
        tab('https://www.flipkart.com/lenovo-ideapad-slim-3/p/itm6a7e1', 'Lenovo IdeaPad Slim 3 Intel Core i5 12th Gen - Flipkart'),
        tab('https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API', 'IndexedDB API - Web APIs | MDN'),
        tab('https://www.figma.com/design/k2Lp/capstone-ui', 'Capstone UI — Figma'),
        tab('https://www.amazon.in/dp/B0CX23V2ZK?th=1&psc=1', 'ASUS Vivobook 15, Intel Core i5 13th Gen : Amazon.in: Computers'),
        tab('https://scholar.google.com/scholar?q=offline+first+sync', 'offline first sync - Google Scholar'),
        tab('https://nptel.ac.in/courses/106105171', 'NPTEL :: Computer Science - Distributed Systems'),
        tab('https://www.youtube.com/watch?v=dQw4w9WgXcQ&si=8fhs7A', 'Rick Astley - Never Gonna Give You Up (Official Music Video) - YouTube'),
        tab('https://github.com/ShambhaviCode/capstone/issues/17', 'Sync conflicts when two devices edit · Issue #17'),
        tab('https://medium.com/@ink/designing-local-first-software-3f1a', 'Designing local-first software — Medium'),
        tab('https://www.makemytrip.com/hotels/goa-hotels.html', 'Hotels in Goa - Book Goa Hotels | MakeMyTrip'),
        tab('https://www.notion.so/Capstone-sprint-board-7d2', 'Capstone sprint board'),
        tab('https://news.ycombinator.com/item?id=42301', 'Local-first software: you own your data | Hacker News'),
        tab('https://react.dev/reference/react/useSyncExternalStore', 'useSyncExternalStore – React'),
        tab('https://www.smartprix.com/laptops/compare', 'Compare Laptops: ASUS Vivobook 15 vs Lenovo IdeaPad Slim 3 | Smartprix'),
        tab('https://open.spotify.com/playlist/37i9dQZF1DX8Uebhn9wzrS', 'Chill Lofi Study Beats | Spotify Playlist'),
        tab('https://www.coursera.org/learn/cloud-computing/lecture/Xk2', 'Lecture 4: Gossip Protocols | Coursera'),
        tab('https://stackoverflow.com/questions/57612337/indexeddb-transaction-inactive#answer-57612410', 'javascript - IndexedDB transaction is not active - Stack Overflow'),
        tab('https://www.irctc.co.in/nget/train-search', 'IRCTC Next Generation eTicketing System'),
        tab('https://www.instagram.com/p/C9x8/', 'Instagram'),
        tab('https://www.thehindu.com/news/national/article68953.ece', 'Monsoon session: key bills to watch - The Hindu'),
        tab('https://linear.app/capstone/issue/CAP-88', 'CAP-88 Ship onboarding flow'),
        tab('https://excalidraw.com/#room=ab12', 'Sync architecture sketch — Excalidraw'),
        tab('https://www.reddit.com/r/developersIndia/comments/1h4/', 'Which laptop for CS students under 70k? : r/developersIndia'),
        tab('https://chromewebstore.google.com/category/extensions', 'Chrome Web Store - Extensions'),
        tab('https://ourworldindata.org/internet', 'Internet - Our World in Data'),
        tab('https://www.geeksforgeeks.org/vector-clocks-in-distributed-systems/', 'Vector Clocks in Distributed Systems - GeeksforGeeks', { active: true }),
      ],
    },
    {
      tabs: [
        tab('https://www.netflix.com/browse', 'Home - Netflix'),
        tab('https://www.goibibo.com/flights/', 'Flight Booking: Book Cheap Flights | Goibibo'),
        tab('https://www.zomato.com/goa/restaurants', 'Best Restaurants in Goa - Zomato'),
        tab('https://www.youtube.com/watch?v=Ke90Tje7VS0&t=930s', 'React Full Course for Beginners — Learn React in 2025 - YouTube', { active: true }),
      ],
    },
  ];
}
