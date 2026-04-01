const express = require("express");
const mongoose = require("mongoose");
const bodyParser = require("body-parser");
const cors = require("cors");
require("dotenv").config();
const adRoutes = require("./routes/adRoutes");
const userRoutes = require("./routes/userRoutes");
const favoriteRoutes = require("./routes/favoriteRoutes");
const chatRoutes = require("./routes/chatRoutes");
// const fetch = require("node-fetch");

const app = express();

// Middleware — must be registered BEFORE routes
app.use(cors());
app.use(bodyParser.json());
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// Claude proxy route
app.post("/api/claude", async (req, res) => {
  // Convert Anthropic-format content blocks → OpenAI/OpenRouter format
  const convertContent = (content) => {
    if (typeof content === "string") return content;
    return content.map((block) => {
      if (block.type === "image") {
        // Anthropic: { type:"image", source:{ type:"base64", media_type, data } }
        // OpenAI:    { type:"image_url", image_url:{ url:"data:<mt>;base64,<data>" } }
        return {
          type: "image_url",
          image_url: {
            url: `data:${block.source.media_type};base64,${block.source.data}`,
          },
        };
      }
      // text blocks are the same shape
      return block;
    });
  };

  const convertedMessages = req.body.messages.map((msg) => ({
    role: msg.role,
    content: convertContent(msg.content),
  }));

  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`,
    },
    body: JSON.stringify({
      model: "openrouter/free",
      messages: [
        { role: "system", content: req.body.system },
        ...convertedMessages,
      ],
    }),
  });

  const data = await response.json();
  console.log("OpenRouter response:", JSON.stringify(data, null, 2)); // helpful for debugging
  res.status(response.status).json(data);
});

// Connect to MongoDB
mongoose
  .connect(process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(() => console.log("Connected to MongoDB"))
  .catch((err) => console.error("MongoDB connection error:", err));

// Routes
app.use("/api/users", userRoutes);
app.use("/api/ads", adRoutes);
app.use("/api", favoriteRoutes);
app.use("/api/chats", chatRoutes);
app.use("/api", require("./routes/searchAgentRoute"));

// Start the server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));