import express from "express";
import path from "path";
import fs from "fs";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Gemini SDK lazily to avoid crashes if API key is not present initially
let aiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "MY_GEMINI_API_KEY" || apiKey.trim() === "") {
      throw new Error("GEMINI_API_KEY_MISSING");
    }
    aiClient = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

// SIMULATED HEALTH INSIGHTS FALLBACK
// Used to provide a highly polished, interactive experience when the user hasn't added their API key yet.
const fallbackResponses: Record<string, string> = {
  consult: `### 🩺 تحليل افتراضي أولي للأعراض والمؤشرات
*ملاحظة: هذه محاكاة توضيحية لغياب مفتاح Gemini API*

1. **التحليل المحتمل**: تشير الأعرض العامة إلى إجهاد عضلي بسيط أو حاجة للجفاف والراحة، والالتزام بجدول نوم متوازن.
2. **مستوى الخطورة**: **منخفض** - يوصى بمراقبة المؤشرات الحيوية وشرب كميات كافية من السوائل الدافئة.
3. **نمط الحياة والتغذية**: ابدأ بتمارين الإطالة الخفيفة، وزيادة حصتك اليومية من الألياف ومضادات الأكسدة كالليمون والعسل.
4. **دواعي الاستشارة الفورية**: إذا استمرت الأعراض لأكثر من 48 ساعة أو ترافقت مع ارتفاع حاد في درجات الحرارة.

---
💡 **لتفعيل الاستشارات الطبية الحية بالذكاء الاصطناعي الفعلي**: الرجاء فتح شاشة **Settings > Secrets** في منصة AI Studio وإضافة مفتاحك الخاص \`GEMINI_API_KEY\`.`,

  simplify: `### 🧪 دليل تفصيلي للأدوية والمصطلحات الطبية
*ملاحظة: هذه محاكاة توضيحية لغياب مفتاح Gemini API*

* **الاسم الشائع**: أسيتامينوفين / باراسيتامول (أو المصطلح الذي أدخلته).
* **الاستخدام الأساسي**: خافض للحرارة ومسكن للآلام الخفيفة والمتوسطة مثل الصداع وآلام العضلات.
* **الجرعة المعتادة**: 500 ملغ إلى 1000 ملغ كل 6 ساعات حسب اللزوم، وبحد أقصى 4000 ملغ في اليوم للبالغين.
* **إرشادات الأمان**: تجنب تناوله مع أدوية أخرى تحتوي على نفس المادة الفعالة للحفاظ على سلامة الكبد.

---
💡 **لتفعيل التبسيط الطبي التفاعلي بالذكاء الاصطناعي الفعلي**: الرجاء فتح شاشة **Settings > Secrets** في منصة AI Studio وإضافة مفتاحك الخاص \`GEMINI_API_KEY\`.`
};

// --- API Endpoints ---

// 1. Symptom Triage & AI Consultation
app.post("/api/ai/consult", async (req, res) => {
  const { symptoms, gender, age, medicalHistory } = req.body;

  if (!symptoms) {
    return res.status(400).json({ error: "الرجاء إدخال الأعراض المطلوب فحصها." });
  }

  try {
    const ai = getGeminiClient();
    const prompt = `أنت طبيب استشاري ذكي ومساعد رعاية صحية افتراضي في منصة 'العيادة الطبية الذكية'. 
حلل الأعراض التالية بدقة وتعمق للذكورة أو الأنوثة استناداً للمعلومات المعطاة:
- الأعراض الحالية: ${symptoms}
- الجنس: ${gender || "غير محدد"}
- العمر: ${age || "غير محدد"}
- التاريخ الطبي ذو الصلة: ${medicalHistory || "لا يوجد تاريخ طبي مسجل"}

يرجى تقديم رد طبي بليغ ومنسق باللغة العربية الفصحى بصيغة Markdown، دافئ ومطمن ويشمل الأقسام التالية بوضوح:
1. **التحليل الطبي المبدئي للأعراض**: شرح ما يمكن أن تعنيه هذه الأعراض بشكل مبسط وصادق.
2. **مستوى التقييم ومؤشر الخطورة**: حدد بوضوح ما إذا كان مستوى التأثير (منخفض / متوسط / طارئ حرج) وما هي العلامات التحذيرية.
3. **نمط الحياة والحلول المنزلية التدريجية**: تقديم توصيات غذائية، مائية، تمرين أو راحة تفصيلية لتقليل حدة الأعراض.
4. **توجيهات مراجعة الطبيب المختص والتحاليل الموصى بها**: اذكر الفحوصات والتحاليل أو نوع التخصص الطبي الذي يفضل استشارته.
5. **تنويه إخلاء المسؤولية القانوني**: تذكير ودي ومحكم بأن هذه الاستشارة لتدبير المعلومات وليست بديلاً عن الرعاية السريرية المباشرة.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        temperature: 0.3,
      }
    });

    res.json({ result: response.text });
  } catch (error: any) {
    console.warn("Gemini API Error or status fallback:", error.message);
    if (error.message === "GEMINI_API_KEY_MISSING") {
      // Return simulated feedback to make the app fully playable and delightful
      return res.json({ result: fallbackResponses.consult, simulated: true });
    }
    res.status(500).json({ 
      error: "حدث خطأ أثناء معالجة طلب الاستشارة الطبية.", 
      details: error.message 
    });
  }
});

// 2. Simplify Medical Terms & Explanations
app.post("/api/ai/simplify", async (req, res) => {
  const { term } = req.body;

  if (!term) {
    return res.status(400).json({ error: "الرجاء إدخال المصطلح الطبي أو الفحص لتبسيطه." });
  }

  try {
    const ai = getGeminiClient();
    const prompt = `أنت صيدلي وطبيب استشاري خبير في الرعاية الصحية.
بسط هذا المصطلح الطبي، الدواء، أو التحليل المخبري المعقد التالي: "${term}".
اكتب الشرح باللغة العربية الفاضلة والسهلة المناسبة لعامة الناس، ورتب الرد بصيغة Markdown تفصيلية تشمل:
- **ما هو هذا المصطلح/الدواء/التحليل ببساطة؟**
- **الدواعي أو أسباب الطبيب لطلبه/صرفه**
- **الجرعات المعتادة أو القراءات الطبيعية الشائعة**
- **نصائح ذهبية ومحاذير الاستخدام الأساسية**
اجعل الأسلوب ودياً ومطمئناً ومهنياً للغاية.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        temperature: 0.2,
      }
    });

    res.json({ result: response.text });
  } catch (error: any) {
    console.warn("Gemini API Error or status fallback:", error.message);
    if (error.message === "GEMINI_API_KEY_MISSING") {
      return res.json({ result: fallbackResponses.simplify, simulated: true });
    }
    res.status(500).json({ 
      error: "حدث خطأ أثناء تبسيط المصطلح الطبي.", 
      details: error.message 
    });
  }
});

// --- FILE PERSISTENCE ENGINE (JSON DATABASE) ---
const DB_FILE = path.join(process.cwd(), "clinic_database.json");

interface DBData {
  appointments: any[];
  patientQueue: any[];
  prescriptions: any[];
  clinicSettings: any;
  users: Record<string, string>;
}

const initialDB: DBData = {
  appointments: [
    { id: "1", patientName: "أحمد العتيبي", specialty: "القلب والأوعية الدموية", date: "2026-05-26", time: "10:00 ص", status: "مؤكد", type: "استشارة بالفيديو", cost: 150 },
    { id: "2", patientName: "سارة الشمري", specialty: "الأطفال وحديثي الولادة", date: "2026-05-26", time: "11:30 ص", status: "مؤكد", type: "استشارة بالفيديو", cost: 120 },
    { id: "3", patientName: "محمد الهاشمي", specialty: "الطب الباطني", date: "2026-05-27", time: "01:00 م", status: "قيد الانتظار", type: "مراجعة تقرير", cost: 80 },
    { id: "4", patientName: "ريما الدوسري", specialty: "الجلدية والتجميل", date: "2026-05-28", time: "04:15 م", status: "مؤكد", type: "استشارة بالفيديو", cost: 180 },
  ],
  patientQueue: [
    { id: "Q1", patientName: "خالد الحربي", tickerNumber: "A-12", status: "في العيادة الافتراضية الآن", estTime: "الآن", complaint: "صداع حاد مع دوار" },
    { id: "Q2", patientName: "مريم العسيري", tickerNumber: "A-13", status: "التالي", estTime: "بعد 10 دقائق", complaint: "مراجعة فحص الدم والسكري" },
    { id: "Q3", patientName: "يوسف القحطاني", tickerNumber: "A-14", status: "منتظر", estTime: "بعد 25 دقيقة", complaint: "سعال جاف وصعوبة تنفس" },
  ],
  prescriptions: [
    { id: "PR-201", patientName: "أحمد العتيبي", date: "2026-05-25", medicines: ["Concor 5mg - حبة صباحاً كعلاج لضغط الدم", "Lipitor 20mg - حبة ليلاً لخفض الدهون"], status: "مرسلة للصيدلية" }
  ],
  clinicSettings: {
    clinicName: "المنصة الرعاية الصحية والذكية",
    drName: "د. سليمان خالد",
    specialization: "استشاري الأمراض الباطنية والغدد الصماء",
    isLive: true,
    consultationFee: 150,
    currency: "USD"
  },
  users: {
    "admin@clinic.com": "123456"
  }
};

// Safe load helper
function getDB(): DBData {
  try {
    if (fs.existsSync(DB_FILE)) {
      const data = fs.readFileSync(DB_FILE, "utf-8");
      return JSON.parse(data);
    } else {
      fs.writeFileSync(DB_FILE, JSON.stringify(initialDB, null, 2), "utf-8");
      return initialDB;
    }
  } catch (error) {
    console.warn("Could not read/write clinic_database.json, falling back to memory database:", error);
    return initialDB;
  }
}

// Safe save helper
function saveDB(data: DBData) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), "utf-8");
  } catch (error) {
    console.error("Failed to write to file database:", error);
  }
}

// --- DATA READ/WRITE APIs ---

app.get("/api/clinic/data", (req, res) => {
  const db = getDB();
  res.json({
    appointments: db.appointments,
    patientQueue: db.patientQueue,
    prescriptions: db.prescriptions,
    clinicSettings: db.clinicSettings
  });
});

app.post("/api/clinic/appointment/book", (req, res) => {
  const { patientName, specialty, date, time, type, cost } = req.body;
  if (!patientName || !specialty || !date || !time) {
    return res.status(400).json({ error: "الرجاء تعبئة كامل بيانات الموعد." });
  }

  const db = getDB();
  const newApp = {
    id: String(db.appointments.length + 1),
    patientName,
    specialty,
    date,
    time,
    status: "مؤكد",
    type: type || "استشارة بالفيديو",
    cost: Number(cost) || 150
  };
  
  db.appointments.unshift(newApp);
  saveDB(db);
  res.json({ success: true, appointment: newApp, appointments: db.appointments });
});

app.post("/api/clinic/prescription/create", (req, res) => {
  const { patientName, medicines, signature, pharmacySent, diagnosis } = req.body;
  if (!patientName || !medicines || medicines.length === 0) {
    return res.status(400).json({ error: "الرجاء إدخال اسم المريض وقائمة الأدوية." });
  }

  const db = getDB();
  const newPres = {
    id: `PR-${Math.floor(100 + Math.random() * 900)}`,
    patientName,
    date: new Date().toISOString().split('T')[0],
    medicines,
    status: pharmacySent ? "تم التسليم للصيدلية" : "جاهزة وبانتظارك",
    signature: signature || `RX-VERIFIED-${Math.floor(100000 + Math.random() * 900000).toString(16).toUpperCase()}-SEC`,
    pharmacySent: !!pharmacySent,
    diagnosis: diagnosis || ""
  };

  db.prescriptions.unshift(newPres);
  saveDB(db);
  res.json({ success: true, prescription: newPres, prescriptions: db.prescriptions });
});

app.post("/api/clinic/settings/update", (req, res) => {
  const { clinicName, drName, specialization, isLive, consultationFee, currency } = req.body;
  const db = getDB();

  db.clinicSettings = {
    ...db.clinicSettings,
    clinicName: clinicName || db.clinicSettings.clinicName,
    drName: drName || db.clinicSettings.drName,
    specialization: specialization || db.clinicSettings.specialization,
    isLive: isLive !== undefined ? isLive : db.clinicSettings.isLive,
    consultationFee: consultationFee !== undefined ? Number(consultationFee) : db.clinicSettings.consultationFee,
    currency: currency || db.clinicSettings.currency
  };

  saveDB(db);
  res.json({ success: true, clinicSettings: db.clinicSettings });
});

// --- LIVE BACKEND AUTHENTICATION APIs ---

app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "الرجاء إدخال البريد الإلكتروني وكلمة السر الحالية." });
  }

  const db = getDB();
  const lowerEmail = email.trim().toLowerCase();

  const storedPassword = db.users[lowerEmail];
  if (storedPassword && storedPassword === password) {
    return res.json({ success: true, message: "تم تسجيل الدخول بنجاح" });
  } else {
    return res.status(401).json({ error: "البريد الإلكتروني أو كلمة السر غير صحيحة." });
  }
});

app.post("/api/auth/register", (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "الرجاء تعبئة كامل تفاصيل الحساب الجديد." });
  }

  const db = getDB();
  const lowerEmail = email.trim().toLowerCase();

  if (db.users[lowerEmail]) {
    return res.status(400).json({ error: "هذا البريد الإلكتروني مسجل بالفعل في قاعدة البيانات." });
  }

  db.users[lowerEmail] = password;
  saveDB(db);

  res.json({ success: true, message: "تم تسجيل حساب وعيادة جديدة بنجاح في قاعدة البيانات" });
});

// Setup Vite development middleware in development, serve static in production
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Smart Healthcare Server is listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
