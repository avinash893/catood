import Theme from "../models/Theme.js";

/*
====================================
GET /theme/get
Get user's theme preferences
====================================
*/
export const getTheme = async (req, res) => {
  try {
    const userId = req.user.uid;

    let theme = await Theme.findOne({ userId });

    if (!theme) {
      // Return default theme if not found
      return res.status(200).json({
        userId,
        primaryLight: "#ebdcd0",
        primaryDark: "#8c6239",
        themeName: "classic",
        mode: "light",
        font: "fredoka"
      });
    }

    res.status(200).json(theme);
  } catch (err) {
    console.error("Get theme error:", err);
    res.status(500).json({ message: "Failed to fetch theme" });
  }
};

/*
====================================
POST /theme/save
Save user's theme preferences
====================================
*/
export const saveTheme = async (req, res) => {
  try {
    const userId = req.user.uid;
    const { primaryLight, primaryDark, themeName, mode, font } = req.body;

    if (!primaryLight || !primaryDark || !themeName) {
      return res.status(400).json({
        message: "primaryLight, primaryDark, and themeName are required",
      });
    }

    let theme = await Theme.findOne({ userId });

    if (theme) {
      // Update existing theme
      theme.primaryLight = primaryLight;
      theme.primaryDark = primaryDark;
      theme.themeName = themeName;
      theme.mode = mode || theme.mode;
      theme.font = font || theme.font;
      theme.updatedAt = Date.now();
      await theme.save();
    } else {
      // Create new theme
      theme = new Theme({
        userId,
        primaryLight,
        primaryDark,
        themeName,
        mode: mode || "light",
        font: font || "fredoka"
      });
      await theme.save();
    }

    res.status(200).json({
      message: "Theme saved successfully",
      theme,
    });
  } catch (err) {
    console.error("Save theme error:", err);
    res.status(500).json({ message: "Failed to save theme" });
  }
};
