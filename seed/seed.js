// One-time seed script for the Firestore `content` collection.
// Run this ONCE the real Firebase project credentials are in
// ../src/js/firebase-config.js.
//
// Usage:
//   node seed/seed.js
//
// Requires: npm install firebase-admin
// And a service account key (Firebase Console > Project Settings >
// Service Accounts > Generate new private key) saved as
// seed/service-account.json (DO NOT commit this file, it must be gitignored).

const admin = require('firebase-admin');
const services = require('./services.json');
const articles = require('./articles.json');

admin.initializeApp({
  credential: admin.credential.cert(require('./service-account.json')),
});

const db = admin.firestore();

async function seed() {
  const batch = db.batch();

  Object.entries(services).forEach(([pageId, data]) => {
    const ref = db.collection('content').doc(pageId);
    batch.set(ref, data);
  });

  Object.entries(articles).forEach(([pageId, data]) => {
    const ref = db.collection('content').doc(pageId);
    batch.set(ref, {
      ...data,
      // Firestore Admin SDK needs a real Timestamp, not an ISO string
      publishDate: admin.firestore.Timestamp.fromDate(new Date(data.publishDate)),
    });
  });

  await batch.commit();
  console.log(`Seeded ${Object.keys(services).length} services and ${Object.keys(articles).length} articles into 'content'.`);
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});