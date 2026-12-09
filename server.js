
import "dotenv/config";
import express from "express";
import cors from "cors";
import multer from "multer";
import upload from "./config/upload.js";
import cloudinary from "./config/cloudinary.js";
import uploadToCloudinary from "./config/cloudinaryUpload.js";

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const recipes = [
  { id: "r1", title: "Roasted Tomato Pasta", coverUrl: null, coverPublicId: null },
  { id: "r2", title: "Lemon Rice Bowl", coverUrl: null, coverPublicId: null },
];

app.get("/health", (req, res) => {
  res.json({ status: "ok", app: "RecipeShelf" });
});

app.get("/api/recipes", (req, res) => {
  res.json({ recipes });
});

app.get("/api/recipes/:recipeId", (req, res) => {
  const recipe = recipes.find((item) => item.id === req.params.recipeId);

  if (!recipe) {
    return res.status(404).json({ message: "Recipe not found" });
  }

  return res.json({ recipe });
});

app.post(
  "/api/recipes/:recipeId/cover",
  (req, res, next) => {
    const recipe = recipes.find((item) => item.id === req.params.recipeId);

    if (!recipe) {
      return res.status(404).json({ message: "Recipe not found" });
    }

    next();
  },
  upload.single("cover"),
  async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ message: "Cover image is required" });
    }

    const recipe = recipes.find((item) => item.id === req.params.recipeId);
    const oldPublicId = recipe.coverPublicId;

    try {
      const result = await uploadToCloudinary(req.file.buffer);

      recipe.coverUrl = result.secure_url;
      recipe.coverPublicId = result.public_id;

      if (oldPublicId) {
        await cloudinary.uploader.destroy(oldPublicId, {
          resource_type: "image",
        });
      }

      return res.status(201).json({
        recipeId: recipe.id,
        coverUrl: recipe.coverUrl,
      });
    } catch (error) {
      console.error("Cloudinary error:", error);

      return res.status(502).json({
        message: "Failed to upload cover image",
      });
    }
  }
);

app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({
        message: "Cover image is too large",
      });
    }

    return res.status(400).json({ message: error.message });
  }

  if (error.message === "Only JPG and PNG images are allowed") {
    return res.status(400).json({ message: error.message });
  }

  console.error(error);

  return res.status(500).json({
    message: "Unexpected server error",
  });
});

app.listen(port, () => {
  console.log(`RecipeShelf API running on http://localhost:${port}`);
});
