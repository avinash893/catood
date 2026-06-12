import express from "express";
import { getTheme, saveTheme } from "../controllers/themeController.js";
import verifyToken from "../middleware/auth.js";

const router = express.Router();

// 🔐 protected - both routes require authentication
router.get("/get", verifyToken, getTheme);
router.post("/save", verifyToken, saveTheme);

export default router;
