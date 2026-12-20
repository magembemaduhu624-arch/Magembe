// Fundi Kijanjani — Production Firebase Cloud Functions (JavaScript)
// Deploy with: firebase deploy --only functions
// Ensure FIRESTORE_DATABASE_ID is configured if deploying to a named Firestore database.

const { onDocumentWritten } = require('firebase-functions/v2/firestore');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');

initializeApp();

const DATABASE_ID = process.env.FIRESTORE_DATABASE_ID || '(default)';
const db = DATABASE_ID === '(default)' ? getFirestore() : getFirestore(DATABASE_ID);

/**
 * Automatically recalculates ratingAvg and reviewCount on technicians/{techId}
 * whenever a verified review is created, moderated, or deleted.
 */
exports.aggregateTechnicianRating = onDocumentWritten(
  {
    document: 'reviews/{reviewId}',
    database: DATABASE_ID,
  },
  async (event) => {
    const afterData = event.data?.after?.data();
    const beforeData = event.data?.before?.data();
    const technicianId = afterData?.technicianId || beforeData?.technicianId;
    if (!technicianId) return;

    const reviewsSnap = await db
      .collection('reviews')
      .where('technicianId', '==', technicianId)
      .where('status', '==', 'published')
      .get();

    const count = reviewsSnap.size;
    let avg = 0;
    if (count > 0) {
      const total = reviewsSnap.docs.reduce((sum, doc) => sum + (Number(doc.data().rating) || 0), 0);
      avg = Math.round((total / count) * 100) / 100;
    }

    await db.doc(`technicians/${technicianId}`).update({
      ratingAvg: avg,
      reviewCount: count,
      updatedAt: FieldValue.serverTimestamp(),
    });
  },
);

/**
 * Writes an audit notification when a technician's verificationStatus changes.
 */
exports.onTechnicianVerificationChange = onDocumentWritten(
  {
    document: 'technicians/{techId}',
    database: DATABASE_ID,
  },
  async (event) => {
    const before = event.data?.before?.data();
    const after = event.data?.after?.data();
    if (!before || !after) return;
    if (before.verificationStatus === after.verificationStatus) return;

    const statusLabel = after.verificationStatus;
    await db.collection('notifications').add({
      recipientId: event.params.techId,
      senderId: 'system',
      type: 'verification_changed',
      title: `Verification Status: ${statusLabel}`,
      message:
        after.verificationNotes ||
        `Your technician verification status was updated to ${statusLabel}.`,
      link: 'technician-dashboard.html',
      relatedId: event.params.techId,
      isRead: false,
      createdAt: FieldValue.serverTimestamp(),
    });
  },
);
