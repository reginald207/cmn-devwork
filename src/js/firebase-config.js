// Firebase initialization — single source of truth for the app/db instance.
// Imported by cms-loader.js and contact-form.js. Replace the placeholder
// values below with the real project config before deploying.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';

const firebaseConfig = {
  apiKey: 'REPLACE_WITH_API_KEY',
  authDomain: 'REPLACE_WITH_PROJECT.firebaseapp.com',
  projectId: 'REPLACE_WITH_PROJECT_ID',
  storageBucket: 'REPLACE_WITH_PROJECT.appspot.com',
  messagingSenderId: 'REPLACE_WITH_SENDER_ID',
  appId: 'REPLACE_WITH_APP_ID',
};

export const firebaseApp = initializeApp(firebaseConfig);
export const db = getFirestore(firebaseApp);
// Anonymous Auth is required because the D4 Firestore rule for /contacts
// is `allow create: if request.auth != null` — public visitors have no
// account, so we sign them in anonymously right before the write.
// Requires "Anonymous" sign-in provider enabled in Firebase Console > Auth.
export const auth = getAuth(firebaseApp);

// EmailJS is loaded globally via <script src="https://cdn.jsdelivr.net/npm/@emailjs/browser@.../dist/email.min.js">
// in contact.html. These constants are read by contact-form.js.
export const EMAILJS_SERVICE_ID = 'REPLACE_WITH_EMAILJS_SERVICE_ID';
export const EMAILJS_TEMPLATE_ID = 'REPLACE_WITH_EMAILJS_TEMPLATE_ID';
export const EMAILJS_PUBLIC_KEY = 'REPLACE_WITH_EMAILJS_PUBLIC_KEY';
