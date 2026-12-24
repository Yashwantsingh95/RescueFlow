import { initializeApp, getApps } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';

const firebaseConfig = {
  apiKey: "AIzaSyCEU8EjPHvt39GzXsOsUNNHoPDdoxvheQk",
  authDomain: "rescueflow-92d16.firebaseapp.com",
  projectId: "rescueflow-92d16",
  storageBucket: "rescueflow-92d16.firebasestorage.app",
  messagingSenderId: "870721647749",
  appId: "1:870721647749:web:9017bdf99f3a3eff6ae5ec",
  measurementId: "G-JF1VZTHQYP"
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.authDomain &&
  firebaseConfig.projectId &&
  firebaseConfig.appId
);

const getFirebaseAuth = () => {
  const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  return getAuth(app);
};

export const signInWithGoogleFirebase = async () => {
  const auth = getFirebaseAuth();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user.getIdToken();
};
