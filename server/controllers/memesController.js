import fs from "fs";
import sharp from "sharp";
import Meme from "../models/Meme.js";

/*
====================================
GET /memes/list
Fetch all memes
====================================
*/
export const getMemes = async (req, res) => {
  try {
    // Populate missing memeIds for old memes (migration check)
    const missingMemes = await Meme.find({ memeId: { $exists: false } });
    for (const m of missingMemes) {
      let tempId = "";
      let isUnique = false;
      while (!isUnique) {
        tempId = "M" + Math.random().toString(36).substring(2, 8).toUpperCase();
        const existing = await Meme.findOne({ memeId: tempId });
        if (!existing) isUnique = true;
      }
      m.memeId = tempId;
      await m.save();
    }

    // Populate missing degradedUrls for old memes (migration check)
    const missingDegraded = await Meme.find({ degradedUrl: { $exists: false } });
    for (const m of missingDegraded) {
      try {
        const filename = m.url.replace("/memes/", "");
        const originalPath = `server/memes/${filename}`;
        const ext = filename.split(".").pop();
        const degradedFilename = `${filename.replace(`.${ext}`, "")}-degraded.jpg`;
        const degradedPath = `server/memes/${degradedFilename}`;

        if (fs.existsSync(originalPath)) {
          await sharp(originalPath)
            .resize(320, 320, { fit: "inside" })
            .jpeg({ quality: 40 })
            .toFile(degradedPath);
          m.degradedUrl = `/memes/${degradedFilename}`;
          await m.save();
        } else {
          m.degradedUrl = m.url;
          await m.save();
        }
      } catch (e) {
        console.error("Migration error for degraded image:", e);
      }
    }

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    const search = req.query.search || "";

    let query = {};
    if (search) {
      query = {
        $or: [
          { memeId: { $regex: search, $options: "i" } },
          { caption: { $regex: search, $options: "i" } },
          { tags: { $in: [new RegExp(search, "i")] } }
        ]
      };
    }

    const total = await Meme.countDocuments(query);
    const memes = await Meme.find(query)
      .sort({ votes: -1, CreatedAt: -1 })
      .skip(skip)
      .limit(limit);

    res.status(200).json({
      memes,
      currentPage: page,
      totalPages: Math.ceil(total / limit),
      totalMemes: total,
      hasMore: page * limit < total
    });
  } catch (err) {
    console.error("Get memes error:", err);
    res.status(500).json({ message: "Failed to fetch memes" });
  }
};

/*
====================================
POST /memes/upload
File upload with multer + caption + tags
====================================
*/
export const uploadMeme = async (req, res) => {
  try {
    const { caption, tags } = req.body;
    const userId = req.user.uid;

    // Validate required fields
    if (!req.file) {
      return res.status(400).json({ message: "No file provided" });
    }

    if (!caption) {
      return res.status(400).json({ message: "Caption is required" });
    }

    // Build URL from saved file
    const fileUrl = `/memes/${req.file.filename}`;

    // Generate degraded low-quality version on server to reduce bandwidth/load
    const ext = req.file.filename.split(".").pop();
    const degradedFilename = `${req.file.filename.replace(`.${ext}`, "")}-degraded.jpg`;
    const degradedPath = `server/memes/${degradedFilename}`;

    try {
      await sharp(req.file.path)
        .resize(320, 320, { fit: "inside" })
        .jpeg({ quality: 40 })
        .toFile(degradedPath);
    } catch (err) {
      console.warn("Failed to generate degraded image during upload:", err);
    }

    const degradedUrl = fs.existsSync(degradedPath) ? `/memes/${degradedFilename}` : fileUrl;

    // Parse tags (comma-separated string to array)
    let tagsArray = [];
    if (tags && typeof tags === "string") {
      tagsArray = tags
        .split(",")
        .map((tag) => tag.trim())
        .filter((tag) => tag.length > 0);
    }

    // Generate unique memeId
    let memeId = "";
    let isUnique = false;
    while (!isUnique) {
      memeId = "M" + Math.random().toString(36).substring(2, 8).toUpperCase();
      const existing = await Meme.findOne({ memeId });
      if (!existing) isUnique = true;
    }

    const newMeme = new Meme({
      url: fileUrl,
      degradedUrl,
      memeId,
      caption,
      ownerId: userId,
      tags: tagsArray,
    });

    await newMeme.save();

    res.status(201).json({
      message: "Meme uploaded successfully",
      meme: newMeme,
    });
  } catch (err) {
    console.error("Upload meme error:", err);
    res.status(500).json({ message: "Failed to upload meme" });
  }
};

/*
====================================
POST /memes/vote
Body: { memeId, type }
type: "upvote" | "downvote"
====================================
*/
export const voteMeme = async (req, res) => {
  try {
    const { memeId, type } = req.body;

    if (!memeId || !type) {
      return res.status(400).json({ message: "memeId and type are required" });
    }

    const meme = await Meme.findById(memeId);

    if (!meme) {
      return res.status(404).json({ message: "Meme not found" });
    }

    if (type === "upvote") {
      meme.votes += 1;
    } else if (type === "downvote") {
      meme.votes -= 1;
    } else {
      return res.status(400).json({ message: "Invalid vote type" });
    }

    await meme.save();

    res.status(200).json({
      message: "Vote recorded successfully",
      votes: meme.votes,
    });
  } catch (err) {
    console.error("Vote meme error:", err);
    res.status(500).json({ message: "Failed to vote meme" });
  }
};

/*
====================================
GET /memes/refresh
====================================
*/
export const refreshMemes = async (req, res) => {
  return getMemes(req, res);
};

/*
====================================
DELETE /memes/delete/:id
Delete meme by ID (owner only)
====================================
*/
export const deleteMeme = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.uid;

    const meme = await Meme.findById(id);

    if (!meme) {
      return res.status(404).json({ message: "Meme not found" });
    }

    // Check if user is owner
    if (meme.ownerId !== userId) {
      return res
        .status(403)
        .json({ message: "You can only delete your own memes" });
    }

    await Meme.findByIdAndDelete(id);

    res.status(200).json({ message: "Meme deleted successfully" });
  } catch (err) {
    console.error("Delete meme error:", err);
    res.status(500).json({ message: "Failed to delete meme" });
  }
};
