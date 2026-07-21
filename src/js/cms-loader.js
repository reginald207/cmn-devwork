// CMS data layer — reads published "service" and "article" documents from the
// Firestore `content` collection and renders them into the CMS-driven pages
// (services/index.html, services/service.html, news.html, article.html) and
// the CMS-driven preview sections on index.html.
import { db } from './firebase-config.js';
import {
  collection,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  getDocs,
  getDoc,
  doc,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const CONTENT_COLLECTION = 'content';
const NEWS_PAGE_SIZE = 6;

const ICONS = {
  tv: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M8 3l4 4 4-4"/></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M18 9l-5 5-4-4-4 4"/></svg>',
  megaphone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11v2a1 1 0 001 1h2l4 4V6L6 10H4a1 1 0 00-1 1z"/><path d="M15 8a3 3 0 010 8"/><path d="M18 5a7 7 0 010 14"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>',
  film: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="1"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/></svg>',
  strategy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>',
  briefcase: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M8 7V5a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>',
  satellite: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11a9 9 0 019 9"/><path d="M4 4a16 16 0 0116 16"/><circle cx="5" cy="19" r="1.5" fill="currentColor"/><path d="M15 9l-6 6-3-3 6-6z"/></svg>',
};

const ICON_KEYS = Object.keys(ICONS);

function iconFor(service) {
  if (service.icon && ICONS[service.icon]) return ICONS[service.icon];
  const category = (service.category || '').toLowerCase();
  const match = ICON_KEYS.find((key) => category.includes(key));
  return ICONS[match] || ICONS.strategy;
}

// ---------------------------------------------------------------------------
// Shared DOM helpers
// ---------------------------------------------------------------------------

function el(id) {
  return document.getElementById(id);
}

function setState(states, active) {
  Object.entries(states).forEach(([key, node]) => {
    if (!node) return;
    node.hidden = key !== active;
  });
}

function escapeHtml(value) {
  const div = document.createElement('div');
  div.textContent = value ?? '';
  return div.innerHTML;
}

function formatDate(value) {
  if (!value) return '';
  const date = typeof value?.toDate === 'function' ? value.toDate() : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function docToData(docSnap) {
  return { pageId: docSnap.id, ...docSnap.data() };
}

// ---------------------------------------------------------------------------
// Services — homepage preview (icon cards)
// ---------------------------------------------------------------------------

function renderServiceIconCard(service) {
  return `
    <article class="card card-hover service-card">
      <div class="card-icon">${iconFor(service)}</div>
      <p class="category-label">${escapeHtml(service.category || '')}</p>
      <h3>${escapeHtml(service.name || service.title || '')}</h3>
      <p>${escapeHtml(service.shortDescription || service.description || '')}</p>
      <a class="link-arrow" href="/services/service.html?id=${encodeURIComponent(service.pageId)}">Learn More →</a>
    </article>`;
}

export async function loadServicesPreview(containerId = 'marketing-solutions-grid') {
  const grid = el(containerId);
  if (!grid) return;
  grid.innerHTML = Array.from({ length: 6 }).map(() => '<div class="skeleton skeleton-card"></div>').join('');

  try {
    const q = query(
      collection(db, CONTENT_COLLECTION),
      where('type', '==', 'service'),
      where('published', '==', true),
      orderBy('order', 'asc'),
      limit(6)
    );
    const snap = await getDocs(q);
    const services = snap.docs.map(docToData);

    if (!services.length) {
      grid.innerHTML = '<p class="state-message">No services available. Check back soon.</p>';
      return;
    }
    grid.innerHTML = services.map(renderServiceIconCard).join('');
  } catch (err) {
    console.error('loadServicesPreview failed', err);
    grid.innerHTML = '<p class="state-message">Could not load services. Please try again later.</p>';
  }
}

// ---------------------------------------------------------------------------
// Services — full overview grid (image cards + category filters)
// ---------------------------------------------------------------------------

function renderServiceImageCard(service) {
  const image = service.image || '/assets/images/service-placeholder.jpg';
  return `
    <article class="card card-hover service-card service-card--media">
      <div class="rounded-media service-card__media">
        <img src="${escapeHtml(image)}" alt="" loading="lazy" />
      </div>
      <p class="category-label">${escapeHtml(service.category || '')}</p>
      <h3>${escapeHtml(service.name || service.title || '')}</h3>
      <p>${escapeHtml(service.shortDescription || service.description || '')}</p>
      <a class="link-arrow" href="/services/service.html?id=${encodeURIComponent(service.pageId)}">Learn More →</a>
    </article>`;
}

export async function loadServicesList(category = null, containerId = 'services-grid') {
  const grid = el(containerId);
  if (!grid) return;

  const states = {
    loading: el('services-loading'),
    content: grid,
    empty: el('services-empty'),
    error: el('services-error'),
  };

  setState(states, 'loading');
  if (states.loading) {
    states.loading.innerHTML = Array.from({ length: 6 })
      .map(() => '<div class="skeleton skeleton-card"></div>')
      .join('');
  }

  try {
    const clauses = [where('type', '==', 'service'), where('published', '==', true)];
    if (category) clauses.push(where('category', '==', category));

    const q = query(collection(db, CONTENT_COLLECTION), ...clauses, orderBy('order', 'asc'));
    const snap = await getDocs(q);
    const services = snap.docs.map(docToData);

    if (!services.length) {
      setState(states, 'empty');
      return;
    }

    grid.innerHTML = services.map(renderServiceImageCard).join('');
    setState(states, 'content');
  } catch (err) {
    console.error('loadServicesList failed', err);
    setState(states, 'error');
  }
}

export function initServiceFilters() {
  const tabs = document.querySelectorAll('[data-service-filter]');
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      tabs.forEach((t) => t.classList.remove('is-active'));
      tab.classList.add('is-active');
      const category = tab.getAttribute('data-service-filter');
      loadServicesList(category === 'all' ? null : category);
    });
  });
}

// ---------------------------------------------------------------------------
// Single service detail page
// ---------------------------------------------------------------------------

const DEFAULT_WORKFLOW = [
  { title: 'Consultation', description: 'Deep discovery sessions to align project goals with technical requirements.' },
  { title: 'Strategy Development', description: 'Designing the structure and content map for delivery.' },
  { title: 'Campaign Execution', description: 'High-fidelity production and testing within our premium network nodes.' },
  { title: 'Performance & Optimization', description: 'Ongoing activation and real-time monitoring across every platform.' },
];

function renderBenefitTag(benefit) {
  return `<span class="tag">${escapeHtml(benefit.title || benefit.name || '')}</span>`;
}

function renderFeatureCard(benefit) {
  return `
    <div class="card feature-card">
      <div class="card-icon">${iconFor({ icon: benefit.icon })}</div>
      <h4>${escapeHtml(benefit.title || benefit.name || '')}</h4>
      <p>${escapeHtml(benefit.description || '')}</p>
    </div>`;
}

function renderWorkflowStep(step, index) {
  return `
    <div class="workflow-step">
      <div class="workflow-step__number">${String(index + 1).padStart(2, '0')}</div>
      <h3>${escapeHtml(step.title || step.name || '')}</h3>
      <p>${escapeHtml(step.description || '')}</p>
    </div>`;
}

function renderReachBullet(bullet) {
  return `
    <li class="bullet-item">
      <span class="bullet-dot" aria-hidden="true"></span>
      <div>
        <strong>${escapeHtml(bullet.title || '')}</strong>
        <p>${escapeHtml(bullet.description || '')}</p>
      </div>
    </li>`;
}

export async function loadServicePage(slugParam) {
  const slug = slugParam || new URLSearchParams(window.location.search).get('id');
  const states = {
    loading: el('service-loading'),
    content: el('service-content'),
    error: el('service-error'),
  };

  if (!slug) {
    setState(states, 'error');
    return;
  }

  setState(states, 'loading');

  try {
    const q = query(
      collection(db, CONTENT_COLLECTION),
      where('pageId', '==', slug),
      where('type', '==', 'service'),
      where('published', '==', true),
      limit(1)
    );
    const snap = await getDocs(q);

    if (snap.empty) {
      setState(states, 'error');
      return;
    }

    const service = docToData(snap.docs[0]);
    populateServicePage(service);
    setState(states, 'content');
  } catch (err) {
    console.error('loadServicePage failed', err);
    setState(states, 'error');
  }
}

function populateServicePage(service) {
  document.title = `${service.name || service.title} · Celestial Multimedia Network`;
  const metaDescription = document.querySelector('meta[name="description"]');
  if (metaDescription) {
    metaDescription.setAttribute('content', service.shortDescription || service.description || '');
  }

  const setText = (id, value) => {
    const node = el(id);
    if (node) node.textContent = value ?? '';
  };
  const setHtml = (id, value) => {
    const node = el(id);
    if (node) node.innerHTML = value ?? '';
  };
  const setAttr = (id, attr, value) => {
    const node = el(id);
    if (node && value) node.setAttribute(attr, value);
  };

  setText('service-category-pill', service.category || '');
  setHtml('service-title', service.titleHtml || escapeHtml(service.name || service.title || ''));
  setText('service-description', service.description || '');
  setAttr('service-hero-image', 'src', service.image);
  setAttr('service-hero-image', 'alt', service.name || service.title || '');

  setText('service-features-heading', service.featuresHeading || 'Built for Every Frequency.');
  setText('service-body', service.body || '');

  const benefits = Array.isArray(service.benefits) ? service.benefits : [];
  const tagsWrap = el('service-tags');
  if (tagsWrap) tagsWrap.innerHTML = benefits.slice(0, 2).map(renderBenefitTag).join('');

  const featuresGrid = el('service-feature-cards');
  if (featuresGrid) featuresGrid.innerHTML = benefits.slice(2, 6).map(renderFeatureCard).join('');

  setText('service-workflow-heading', service.workflowTitle || `The ${service.name || service.title} Workflow`);
  setText('service-workflow-subtitle', service.workflowSubtitle || 'End-to-end delivery from concept to activation.');
  const workflow = Array.isArray(service.workflow) && service.workflow.length ? service.workflow : DEFAULT_WORKFLOW;
  const workflowGrid = el('service-workflow-steps');
  if (workflowGrid) workflowGrid.innerHTML = workflow.map(renderWorkflowStep).join('');

  setAttr('service-reach-image', 'src', service.reachImage || service.image);
  setText('service-reach-title', service.reachTitle || 'Pan-African Hub, Global Reach.');
  setText('service-reach-body', service.reachBody || '');
  const reachBullets = Array.isArray(service.reachBullets) ? service.reachBullets : [];
  const reachList = el('service-reach-bullets');
  if (reachList) reachList.innerHTML = reachBullets.map(renderReachBullet).join('');

  if (service.stat) {
    setText('service-stat-value', service.stat.value || '');
    setText('service-stat-label', service.stat.label || '');
  }

  document.querySelectorAll('[data-service-cta-link]').forEach((link) => {
    link.setAttribute('href', '/contact.html');
  });
}

// ---------------------------------------------------------------------------
// News — homepage preview
// ---------------------------------------------------------------------------

function renderNewsPreviewCard(article) {
  const image = article.image || '/assets/images/news-placeholder.jpg';
  return `
    <a class="news-preview-card" href="/article.html?id=${encodeURIComponent(article.pageId)}">
      <div class="rounded-media news-preview-card__media">
        <img src="${escapeHtml(image)}" alt="" loading="lazy" />
      </div>
      <p class="news-preview-card__meta">${formatDate(article.publishDate)} <span aria-hidden="true">&bull;</span> ${escapeHtml(article.category || '')}</p>
      <h3>${escapeHtml(article.title || '')}</h3>
      <p>${escapeHtml(article.excerpt || '')}</p>
    </a>`;
}

export async function loadNewsPreview(containerId = 'insights-grid') {
  const grid = el(containerId);
  if (!grid) return;
  grid.innerHTML = Array.from({ length: 3 }).map(() => '<div class="skeleton skeleton-card"></div>').join('');

  try {
    const q = query(
      collection(db, CONTENT_COLLECTION),
      where('type', '==', 'article'),
      where('published', '==', true),
      orderBy('publishDate', 'desc'),
      limit(3)
    );
    const snap = await getDocs(q);
    const articles = snap.docs.map(docToData);

    if (!articles.length) {
      grid.innerHTML = '<p class="state-message">No articles published yet. Check back soon.</p>';
      return;
    }
    grid.innerHTML = articles.map(renderNewsPreviewCard).join('');
  } catch (err) {
    console.error('loadNewsPreview failed', err);
    grid.innerHTML = '<p class="state-message">Could not load insights. Please try again later.</p>';
  }
}

// ---------------------------------------------------------------------------
// News — full index page (featured + grid + search + pagination)
// ---------------------------------------------------------------------------

let newsCursor = null;
let newsAllLoaded = [];
let newsActiveCategory = null;

function renderFeaturedArticle(article) {
  const wrap = el('featured-article');
  if (!wrap) return;
  const image = article.image || '/assets/images/news-placeholder.jpg';
  wrap.innerHTML = `
    <a class="featured-article__media rounded-media" href="/article.html?id=${encodeURIComponent(article.pageId)}">
      <span class="pill featured-article__badge">Featured Report</span>
      <img src="${escapeHtml(image)}" alt="" loading="lazy" />
    </a>
    <div class="featured-article__content">
      <p class="featured-article__meta">${formatDate(article.publishDate)}</p>
      <h2><a href="/article.html?id=${encodeURIComponent(article.pageId)}">${escapeHtml(article.title || '')}</a></h2>
      <p>${escapeHtml(article.excerpt || '')}</p>
      <div class="author-row">
        <span class="author-avatar" aria-hidden="true"></span>
        <span>${escapeHtml(article.author || '')}${article.authorRole ? `, ${escapeHtml(article.authorRole)}` : ''}</span>
      </div>
    </div>`;
}

function renderDispatchCard(article) {
  const image = article.image || '/assets/images/news-placeholder.jpg';
  return `
    <a class="news-card" href="/article.html?id=${encodeURIComponent(article.pageId)}">
      <div class="rounded-media news-card__media">
        <img src="${escapeHtml(image)}" alt="" loading="lazy" />
        <span class="pill news-card__pill">${escapeHtml(article.category || '')}</span>
      </div>
      <p class="news-card__date">${formatDate(article.publishDate)}</p>
      <h3 class="line-clamp-2">${escapeHtml(article.title || '')}</h3>
      <p class="line-clamp-3">${escapeHtml(article.excerpt || '')}</p>
    </a>`;
}

export async function loadNewsList(category = null, { reset = true } = {}) {
  const grid = el('dispatches-grid');
  const loadMoreBtn = el('load-more-articles');
  const states = {
    loading: el('news-loading'),
    content: grid,
    empty: el('news-empty'),
    error: el('news-error'),
  };

  if (reset) {
    newsCursor = null;
    newsAllLoaded = [];
    newsActiveCategory = category;
    setState(states, 'loading');
    if (states.loading) {
      states.loading.innerHTML = Array.from({ length: 6 })
        .map(() => '<div class="skeleton skeleton-card"></div>')
        .join('');
    }
  }

  try {
    const clauses = [where('type', '==', 'article'), where('published', '==', true)];
    if (newsActiveCategory) clauses.push(where('category', '==', newsActiveCategory));

    const queryArgs = [collection(db, CONTENT_COLLECTION), ...clauses, orderBy('publishDate', 'desc')];
    if (newsCursor) queryArgs.push(startAfter(newsCursor));
    queryArgs.push(limit(NEWS_PAGE_SIZE));

    const snap = await getDocs(query(...queryArgs));
    const articles = snap.docs.map(docToData);

    if (reset && !articles.length) {
      setState(states, 'empty');
      if (loadMoreBtn) loadMoreBtn.hidden = true;
      return;
    }

    newsCursor = snap.docs[snap.docs.length - 1] || newsCursor;
    newsAllLoaded = reset ? articles : [...newsAllLoaded, ...articles];

    if (reset) {
      const [featured, ...rest] = newsAllLoaded;
      if (featured) renderFeaturedArticle(featured);
      grid.innerHTML = rest.map(renderDispatchCard).join('');
    } else {
      grid.insertAdjacentHTML('beforeend', articles.map(renderDispatchCard).join(''));
    }

    setState(states, 'content');
    if (loadMoreBtn) loadMoreBtn.hidden = snap.docs.length < NEWS_PAGE_SIZE;
  } catch (err) {
    console.error('loadNewsList failed', err);
    if (reset) setState(states, 'error');
  }
}

export function initNewsFilters() {
  document.querySelectorAll('[data-news-filter]').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('[data-news-filter]').forEach((t) => t.classList.remove('is-active'));
      tab.classList.add('is-active');
      const category = tab.getAttribute('data-news-filter');
      loadNewsList(category === 'all' ? null : category, { reset: true });
    });
  });

  const loadMoreBtn = el('load-more-articles');
  if (loadMoreBtn) {
    loadMoreBtn.addEventListener('click', () => loadNewsList(newsActiveCategory, { reset: false }));
  }

  const searchInput = el('news-search-input');
  const searchBtn = el('news-search-btn');
  const runSearch = () => {
    const value = (searchInput?.value || '').trim().toLowerCase();
    const grid = el('dispatches-grid');
    if (!grid) return;
    if (!value) {
      grid.innerHTML = newsAllLoaded.slice(1).map(renderDispatchCard).join('');
      return;
    }
    const filtered = newsAllLoaded.filter((a) => (a.title || '').toLowerCase().includes(value));
    grid.innerHTML = filtered.length
      ? filtered.map(renderDispatchCard).join('')
      : '<p class="state-message">No stories match your search.</p>';
  };
  searchBtn?.addEventListener('click', runSearch);
  searchInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      runSearch();
    }
  });
}

// ---------------------------------------------------------------------------
// Single article page
// ---------------------------------------------------------------------------

function renderRelatedCard(article) {
  const image = article.image || '/assets/images/news-placeholder.jpg';
  return `
    <a class="related-card" href="/article.html?id=${encodeURIComponent(article.pageId)}">
      <div class="rounded-media related-card__media">
        <img src="${escapeHtml(image)}" alt="" loading="lazy" />
      </div>
      <div>
        <h4 class="line-clamp-2">${escapeHtml(article.title || '')}</h4>
        <p class="related-card__date">${formatDate(article.publishDate)}</p>
      </div>
    </a>`;
}

export async function loadArticle(slugParam) {
  const slug = slugParam || new URLSearchParams(window.location.search).get('id');
  const states = {
    loading: el('article-loading'),
    content: el('article-content'),
    error: el('article-error'),
  };

  if (!slug) {
    setState(states, 'error');
    return;
  }

  setState(states, 'loading');

  try {
    const q = query(
      collection(db, CONTENT_COLLECTION),
      where('pageId', '==', slug),
      where('type', '==', 'article'),
      where('published', '==', true),
      limit(1)
    );
    const snap = await getDocs(q);

    if (snap.empty) {
      setState(states, 'error');
      return;
    }

    const article = docToData(snap.docs[0]);
    await populateArticle(article);
    setState(states, 'content');
  } catch (err) {
    console.error('loadArticle failed', err);
    setState(states, 'error');
  }
}

async function populateArticle(article) {
  document.title = `${article.title} · Celestial Multimedia Network`;
  const metaDescription = document.querySelector('meta[name="description"]');
  if (metaDescription) metaDescription.setAttribute('content', article.excerpt || '');

  const setText = (id, value) => {
    const node = el(id);
    if (node) node.textContent = value ?? '';
  };
  const setHtml = (id, value) => {
    const node = el(id);
    if (node) node.innerHTML = value ?? '';
  };

  setText('article-category-pill', article.category || 'Featured Report');
  setText('article-title', article.title || '');
  setText('article-author', article.author ? `${article.author}${article.authorRole ? `, ${article.authorRole}` : ''}` : '');
  setText('article-date', formatDate(article.publishDate));
  setText('article-read-time', article.readTime ? `${article.readTime} min read` : '');

  setHtml('article-lead', escapeHtml(article.leadParagraph || article.excerpt || ''));

  const takeaways = Array.isArray(article.keyTakeaways) ? article.keyTakeaways : [];
  const takeawaysList = el('article-key-takeaways');
  const takeawaysBox = el('article-key-takeaways-box');
  if (takeawaysBox) takeawaysBox.hidden = takeaways.length === 0;
  if (takeawaysList) takeawaysList.innerHTML = takeaways.map((t) => `<li>${escapeHtml(t)}</li>`).join('');

  setHtml('article-body', article.bodyHtml || (article.body ? `<p>${escapeHtml(article.body)}</p>` : ''));

  const tags = Array.isArray(article.tags) ? article.tags : [];
  const tagsWrap = el('article-tags');
  if (tagsWrap) tagsWrap.innerHTML = tags.map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join('');

  const relatedIds = Array.isArray(article.relatedArticles) ? article.relatedArticles : [];
  const relatedWrap = el('related-dispatches');
  if (relatedWrap && relatedIds.length) {
    const relatedDocs = await Promise.all(
      relatedIds.slice(0, 2).map((id) => getDoc(doc(db, CONTENT_COLLECTION, id)))
    );
    const related = relatedDocs.filter((d) => d.exists()).map(docToData);
    relatedWrap.innerHTML = related.map(renderRelatedCard).join('');
  }
}
