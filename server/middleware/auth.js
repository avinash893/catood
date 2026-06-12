// server/middleware/auth.js

import admin from "firebase-admin";
import fs from "fs";
import path from "path";

const SERVICE_ACCOUNT_PATH = path.join(
  process.cwd(),
  "firebase-service-account.json"
);

// Initialize Firebase Admin ONLY ONCE
if (!admin.apps.length) {
  let serviceAccount = null;

  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    try {
      serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
    } catch (err) {
      console.error("❌ Failed to parse FIREBASE_SERVICE_ACCOUNT env variable:", err.message);
    }
  } else if (fs.existsSync(SERVICE_ACCOUNT_PATH)) {
    try {
      serviceAccount = JSON.parse(fs.readFileSync(SERVICE_ACCOUNT_PATH, "utf-8"));
    } catch (err) {
      console.error("❌ Failed to read or parse local firebase-service-account.json:", err.message);
    }
  }

  if (serviceAccount) {
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
    console.log("✅ Firebase Admin initialized");
  } else {
    console.error("❌ Firebase Admin NOT initialized: No service account credentials found!");
  }
}

// 🔐 VERIFY TOKEN (DEFAULT EXPORT)
const verifyToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "No token provided" });
    }

    const token = authHeader.split(" ")[1];
    const decodedToken = await admin.auth().verifyIdToken(token);

    req.user = decodedToken; // uid, email, name etc
    next();
  } catch (err) {
    console.error("❌ Token verification failed:", err.message);
    return res.status(401).json({ error: "Invalid token" });
  }
};

export default verifyToken;
