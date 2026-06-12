// client/src/firebase.js

import { initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  onAuthStateChanged
} from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyCgF6YoD0yjwEbtdDkwsQMFCHu6km5C-L8",
  authDomain: "catood-f970c.firebaseapp.com",
  projectId: "catood-f970c",
  storageBucket: "catood-f970c.firebasestorage.app",
  messagingSenderId: "964585659718",
  appId: "1:964585659718:web:b9e6762ee7a28e7a9a1947",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const provider = new GoogleAuthProvider();

// Detect mobile devices
const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
  navigator.userAgent
);

const signInWithGoogle = () => {
  return signInWithPopup(auth, provider).catch((err) => {
    if (err.code === "auth/popup-blocked" || err.code === "auth/cancelled-popup-request") {
      return signInWithRedirect(auth, provider);
    }
    throw err;
  });
};
const signOutFromGoogle = () => signOut(auth); 

export {
  auth,
  signInWithGoogle,
  signOutFromGoogle,
  onAuthStateChanged,
  getRedirectResult
};
