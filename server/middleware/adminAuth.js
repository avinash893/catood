// server/middleware/adminAuth.js
// Verifies Firebase token AND checks if the user is an admin.
// Admin UIDs are stored in the ADMIN_UIDS environment variable (comma-separated).

import admin from "firebase-admin";
import fs from "fs";
import path from "path";

const SERVICE_ACCOUNT_PATH = path.join(process.cwd(), "firebase-service-account.json");

// Initialize Firebase Admin ONLY ONCE
if (!admin.apps.length) {
  const serviceAccount = JSON.parse(fs.readFileSync(SERVICE_ACCOUNT_PATH, "utf-8"));
  admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
  console.log("✅ Firebase Admin initialized");
}

// Parse comma-separated admin UIDs from .env  e.g.  ADMIN_UIDS=uid1,uid2
const ADMIN_UIDS = (process.env.ADMIN_UIDS || "").split(",").map((s) => s.trim()).filter(Boolean);

const verifyAdmin = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      return res.status(401).json({ error: "No token provided" });
    }

    const token = authHeader.split(" ")[1];
    const decoded = await admin.auth().verifyIdToken(token);
    req.user = decoded;

    if (ADMIN_UIDS.length === 0 || !ADMIN_UIDS.includes(decoded.uid)) {
      return res.status(403).json({ error: "Admin access only" });
    }

    next();
  } catch (err) {
    console.error("❌ Admin auth failed:", err.message);
    return res.status(401).json({ error: "Invalid token" });
  }
};

export default verifyAdmin;
