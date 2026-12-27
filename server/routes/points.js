import express from "express";
import verifyToken from "../middleware/auth.js";
import UserPoints from "../models/UserPoints.js";

const router = express.Router();

// GET current user's points
router.get("/get", verifyToken, async (req, res) => {
  try {
    const userId = req.user.uid;
    const record = await UserPoints.findOneAndUpdate(
      { userId },
      { $setOnInsert: { userId, points: 0 } },
      { new: true, upsert: true }
    );
    res.json({ points: record.points });
  } catch (err) {
    console.error("Error getting points:", err);
    res.status(500).json({ error: "Server error getting points" });
  }
});

// POST increment user's points (basic per-user cooldown prevents trivial spam)
const lastIncrementByUser = new Map();
const INCREMENT_COOLDOWN_MS = 8000;

router.post("/increment", verifyToken, async (req, res) => {
  try {
    const userId = req.user.uid;
    const now = Date.now();
    const last = lastIncrementByUser.get(userId) || 0;
    if (now - last < INCREMENT_COOLDOWN_MS) {
      return res.status(429).json({ error: "Please wait before claiming another battle win." });
    }
    lastIncrementByUser.set(userId, now);

    const record = await UserPoints.findOneAndUpdate(
      { userId },
      { $inc: { points: 1 }, $set: { updatedAt: new Date() } },
      { new: true, upsert: true }
    );
    res.json({ points: record.points });
  } catch (err) {
    console.error("Error incrementing points:", err);
    res.status(500).json({ error: "Server error incrementing points" });
  }
});

// POST deduct user's points (strictly positive integer + atomic conditional update)
router.post("/deduct", verifyToken, async (req, res) => {
  try {
    const userId = req.user.uid;
    const amount = req.body?.amount === undefined ? 2 : Number(req.body.amount);
    if (!Number.isInteger(amount) || amount <= 0 || amount > 1000) {
      return res.status(400).json({ error: "Invalid deduction amount" });
    }

    const record = await UserPoints.findOneAndUpdate(
      { userId, points: { $gte: amount } },
      { $inc: { points: -amount }, $set: { updatedAt: new Date() } },
      { new: true }
    );
    if (!record) {
      return res.status(400).json({ error: "Insufficient points" });
    }
    res.json({ points: record.points });
  } catch (err) {
    console.error("Error deducting points:", err);
    res.status(500).json({ error: "Server error deducting points" });
  }
});

export default router;
