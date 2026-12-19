export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  try {
    const { topic, duration = 30, format = "9:16", style = "2D cartoon with cinematic depth" } = req.body || {};
    if (!topic || !String(topic).trim()) return res.status(400).json({ error: "Video topic is required" });

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return res.status(500).json({ error: "Gemini API key is not configured" });

    const prompt = `तुम एक अनुभवी हिंदी एनिमेशन स्टोरीबोर्ड डायरेक्टर हो।
विषय: ${topic}
वीडियो अवधि: ${duration} सेकंड
फॉर्मेट: ${format}
विजुअल स्टाइल: ${style}
भारतीय ग्रामीण परिवेश, स्वाभाविक हिंदी संवाद और शुरुआत में मजबूत hook रखो।
किरदारों का रूप, कपड़े और रंग सभी scenes में एक जैसे रखो।
केवल valid JSON दो, markdown fences नहीं। इस schema का पालन करो:
{
 "title":"वीडियो का शीर्षक",
 "logline":"एक पंक्ति में कहानी",
 "characters":[{"name":"नाम","description":"चेहरा, उम्र का वयस्क/बच्चा होना, कपड़े, रंग और पहचान"}],
 "scenes":[{"scene":1,"duration_seconds":5,"visual":"दृश्य का विस्तृत वर्णन","camera":"कैमरा निर्देश","action":"किरदार की गतिविधि","dialogue":"हिंदी संवाद या narration","sound":"ध्वनि/संगीत संकेत","image_prompt":"इमेज जनरेशन के लिए विस्तृत अंग्रेज़ी prompt"}]
}
कुल scene duration लगभग मांगी गई अवधि के बराबर हो। `;

    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json", temperature: 0.7 } })
    });
    const data = await response.json();
    if (!response.ok) return res.status(response.status).json({ error: data.error?.message || "Gemini API failed" });

    const raw = data.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || "";
    let storyboard;
    try { storyboard = JSON.parse(raw); }
    catch { return res.status(502).json({ error: "Gemini returned invalid storyboard JSON. Please try again." }); }

    if (!Array.isArray(storyboard.scenes) || !storyboard.scenes.length) return res.status(502).json({ error: "Storyboard has no scenes." });
    return res.status(200).json({ storyboard });
  } catch (error) {
    return res.status(500).json({ error: "Server error while creating storyboard." });
  }
}