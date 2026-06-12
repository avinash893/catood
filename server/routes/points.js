import express from "express";
import verifyToken from "../middleware/auth.js";
import UserPoints from "../models/UserPoints.js";

const router = express.Router();

// GET current user's points
router.get("/get", verifyToken, async (req, res) => {
  try {
    const userId = req.user.uid;
    let record = await UserPoints.findOne({ userId });
    if (!record) {
      record = new UserPoints({ userId, points: 0 });
      await record.save();
    }
    res.json({ points: record.points });
  } catch (err) {
    console.error("Error getting points:", err);
    res.status(500).json({ error: "Server error getting points" });
  }
});

// POST increment user's points
router.post("/increment", verifyToken, async (req, res) => {
  try {
    const userId = req.user.uid;
    let record = await UserPoints.findOne({ userId });
    if (!record) {
      record = new UserPoints({ userId, points: 1 });
    } else {
      record.points += 1;
      record.updatedAt = new Date();
    }
    await record.save();
    res.json({ points: record.points });
  } catch (err) {
    console.error("Error incrementing points:", err);
    res.status(500).json({ error: "Server error incrementing points" });
  }
});

// POST deduct user's points
router.post("/deduct", verifyToken, async (req, res) => {
  try {
    const userId = req.user.uid;
    const amount = parseInt(req.body.amount) || 2;
    let record = await UserPoints.findOne({ userId });
    if (!record || record.points < amount) {
      return res.status(400).json({ error: "Insufficient points" });
    }
    record.points -= amount;
    record.updatedAt = new Date();
    await record.save();
    res.json({ points: record.points });
  } catch (err) {
    console.error("Error deducting points:", err);
    res.status(500).json({ error: "Server error deducting points" });
  }
});

export default router;
