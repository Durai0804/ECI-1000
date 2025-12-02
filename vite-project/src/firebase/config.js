import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import { getStorage } from 'firebase/storage';

// Replace with YOUR config from Step 3
const firebaseConfig = {
  apiKey: "AIzaSyCRQRpY0ENxnvt--QKq5sdunyMgdwZdcvs",
  authDomain: "eci-1000-cb94c.firebaseapp.com",
  projectId: "eci-1000-cb94c",
  storageBucket: "eci-1000-cb94c.firebasestorage.app",
  messagingSenderId: "764177762923",
  appId: "1:764177762923:web:ac1c950745fe79c4d3ff2e",
  measurementId: "G-CC5SJHLQXL"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firestore
export const db = getFirestore(app);

// Initialize Auth
export const auth = getAuth(app);

// Initialize Storage
export const storage = getStorage(app);

export default app;
