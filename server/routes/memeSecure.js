// server/routes/memeSecure.js

import express from "express";
import multer from "multer";
import fs from "fs";
import path from "path";
import verifyToken from "../middleware/auth.js";


const router = express.Router();

/* ===============================
   PATHS & FILE SETUP
================================ */

// Folder where meme images will be stored
const MEME_DIR = path.join(process.cwd(), "server", "memes");

// JSON file where meme data will be stored
const DATA_FILE = path.join(process.cwd(), "server", "memeData.json");

// Ensure folder & file exist
if (!fs.existsSync(MEME_DIR)) {
  fs.mkdirSync(MEME_DIR, { recursive: true });
}

if (!fs.existsSync(DATA_FILE)) {
  fs.writeFileSync(DATA_FILE, JSON.stringify([]), "utf-8");
}

/* ===============================
   MULTER CONFIG (FILE UPLOAD)
================================ */

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, MEME_DIR);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const uniqueName =
      Date.now() + "-" + Math.random().toString(36).slice(2) + ext;
    cb(null, uniqueName);
  },
});

const upload = multer({ storage });

/* ===============================
   HELPER FUNCTIONS
================================ */

const readDB = () => {
  const raw = fs.readFileSync(DATA_FILE, "utf-8");
  return JSON.parse(raw);
};

const writeDB = (data) => {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
};

/* ===============================
   ROUTES
================================ */

/**
 * 🟢 PUBLIC
 * GET all memes
 * URL: /list
 */
router.get("/list", (req, res) => {
  const data = readDB();
  res.json(data.reverse());
});

/**
 * 🔐 PROTECTED
 * POST upload meme (WITH TAGS)
 * URL: /upload
 */
router.post("/upload", verifyToken, upload.single("meme"), (req, res) => {
  try {
    const { caption, tags } = req.body;
    const file = req.file;

    if (!file) {
      return res.status(400).json({ error: "No meme file uploaded" });
    }

    // Convert "cat, funny, dark" => ["cat", "funny", "dark"]
    const tagArray = tags
      ? tags.split(",").map((t) => t.trim()).filter(Boolean)
      : [];

    const meme = {
      _id: file.filename,
      url: `${req.protocol}://${req.get("host")}/memes/${file.filename}`,
      caption: caption || "",
      tags: tagArray,
      ownerId: req.user.uid,
      createdAt: new Date().toISOString(),
    };

    const data = readDB();
    data.push(meme);
    writeDB(data);

    res.json({
      success: true,
      meme,
    });
  } catch (err) {
    console.error("Upload error:", err);
    res.status(500).json({ error: "Meme upload failed" });
  }
});

/**
 * 🔐 PROTECTED
 * GET my memes
 * URL: /my-memes
 */
router.get("/my-memes", verifyToken, (req, res) => {
  const data = readDB();
  const myMemes = data.filter((m) => m.ownerId === req.user.uid);
  res.json(myMemes.reverse());
});

/**
 * 🔐 PROTECTED
 * DELETE my meme
 * URL: /delete/:id
 */
router.delete("/delete/:id", verifyToken, (req, res) => {
  const data = readDB();
  const index = data.findIndex((m) => m._id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ error: "Meme not found" });
  }

  // Only owner can delete
  if (data[index].ownerId !== req.user.uid) {
    return res.status(403).json({ error: "You cannot delete this meme" });
  }

  // Delete image file
  const filePath = path.join(MEME_DIR, data[index]._id);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }

  data.splice(index, 1);
  writeDB(data);

  res.json({ success: true });
});

export default router;
