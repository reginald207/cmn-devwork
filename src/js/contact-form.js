// Handles validation, Firestore submission, EmailJS notification, and the
// 3-way state switch (form / success / error) on contact.html.
import { db, auth, EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, EMAILJS_PUBLIC_KEY } from './firebase-config.js';
import {
  collection,
  addDoc,
  serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import {
  signInAnonymously,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function showSection(id) {
  ['contact-section', 'success-section', 'error-section'].forEach((sectionId) => {
    const node = document.getElementById(sectionId);
    if (node) node.hidden = sectionId !== id;
  });
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function setFieldError(field, message) {
  const errorEl = document.querySelector(`[data-error-for="${field.id}"]`);
  if (errorEl) errorEl.textContent = message || '';
  field.setAttribute('aria-invalid', message ? 'true' : 'false');
}

function validateForm(form) {
  let isValid = true;

  const name = form.elements.namedItem('name');
  const email = form.elements.namedItem('email');
  const service = form.elements.namedItem('service');
  const message = form.elements.namedItem('message');
  const consent = form.elements.namedItem('consent');

  if (!name.value.trim()) {
    setFieldError(name, 'Please enter your full name.');
    isValid = false;
  } else {
    setFieldError(name, '');
  }

  if (!email.value.trim() || !EMAIL_PATTERN.test(email.value.trim())) {
    setFieldError(email, 'Please enter a valid email address.');
    isValid = false;
  } else {
    setFieldError(email, '');
  }

  if (!service.value) {
    setFieldError(service, 'Please select a service area.');
    isValid = false;
  } else {
    setFieldError(service, '');
  }

  if (!message.value.trim()) {
    setFieldError(message, 'Please tell us a little about your project.');
    isValid = false;
  } else {
    setFieldError(message, '');
  }

  if (!consent.checked) {
    setFieldError(consent, 'You must agree to the Privacy Policy to continue.');
    isValid = false;
  } else {
    setFieldError(consent, '');
  }

  return isValid;
}

async function sendAdminNotification(payload) {
  if (typeof window.emailjs === 'undefined') return;
  try {
    await window.emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, payload, EMAILJS_PUBLIC_KEY);
  } catch (err) {
    // Notification failure should never block the visitor's success state —
    // the inquiry is already safely written to Firestore.
    console.error('EmailJS notification failed', err);
  }
}

function initContactForm() {
  const form = document.getElementById('contact-form');
  if (!form) return;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!validateForm(form)) return;

    const submitBtn = form.querySelector('[type="submit"]');
    submitBtn?.setAttribute('disabled', 'true');

    const payload = {
      name: form.elements.namedItem('name').value.trim(),
      email: form.elements.namedItem('email').value.trim(),
      service: form.elements.namedItem('service').value,
      message: form.elements.namedItem('message').value.trim(),
      consent: true,
      status: 'new',
      timestamp: serverTimestamp(),
    };

try {
      if (!auth.currentUser) {
        await signInAnonymously(auth);
      }
      await addDoc(collection(db, 'contacts'), payload);
      await sendAdminNotification(payload);
      showSection('success-section');
    } catch (err) {
      console.error('Contact submission failed', err);
      showSection('error-section');
    } finally {
      submitBtn?.removeAttribute('disabled');
    }
  });

  document.getElementById('send-again-btn')?.addEventListener('click', () => {
    form.reset();
    form.querySelectorAll('[aria-invalid]').forEach((field) => field.setAttribute('aria-invalid', 'false'));
    showSection('contact-section');
  });

  document.getElementById('try-again-btn')?.addEventListener('click', () => {
    // Form data is left untouched so the visitor doesn't have to retype anything.
    showSection('contact-section');
  });
}

document.addEventListener('DOMContentLoaded', initContactForm);
