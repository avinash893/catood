import express from "express";
import multer from "multer";
import {
  getMemes,
  uploadMeme,
  voteMeme,
  refreshMemes,
  deleteMeme,
} from "../controllers/memesController.js";

import verifyToken from "../middleware/auth.js";

// Configure multer for file uploads
const upload = multer({
  storage: multer.diskStorage({
    destination: "server/memes",
    filename: (req, file, cb) => {
      // Create unique filename: timestamp + random + original name
      const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
      const ext = file.originalname.split(".").pop();
      cb(null, `${uniqueSuffix}.${ext}`);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    // Only accept image files
    const allowedMimes = ["image/jpeg", "image/png", "image/gif", "image/webp"];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Invalid file type. Only images allowed."));
    }
  },
});

const router = express.Router();

// 🔓 public
router.get("/list", getMemes);
router.get("/refresh", refreshMemes);

// 🔐 protected
router.post("/upload", verifyToken, upload.single("meme"), uploadMeme);
router.post("/vote", verifyToken, voteMeme);
router.delete("/delete/:id", verifyToken, deleteMeme);

export default router;
