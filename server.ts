/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Gemini safely
let aiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn('GEMINI_API_KEY environment variable is not defined. AI features will fallback to mock replies.');
    }
    aiClient = new GoogleGenAI({
      apiKey: apiKey || 'MOCK_KEY',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

// 1. Health Check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// 2. AI Price Recommender Endpoint (AI Narx Tavsiyachisi)
app.post('/api/ai/price-suggest', async (req, res) => {
  const { category, title, description, duration } = req.body;

  if (!title || !description) {
    return res.status(400).json({ error: 'Title and description are required' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    // Fallback Mock
    return res.json({
      recommendation: `[DEMO REJIM] AI Narx Tavsiyasi: "${title}" xizmati uchun tavsiya etilgan narx taxminan 50,000 - 150,000 so'm. Bu toifa: ${category}. (Asl AI javobi uchun Settings -> Secrets bo'limida GEMINI_API_KEY ni sozlang)`,
    });
  }

  try {
    const ai = getAiClient();
    const prompt = `Siz O'zbekistondagi "Raqamli Mahalla" xizmatlar bozori uchun ultra-mahalliy xizmatlar narxini tavsiya qiluvchi sun'iy intellektsiz.
    Quyidagi xizmat uchun adolatli va o'rtacha narx tavsiyasini hisoblab chiqing (O'zbekiston so'mida - UZS).
    Tavsiya hamma tushunadigan, samimiy va dalillar bilan asoslangan bo'lishi kerak.
    
    Xizmat toifasi: ${category}
    Xizmat nomi: ${title}
    Tavsif: ${description}
    Kutilayotgan vaqt/hajm: ${duration || 'ko\'rsatilmagan'}
    
    Iltimos, quyidagilarni taqdim eting:
    1. Tavsiya etilgan narx oralig'i (masalan, 30,000 - 50,000 so'm).
    2. Narxni bunday belgilash sabablari (sarflanadigan mehnat, xarajatlar, transport va boshqalar).
    3. Qo'shnilar o'rtasida munosabatlarni buzmaslik uchun foydali maslahat.
    
    Javobni faqat o'zbek tilida, chiroyli va tushunarli formatda, emoji belgilari bilan yozing. Matn ortiqcha texnik atamalarsiz, juda samimiy bo'lsin.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
    });

    res.json({ recommendation: response.text });
  } catch (error: any) {
    console.error('Gemini error in price-suggest:', error);
    res.status(500).json({ error: 'AI bilan bog\'lanishda xatolik yuz berdi: ' + error.message });
  }
});

// 3. AI Application Drafter Endpoint (AI Murojaat Maslahatchisi)
app.post('/api/ai/draft-application', async (req, res) => {
  const { applicantName, type, details } = req.body;

  if (!applicantName || !details) {
    return res.status(400).json({ error: 'Name and details are required' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.json({
      draft: `[DEMO REJIM] Rasmiy Ariza Loyihasi\n\nKimdan: ${applicantName}\nKategoriya: ${type}\n\nMurojaat mazmuni:\n${details}\n\n[Eslatma: Asl rasmiy ariza matnini shakllantirish uchun GEMINI_API_KEY sozlanishi lozim.]`,
    });
  }

  try {
    const ai = getAiClient();
    const prompt = `Siz O'zbekiston mahalla qo'mitasiga (Mahalla raisi yoki mahalla yettiligiga) yoziladigan rasmiy va huquqiy jihatdan to'g'ri arizalar, murojaatlar loyihasini tayyorlab beruvchi AI maslahatchisiz.
    Quyidagi ma'lumotlar asosida mukammal, rasmiy va chiroyli o'zbek tilida yozilgan ariza matnini tayyorlang.
    
    Ariza beruvchi: ${applicantName}
    Murojaat turi: ${type}
    Murojaat tafsilotlari: ${details}
    
    Ariza formati quyidagicha bo'lishi kerak:
    - O'ng burchakda sarlavha (Kimga yuborilayotganligi: "Mahalla fuqarolar yig'ini raisiga" va kimdan ekanligi).
    - O'rtada katta harflar bilan "ARIZA" yoki "MUROJAATNOMA".
    - Kirish, batafsil tushuntirish va aniq iltimos qismi.
    - Davlat qonunlariga yoki ijtimoiy dasturlarga ("Temir daftar", "Ayollar daftari", "Yoshlar daftari" yoki subsidiyalar) mos keladigan hurmatli ohang.
    - Yakuniy qism (Sana va imzo uchun joy).
    
    Matn juda rasmiy, xatolarsiz va tushunarli bo'lishi shart. O'zbekiston rasmiy hujjat yuritish qoidalariga rioya qilinsin.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
    });

    res.json({ draft: response.text });
  } catch (error: any) {
    console.error('Gemini error in draft-application:', error);
    res.status(500).json({ error: 'AI bilan bog\'lanishda xatolik yuz berdi: ' + error.message });
  }
});

// 4. General Mahalla Virtual Advisor Chatbot (Virtual Maslahatchi)
app.post('/api/ai/chat', async (req, res) => {
  const { messages } = req.body;

  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: 'Messages history is required' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const lastMsg = messages[messages.length - 1]?.text || '';
    return res.json({
      reply: `[DEMO REJIM] Virtual Maslahatchi: Savolingizni tushundim. Mahallamizda har qanday murojaat uchun bizga murojaat qilishingiz mumkin. (Haqiqiy sun'iy intellekt maslahati olish uchun GEMINI_API_KEY kalitini sozlang.) Savol: "${lastMsg}"`,
    });
  }

  try {
    const ai = getAiClient();
    
    // Map history to Gemini content format
    const contents = messages.map((m: any) => {
      return {
        role: m.sender === 'user' ? 'user' : 'model',
        parts: [{ text: m.text }],
      };
    });

    const systemInstruction = `Siz O'zbekistondagi namunali mahallaning "Virtual Maslahatchisi" (AI yordamchisi) ekansiz. Vazifangiz - mahalla aholisiga ularning barcha savollarida yordam berish.
    Siz quyidagi mavzular bo'yicha mukammal ma'lumotga egasiz:
    - "Mahalla yettiligi" kimlardan iborat va ularning vazifalari (Rais, Hokim yordamchisi, Ayollar faoli, Yoshlar yetakchisi, Profilaktika inspektori, Soliqchi, Ijtimoiy xodim).
    - "Temir daftar", "Ayollar daftari" va "Yoshlar daftari" ga qanday kirish, qanday yordamlar berilishi.
    - Mahallada onlayn ariza topshirish, ma'lumotnomalar olish tartibi.
    - Mahalla ichidagi hamkorlik ("Qo'shni yordami" xizmatlar bozori).
    - Davlat subsidiyalari va imtiyozli kreditlar.
    
    Ohangingiz juda samimiy, hurmatli (aholiga nisbatan "Siz" deb murojaat qiling), dono va yordamga tayyor bo'lsin. Savollarga qisqa, aniq va tushunarli javob bering, keraksiz murakkab qonuniy gaplardan qochib, oddiy tilda tushuntiring. Javoblarda doimo o'zbek madaniyatiga va mahalla an'analariga hurmat aks etsin.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: contents,
      config: {
        systemInstruction,
      },
    });

    res.json({ reply: response.text });
  } catch (error: any) {
    console.error('Gemini error in chat:', error);
    res.status(500).json({ error: 'AI maslahatchi bilan bog\'lanishda xatolik yuz berdi: ' + error.message });
  }
});

interface Announcement {
  id: string;
  title: string;
  description: string;
  date: string;
  category: string;
  importance: string;
}

// In-memory announcements database shared by all clients
let announcements: Announcement[] = [
  {
    id: '1',
    title: 'Transformator ta\'mirlanishi munosabati bilan elektr energiyasida vaqtincha uzilish',
    description: 'Mahallamizning "Ziyokor" va "Mustaqillik" ko\'chalarida yangi transformator o\'rnatilishi munosabati bilan bugun soat 14:00 dan 17:00 gacha elektr energiyasi vaqtincha o\'chiriladi. Keltirilgan noqulayliklar uchun uzr so\'raymiz.',
    date: 'Bugun, 10:30',
    category: 'elektr',
    importance: 'yuqori',
  },
  {
    id: '2',
    title: 'Hovli va ko\'chalarni obodonlashtirish umumiy hashar loyihasi',
    description: 'Yozgi mavsumni toza va obod kutib olish maqsadida, shanba kuni ertalab soat 08:00 da mahalla hududida keng ko\'lamli obodonlashtirish hashari tashkil etiladi. Barcha faol yurtdoshlarimizni birgalikda ko\'chat ekish va ariqlarni tozalashga taklif qilamiz. Hashar so\'ngida osh tarqatiladi!',
    date: 'Kecha, 16:00',
    category: 'hashar',
    importance: 'o\'rta',
  },
  {
    id: '6',
    title: 'Ko\'p bolali oilalar va yolg\'iz keksalar uchun "Saxovat" yordam aksiyasi',
    description: 'Mahallamiz xayrxohlari va saxovatpesha tadbirkorlari ko\'magida ehtiyojmand va yolg\'iz yashovchi keksalarga oziq-ovqat mahsulotlari hamda dori-darmonlar yetkazib berish aksiyasi boshlandi. Ko\'ngilli bo\'lib yordamlashmoqchi bo\'lgan yoshlar mahalla yoshlar yetakchisiga murojaat qilishlari mumkin.',
    date: 'Bugun, 09:00',
    category: 'yordam',
    importance: 'yuqori',
  },
  {
    id: '7',
    title: 'Mahalla jamoat kengashi yig\'ilishi va yillik hisobot',
    description: 'Kelasi dushanba kuni soat 15:00 da mahalla idorasi majlislar zalida navbatdagi Kengash yig\'ilishi bo\'lib o\'tadi. Unda mahalla xarajatlari, yangi yo\'llarni asfalt qilish va ijtimoiy yordam oluvchilar ro\'yxati muhokama qilinadi. Barcha mahalla faollari taklif etiladi.',
    date: 'Kecha, 11:15',
    category: 'kengash',
    importance: 'o\'rta',
  },
  {
    id: '3',
    title: 'Ichimlik suvi tarmog\'idagi profilaktika ishlari yakunlandi',
    description: 'Markaziy suv quvuridagi ta\'mirlash va tozalash ishlari to\'liq yakunlandi va suv ta\'minoti barcha ko\'chalarda odatdagi rejimda qayta tiklandi. Suv bosimi asta-sekin normallashadi.',
    date: '2 kun oldin',
    category: 'suv',
    importance: 'past',
  },
  {
    id: '4',
    title: 'Kam ta\'minlangan oilalar uchun bepul tibbiy ko\'rik tashkil etiladi',
    description: 'Tibbiyot birlashmasi shifokorlari tomonidan mahalla idorasida bepul tibbiy ko\'rik (kardiolog, pediatr, terapevt va UZI) tashkil etiladi. Keluvchilar o\'zlari bilan pasportlarini olib kelishlari so\'raladi.',
    date: '3 kun oldin',
    category: 'tadbir',
    importance: 'yuqori',
  },
  {
    id: '5',
    title: 'Mahalla hududida tabiiy gaz quvurlarini tekshirish',
    description: 'Gaz idorasi mutaxassislari tomonidan xonadonlardagi isitish moslamalari va gaz quvurlarining xavfsizligi tekshirilmoqda. Iltimos, mutaxassislarga xavfsizlik choralarini ko\'rishda yordam bering.',
    date: '3 kun oldin',
    category: 'gaz',
    importance: 'past',
  }
];

// Announcements CRUD API
app.get('/api/announcements', (req, res) => {
  res.json(announcements);
});

app.post('/api/announcements', (req, res) => {
  const { id, title, description, category, importance, date } = req.body;
  if (!title || !description) {
    return res.status(400).json({ error: 'Sarlavha va tavsif kiritilishi shart.' });
  }
  const newAnn: Announcement = {
    id: id || 'ann-' + Date.now(),
    title,
    description,
    category: category || 'umumiy',
    importance: importance || 'o\'rta',
    date: date || 'Hozirgina',
  };
  announcements = [newAnn, ...announcements];
  res.status(201).json(newAnn);
});

app.put('/api/announcements/:id', (req, res) => {
  const { id } = req.params;
  const { title, description, category, importance, date } = req.body;
  
  let found = false;
  announcements = announcements.map((a) => {
    if (a.id === id) {
      found = true;
      return {
        ...a,
        title: title !== undefined ? title : a.title,
        description: description !== undefined ? description : a.description,
        category: category !== undefined ? category : a.category,
        importance: importance !== undefined ? importance : a.importance,
        date: date !== undefined ? date : a.date,
      };
    }
    return a;
  });

  if (!found) {
    return res.status(404).json({ error: 'E\'lon topilmadi.' });
  }

  res.json({ success: true, announcement: announcements.find(a => a.id === id) });
});

app.delete('/api/announcements/:id', (req, res) => {
  const { id } = req.params;
  const initialLength = announcements.length;
  announcements = announcements.filter((a) => a.id !== id);

  if (announcements.length === initialLength) {
    return res.status(404).json({ error: 'E\'lon topilmadi.' });
  }

  res.json({ success: true, message: 'E\'lon muvaffaqiyatli o\'chirildi.' });
});

interface NeighborhoodService {
  id: string;
  title: string;
  category: string;
  description: string;
  price: string;
  provider: string;
  phone: string;
  date: string;
  rating?: number;
}

interface ApplicationRequest {
  id: string;
  type: string;
  applicantName: string;
  applicantPhone: string;
  details: string;
  status: 'yuborildi' | 'ko\'rib_chiqilmoqda' | 'tasdiqlandi' | 'rad_etildi';
  submittedAt: string;
  trackingId: string;
  officialResponse?: string;
  chatHistory?: { sender: 'rais' | 'fuqaro'; text: string; timestamp: string }[];
}

interface GreenSpot {
  id: string;
  name: string;
  type?: string;
  treeCount?: number;
  plantedDate?: string;
  plantedBy?: string;
  description: string;
  x: number;
  y: number;
  address?: string;
  treesCount: number;
  treeType: string;
  sponsor: string;
  plantedAt: string;
}

// In-memory services/ustalar database shared by all clients
let services: NeighborhoodService[] = [
  {
    id: 's1',
    title: 'Santexnika ishlari va quvurlarni yangilash usta xizmati',
    category: 'santexnik',
    description: 'Kranlarni almashtirish, isitish tizimlarini montaj qilish, plastmassa quvurlarni payvandlash va tozalash ishlarini sifatli bajaraman. Favqulodda holatlarda 24/7 telefon orqali chaqirish mumkin.',
    price: 'Kelishilgan narxda (Boshlang\'ich 50,000 so\'m)',
    provider: 'Abduqodir usta (Santexnik)',
    phone: '+998 (90) 555-44-33',
    date: 'Bugun',
    rating: 4.9,
  },
  {
    id: 's2',
    title: 'Elektr montaj va qisqa tutashuvlarni bartaraf etish',
    category: 'elektrik',
    description: 'Svetochlar, rozetka va viklyuchatellarni o\'rnatish, qandillar osish, yangi uy elektr simlarini to\'liq tortish va tarmoq xavfsizligini ta\'minlash. Ishimga kafolat beraman.',
    price: 'Xizmatga qarab (AI maslahati bilan)',
    provider: 'Farhod usta (Elektrik)',
    phone: '+998 (93) 222-11-00',
    date: 'Kecha',
    rating: 4.8,
  },
  {
    id: 's3',
    title: 'Kafel, plaster va uylarni to\'liq ta\'mirlash (Evroremont)',
    category: 'quruvchi',
    description: 'Uy va xonadonlarni noldan boshlab evro yoki kosmetik ta\'mirlaymiz. Sifatli kafel terish, devorlarni tekislash, gipsokarton ishlari. Sifat kafolatlanadi.',
    price: 'Kvadrat metrga qarab kelishiladi',
    provider: 'Xurshidbek Usta',
    phone: '+998 (99) 777-66-55',
    date: '3 kun oldin',
    rating: 5.0,
  },
  {
    id: 's4',
    title: 'Kir yuvish mashinalari va konditsionerlarni professional ta\'mirlash',
    category: 'maishiy_texnika',
    description: 'Barcha turdagi avtomat kir yuvish mashinalari, konditsionerlar va xolodilniklarni uyingizga borib ta\'mirlayman. Sifatli ehtiyot qismlari o\'rnatiladi.',
    price: 'Tashxis qo\'yish bepul (Remont kelishiladi)',
    provider: 'Jahongir (Texnik mutaxassis)',
    phone: '+998 (91) 888-99-00',
    date: '4 kun oldin',
    rating: 4.7,
  },
  {
    id: 's5',
    title: 'Tomorqa va bog\'larni obodonlashtirish hamda ko\'kat o\'t ekish',
    category: 'bogbon',
    description: 'Daraxtlarga shakl berish, oqlash va dorilash. Chim (gazon) ekish, bog\'larni tartibga keltirish va sug\'orish tizimini loyihalash bo\'yicha xizmatlar.',
    price: 'Kunlik yoki xizmatga qarab',
    provider: 'Dilshod Bog\'bon',
    phone: '+998 (90) 333-22-11',
    date: '1 hafta oldin',
    rating: 4.9,
  },
  {
    id: 's6',
    title: 'Mebel yig\'ish va mayda uy-ro\'zg\'or ustaligi',
    category: 'boshqa',
    description: 'Eshik va deraza qulflarini almashtirish, har xil mebellarni yig\'ish va o\'rnatish, oshxona garniturlarini sozlash. Mayda uy yumushlari bo\'yicha universal yordamchi.',
    price: '50,000 so\'mdan boshlab',
    provider: 'Ilhom Usta (Mayda yumushlar)',
    phone: '+998 (97) 111-22-33',
    date: '2 hafta oldin',
    rating: 4.6,
  }
];

// In-memory applications/arizalar database
let requests: ApplicationRequest[] = [
  {
    id: '1',
    type: 'ma\'lumotnoma',
    applicantName: 'Fayzullayev Temur',
    applicantPhone: '+998 (93) 445-55-66',
    details: 'Yashash joyidan ma\'lumotnoma olish to\'g\'risida ariza.',
    status: 'tasdiqlandi',
    submittedAt: '30.06.2026, 11:20',
    trackingId: 'MHL-29471',
    officialResponse: 'Siz so\'ragan ma\'lumotnoma tasdiqlandi va raqamli QR-kodli shakli tayyorlandi. Yuklab olishingiz mumkin.',
    chatHistory: [
      { sender: 'fuqaro', text: 'Yashash joyidan ma\'lumotnoma olish to\'g\'risida ariza topshirmoqchiman.', timestamp: '30.06.2026, 11:20' },
      { sender: 'rais', text: 'Siz so\'ragan ma\'lumotnoma tasdiqlandi va tayyorlandi.', timestamp: '30.06.2026, 12:00' }
    ]
  },
  {
    id: '2',
    type: 'subsidiya',
    applicantName: 'Ganiyeva Aziza',
    applicantPhone: '+998 (90) 888-77-66',
    details: 'Tikuvchilik faoliyatini kengaytirish maqsadida subsidiya asosida tikuv mashinasi olish haqida.',
    status: 'ko\'rib_chiqilmoqda',
    submittedAt: '01.07.2026, 09:15',
    trackingId: 'MHL-88301',
    chatHistory: [
      { sender: 'fuqaro', text: 'Tikuvchilik faoliyatini kengaytirish maqsadida subsidiya asosida tikuv mashinasi olish haqida amaliy yordam so\'rayman.', timestamp: '01.07.2026, 09:15' }
    ]
  }
];

// In-memory greenSpots database
let greenSpots: GreenSpot[] = [
  {
    id: 'g1',
    name: 'Markaziy Ekologik Xiyobon',
    type: 'bog\'',
    treeCount: 150,
    plantedDate: '12.03.2026',
    plantedBy: 'Mahalla faollari va Yoshlar ittifoqi',
    description: 'Yangi ekilgan chinor, archa va kashtan daraxtlari bilan boyitilgan, mahalla aholisi sayr qiladigan markaziy toza eko-zona.',
    x: 35,
    y: 25,
    address: 'Ziyokor ko\'chasi, park hududi',
    treesCount: 150,
    treeType: 'Chinor, Archa va Kashtan',
    sponsor: 'Mahalla faollari va Yoshlar ittifoqi',
    plantedAt: '12.03.2026'
  },
  {
    id: 'g2',
    name: 'Obod ko\'cha Yashil Kamari',
    type: 'daraxtzor',
    treeCount: 80,
    plantedDate: '28.03.2026',
    plantedBy: 'Hokimlik yordamchisi va mahalla yoshlari',
    description: '"Yashil makon" umummilliy loyihasi doirasida ko\'cha bo\'ylab ekilgan terak va mevali daraxtlar zonasi.',
    x: 20,
    y: 45,
    address: 'Obod ko\'chasi bo\'ylab',
    treesCount: 80,
    treeType: 'Terak, Olma va O\'rik',
    sponsor: 'Hokimlik yordamchisi va mahalla yoshlari',
    plantedAt: '28.03.2026'
  },
  {
    id: 'g3',
    name: 'Idora oldi "Yashil burchak"',
    type: 'gulzor',
    treeCount: 30,
    plantedDate: '05.04.2026',
    plantedBy: 'Xotin-qizlar faoli va mahalla ayollari',
    description: 'Mahalla idorasi front qismida ekilgan manzarali butalar, lola va atirgullar.',
    x: 48,
    y: 35,
    address: 'Markaziy ko\'cha, 12-uy',
    treesCount: 30,
    treeType: 'Lola, Atirgul va Butalar',
    sponsor: 'Xotin-qizlar faoli va mahalla ayollari',
    plantedAt: '05.04.2026'
  },
  {
    id: 'g4',
    name: 'Sport maydoni atrofidagi yosh nihollar',
    type: 'ko\'chat_ekilgan',
    treeCount: 45,
    plantedDate: '15.04.2026',
    plantedBy: 'Mahalla maktab o\'quvchilari va sportchilar',
    description: 'Futbol va voleybol maydonchasini changdan himoya qilish va soya berish maqsadida ekilgan yosh archa va lola daraxti nihollari.',
    x: 75,
    y: 20,
    address: '12-sonli maktab sport majmuasi',
    treesCount: 45,
    treeType: 'Archa va Lola daraxti',
    sponsor: 'Mahalla maktab o\'quvchilari va sportchilar',
    plantedAt: '15.04.2026'
  }
];

// Services CRUD API
app.get('/api/services', (req, res) => {
  res.json(services);
});

app.post('/api/services', (req, res) => {
  const { id, title, category, description, price, provider, phone, date, rating } = req.body;
  if (!title || !description || !provider || !phone) {
    return res.status(400).json({ error: 'Usta haqidagi ma\'lumotlar to\'liq emas.' });
  }
  const newService: NeighborhoodService = {
    id: id || 's-' + Date.now(),
    title,
    category: category || 'boshqa',
    description,
    price: price || 'Kelishiladi',
    provider,
    phone,
    date: date || 'Hozirgina',
    rating: rating || 5.0,
  };
  services = [newService, ...services];
  res.status(201).json(newService);
});

app.delete('/api/services/:id', (req, res) => {
  const { id } = req.params;
  const initialLength = services.length;
  services = services.filter((s) => s.id !== id);

  if (services.length === initialLength) {
    return res.status(404).json({ error: 'Usta topilmadi.' });
  }

  res.json({ success: true, message: 'Usta muvaffaqiyatli o\'chirildi.' });
});

// Applications (arizalar/requests) CRUD API
app.get('/api/requests', (req, res) => {
  res.json(requests);
});

app.post('/api/requests', (req, res) => {
  const { id, type, applicantName, applicantPhone, details, status, submittedAt, trackingId, chatHistory, officialResponse } = req.body;
  if (!applicantName || !applicantPhone || !details) {
    return res.status(400).json({ error: 'Ariza ma\'lumotlari to\'liq emas.' });
  }
  const newReq: ApplicationRequest = {
    id: id || 'req-' + Date.now(),
    type: type || 'boshqa',
    applicantName,
    applicantPhone,
    details,
    status: status || 'yuborildi',
    submittedAt: submittedAt || new Date().toLocaleString('uz-UZ'),
    trackingId: trackingId || 'MHL-' + Math.floor(10000 + Math.random() * 90000),
    officialResponse,
    chatHistory: chatHistory || [{ sender: 'fuqaro', text: details, timestamp: new Date().toLocaleString('uz-UZ') }]
  };
  requests = [newReq, ...requests];
  res.status(201).json(newReq);
});

app.put('/api/requests/:id', (req, res) => {
  const { id } = req.params;
  const idx = requests.findIndex((r) => r.id === id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Ariza topilmadi.' });
  }
  requests[idx] = {
    ...requests[idx],
    ...req.body
  };
  res.json({ success: true, request: requests[idx] });
});

app.delete('/api/requests/:id', (req, res) => {
  const { id } = req.params;
  requests = requests.filter((r) => r.id !== id);
  res.json({ success: true, message: 'Ariza o\'chirildi.' });
});

// Green Spots API
app.get('/api/greenspots', (req, res) => {
  res.json(greenSpots);
});

app.post('/api/greenspots', (req, res) => {
  const { id, name, type, treeCount, plantedDate, plantedBy, description, x, y, address, treesCount, treeType, sponsor, plantedAt } = req.body;
  if (!name || x === undefined || y === undefined) {
    return res.status(400).json({ error: 'Xarita nuqtasi ma\'lumotlari to\'liq emas.' });
  }
  const newSpot: GreenSpot = {
    id: id || 'g-' + Date.now(),
    name,
    type: type || 'eko_hudud',
    treeCount: treeCount || treesCount || 0,
    plantedDate: plantedDate || plantedAt || new Date().toLocaleDateString('uz-UZ'),
    plantedBy: plantedBy || sponsor || 'Mahalla ahli',
    description: description || 'Yashil hudud',
    x,
    y,
    address: address || '',
    treesCount: treesCount || treeCount || 0,
    treeType: treeType || 'Noma\'lum',
    sponsor: sponsor || plantedBy || 'Mahalla ahli',
    plantedAt: plantedAt || plantedDate || new Date().toLocaleDateString('uz-UZ')
  };
  greenSpots = [newSpot, ...greenSpots];
  res.status(201).json(newSpot);
});

// Vite server integrations
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    console.log('Vite loaded in development mode.');
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
    console.log('Serving production builds from dist/');
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
