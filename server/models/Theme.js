import mongoose from "mongoose";

const ThemeSchema = new mongoose.Schema({
  userId: {
    type: String,
    required: true,
    unique: true,
  },
  primaryLight: {
    type: String,
    default: "#ebdcd0",
  },
  primaryDark: {
    type: String,
    default: "#8c6239",
  },
  themeName: {
    type: String,
    default: "classic",
  },
  mode: {
    type: String,
    default: "light",
    enum: ["light", "dark"],
  },
  font: {
    type: String,
    default: "fredoka",
    enum: ["fredoka", "comic"],
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

export default mongoose.model("Theme", ThemeSchema);
