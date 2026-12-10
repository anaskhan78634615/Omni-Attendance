// Replace the blank values with your Firebase Web App configuration.
const firebaseConfig = {
  apiKey: "AIzaSyBDf3LuvlukMYwQQuUa7fzaiiszNTTdUzw",
  authDomain: "omni-attendance-c4afd.firebaseapp.com",
  projectId: "omni-attendance-c4afd",
  storageBucket: "omni-attendance-c4afd.firebasestorage.app",
  messagingSenderId: "333633381916",
  appId: "1:333633381916:web:2b533895c0918dddfd61d9",
  measurementId: "G-HWZN3T5LL5"
};
export const adminUID = "zT2LwMpxHFeNA2zvGRLyD9i4Zcs2"; // Authentication > Users > User UID
export const config = firebaseConfig;
export const configured = [config.apiKey, config.authDomain, config.projectId, config.appId, adminUID].every(v => typeof v === 'string' && v.trim().length > 0);
