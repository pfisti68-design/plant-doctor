const Anthropic = require("@anthropic-ai/sdk");

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export default async function handler(req, res) {
  // Enable CORS
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS,PATCH,DELETE,POST,PUT");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version"
  );

  if (req.method === "OPTIONS") {
    res.status(200).end();
    return;
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { image } = req.body;

    if (!image) {
      return res.status(400).json({ error: "Kein Bild bereitgestellt" });
    }

    // Remove data URL prefix if present
    const base64Image = image.replace(/^data:image\/[a-z]+;base64,/, "");

    const message = await client.messages.create({
      model: "claude-3-5-sonnet-20241022",
      max_tokens: 1024,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: {
                type: "base64",
                media_type: "image/jpeg",
                data: base64Image,
              },
            },
            {
              type: "text",
              text: `Analysiere diese Pflanze und gebe eine detaillierte Bewertung ihres Zustands auf Deutsch.
              Antworte NUR mit einem JSON-Objekt (keine markdown code blocks) mit dieser exakten Struktur:
              {
                "health_score": <number 0-100>,
                "health_status": "<Excellent|Sehr Gut|Gut|Befriedigend|Schlecht>",
                "status_description": "<1-2 Sätze Beschreibung>",
                "plant_info": {
                  "Pflanzensorte": "<Art oder 'Unbekannt'>",
                  "Blattenzustand": "<Beschreibung>",
                  "Wasserbedarf": "<Hoch|Mittel|Niedrig>",
                  "Lichtzustand": "<Helles Licht|Mittleres Licht|Niedriges Licht>",
                  "Erkannte Probleme": "<Problem oder 'Keine'>",
                  "Größe": "<Kleine|Mittlere|Große Pflanze>"
                },
                "recommendations": [
                  "<Empfehlung 1>",
                  "<Empfehlung 2>",
                  "<Empfehlung 3>",
                  "<Empfehlung 4>"
                ]
              }`,
            },
          ],
        },
      ],
    });

    // Extract the text content
    const responseText =
      message.content[0].type === "text" ? message.content[0].text : "";

    // Parse JSON from response
    let analysis;
    try {
      analysis = JSON.parse(responseText);
    } catch (e) {
      // Try to extract JSON from the response
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        analysis = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error("Konnte JSON nicht parsen: " + responseText);
      }
    }

    return res.status(200).json(analysis);
  } catch (error) {
    console.error("Fehler bei der Analyse:", error);
    return res.status(500).json({
      error: "Fehler bei der Pflanzenanalyse",
      details: error.message,
    });
  }
}
