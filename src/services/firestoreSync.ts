// Re-export centralized Firebase Auth & Firestore sync services
export {signInFirebaseGoogle, signOutFirebaseGoogle, subscribeFirebaseAuth} from './firebase/auth';
export {
  subscribePublicAnnouncements,
  subscribePublicSiteConfig,
  syncAdmissionToFirestore,
  syncAllGtcToFirestore,
  syncPublicSiteConfigToFirestore,
  type FirestoreSyncReport,
} from './firebase/firestore';
