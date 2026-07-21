// Shared helpers used across every public page.
// Loaded as a plain (non-module) script before any page-specific module.

/**
 * Wires up the sticky navbar: mobile hamburger toggle + active-link
 * highlighting based on the current pathname.
 */
function initNavbar() {
  const toggle = document.getElementById('hamburgerBtn');
  const links = document.getElementById('navLinks');

  if (toggle && links) {
    toggle.addEventListener('click', () => {
      const isOpen = links.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(isOpen));
      document.body.style.overflow = isOpen ? 'hidden' : '';
    });

    links.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        links.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
        document.body.style.overflow = '';
      });
    });
  }

  const path = window.location.pathname.replace(/\/index\.html$/, '/');
  document.querySelectorAll('.nav-link[data-nav]').forEach((link) => {
    const linkPath = link.getAttribute('data-nav');
    const isCurrent =
      linkPath === path ||
      (linkPath !== '/' && path.startsWith(linkPath));
    if (isCurrent) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  });
}

/** Fills every `[data-current-year]` element with the current year. */
function initFooterYear() {
  const year = String(new Date().getFullYear());
  document.querySelectorAll('[data-current-year]').forEach((el) => {
    el.textContent = year;
  });
}

/**
 * Generic expand/collapse accordion. Works on any `.accordion` container
 * whose items follow the `.accordion-item > .accordion-trigger + .accordion-panel` shape.
 */
function initAccordion(root = document) {
  root.querySelectorAll('.accordion-trigger').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      const item = trigger.closest('.accordion-item');
      const isOpen = item.classList.contains('is-open');

      item.parentElement.querySelectorAll('.accordion-item.is-open').forEach((openItem) => {
        if (openItem !== item) {
          openItem.classList.remove('is-open');
          openItem.querySelector('.accordion-trigger').setAttribute('aria-expanded', 'false');
        }
      });

      item.classList.toggle('is-open', !isOpen);
      trigger.setAttribute('aria-expanded', String(!isOpen));
    });
  });
}

/** Escapes user/CMS text before it is injected as innerHTML. */
function escapeHtml(value) {
  const div = document.createElement('div');
  div.textContent = value ?? '';
  return div.innerHTML;
}

/** Formats a Firestore Timestamp, Date, or date string as "MMM D, YYYY". */
function formatDate(value) {
  if (!value) return '';
  const date = typeof value?.toDate === 'function' ? value.toDate() : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/** Debounces a function call by the given delay (ms). */
function debounce(fn, delay = 300) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

/** Reads a single query-string parameter from the current URL. */
function getQueryParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

document.addEventListener('DOMContentLoaded', () => {
  initNavbar();
  initFooterYear();
  initAccordion();
});
