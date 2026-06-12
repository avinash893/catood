import express from "express";
import {
  listMerchandise,
  addMerchandise,
  updateMerchandise,
  deleteMerchandise,
  seedMerchandise,
} from "../controllers/merchandiseController.js";
import verifyAdmin from "../middleware/adminAuth.js";

const router = express.Router();

// Public
router.get("/list", listMerchandise);

// Admin-protected
router.post("/add",         verifyAdmin, addMerchandise);
router.put("/update/:id",   verifyAdmin, updateMerchandise);
router.delete("/delete/:id",verifyAdmin, deleteMerchandise);
router.post("/seed",        verifyAdmin, seedMerchandise);

export default router;
