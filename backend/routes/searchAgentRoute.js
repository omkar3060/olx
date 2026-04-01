// routes/searchAgentRoute.js
// Drop this into your Express app:  app.use("/api", require("./routes/searchAgentRoute"));

const express = require("express");
const router = express.Router();
const Ad = require("../models/Ad"); // adjust path if needed

// ── System prompt that teaches the LLM to output structured MongoDB filters ──
const SYSTEM_PROMPT = `You are a search-intent parser for an OLX-style classifieds marketplace in India.

The user will type a natural-language product search query.
Your ONLY job is to return a single valid JSON object that represents MongoDB query filters for the Ad collection.

Ad schema fields you may filter on:
  - title       : String
  - description : String
  - category    : String  — one of: Cars | Properties | Mobiles | Jobs | Bikes | Electronics | Furniture | Fashion | Books | Pets
  - price       : Number  (INR)
  - location    : String  (city name)
  - brand       : String  (optional)

Rules:
1. Return ONLY a valid JSON object. No markdown fences, no explanation, no preamble.
2. Use MongoDB operators where appropriate: $lte, $gte, $regex, $in, $or
3. For text searches use $regex with { $options: "i" } for case-insensitivity.
4. For price, interpret phrases like "under 5000", "below 10k", "between 2000 and 8000", "cheap", "budget", "affordable" into numeric $lte / $gte / $and ranges.
   - "cheap" / "budget" / "affordable" → price: { $lte: 3000 }
   - "premium" / "expensive" / "high-end" → price: { $gte: 20000 }
5. For location, match common abbreviations and alternate spellings (e.g. "blr" → "Bangalore", "mum" → "Mumbai").
6. If a field is not mentioned, omit it entirely — do NOT add null or empty values.
7. If the query is completely unrelated to buying/selling products, return: {}
8. Support multi-intent queries. E.g. "cheap iphone in bangalore under 15000" should produce:
   { "category": "Mobiles", "title": { "$regex": "iphone", "$options": "i" }, "location": { "$regex": "bangalore", "$options": "i" }, "price": { "$lte": 15000 } }

Examples:
Query: "gaming laptop under 60000"
Output: {"category":"Electronics","title":{"$regex":"gaming laptop","$options":"i"},"price":{"$lte":60000}}

Query: "second hand sofa in pune"
Output: {"category":"Furniture","title":{"$regex":"sofa","$options":"i"},"location":{"$regex":"pune","$options":"i"}}

Query: "bikes between 30000 and 80000"
Output: {"category":"Bikes","price":{"$gte":30000,"$lte":80000}}

Query: "budget android phone"
Output: {"category":"Mobiles","title":{"$regex":"android","$options":"i"},"price":{"$lte":3000}}

Query: "2bhk flat mumbai"
Output: {"category":"Properties","title":{"$regex":"2bhk|2 bhk|flat","$options":"i"},"location":{"$regex":"mumbai","$options":"i"}}`;

// ── POST /api/search-agent ────────────────────────────────────────────────────
router.post("/search-agent", async (req, res) => {
  const { query } = req.body;

  if (!query || typeof query !== "string" || query.trim().length === 0) {
    return res.status(400).json({ error: "query is required" });
  }

  // 1. Ask the LLM to parse the intent
  let filters = {};
  let parsedQuery = query;
  let llmError = null;

  try {
    const llmResponse = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      },
      body: JSON.stringify({
        model: "openrouter/free",
        max_tokens: 400,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: query.trim() },
        ],
      }),
    });

    const llmData = await llmResponse.json();
    const raw = llmData.choices?.[0]?.message?.content ?? "{}";
    const clean = raw.replace(/```json|```/g, "").trim();
    filters = JSON.parse(clean);
    console.log("[SearchAgent] Parsed filters:", JSON.stringify(filters, null, 2));
  } catch (err) {
    console.error("[SearchAgent] LLM parse failed, falling back to text search:", err.message);
    llmError = err.message;
    // Graceful fallback: basic regex across title + description
    filters = {
      $or: [
        { title: { $regex: query.trim(), $options: "i" } },
        { description: { $regex: query.trim(), $options: "i" } },
      ],
    };
  }

  // 2. Run MongoDB query
  try {
    const results = await Ad.find(filters)
      .sort({ date: -1 })
      .limit(30)
      .lean();

    // Strip raw base64 data from images for lighter payload — send only contentType
    const lightweight = results.map((ad) => ({
      ...ad,
      images: ad.images?.map((img) => ({
        contentType: img.contentType,
        // Send only first 200 chars of base64 so the card can show a thumbnail
        // The frontend will fetch full detail on click anyway
        data: img.data?.slice(0, 0), // intentionally empty — use /api/ads/id/:id for full image
        // Instead, send a thumbnail-safe flag so client knows images exist
        hasImage: !!img.data,
      })) ?? [],
      // Convenience: send the first image as a proper data URI for card display
      thumbnailUri:
        ad.images?.[0]?.data
          ? `data:${ad.images[0].contentType};base64,${ad.images[0].data}`
          : null,
    }));

    return res.json({
      query,
      filters,
      fallback: !!llmError,
      count: lightweight.length,
      results: lightweight,
    });
  } catch (dbErr) {
    console.error("[SearchAgent] MongoDB query failed:", dbErr.message);
    return res.status(500).json({ error: "Database query failed", detail: dbErr.message });
  }
});

module.exports = router;
