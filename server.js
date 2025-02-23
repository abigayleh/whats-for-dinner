import express from "express";
import axios from "axios";
import cors from "cors";

const app = express();
app.use(cors());

const API_KEY = '712175d5f1cb4b39a347074704e6f782';

app.get("/api/ingredients", async (req, res) => {
  try {
    const { query } = req.query;
    const response = await axios.get(
      `https://api.spoonacular.com/food/ingredients/autocomplete`,
      {
        params: { query: query, number: 4, apiKey: API_KEY },
      }
    );
    res.json(response.data);
  } catch (error) {
    console.error("Error fetching ingredients:", error); 
    res.status(500).json({ error: "Failed to fetch ingredients" });
  }
});

app.listen(5001, () => console.log("Proxy running on port 5001"));
