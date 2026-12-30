// Firebase web config: public by design (security is Firestore rules + Auth).
// The live site serves Firebase's sign-in helper itself (public/__/auth/), so a
// redirect sign-in comes back to the same site; Safari and every iOS browser
// hide a result kept on firebaseapp.com. The dev server has no such copy.
export const SITE_AUTH_DOMAIN = "stc.lindjo.no";

export const firebaseConfig = {
  apiKey: "AIzaSyA4J2w2l728k2SGEQQneVeGQgy9Z_w7WUo",
  authDomain: import.meta.env.DEV
    ? "shop-titans-companion.firebaseapp.com"
    : SITE_AUTH_DOMAIN,
  projectId: "shop-titans-companion",
  storageBucket: "shop-titans-companion.firebasestorage.app",
  messagingSenderId: "187364491229",
  appId: "1:187364491229:web:8bd5f45eeeb2189da84034",
};
