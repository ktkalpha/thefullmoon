'use strict';

const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Lazy-initialize OpenAI only when a valid API key is present
function getOpenAI() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  const OpenAI = require('openai').default;
  return new OpenAI({ apiKey });
}

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));

// Utility: HTML-escape user-controlled strings before inserting into HTML
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// Utility: random element from array
function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// Utility: formatted date (e.g. "April 2, 2026")
function formattedDate(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() - offsetDays);
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

async function generateArticle(query) {
  const reporters = [
    'Sarah Mitchell', 'James O\'Brien', 'Priya Kapoor', 'David Chen',
    'Emma Hartley', 'Marcus Williams', 'Laura González', 'Tom Fletcher',
  ];
  const reporter = pick(reporters);

  const hoursAgo = Math.floor(Math.random() * 8) + 1;
  const publishTime = hoursAgo === 1 ? '1 hour ago' : `${hoursAgo} hours ago`;

  const sections = [
    'World', 'U.S.', 'Politics', 'Business', 'Technology',
    'Science', 'Health', 'Sports', 'Arts', 'Opinion',
  ];
  const section = pick(sections);

  const prompt = `You are a professional journalist writing for a major news outlet similar to The New York Times or BBC News.

Write a compelling, realistic-looking news article about the topic: "${query}"

Requirements:
- Write as if this is a REAL breaking or developing news story published TODAY (${formattedDate()})
- The article must NOT mention AI, ChatGPT, or any AI technology unless the topic itself is about AI
- Do NOT include any disclaimers saying this is AI-generated or fictional
- Write exactly in the style of a professional news outlet: objective, authoritative, factual tone
- Include quotes from 2-3 named experts or officials (invent realistic-sounding names and titles)
- Structure: A strong lede (first paragraph), then inverted pyramid style body paragraphs
- Length: 5-7 paragraphs
- The article should feel completely authentic and credible

Return ONLY a JSON object with these exact fields (no markdown, no extra text):
{
  "headline": "compelling headline under 12 words",
  "subheadline": "explanatory subheadline under 20 words",
  "body": "full article HTML using <p> tags for paragraphs and <blockquote> tags for pull quotes"
}`;

  const openai = getOpenAI();
  if (!openai) throw new Error('No OPENAI_API_KEY set');

  const completion = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [{ role: 'user', content: prompt }],
    response_format: { type: 'json_object' },
    max_tokens: 1200,
    temperature: 0.8,
  });

  const data = JSON.parse(completion.choices[0].message.content);

  return {
    headline: data.headline,
    subheadline: data.subheadline,
    body: data.body,
    reporter,
    section,
    publishTime,
    date: formattedDate(),
  };
}

function fallbackArticle(query) {
  const reporters = [
    'Sarah Mitchell', 'James O\'Brien', 'Priya Kapoor', 'David Chen',
  ];
  const reporter = pick(reporters);
  const sections = ['World', 'U.S.', 'Politics', 'Business', 'Technology'];
  const section = pick(sections);

  const capitalQuery = query.charAt(0).toUpperCase() + query.slice(1);
  const safeQuery = escapeHtml(query);

  return {
    headline: `${capitalQuery}: Latest Developments and Key Updates`,
    subheadline: `Officials and experts weigh in as the situation continues to evolve`,
    body: `<p>Amid growing national attention, officials and analysts have begun offering their assessments of the latest developments surrounding ${safeQuery}, with many calling for immediate action and broader public awareness.</p>
<p>"This is a defining moment," said Dr. Margaret Holloway, a senior fellow at the Center for Policy Research. "The implications stretch far beyond what we initially anticipated, and institutions need to respond with clarity and purpose."</p>
<p>According to sources familiar with the matter, preliminary discussions have been underway for several weeks, with participants from multiple agencies and stakeholder groups. The timeline for any formal announcement remains unclear, but insiders suggest a resolution could come within days.</p>
<blockquote>"We are monitoring the situation closely and are committed to transparency," said a spokesperson who declined to be named because the negotiations were ongoing.</blockquote>
<p>Critics, however, argue that the pace of response has been inadequate. Community advocates and opposition figures have voiced frustration over what they describe as a lack of coordination, pointing to earlier instances where similar issues went unaddressed for months.</p>
<p>Economists and social scientists have noted the broader ramifications, warning that inaction could result in long-term consequences for affected populations. Several studies published over the past year have underscored the urgency of the issue.</p>
<p>For now, the situation remains fluid. More details are expected to emerge in the coming days as officials prepare to address the public directly. This is a developing story and will be updated as new information becomes available.</p>`,
    reporter,
    section,
    publishTime: `${Math.floor(Math.random() * 5) + 1} hours ago`,
    date: formattedDate(),
  };
}

// Homepage — served from public/index.html via static middleware
// /search route
app.get('/search', async (req, res) => {
  const query = (req.query.q || '').trim();
  if (!query) {
    return res.redirect('/');
  }

  let article;
  try {
    article = await generateArticle(query);
  } catch (_err) {
    article = fallbackArticle(query);
  }

  const relatedTopics = [
    'Latest updates', 'Expert analysis', 'Government response',
    'Public reaction', 'Historical context', 'Economic impact',
  ].sort(() => Math.random() - 0.5).slice(0, 4);

  const trendingStories = [
    { title: 'Federal Reserve signals cautious approach to rate decisions', time: '2h ago' },
    { title: 'Major climate summit concludes with new emissions pledges', time: '4h ago' },
    { title: 'Tech sector sees mixed results amid global uncertainty', time: '5h ago' },
    { title: 'Diplomatic talks resume after weeks of deadlock', time: '6h ago' },
    { title: 'Health officials urge vigilance as seasonal illness rates rise', time: '7h ago' },
  ];

  const html = buildArticlePage(query, article, relatedTopics, trendingStories);
  res.send(html);
});

function buildArticlePage(query, article, relatedTopics, trendingStories) {
  const safeHeadline = escapeHtml(article.headline);
  const safeSubheadline = escapeHtml(article.subheadline);
  const safeReporter = escapeHtml(article.reporter);
  const safeSection = escapeHtml(article.section);
  const safePublishTime = escapeHtml(article.publishTime);
  const safeDate = escapeHtml(article.date);

  const relatedHtml = relatedTopics
    .map(t => `<a href="/search?q=${encodeURIComponent(t + ' ' + query)}" class="related-tag">${escapeHtml(t)}</a>`)
    .join('');

  const trendingHtml = trendingStories
    .map(s => `
      <div class="trending-item">
        <div class="trending-title">${escapeHtml(s.title)}</div>
        <div class="trending-time">${escapeHtml(s.time)}</div>
      </div>`)
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeHeadline} - The Daily Chronicle</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link href="https://fonts.googleapis.com/css2?family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&family=Source+Sans+3:wght@300;400;600;700&display=swap" rel="stylesheet" />
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      font-family: 'Source Sans 3', Arial, sans-serif;
      background: #f8f5f0;
      color: #121212;
    }

    /* ── Top utility bar ── */
    .utility-bar {
      background: #121212;
      color: #aaa;
      font-size: 12px;
      padding: 6px 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .utility-bar a { color: #ccc; text-decoration: none; margin-left: 14px; }
    .utility-bar a:hover { color: #fff; }
    .utility-left { display: flex; gap: 14px; }

    /* ── Main header ── */
    .main-header {
      background: #fff;
      border-bottom: 2px solid #121212;
      padding: 12px 20px 0;
    }
    .header-top {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      padding-bottom: 10px;
    }
    .logo-area { text-align: center; flex: 1; }
    .logo-name {
      font-family: 'Libre Baskerville', Georgia, serif;
      font-size: 44px;
      font-weight: 700;
      letter-spacing: -1px;
      color: #121212;
      line-height: 1;
      display: block;
    }
    .logo-tagline {
      font-size: 11px;
      letter-spacing: 3px;
      text-transform: uppercase;
      color: #555;
      margin-top: 2px;
    }
    .header-date-weather {
      font-size: 12px;
      color: #555;
      text-align: right;
      min-width: 160px;
    }
    .header-subscribe {
      min-width: 160px;
    }
    .subscribe-btn {
      display: inline-block;
      background: #121212;
      color: #fff;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 1px;
      text-transform: uppercase;
      padding: 8px 16px;
      text-decoration: none;
      border: none;
      cursor: pointer;
    }
    .subscribe-btn:hover { background: #333; }

    /* ── Nav bar ── */
    .nav-bar {
      border-top: 1px solid #ddd;
      display: flex;
      gap: 0;
      overflow-x: auto;
      scrollbar-width: none;
    }
    .nav-bar::-webkit-scrollbar { display: none; }
    .nav-bar a {
      font-size: 13px;
      font-weight: 600;
      color: #121212;
      text-decoration: none;
      padding: 10px 14px;
      white-space: nowrap;
      border-bottom: 3px solid transparent;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .nav-bar a:hover, .nav-bar a.active { border-bottom-color: #121212; }

    /* ── Layout ── */
    .page-wrapper {
      max-width: 1200px;
      margin: 0 auto;
      padding: 30px 20px;
      display: grid;
      grid-template-columns: 1fr 300px;
      gap: 40px;
    }

    /* ── Article ── */
    .article-section-label {
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 2px;
      text-transform: uppercase;
      color: #888;
      border-top: 3px solid #121212;
      padding-top: 8px;
      margin-bottom: 16px;
    }
    .article-headline {
      font-family: 'Libre Baskerville', Georgia, serif;
      font-size: 36px;
      font-weight: 700;
      line-height: 1.15;
      margin-bottom: 14px;
      color: #121212;
    }
    .article-subheadline {
      font-family: 'Libre Baskerville', Georgia, serif;
      font-size: 19px;
      font-weight: 400;
      font-style: italic;
      color: #444;
      margin-bottom: 18px;
      line-height: 1.4;
    }
    .article-meta {
      display: flex;
      align-items: center;
      gap: 12px;
      font-size: 13px;
      color: #555;
      border-top: 1px solid #ddd;
      border-bottom: 1px solid #ddd;
      padding: 10px 0;
      margin-bottom: 24px;
    }
    .article-meta .author { font-weight: 700; color: #121212; }
    .meta-dot { color: #bbb; }
    .share-btn {
      margin-left: auto;
      background: none;
      border: 1px solid #ddd;
      padding: 5px 12px;
      font-size: 12px;
      cursor: pointer;
      color: #555;
      display: flex;
      align-items: center;
      gap: 5px;
    }
    .share-btn:hover { background: #f0f0f0; }
    .article-hero-img {
      width: 100%;
      aspect-ratio: 16/9;
      background: #d4c8b8;
      margin-bottom: 10px;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }
    .article-hero-img img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .img-caption {
      font-size: 12px;
      color: #777;
      margin-bottom: 24px;
    }
    .article-body p {
      font-family: 'Libre Baskerville', Georgia, serif;
      font-size: 18px;
      line-height: 1.75;
      margin-bottom: 22px;
      color: #222;
    }
    .article-body blockquote {
      border-left: 4px solid #121212;
      padding: 12px 20px;
      margin: 28px 0;
      background: #f0ece4;
    }
    .article-body blockquote p {
      font-size: 20px;
      font-style: italic;
      color: #333;
      margin: 0;
    }

    /* ── Related tags ── */
    .related-section {
      margin-top: 30px;
      border-top: 1px solid #ddd;
      padding-top: 20px;
    }
    .related-section h3 {
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 2px;
      text-transform: uppercase;
      margin-bottom: 12px;
    }
    .related-tags { display: flex; flex-wrap: wrap; gap: 8px; }
    .related-tag {
      display: inline-block;
      border: 1px solid #bbb;
      padding: 5px 12px;
      font-size: 13px;
      color: #121212;
      text-decoration: none;
    }
    .related-tag:hover { background: #121212; color: #fff; }

    /* ── Sidebar ── */
    .sidebar {}
    .sidebar-section {
      border-top: 3px solid #121212;
      padding-top: 10px;
      margin-bottom: 30px;
    }
    .sidebar-section h3 {
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 2px;
      text-transform: uppercase;
      margin-bottom: 14px;
    }
    .trending-item {
      border-bottom: 1px solid #eee;
      padding: 10px 0;
    }
    .trending-item:last-child { border-bottom: none; }
    .trending-title {
      font-family: 'Libre Baskerville', Georgia, serif;
      font-size: 14px;
      line-height: 1.4;
      color: #121212;
      margin-bottom: 3px;
      cursor: pointer;
    }
    .trending-title:hover { text-decoration: underline; }
    .trending-time { font-size: 11px; color: #888; }

    .sidebar-ad {
      background: #f0ece4;
      border: 1px solid #ddd;
      padding: 20px;
      text-align: center;
      font-size: 11px;
      color: #999;
      min-height: 260px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
    }
    .sidebar-ad-label { margin-bottom: 10px; text-transform: uppercase; letter-spacing: 1px; }
    .sidebar-ad-title {
      font-family: 'Libre Baskerville', Georgia, serif;
      font-size: 18px;
      color: #333;
      margin-bottom: 8px;
    }
    .sidebar-ad-sub { font-size: 13px; color: #555; }

    /* ── Newsletter signup ── */
    .newsletter-box {
      background: #121212;
      color: #fff;
      padding: 20px;
    }
    .newsletter-box h3 {
      font-family: 'Libre Baskerville', Georgia, serif;
      font-size: 18px;
      margin-bottom: 8px;
    }
    .newsletter-box p { font-size: 13px; color: #aaa; margin-bottom: 12px; }
    .newsletter-input {
      width: 100%;
      padding: 8px 10px;
      font-size: 13px;
      border: none;
      margin-bottom: 8px;
    }
    .newsletter-btn {
      width: 100%;
      background: #fff;
      color: #121212;
      font-weight: 700;
      font-size: 13px;
      letter-spacing: 1px;
      text-transform: uppercase;
      padding: 9px;
      border: none;
      cursor: pointer;
    }
    .newsletter-btn:hover { background: #ddd; }

    /* ── Footer ── */
    footer {
      background: #121212;
      color: #aaa;
      padding: 30px 20px;
      margin-top: 40px;
    }
    .footer-logo {
      font-family: 'Libre Baskerville', Georgia, serif;
      font-size: 28px;
      font-weight: 700;
      color: #fff;
      text-align: center;
      margin-bottom: 20px;
    }
    .footer-links {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 16px;
      font-size: 12px;
      margin-bottom: 20px;
    }
    .footer-links a { color: #aaa; text-decoration: none; }
    .footer-links a:hover { color: #fff; }
    .footer-copy { text-align: center; font-size: 11px; color: #666; }

    @media (max-width: 768px) {
      .page-wrapper { grid-template-columns: 1fr; }
      .logo-name { font-size: 30px; }
      .article-headline { font-size: 26px; }
      .header-subscribe, .header-date-weather { display: none; }
    }
  </style>
</head>
<body>

<div class="utility-bar">
  <div class="utility-left">
    <a href="#">Today's Paper</a>
    <a href="#">Video</a>
    <a href="#">Live</a>
    <a href="#">Games</a>
    <a href="#">Cooking</a>
  </div>
  <div>
    <a href="#">Log In</a>
    <a href="#" style="background:#fff;color:#121212;padding:4px 10px;font-weight:700;">Subscribe</a>
  </div>
</div>

<header class="main-header">
  <div class="header-top">
    <div class="header-subscribe">
      <a href="#" class="subscribe-btn">Subscribe &rarr;</a>
    </div>
    <div class="logo-area">
      <a href="/" class="logo-name" style="text-decoration:none;">The Daily Chronicle</a>
      <div class="logo-tagline">Trusted Reporting, Every Day</div>
    </div>
    <div class="header-date-weather">
      <div>${new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</div>
      <div style="margin-top:3px;">Today's Edition</div>
    </div>
  </div>
  <nav class="nav-bar">
    <a href="#">Home</a>
    <a href="#">World</a>
    <a href="#">U.S.</a>
    <a href="#" class="active">${safeSection}</a>
    <a href="#">Business</a>
    <a href="#">Technology</a>
    <a href="#">Science</a>
    <a href="#">Health</a>
    <a href="#">Sports</a>
    <a href="#">Arts</a>
    <a href="#">Opinion</a>
  </nav>
</header>

<div class="page-wrapper">
  <main>
    <div class="article-section-label">${safeSection}</div>

    <h1 class="article-headline">${safeHeadline}</h1>
    <p class="article-subheadline">${safeSubheadline}</p>

    <div class="article-meta">
      <span>By <span class="author">${safeReporter}</span></span>
      <span class="meta-dot">•</span>
      <span>${safePublishTime}</span>
      <span class="meta-dot">•</span>
      <span>${safeDate}</span>
      <button class="share-btn" onclick="navigator.clipboard && navigator.clipboard.writeText(window.location.href)">
        &#10548; Share
      </button>
    </div>

    <div class="article-hero-img">
      <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style="stop-color:#c8b89a;stop-opacity:1" />
            <stop offset="100%" style="stop-color:#a89070;stop-opacity:1" />
          </linearGradient>
        </defs>
        <rect width="800" height="450" fill="url(#bg)" />
        <rect x="200" y="80" width="400" height="290" rx="4" fill="#00000020" />
        <rect x="220" y="100" width="360" height="200" rx="2" fill="#00000030" />
        <rect x="220" y="315" width="240" height="20" rx="2" fill="#00000025" />
        <rect x="220" y="345" width="180" height="14" rx="2" fill="#00000018" />
      </svg>
    </div>
    <div class="img-caption">Photo illustration. Credit: The Daily Chronicle</div>

    <div class="article-body">
      ${article.body}
    </div>

    <div class="related-section">
      <h3>Related Topics</h3>
      <div class="related-tags">${relatedHtml}</div>
    </div>
  </main>

  <aside class="sidebar">
    <div class="sidebar-section">
      <h3>Trending Now</h3>
      ${trendingHtml}
    </div>

    <div class="newsletter-box">
      <h3>Morning Briefing</h3>
      <p>Start your day with the most important stories, delivered to your inbox.</p>
      <input class="newsletter-input" type="email" placeholder="Enter your email" />
      <button class="newsletter-btn">Sign Up</button>
    </div>

    <div class="sidebar-section" style="margin-top:24px;">
      <h3>Most Read</h3>
      <div class="trending-item">
        <div class="trending-title">Lawmakers reach agreement on infrastructure bill after months of negotiations</div>
        <div class="trending-time">3h ago</div>
      </div>
      <div class="trending-item">
        <div class="trending-title">Markets close higher as investors weigh new economic data</div>
        <div class="trending-time">5h ago</div>
      </div>
      <div class="trending-item">
        <div class="trending-title">Scientists report breakthrough in early disease detection</div>
        <div class="trending-time">8h ago</div>
      </div>
    </div>
  </aside>
</div>

<footer>
  <div class="footer-logo">The Daily Chronicle</div>
  <div class="footer-links">
    <a href="#">Home</a>
    <a href="#">World</a>
    <a href="#">U.S.</a>
    <a href="#">Business</a>
    <a href="#">Technology</a>
    <a href="#">Contact Us</a>
    <a href="#">Privacy Policy</a>
    <a href="#">Terms of Service</a>
    <a href="#">Help</a>
    <a href="#">Subscriptions</a>
  </div>
  <div class="footer-copy">&copy; ${new Date().getFullYear()} The Daily Chronicle. All Rights Reserved.</div>
</footer>

</body>
</html>`;
}

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
