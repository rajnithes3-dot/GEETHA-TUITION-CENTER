// Re-export single centralized Firebase initialization from ./firebase/config
export {
  app,
  auth,
  db,
  firebaseMeta,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
  type FirebaseConnectionState,
  type FirestoreErrorInfo,
} from './firebase/config';
