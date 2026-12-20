import { DEFAULT_PLANS } from "../../../config/plans.config";
import type {
  Chapter,
  Language,
  PlanRecord,
  QuestionItem,
  Subject,
  Topic,
  TopicContent,
  TopicProgress,
  UserProfile,
} from "../types";

export const DEMO_USER_ID = "00000000-0000-4000-8000-000000000001";
export const DEMO_SUBJECT_ID = "00000000-0000-4000-8000-000000000101";

export const DEFAULT_PLAN_RECORDS: PlanRecord[] = Object.values(DEFAULT_PLANS).map((p) => ({
  slug: p.slug,
  name: p.name,
  tagline: p.tagline,
  priceInr: p.priceInr,
  billingCycle: p.billingCycle,
  limits: { ...p.limits },
  features: [...p.features],
  isActive: true,
}));

export function createDemoProfile(userId = DEMO_USER_ID, email = "aarav.sharma@studymitra.example"): UserProfile {
  const today = new Date().toISOString().slice(0, 10);
  return {
    id: userId,
    email,
    fullName: "Aarav Sharma",
    nickname: "Aarav_Class10",
    classLevel: "class_10",
    preferredLanguage: "en",
    examGoal: "CBSE Class 10 Boards",
    role: "admin",
    planSlug: "free",
    xp: 260,
    level: 2,
    streakDays: 4,
    lastActiveDate: today,
    leaderboardOptIn: true,
    onboardingCompleted: true,
    tourCompleted: false,
    badges: ["first_step", "streak_3"],
    createdAt: new Date(Date.now() - 4 * 86400_000).toISOString(),
  };
}

export function createDemoSubjectBundle(userId = DEMO_USER_ID) {
  const subject: Subject = {
    id: DEMO_SUBJECT_ID,
    userId,
    title: "Class 10 Science (Demo)",
    description: "Light: Reflection & Refraction + Acids, Bases & Salts — ready to explore in English, हिंदी & Hinglish.",
    classLevel: "class_10",
    examGoal: "CBSE Board Exam",
    accentColor: "#4F46E5",
    isDemo: true,
    createdAt: new Date(Date.now() - 3 * 86400_000).toISOString(),
  };

  const ch1Id = "00000000-0000-4000-8000-000000000201";
  const ch2Id = "00000000-0000-4000-8000-000000000202";

  const chapters: Chapter[] = [
    {
      id: ch1Id,
      subjectId: DEMO_SUBJECT_ID,
      userId,
      title: "Chapter 1: Light — Reflection & Refraction",
      summary: "Mirror formula, spherical mirrors, Snell's law, lenses and power of a lens.",
      orderIndex: 0,
    },
    {
      id: ch2Id,
      subjectId: DEMO_SUBJECT_ID,
      userId,
      title: "Chapter 2: Acids, Bases & Salts",
      summary: "Indicators, pH scale, neutralization reactions and everyday chemical salts.",
      orderIndex: 1,
    },
  ];

  const t1Id = "00000000-0000-4000-8000-000000000301";
  const t2Id = "00000000-0000-4000-8000-000000000302";
  const t3Id = "00000000-0000-4000-8000-000000000303";
  const t4Id = "00000000-0000-4000-8000-000000000304";

  const topics: Topic[] = [
    {
      id: t1Id,
      chapterId: ch1Id,
      subjectId: DEMO_SUBJECT_ID,
      userId,
      title: "Laws of Reflection & Spherical Mirrors",
      subtopics: ["Angle of incidence & reflection", "Concave vs Convex mirrors", "Mirror Formula & Magnification"],
      sourcePages: [1, 2, 3, 4],
      weightage: 8,
      orderIndex: 0,
      isCompleted: true,
    },
    {
      id: t2Id,
      chapterId: ch1Id,
      subjectId: DEMO_SUBJECT_ID,
      userId,
      title: "Refraction, Snell's Law & Lenses",
      subtopics: ["Refractive index", "Convex & Concave lens", "Lens formula & Power (Dioptre)"],
      sourcePages: [5, 6, 7, 8],
      weightage: 7,
      orderIndex: 1,
      isCompleted: false,
    },
    {
      id: t3Id,
      chapterId: ch2Id,
      subjectId: DEMO_SUBJECT_ID,
      userId,
      title: "Indicators, pH Scale & Neutralization",
      subtopics: ["Litmus & Phenolphthalein", "pH 0–14 scale", "Acid + Base → Salt + Water"],
      sourcePages: [9, 10, 11],
      weightage: 8,
      orderIndex: 0,
      isCompleted: false,
    },
    {
      id: t4Id,
      chapterId: ch2Id,
      subjectId: DEMO_SUBJECT_ID,
      userId,
      title: "Common Salts & Everyday Chemistry",
      subtopics: ["Baking soda & Washing soda", "Bleaching powder", "Plaster of Paris"],
      sourcePages: [12, 13, 14],
      weightage: 6,
      orderIndex: 1,
      isCompleted: false,
    },
  ];

  const contents = buildSeedContents(userId, [t1Id, t2Id, t3Id, t4Id]);
  const questions = buildSeedQuestions(userId, [t1Id, t2Id, t3Id, t4Id]);
  const progress: TopicProgress[] = [
    {
      id: "00000000-0000-4000-8000-000000000401",
      userId,
      subjectId: DEMO_SUBJECT_ID,
      topicId: t1Id,
      completed: true,
      masteryScore: 85,
      needsRevision: false,
      weakConcepts: [],
      lastStudiedAt: new Date(Date.now() - 86400_000).toISOString(),
    },
    {
      id: "00000000-0000-4000-8000-000000000402",
      userId,
      subjectId: DEMO_SUBJECT_ID,
      topicId: t2Id,
      completed: false,
      masteryScore: 45,
      needsRevision: true,
      weakConcepts: ["Sign convention for concave lens", "Dioptre formula"],
      lastStudiedAt: new Date(Date.now() - 2 * 86400_000).toISOString(),
    },
  ];

  return { subject, chapters, topics, contents, questions, progress };
}

function buildSeedContents(userId: string, topicIds: [string, string, string, string]): TopicContent[] {
  const [t1, t2, t3, t4] = topicIds;
  const now = new Date().toISOString();

  const entries: TopicContent[] = [
    // ================= TOPIC 1: REFLECTION =================
    {
      id: `tc_${t1}_en`,
      topicId: t1,
      userId,
      language: "en",
      whyItMatters:
        "From your bathroom mirror to car headlights and dentist tools, curved mirrors bend light to form magnified or wide-angle images. Numerical problems on the mirror formula carry 3–5 marks every year in board exams.",
      sections: [
        {
          heading: "1. Two Laws of Reflection",
          explanation:
            "When a light ray strikes a smooth polished surface and bounces back into the same medium, it follows two strict rules: (1) the angle of incidence ($i$) equals the angle of reflection ($r$), and (2) the incident ray, reflected ray, and normal at the point of incidence all lie in the same flat plane.",
          analogy:
            "Think of bouncing a cricket ball gently against a smooth wall: if you throw it at 30° from the perpendicular line, it bounces back at exactly 30° on the other side.",
          steps: [
            "Draw the normal line perpendicular ($90^\\circ$) to the mirror at the strike point.",
            "Measure angle $i$ between the incoming ray and the normal.",
            "The reflected ray leaves at angle $r = i$ on the opposite side of the normal.",
          ],
          sourcePages: [1, 2],
        },
        {
          heading: "2. Concave vs Convex Spherical Mirrors",
          explanation:
            "A concave mirror curves inward like a cave and converges parallel rays to a real focus in front of it. A convex mirror bulges outward, diverges light, and always forms a smaller, erect virtual image behind the mirror — giving drivers a wide field of view.",
          table: {
            headers: ["Property", "Concave Mirror", "Convex Mirror"],
            rows: [
              ["Reflecting surface", "Curved inward", "Bulging outward"],
              ["Focus (F)", "Real, in front ($f < 0$)", "Virtual, behind ($f > 0$)"],
              ["Common uses", "Torches, shaving mirror, dentist", "Vehicle rear-view wing mirrors"],
            ],
          },
          sourcePages: [2, 3],
        },
        {
          heading: "3. Mirror Formula & Magnification",
          explanation:
            "Using the New Cartesian Sign Convention (object on the left so $u$ is negative), the focal length $f$, object distance $u$, and image distance $v$ are connected by a simple reciprocal equation.",
          formulaLatex: "\\frac{1}{f} = \\frac{1}{v} + \\frac{1}{u} \\qquad\\text{and}\\qquad m = \\frac{h'}{h} = -\\frac{v}{u}",
          steps: [
            "Always put $u$ as negative (object placed to the left of pole $P$).",
            "Take $f$ negative for a concave mirror and positive for a convex mirror.",
            "If magnification $m$ is negative, the image is real and inverted; if positive, virtual and erect.",
          ],
          sourcePages: [3, 4],
        },
      ],
      keyTerms: [
        { term: "Principal Focus (F)", definition: "The point on the principal axis where parallel rays meet (concave) or appear to diverge from (convex) after reflection." },
        { term: "Focal Length (f)", definition: "Distance between the pole P and principal focus F; equals half the radius of curvature ($f = R/2$)." },
        { term: "Magnification (m)", definition: "Ratio of image height to object height ($h'/h$). Negative means inverted, positive means upright." },
        { term: "Pole (P)", definition: "The exact geometric center of the spherical mirror's reflecting surface." },
      ],
      diagrams: [
        {
          title: "Ray Path in a Concave Mirror (Object beyond C)",
          caption: "Steps showing how two light rays locate a real, inverted image between F and C.",
          svgSteps: [
            { label: "1. Parallel Ray", detail: "Travels parallel to principal axis → reflects through Focus (F)." },
            { label: "2. Focus Ray", detail: "Passes through Focus (F) → reflects parallel to axis." },
            { label: "3. Intersection", detail: "Both reflected rays cross between F and C → Real, inverted, diminished image." },
          ],
        },
      ],
      summary: {
        keyPoints: [
          "Angle of incidence always equals angle of reflection ($\angle i = \angle r$) for all mirrors.",
          "Focal length $f = R / 2$ for spherical mirrors with small apertures.",
          "Concave mirror forms real inverted images except when the object is between P and F.",
          "Convex mirror ALWAYS forms a virtual, erect, and diminished image behind the mirror.",
          "Mirror formula is $\\frac{1}{f} = \\frac{1}{v} + \\frac{1}{u}$ with distances measured from Pole P.",
          "Magnification $m = -v/u$: negative $m$ = real & inverted; positive $m$ = virtual & erect.",
        ],
        definitionsAndFormulas: [
          { label: "Mirror Formula", detail: "Relates focal length, image distance & object distance", formulaLatex: "\\frac{1}{f} = \\frac{1}{v} + \\frac{1}{u}" },
          { label: "Linear Magnification", detail: "Image height over object height", formulaLatex: "m = \\frac{h'}{h} = -\\frac{v}{u}" },
          { label: "Focal Length & Radius", detail: "Valid for small aperture mirrors", formulaLatex: "f = \\frac{R}{2}" },
        ],
        mnemonic: "CON-CAVE = Rays CON-verge inside a CAVE ($f$ is negative). CON-VEX = VEXing wide rear-view ($f$ is positive, Virtual & Erect).",
        likelyExamQuestions: [
          "Why do we prefer a convex mirror as a rear-view mirror in vehicles? (2 marks)",
          "An object 4 cm high is placed 25 cm in front of a concave mirror of focal length 15 cm. Find image position and height. (4 marks)",
          "Draw a ray diagram when an object is placed between Pole P and Focus F of a concave mirror. (3 marks)",
          "Define principal focus of a concave mirror and state the relation between R and f. (2 marks)",
        ],
        sixtySecondCard: {
          headline: "60-Sec Check: Reflection & Mirrors",
          bullets: [
            "Check signs first: $u$ is ALWAYS negative.",
            "Concave $f < 0$; Convex $f > 0$.",
            "Mirror formula has a PLUS sign: $1/v + 1/u = 1/f$.",
            "Real image $\\Rightarrow$ $m < 0$; Virtual image $\\Rightarrow$ $m > 0$.",
          ],
        },
      },
      version: 1,
      updatedAt: now,
    },
    {
      id: `tc_${t1}_hi`,
      topicId: t1,
      userId,
      language: "hi",
      whyItMatters:
        "बाथरूम के शीशे से लेकर गाड़ी की हेडलाइट और डॉक्टर के उपकरण तक, गोलीय दर्पण (Spherical Mirrors) प्रकाश को मोड़कर बड़ा या चौड़ा प्रतिबिंब बनाते हैं। बोर्ड परीक्षा में दर्पण सूत्र (Mirror Formula) पर आधारित प्रश्न हर साल 3 से 5 अंक के आते हैं।",
      sections: [
        {
          heading: "1. प्रकाश के परावर्तन के दो नियम (Laws of Reflection)",
          explanation:
            "जब प्रकाश की किरण किसी चिकनी सतह से टकराकर उसी माध्यम में वापस लौटती है, तो दो नियम लागू होते हैं: (1) आपतन कोण ($i$) हमेशा परावर्तन कोण ($r$) के बराबर होता है, और (2) आपतित किरण, परावर्तित किरण और अभिलंब (Normal) एक ही तल में होते हैं।",
          analogy:
            "जैसे क्रिकेट की गेंद दीवार से 30° के कोण पर टकराती है, तो वह दूसरी तरफ ठीक 30° के कोण पर ही वापस उछलती है।",
          steps: [
            "टकराने वाले बिंदु पर दर्पण के लंबवत ($90^\\circ$) अभिलंब (Normal) खींचें।",
            "आने वाली किरण और अभिलंब के बीच आपतन कोण $i$ मापें।",
            "परावर्तित किरण दूसरी तरफ ठीक $r = i$ कोण पर जाएगी।",
          ],
          sourcePages: [1, 2],
        },
        {
          heading: "2. अवतल (Concave) बनाम उत्तल (Convex) दर्पण",
          explanation:
            "अवतल दर्पण अंदर की ओर धँसा होता है और किरणों को एक बिंदु पर इकट्ठा (Converge) करता है। उत्तल दर्पण बाहर की ओर उभरा होता है और हमेशा छोटा व सीधा आभासी प्रतिबिंब (Virtual Image) बनाता है।",
          table: {
            headers: ["गुण", "अवतल दर्पण (Concave)", "उत्तल दर्पण (Convex)"],
            rows: [
              ["परावर्तक सतह", "अंदर की ओर मुड़ी हुई", "बाहर की ओर उभरी हुई"],
              ["फोकस दूरी (f)", "ऋणात्मक ($f < 0$)", "धनात्मक ($f > 0$)"],
              ["मुख्य उपयोग", "टॉर्च, दाढ़ी बनाने का शीशा, डेंटिस्ट", "गाड़ियों का साइड/रियर-व्यू मिरर"],
            ],
          },
          sourcePages: [2, 3],
        },
        {
          heading: "3. दर्पण सूत्र और आवर्धन (Mirror Formula & Magnification)",
          explanation:
            "नई कार्तीय चिह्न परिपाटी (Sign Convention) के अनुसार वस्तु हमेशा बाईं ओर रखी जाती है, इसलिए $u$ हमेशा ऋणात्मक (negative) होता है।",
          formulaLatex: "\\frac{1}{f} = \\frac{1}{v} + \\frac{1}{u} \\qquad\\text{तथा}\\qquad m = \\frac{h'}{h} = -\\frac{v}{u}",
          steps: [
            "वस्तु की दूरी $u$ को हमेशा ऋणात्मक लें।",
            "अवतल दर्पण के लिए $f$ ऋणात्मक और उत्तल दर्पण के लिए $f$ धनात्मक लें।",
            "यदि आवर्धन $m$ ऋणात्मक है तो प्रतिबिंब वास्तविक व उल्टा होगा; धनात्मक होने पर आभासी व सीधा।",
          ],
          sourcePages: [3, 4],
        },
      ],
      keyTerms: [
        { term: "मुख्य फोकस (Principal Focus)", definition: "मुख्य अक्ष पर वह बिंदु जहाँ समानांतर किरणें परावर्तन के बाद मिलती हैं या मिलती हुई प्रतीत होती हैं।" },
        { term: "फोकस दूरी (Focal Length, f)", definition: "ध्रुव (Pole) और फोकस के बीच की दूरी; यह वक्रता त्रिज्या की आधी होती है ($f = R/2$)।" },
        { term: "आवर्धन (Magnification, m)", definition: "प्रतिबिंब की ऊँचाई और वस्तु की ऊँचाई का अनुपात ($h'/h$)।" },
        { term: "ध्रुव (Pole, P)", definition: "गोलीय दर्पण के परावर्तक पृष्ठ का मध्य बिंदु।" },
      ],
      diagrams: [
        {
          title: "अवतल दर्पण में किरण आरेख (वस्तु C से परे)",
          caption: "दो परावर्तित किरणों से वास्तविक और उल्टे प्रतिबिंब का निर्माण।",
          svgSteps: [
            { label: "1. समानांतर किरण", detail: "मुख्य अक्ष के समानांतर आती है → परावर्तन के बाद फोकस (F) से गुजरती है।" },
            { label: "2. फोकस किरण", detail: "फोकस (F) से होकर आती है → परावर्तन के बाद समानांतर हो जाती है।" },
            { label: "3. कटान बिंदु", detail: "दोनों किरणें F और C के बीच मिलती हैं → वास्तविक, उल्टा और छोटा प्रतिबिंब।" },
          ],
        },
      ],
      summary: {
        keyPoints: [
          "परावर्तन में हमेशा आपतन कोण = परावर्तन कोण ($\angle i = \angle r$) होता है।",
          "छोटे द्वारक के गोलीय दर्पणों के लिए $f = R/2$ होता है।",
          "अवतल दर्पण वास्तविक और उल्टा प्रतिबिंब बनाता है (केवल P और F के बीच रखने पर आभासी व बड़ा)।",
          "उत्तल दर्पण हमेशा छोटा, सीधा और आभासी प्रतिबिंब दर्पण के पीछे बनाता है।",
          "दर्पण सूत्र $\\frac{1}{f} = \\frac{1}{v} + \\frac{1}{u}$ में सभी दूरियाँ ध्रुव P से मापी जाती हैं।",
        ],
        definitionsAndFormulas: [
          { label: "दर्पण सूत्र (Mirror Formula)", detail: "f, v और u के बीच संबंध", formulaLatex: "\\frac{1}{f} = \\frac{1}{v} + \\frac{1}{u}" },
          { label: "आवर्धन (Magnification)", detail: "प्रतिबिंब और वस्तु के आकार की तुलना", formulaLatex: "m = \\frac{h'}{h} = -\\frac{v}{u}" },
        ],
        mnemonic: "अ से अवतल = अ-सली (Real) प्रतिबिंब और अंदर की ओर; उ से उत्तल = उ-भरा हुआ और साइड मिरर!",
        likelyExamQuestions: [
          "वाहनों में पश्च-दृश्य (Rear-view) दर्पण के रूप में उत्तल दर्पण को वरीयता क्यों दी जाती है? (2 अंक)",
          "15 cm फोकस दूरी के अवतल दर्पण के सामने 25 cm पर रखी 4 cm ऊँची वस्तु का प्रतिबिंब कहाँ बनेगा? (4 अंक)",
          "जब वस्तु P और F के बीच हो तो अवतल दर्पण का किरण आरेख बनाइए। (3 अंक)",
        ],
        sixtySecondCard: {
          headline: "60-सेकंड रिवीज़न: परावर्तन और दर्पण",
          bullets: [
            "$u$ हमेशा negative (बाईं ओर)।",
            "अवतल $f < 0$; उत्तल $f > 0$।",
            "दर्पण सूत्र में PLUS (+) आता है: $1/v + 1/u = 1/f$।",
            "उल्टा प्रतिबिंब $\\Rightarrow$ $m$ negative; सीधा $\\Rightarrow$ $m$ positive।",
          ],
        },
      },
      version: 1,
      updatedAt: now,
    },
    {
      id: `tc_${t1}_hinglish`,
      topicId: t1,
      userId,
      language: "hinglish",
      whyItMatters:
        "Bathroom ke mirror se lekar bike ki headlight aur car ke side mirror tak, sab jagah spherical mirrors use hote hain. Board exams mein mirror formula ke numericals har saal 3–5 marks ke pakke aate hain.",
      sections: [
        {
          heading: "1. Reflection ke 2 Golden Rules",
          explanation:
            "Jab light ray kisi smooth mirror se takra kar wapas aati hai, toh 2 rules follow hote hain: (1) Angle of incidence ($i$) hamesha angle of reflection ($r$) ke barabar hota hai, aur (2) Incident ray, reflected ray aur normal ek hi plane mein hote hain.",
          analogy:
            "Socho aap smooth wall par cricket ball 30° angle par phenkte ho — ball doosri taraf exact 30° par hi bounce hokar wapas aayegi.",
          steps: [
            "Jahan ray takraye wahan $90^\\circ$ par ek Normal line draw karo.",
            "Incoming ray aur Normal ke beech angle $i$ measure karo.",
            "Reflected ray doosri side exact $r = i$ angle par niklegi.",
          ],
          sourcePages: [1, 2],
        },
        {
          heading: "2. Concave vs Convex Mirror — Simple Difference",
          explanation:
            "Concave mirror andar ki taraf dhasa (cave jaisa) hota hai aur light rays ko ek point par focus karta hai. Convex mirror bahar ubhra hota hai aur hamesha chhota, seedha (erect) virtual image banata hai taaki driver ko peeche ka bada area dikhe.",
          table: {
            headers: ["Feature", "Concave Mirror", "Convex Mirror"],
            rows: [
              ["Shape", "Andar ki taraf curved", "Bahar ki taraf ubhra"],
              ["Focal length (f)", "Negative ($f < 0$)", "Positive ($f > 0$)"],
              ["Daily use", "Headlight, Dentist, Shaving mirror", "Bike/Car rear-view mirror"],
            ],
          },
          sourcePages: [2, 3],
        },
        {
          heading: "3. Mirror Formula & Magnification",
          explanation:
            "Sign convention ke hisaab se object hamesha left mein rakhte hain, isliye $u$ hamesha negative hota hai. Mirror formula aur magnification numericals solve karne ke liye yeh 2 formulas yaad rakho:",
          formulaLatex: "\\frac{1}{f} = \\frac{1}{v} + \\frac{1}{u} \\qquad\\text{aur}\\qquad m = \\frac{h'}{h} = -\\frac{v}{u}",
          steps: [
            "$u$ ko hamesha negative lo.",
            "Concave ke liye $f$ negative, Convex ke liye $f$ positive rakho.",
            "Agar $m$ negative aaye toh image Real & Inverted hai; positive aaye toh Virtual & Erect.",
          ],
          sourcePages: [3, 4],
        },
      ],
      keyTerms: [
        { term: "Principal Focus (F)", definition: "Woh point jahan parallel rays reflect hone ke baad milti hain (concave) ya milti hui lagti hain (convex)." },
        { term: "Focal Length (f)", definition: "Pole P se Focus F tak ka distance; yeh Radius of curvature ka half ($f = R/2$) hota hai." },
        { term: "Magnification (m)", definition: "Image height aur object height ka ratio ($h'/h$)." },
        { term: "Pole (P)", definition: "Mirror ke reflecting surface ka bilkul center point." },
      ],
      diagrams: [
        {
          title: "Concave Mirror Ray Diagram (Object C ke peeche)",
          caption: "2 simple rays se dekho image kahan aur kaisi banti hai.",
          svgSteps: [
            { label: "1. Parallel Ray", detail: "Axis ke parallel aati hai → reflect hokar Focus (F) se guzarti hai." },
            { label: "2. Focus Ray", detail: "Focus (F) se pass hoti hai → reflect hokar parallel ban jaati hai." },
            { label: "3. Image Point", detail: "Dono rays F aur C ke beech milti hain → Real, ulta (inverted) aur chhota image." },
          ],
        },
      ],
      summary: {
        keyPoints: [
          "Angle of incidence = Angle of reflection ($\angle i = \angle r$) har mirror par lagta hai.",
          "Spherical mirror mein $f = R/2$ hota hai.",
          "Concave mirror real inverted image banata hai (sirf P aur F ke beech rakhne par virtual aur bada).",
          "Convex mirror HAMESHA virtual, seedha aur chhota image banata hai.",
          "Mirror formula mein beech mein PLUS hota hai: $\\frac{1}{f} = \\frac{1}{v} + \\frac{1}{u}$.",
        ],
        definitionsAndFormulas: [
          { label: "Mirror Formula", detail: "f, v aur u ko connect karta hai", formulaLatex: "\\frac{1}{f} = \\frac{1}{v} + \\frac{1}{u}" },
          { label: "Magnification", detail: "Image kitni badi ya chhoti hai", formulaLatex: "m = \\frac{h'}{h} = -\\frac{v}{u}" },
        ],
        mnemonic: "Con-CAVE matlab gufa jaisa andar dhasa ($f$ negative). Con-VEX matlab vehicle side mirror ($f$ positive, hamesha seedha)!",
        likelyExamQuestions: [
          "Car/bike ke rear-view mirror mein convex mirror kyun lagate hain? (2 marks)",
          "Concave mirror ($f = 15$ cm) ke saamne 25 cm par 4 cm object hai. Image position aur size nikalo. (4 marks)",
          "Jab object P aur F ke beech ho toh concave mirror ka ray diagram banao. (3 marks)",
        ],
        sixtySecondCard: {
          headline: "60-Sec Revision: Reflection & Mirrors",
          bullets: [
            "$u$ hamesha negative lena hai.",
            "Concave $f < 0$, Convex $f > 0$.",
            "Mirror formula = $1/v + 1/u = 1/f$ (Plus sign!).",
            "$m < 0$ = Real & Ulta; $m > 0$ = Virtual & Seedha.",
          ],
        },
      },
      version: 1,
      updatedAt: now,
    },
  ];

  // Add Topics 2, 3, 4 in all 3 languages concisely but richly
  const otherTopicsData: Array<{
    topicId: string;
    en: Omit<TopicContent, "id" | "topicId" | "userId" | "language" | "version" | "updatedAt">;
    hi: Omit<TopicContent, "id" | "topicId" | "userId" | "language" | "version" | "updatedAt">;
    hinglish: Omit<TopicContent, "id" | "topicId" | "userId" | "language" | "version" | "updatedAt">;
  }> = [
    {
      topicId: t2,
      en: {
        whyItMatters: "Eyeglasses, cameras, and microscopes all rely on refraction through lenses. Knowing how refractive index and lens power work helps you ace optics numericals.",
        sections: [
          {
            heading: "1. Refraction & Snell's Law",
            explanation: "Light bends when it moves from one transparent medium to another because its speed changes. Moving from rarer (air) to denser (glass) bends light toward the normal; denser to rarer bends it away.",
            analogy: "Like a car driving diagonally from smooth asphalt onto soft mud: the wheel hitting mud first slows down, turning the car toward the normal.",
            formulaLatex: "n = \\frac{c}{v} \\qquad\\text{and}\\qquad \\frac{\\sin i}{\\sin r} = n_{21}",
            sourcePages: [5, 6],
          },
          {
            heading: "2. Lens Formula & Power of a Lens",
            explanation: "Unlike the mirror formula, the lens formula uses a MINUS sign. Power ($P$) measures how strongly a lens converges or diverges light, measured in Dioptres ($D$) when $f$ is in metres.",
            formulaLatex: "\\frac{1}{f} = \\frac{1}{v} - \\frac{1}{u} \\qquad\\text{and}\\qquad P = \\frac{1}{f\\text{ (in m)}}",
            steps: [
              "Convert focal length $f$ to metres before finding Power $P$.",
              "Convex lens has positive power ($+D$); concave lens has negative power ($-D$).",
            ],
            sourcePages: [7, 8],
          },
        ],
        keyTerms: [
          { term: "Refractive Index (n)", definition: "Ratio of speed of light in vacuum ($c$) to speed in the medium ($v$). Diamond has $n = 2.42$." },
          { term: "Dioptre (D)", definition: "SI unit of power of a lens; $1\\text{ D}$ is the power of a lens whose focal length is $1\\text{ m}$." },
        ],
        diagrams: [
          {
            title: "Refraction Through a Rectangular Glass Slab",
            svgSteps: [
              { label: "Air → Glass", detail: "Ray slows down and bends TOWARD normal ($i > r$)." },
              { label: "Inside Glass", detail: "Travels straight inside uniform glass." },
              { label: "Glass → Air", detail: "Speeds up and bends AWAY from normal; emergent ray is parallel to incident ray (lateral shift)." },
            ],
          },
        ],
        summary: {
          keyPoints: [
            "Refraction occurs because light travels at different speeds in different media.",
            "Snell's law: $\\sin i / \\sin r = \\text{constant}$ for a given pair of media.",
            "Lens formula has a MINUS sign: $\\frac{1}{f} = \\frac{1}{v} - \\frac{1}{u}$.",
            "Power of lens $P = 1/f$ (with $f$ in metres); unit is Dioptre (D).",
            "Convex lens power is positive; concave lens power is negative.",
          ],
          definitionsAndFormulas: [
            { label: "Lens Formula", detail: "Note the minus sign!", formulaLatex: "\\frac{1}{f} = \\frac{1}{v} - \\frac{1}{u}" },
            { label: "Power of Lens", detail: "f must be in metres", formulaLatex: "P = \\frac{1}{f(m)} = \\frac{100}{f(cm)}" },
          ],
          mnemonic: "Mirror = Plus (+), Lens = Minus (-). And 'Dioptre Loves Metres' ($f$ in metres!).",
          likelyExamQuestions: [
            "The refractive index of diamond is 2.42. What is the meaning of this statement? (2 marks)",
            "Find the power of a concave lens of focal length 2 m. (1 mark)",
            "A convex lens forms a real inverted image at 50 cm when object is 50 cm away. Find focal length and power. (3 marks)",
          ],
          sixtySecondCard: {
            headline: "60-Sec Check: Refraction & Lenses",
            bullets: [
              "Rarer → Denser: bends TOWARD normal.",
              "Lens formula: $1/v - 1/u = 1/f$.",
              "Power $P = 100 / f(\\text{cm})$.",
            ],
          },
        },
      },
      hi: {
        whyItMatters: "चश्मे, कैमरे और माइक्रोस्कोप सब लेंस के अपवर्तन (Refraction) पर काम करते हैं। अपवर्तनांक और लेंस की क्षमता (Power) के सवाल परीक्षा में अक्सर आते हैं।",
        sections: [
          {
            heading: "1. प्रकाश का अपवर्तन और स्नेल का नियम (Snell's Law)",
            explanation: "जब प्रकाश एक माध्यम से दूसरे माध्यम में जाता है तो उसकी चाल बदलने से वह मुड़ जाता है। विरल से सघन माध्यम में जाने पर किरण अभिलंब की ओर झुकती है।",
            analogy: "जैसे पक्की सड़क से कीचड़ में कार तिरछी जाए तो एक पहिया धीमा होकर कार को मोड़ देता है।",
            formulaLatex: "n = \\frac{c}{v} \\qquad\\text{तथा}\\qquad \\frac{\\sin i}{\\sin r} = n_{21}",
            sourcePages: [5, 6],
          },
          {
            heading: "2. लेंस सूत्र और लेंस की क्षमता (Power)",
            explanation: "लेंस सूत्र में बीच में ऋण (–) चिह्न आता है। लेंस की क्षमता का मात्रक डायोप्टर (D) है, जहाँ $f$ मीटर में होता है।",
            formulaLatex: "\\frac{1}{f} = \\frac{1}{v} - \\frac{1}{u} \\qquad\\text{तथा}\\qquad P = \\frac{1}{f\\text{ (मीटर में)}}",
            sourcePages: [7, 8],
          },
        ],
        keyTerms: [
          { term: "अपवर्तनांक (Refractive Index, n)", definition: "निर्वात में प्रकाश की चाल और माध्यम में प्रकाश की चाल का अनुपात ($c/v$)।" },
          { term: "डायोप्टर (Dioptre, D)", definition: "लेंस की क्षमता का SI मात्रक; 1 मीटर फोकस दूरी वाले लेंस की क्षमता 1 D होती है।" },
        ],
        diagrams: [
          {
            title: "काँच के आयताकार स्लैब से अपवर्तन",
            svgSteps: [
              { label: "1. हवा → काँच", detail: "किरण धीमी होकर अभिलंब की ओर मुड़ती है।" },
              { label: "2. काँच के अंदर", detail: "सीधी रेखा में चलती है।" },
              { label: "3. काँच → हवा", detail: "अभिलंब से दूर हटती है; निर्गत किरण आपतित किरण के समानांतर होती है।" },
            ],
          },
        ],
        summary: {
          keyPoints: [
            "माध्यम बदलने पर प्रकाश की चाल बदलने से अपवर्तन होता है।",
            "स्नेल का नियम: $\\sin i / \\sin r = \\text{नियतांक}$।",
            "लेंस सूत्र में MINUS होता है: $\\frac{1}{f} = \\frac{1}{v} - \\frac{1}{u}$।",
            "लेंस की क्षमता $P = 1/f$ (मीटर में); मात्रक डायोप्टर (D) है।",
            "उत्तल लेंस की क्षमता धनात्मक (+) और अवतल की ऋणात्मक (-) होती है।",
          ],
          definitionsAndFormulas: [
            { label: "लेंस सूत्र", detail: "ऋण चिह्न ध्यान रखें", formulaLatex: "\\frac{1}{f} = \\frac{1}{v} - \\frac{1}{u}" },
            { label: "लेंस की क्षमता", detail: "f हमेशा मीटर में", formulaLatex: "P = \\frac{1}{f(m)}" },
          ],
          mnemonic: "दर्पण में प्लस (+), लेंस में माइनस (-)! और पावर हमेशा मीटर में!",
          likelyExamQuestions: [
            "हीरे का अपवर्तनांक 2.42 है। इस कथन का क्या अर्थ है? (2 अंक)",
            "2 m फोकस दूरी वाले किसी अवतल लेंस की क्षमता ज्ञात कीजिए। (1 अंक)",
          ],
          sixtySecondCard: {
            headline: "60-सेकंड कार्ड: अपवर्तन और लेंस",
            bullets: ["विरल → सघन: अभिलंब की ओर झुकेगी।", "लेंस सूत्र: $1/v - 1/u = 1/f$।", "$P = 100 / f(\\text{cm})$।"],
          },
        },
      },
      hinglish: {
        whyItMatters: "Chashme ka number (+ ya -), camera aur microscope sab refraction aur lenses par based hain. Board exam mein Power in Dioptre aur Lens formula numericals bahut scoring hote hain.",
        sections: [
          {
            heading: "1. Refraction & Snell's Law",
            explanation: "Jab light ek medium se doosre medium mein jaati hai toh speed change hone ki wajah se bend hoti hai. Rarer (air) se Denser (glass) mein jaane par ray Normal ke paas mudti hai.",
            analogy: "Jaise smooth road se mud mein bike tirchi jaaye toh wheel slow hokar mud jaata hai.",
            formulaLatex: "n = \\frac{c}{v} \\qquad\\text{aur}\\qquad \\frac{\\sin i}{\\sin r} = n_{21}",
            sourcePages: [5, 6],
          },
          {
            heading: "2. Lens Formula & Power (Dioptre)",
            explanation: "Mirror formula mein PLUS tha, par Lens formula mein MINUS aata hai! Power ($P$) ko Dioptre ($D$) mein measure karte hain aur $f$ ko metres mein rakhte hain.",
            formulaLatex: "\\frac{1}{f} = \\frac{1}{v} - \\frac{1}{u} \\qquad\\text{aur}\\qquad P = \\frac{1}{f\\text{ (metres)}}",
            sourcePages: [7, 8],
          },
        ],
        keyTerms: [
          { term: "Refractive Index (n)", definition: "Vacuum mein light ki speed ($c$) divided by medium mein speed ($v$)." },
          { term: "Dioptre (D)", definition: "Lens power ka SI unit; agar $f = 1\\text{ m}$ toh Power $= 1\\text{ D}$." },
        ],
        diagrams: [
          {
            title: "Glass Slab Refraction",
            svgSteps: [
              { label: "1. Air → Glass", detail: "Speed kam hoti hai → Normal ki taraf bend." },
              { label: "2. Glass → Air", detail: "Speed badhti hai → Normal se door bend (lateral displacement)." },
            ],
          },
        ],
        summary: {
          keyPoints: [
            "Light ki speed change hone se refraction hota hai.",
            "Snell's law: $\\sin i / \\sin r = n_{21}$.",
            "Lens formula: $\\frac{1}{f} = \\frac{1}{v} - \\frac{1}{u}$ (Minus sign!).",
            "Power $P = 1/f(\\text{m})$ in Dioptre (D). Convex (+), Concave (-).",
          ],
          definitionsAndFormulas: [
            { label: "Lens Formula", detail: "Minus sign yaad rakho", formulaLatex: "\\frac{1}{f} = \\frac{1}{v} - \\frac{1}{u}" },
            { label: "Power", detail: "f metres mein lo", formulaLatex: "P = \\frac{100}{f(cm)}" },
          ],
          mnemonic: "Mirror = Plus (+), Lens = Minus (-). Chashma + ho toh Convex, - ho toh Concave!",
          likelyExamQuestions: [
            "Diamond ka refractive index 2.42 hai — iska kya matlab hai? (2 marks)",
            "2 m focal length wale concave lens ki power nikalo. (1 mark)",
          ],
          sixtySecondCard: {
            headline: "60-Sec Check: Refraction & Lenses",
            bullets: ["Rarer → Denser: toward normal.", "Lens = $1/v - 1/u = 1/f$.", "$P = 1/f(\\text{m})$."],
          },
        },
      },
    },
    {
      topicId: t3,
      en: {
        whyItMatters: "Acidity in your stomach, soil testing in farming, and tooth decay all come down to pH and neutralization. Expect 3–5 marks from indicators, pH, and chemical equations.",
        sections: [
          {
            heading: "1. Indicators: Spotting Acids & Bases",
            explanation: "Acids taste sour and turn blue litmus red ($H^+$ ions in water). Bases taste bitter, feel soapy, and turn red litmus blue ($OH^-$ ions). Phenolphthalein stays colorless in acid and turns pink in base.",
            table: {
              headers: ["Indicator", "In Acid", "In Base"],
              rows: [
                ["Blue Litmus", "Turns Red", "No change"],
                ["Red Litmus", "No change", "Turns Blue"],
                ["Phenolphthalein", "Colorless", "Pink"],
                ["Turmeric", "Yellow", "Reddish-brown"],
              ],
            },
            sourcePages: [9, 10],
          },
          {
            heading: "2. The pH Scale (0 to 14) & Neutralization",
            explanation: "The pH scale measures $H^+$ ion concentration. $\\text{pH} = 7$ is neutral (pure water), $\\text{pH} < 7$ is acidic, and $\\text{pH} > 7$ is basic. When an acid reacts with a base, they cancel each other out to form Salt + Water.",
            formulaLatex: "\\text{HCl (aq)} + \\text{NaOH (aq)} \\rightarrow \\text{NaCl (aq)} + \\text{H}_2\\text{O (l)}",
            sourcePages: [10, 11],
          },
        ],
        keyTerms: [
          { term: "pH Scale", definition: "0 to 14 scale measuring acidity/basicity; lower pH = higher $H^+$ concentration." },
          { term: "Neutralization", definition: "Reaction between an acid and a base producing salt and water with heat released." },
          { term: "Olfactory Indicator", definition: "Substances like onion or vanilla whose smell changes in acid vs base." },
        ],
        diagrams: [
          {
            title: "pH Scale Everyday Map",
            svgSteps: [
              { label: "pH 1–3 (Strong Acid)", detail: "Gastric juice (~1.2), Lemon juice (~2.2)" },
              { label: "pH 7 (Neutral)", detail: "Pure water, blood (~7.4 slightly basic)" },
              { label: "pH 10–14 (Base)", detail: "Milk of Magnesia (~10), NaOH (~14)" },
            ],
          },
        ],
        summary: {
          keyPoints: [
            "Acids turn blue litmus RED and release $H^+(aq)$ ions.",
            "Bases turn red litmus BLUE and release $OH^-(aq)$ ions.",
            "pH < 7 is acidic, pH = 7 is neutral, pH > 7 is basic.",
            "Tooth decay starts when mouth pH drops below 5.5.",
            "Neutralization: Acid + Base → Salt + Water.",
          ],
          definitionsAndFormulas: [
            { label: "Neutralization", detail: "Standard acid-base reaction", formulaLatex: "\\text{Acid} + \\text{Base} \\rightarrow \\text{Salt} + \\text{Water}" },
          ],
          mnemonic: "B-R-A: Blue turns Red in Acid! And B-B: Base turns Red to Blue!",
          likelyExamQuestions: [
            "Why does tooth decay start when mouth pH falls below 5.5? How can toothpaste prevent it? (2 marks)",
            "Write a balanced chemical equation for a neutralization reaction. (2 marks)",
            "Fresh milk has pH 6. How does pH change when it turns into curd? Explain. (2 marks)",
          ],
          sixtySecondCard: {
            headline: "60-Sec Check: pH & Neutralization",
            bullets: ["Blue→Red = Acid ($H^+$).", "pH 7 = Neutral; <5.5 = Tooth decay.", "Acid + Base → Salt + Water."],
          },
        },
      },
      hi: {
        whyItMatters: "पेट की एसिडिटी, खेती की मिट्टी की जाँच और दाँतों का सड़ना — सब pH और उदासीनीकरण (Neutralization) से जुड़ा है। परीक्षा में सूचक और pH पर 3–5 अंक के प्रश्न पक्के आते हैं।",
        sections: [
          {
            heading: "1. सूचक (Indicators): अम्ल और क्षार की पहचान",
            explanation: "अम्ल (Acids) स्वाद में खट्टे होते हैं और नीले लिटमस को लाल करते हैं (जल में $H^+$ आयन देते हैं)। क्षार (Bases) कड़वे होते हैं और लाल लिटमस को नीला करते हैं ($OH^-$ आयन देते हैं)।",
            table: {
              headers: ["सूचक (Indicator)", "अम्ल में (Acid)", "क्षार में (Base)"],
              rows: [
                ["नीला लिटमस", "लाल हो जाता है", "कोई बदलाव नहीं"],
                ["लाल लिटमस", "कोई बदलाव नहीं", "नीला हो जाता है"],
                ["फिनॉल्फथेलिन", "रंगहीन", "गुलाबी (Pink)"],
                ["हल्दी (Turmeric)", "पीला", "लाल-भूरा"],
              ],
            },
            sourcePages: [9, 10],
          },
          {
            heading: "2. pH स्केल (0 से 14) और उदासीनीकरण",
            explanation: "pH = 7 उदासीन (Neutral) है, pH < 7 अम्लीय और pH > 7 क्षारीय होता है। अम्ल और क्षार मिलकर लवण (Salt) और जल बनाते हैं।",
            formulaLatex: "\\text{HCl} + \\text{NaOH} \\rightarrow \\text{NaCl} + \\text{H}_2\\text{O}",
            sourcePages: [10, 11],
          },
        ],
        keyTerms: [
          { term: "pH स्केल", definition: "0 से 14 तक का पैमाना जो विलयन की अम्लता या क्षारकता बताता है।" },
          { term: "उदासीनीकरण (Neutralization)", definition: "अम्ल और क्षार की अभिक्रिया जिससे लवण और जल बनता है।" },
        ],
        diagrams: [
          {
            title: "दैनिक जीवन में pH मान",
            svgSteps: [
              { label: "pH 1–3 (प्रबल अम्ल)", detail: "जठर रस (~1.2), नींबू का रस (~2.2)" },
              { label: "pH 7 (उदासीन)", detail: "शुद्ध जल (7.0)" },
              { label: "pH 10–14 (क्षार)", detail: "मिल्क ऑफ मैग्नीशिया (~10), NaOH (~14)" },
            ],
          },
        ],
        summary: {
          keyPoints: [
            "अम्ल नीले लिटमस को लाल करते हैं और $H^+$ आयन देते हैं।",
            "क्षार लाल लिटमस को नीला करते हैं और $OH^-$ आयन देते हैं।",
            "pH < 7 अम्ल, pH = 7 उदासीन, pH > 7 क्षार।",
            "मुँह का pH 5.5 से कम होने पर दाँतों का क्षय (Tooth decay) शुरू होता है।",
          ],
          definitionsAndFormulas: [
            { label: "उदासीनीकरण अभिक्रिया", detail: "अम्ल + क्षार → लवण + जल", formulaLatex: "\\text{HCl} + \\text{NaOH} \\rightarrow \\text{NaCl} + \\text{H}_2\\text{O}" },
          ],
          mnemonic: "अनीला = अम्ल नीले को लाल करता है! क्षालानी = क्षार लाल को नीला करता है!",
          likelyExamQuestions: [
            "मुँह का pH मान 5.5 से कम होने पर दंत-क्षय क्यों प्रारंभ हो जाता है? (2 अंक)",
            "ताजे दूध का pH मान 6 होता है। दही बन जाने पर इसके pH में क्या परिवर्तन होगा? (2 अंक)",
          ],
          sixtySecondCard: {
            headline: "60-सेकंड कार्ड: अम्ल, क्षार और pH",
            bullets: ["अनीला: अम्ल नीला→लाल।", "pH < 5.5 पर दंत क्षय।", "अम्ल + क्षार → लवण + जल।"],
          },
        },
      },
      hinglish: {
        whyItMatters: "Pet ki acidity (ENO / antacid), kheti ki soil aur tooth decay sab pH aur neutralization par depend karte hain. Indicators aur pH values exam mein bahut pooche jaate hain.",
        sections: [
          {
            heading: "1. Indicators: Acid aur Base kaise pehchane?",
            explanation: "Acid khatte hote hain aur Blue litmus ko Red karte hain ($H^+$ ions). Base kadwe/soapy hote hain aur Red litmus ko Blue karte hain ($OH^-$ ions). Haldi (turmeric) base lagne par reddish-brown ho jaati hai (jaise kapde par sabji ka daag sabun se laal hota hai!).",
            table: {
              headers: ["Indicator", "Acid mein", "Base mein"],
              rows: [
                ["Blue Litmus", "Red ho jaata hai", "No change"],
                ["Red Litmus", "No change", "Blue ho jaata hai"],
                ["Phenolphthalein", "Colorless", "Pink"],
                ["Haldi (Turmeric)", "Yellow", "Reddish-brown"],
              ],
            },
            sourcePages: [9, 10],
          },
          {
            heading: "2. pH Scale (0–14) & Neutralization",
            explanation: "pH 7 neutral hai (paani). 7 se kam Acidic, 7 se zyada Basic. Jab Acid aur Base react karte hain toh ek doosre ka asar khatam karke Salt + Water banate hain.",
            formulaLatex: "\\text{HCl} + \\text{NaOH} \\rightarrow \\text{NaCl} + \\text{H}_2\\text{O}",
            sourcePages: [10, 11],
          },
        ],
        keyTerms: [
          { term: "pH Scale", definition: "0 se 14 ka scale jo batata hai solution kitna acidic ya basic hai." },
          { term: "Neutralization", definition: "Acid + Base milkar Salt aur Water banane ka reaction." },
        ],
        diagrams: [
          {
            title: "pH Scale Quick Guide",
            svgSteps: [
              { label: "pH 1–3", detail: "Strong Acid — Lemon juice (2.2), Stomach HCl (1.2)" },
              { label: "pH 7", detail: "Neutral — Pure Water" },
              { label: "pH 10–14", detail: "Base — Antacid Milk of Magnesia (10), NaOH (14)" },
            ],
          },
        ],
        summary: {
          keyPoints: [
            "Acid blue litmus ko RED karta hai ($H^+$ ions).",
            "Base red litmus ko BLUE karta hai ($OH^-$ ions).",
            "Mouth ka pH 5.5 se kam hone par tooth decay shuru hota hai.",
            "Acid + Base → Salt + Water (Neutralization).",
          ],
          definitionsAndFormulas: [
            { label: "Neutralization", detail: "Acid aur Base reaction", formulaLatex: "\\text{HCl} + \\text{NaOH} \\rightarrow \\text{NaCl} + \\text{H}_2\\text{O}" },
          ],
          mnemonic: "ABR = Acid Blue ko Red karta hai! Aur Haldi + Sabun (Base) = Laal daag!",
          likelyExamQuestions: [
            "Mouth pH 5.5 se niche jaane par tooth decay kyun hota hai? Toothpaste kaise bachata hai? (2 marks)",
            "Fresh milk ka pH 6 hai; dahi banne par pH kam hoga ya zyada? Explain karo. (2 marks)",
          ],
          sixtySecondCard: {
            headline: "60-Sec Check: pH & Neutralization",
            bullets: ["Acid: Blue→Red ($H^+$).", "pH < 5.5 = Tooth decay.", "Acid + Base → Salt + Water."],
          },
        },
      },
    },
    {
      topicId: t4,
      en: {
        whyItMatters: "Baking cake, disinfecting water, removing permanent hardness, and plastering broken bones all use common sodium and calcium salts — direct formula questions appear in every exam.",
        sections: [
          {
            heading: "1. Four High-Yield Everyday Salts",
            explanation: "Common salt ($\text{NaCl}$) is the starting raw material for Sodium Hydroxide, Baking Soda, Washing Soda, and Bleaching Powder.",
            table: {
              headers: ["Common Name", "Chemical Formula", "Main Use"],
              rows: [
                ["Bleaching Powder", "$\\text{CaOCl}_2$", "Disinfecting drinking water, bleaching cotton"],
                ["Baking Soda", "$\\text{NaHCO}_3$", "Crispy pakoras, antacid, soda-acid fire extinguisher"],
                ["Washing Soda", "$\\text{Na}_2\\text{CO}_3\\cdot 10\\text{H}_2\\text{O}$", "Removing permanent hardness of water"],
                ["Plaster of Paris (POP)", "$\\text{CaSO}_4\\cdot \\frac{1}{2}\\text{H}_2\\text{O}$", "Setting fractured bones, smooth ceilings/statues"],
              ],
            },
            sourcePages: [12, 13],
          },
          {
            heading: "2. Why Plaster of Paris Must Stay Dry",
            explanation: "POP reacts immediately with moisture to form hard Gypsum. Storing it in a moisture-proof container prevents it from setting prematurely.",
            formulaLatex: "\\text{CaSO}_4\\cdot\\frac{1}{2}\\text{H}_2\\text{O} + 1\\frac{1}{2}\\text{H}_2\\text{O} \\rightarrow \\text{CaSO}_4\\cdot 2\\text{H}_2\\text{O (Gypsum)}",
            sourcePages: [13, 14],
          },
        ],
        keyTerms: [
          { term: "Water of Crystallization", definition: "Fixed number of water molecules chemically attached to one formula unit of a salt (e.g., $10\\text{H}_2\\text{O}$ in washing soda)." },
          { term: "Chlor-Alkali Process", definition: "Passing electricity through brine ($\text{NaCl}$ solution) to make $\\text{NaOH}$, $\\text{Cl}_2$, and $\\text{H}_2$." },
        ],
        diagrams: [
          {
            title: "From Common Salt (NaCl) to Useful Chemicals",
            svgSteps: [
              { label: "Brine + Electricity", detail: "Produces $\\text{NaOH}$ + $\\text{Cl}_2$ + $\\text{H}_2$ (Chlor-Alkali)" },
              { label: "$\\text{Cl}_2$ + Dry Slaked Lime", detail: "Gives Bleaching Powder ($\\text{CaOCl}_2$)" },
              { label: "Baking Soda + Heat + $10\\text{H}_2\\text{O}$", detail: "Gives Washing Soda ($\\text{Na}_2\\text{CO}_3\\cdot 10\\text{H}_2\\text{O}$)" },
            ],
          },
        ],
        summary: {
          keyPoints: [
            "Chlor-alkali products from brine are $\\text{NaOH}$, $\\text{Cl}_2$ (anode), and $\\text{H}_2$ (cathode).",
            "Bleaching powder ($\\text{CaOCl}_2$) is made from dry slaked lime $\\text{Ca(OH)}_2 + \\text{Cl}_2$.",
            "Baking soda is $\\text{NaHCO}_3$; heating it releases $\\text{CO}_2$ that makes cakes fluffy.",
            "Washing soda is $\\text{Na}_2\\text{CO}_3\\cdot 10\\text{H}_2\\text{O}$ — removes permanent water hardness.",
            "POP ($\\text{CaSO}_4\\cdot \\frac{1}{2}\\text{H}_2\\text{O}$) + water → Gypsum ($\\text{CaSO}_4\\cdot 2\\text{H}_2\\text{O}$).",
          ],
          definitionsAndFormulas: [
            { label: "POP to Gypsum", detail: "Setting reaction of Plaster of Paris", formulaLatex: "\\text{CaSO}_4\\cdot\\frac{1}{2}\\text{H}_2\\text{O} + \\frac{3}{2}\\text{H}_2\\text{O} \\rightarrow \\text{CaSO}_4\\cdot 2\\text{H}_2\\text{O}" },
          ],
          mnemonic: "B-B-W-P: Bleaching ($\\text{CaOCl}_2$), Baking (1 H = $\\text{NaHCO}_3$), Washing (10 Waters!), POP (Half Water!).",
          likelyExamQuestions: [
            "Write the chemical name and formula of Plaster of Paris and explain why it should be stored in a moisture-proof container. (3 marks)",
            "What is the Chlor-Alkali process? Name its three products. (3 marks)",
            "Distinguish between Baking Soda and Washing Soda with formulas and uses. (2 marks)",
          ],
          sixtySecondCard: {
            headline: "60-Sec Check: Common Salts",
            bullets: [
              "Bleaching = $\\text{CaOCl}_2$; Baking = $\\text{NaHCO}_3$.",
              "Washing = $\\text{Na}_2\\text{CO}_3\\cdot 10\\text{H}_2\\text{O}$.",
              "POP = $\\text{CaSO}_4\\cdot \\frac{1}{2}\\text{H}_2\\text{O}$ → Gypsum ($2\\text{H}_2\\text{O}$).",
            ],
          },
        },
      },
      hi: {
        whyItMatters: "केक फुलाने, पानी को शुद्ध करने और टूटी हड्डी पर प्लास्टर चढ़ाने में काम आने वाले लवणों के रासायनिक नाम और सूत्र हर परीक्षा में पूछे जाते हैं।",
        sections: [
          {
            heading: "1. चार मुख्य लवण (Common Salts)",
            explanation: "साधारण नमक ($\\text{NaCl}$) से बेकिंग सोडा, धोने का सोडा और विरंजक चूर्ण बनाए जाते हैं।",
            table: {
              headers: ["सामान्य नाम", "रासायनिक सूत्र", "मुख्य उपयोग"],
              rows: [
                ["विरंजक चूर्ण (Bleaching Powder)", "$\\text{CaOCl}_2$", "पीने के पानी को रोगाणुमुक्त करना"],
                ["बेकिंग सोडा", "$\\text{NaHCO}_3$", "केक/पकोड़े फुलाना, एंटासिड"],
                ["धोने का सोडा", "$\\text{Na}_2\\text{CO}_3\\cdot 10\\text{H}_2\\text{O}$", "जल की स्थायी कठोरता हटाना"],
                ["प्लास्टर ऑफ पेरिस (POP)", "$\\text{CaSO}_4\\cdot \\frac{1}{2}\\text{H}_2\\text{O}$", "टूटी हड्डी जोड़ना, मूर्तियाँ बनाना"],
              ],
            },
            sourcePages: [12, 13],
          },
          {
            heading: "2. प्लास्टर ऑफ पेरिस को नमी से क्यों बचाते हैं?",
            explanation: "नमी मिलने पर POP तुरंत जिप्सम (कठोर ठोस) में बदल जाता है, इसलिए इसे वायुरोधी बर्तन में रखा जाता है।",
            formulaLatex: "\\text{CaSO}_4\\cdot\\frac{1}{2}\\text{H}_2\\text{O} + 1\\frac{1}{2}\\text{H}_2\\text{O} \\rightarrow \\text{CaSO}_4\\cdot 2\\text{H}_2\\text{O (जिप्सम)}",
            sourcePages: [13, 14],
          },
        ],
        keyTerms: [
          { term: "क्रिस्टलन का जल", definition: "लवण के एक सूत्र इकाई में जल के निश्चित अणुओं की संख्या (जैसे धोने के सोडे में $10\\text{H}_2\\text{O}$)।" },
          { term: "क्लोर-क्षार प्रक्रिया", definition: "नमक के जलीय विलयन में विद्युत प्रवाहित कर $\\text{NaOH}$, $\\text{Cl}_2$ व $\\text{H}_2$ बनाना।" },
        ],
        diagrams: [
          {
            title: "नमक से बनने वाले प्रमुख रसायन",
            svgSteps: [
              { label: "1. क्लोर-क्षार", detail: "$\\text{NaCl} + \\text{H}_2\\text{O} \\rightarrow \\text{NaOH} + \\text{Cl}_2 + \\text{H}_2$" },
              { label: "2. विरंजक चूर्ण", detail: "शुष्क बुझा चूना + $\\text{Cl}_2 \\rightarrow \\text{CaOCl}_2$" },
            ],
          },
        ],
        summary: {
          keyPoints: [
            "विरंजक चूर्ण का सूत्र $\\text{CaOCl}_2$ है।",
            "बेकिंग सोडा ($\\text{NaHCO}_3$) गर्म करने पर $\\text{CO}_2$ देता है।",
            "धोने का सोडा ($\\text{Na}_2\\text{CO}_3\\cdot 10\\text{H}_2\\text{O}$) जल की स्थायी कठोरता हटाता है।",
            "POP ($\\text{CaSO}_4\\cdot \\frac{1}{2}\\text{H}_2\\text{O}$) पानी से मिलकर जिप्सम बनाता है।",
          ],
          definitionsAndFormulas: [
            { label: "POP से जिप्सम", detail: "प्लास्टर जमने की अभिक्रिया", formulaLatex: "\\text{CaSO}_4\\cdot\\frac{1}{2}\\text{H}_2\\text{O} + \\frac{3}{2}\\text{H}_2\\text{O} \\rightarrow \\text{CaSO}_4\\cdot 2\\text{H}_2\\text{O}" },
          ],
          mnemonic: "बेकिंग में 1 H ($\\text{NaHCO}_3$), धोने में 10 पानी ($10\\text{H}_2\\text{O}$), POP में आधा पानी ($\\frac{1}{2}\\text{H}_2\\text{O}$)!",
          likelyExamQuestions: [
            "प्लास्टर ऑफ पेरिस को आर्द्र-रोधी बर्तन में क्यों रखा जाना चाहिए? समीकरण लिखिए। (3 अंक)",
            "क्लोर-क्षार प्रक्रिया क्या है? इसके तीन उत्पादों के नाम लिखिए। (3 अंक)",
          ],
          sixtySecondCard: {
            headline: "60-सेकंड कार्ड: प्रमुख लवण",
            bullets: ["विरंजक: $\\text{CaOCl}_2$ | बेकिंग: $\\text{NaHCO}_3$", "धोने का सोडा: $10\\text{H}_2\\text{O}$", "POP: $\\frac{1}{2}\\text{H}_2\\text{O}$ → जिप्सम $2\\text{H}_2\\text{O}$"],
          },
        },
      },
      hinglish: {
        whyItMatters: "Cake phulane se lekar paani saaf karne aur tooti haddi par plaster lagane tak sab mein salts use hote hain. Inke formulas board exam mein direct pooche jaate hain.",
        sections: [
          {
            heading: "1. 4 Sabse Important Everyday Salts",
            explanation: "Namak ($\\text{NaCl}$) se hi Baking Soda, Washing Soda aur Bleaching Powder bante hain.",
            table: {
              headers: ["Naam", "Formula", "Kaam kya hai?"],
              rows: [
                ["Bleaching Powder", "$\\text{CaOCl}_2$", "Peene ka paani bacteria-free karna"],
                ["Baking Soda", "$\\text{NaHCO}_3$", "Pakore/cake fluffy banana, antacid"],
                ["Washing Soda", "$\\text{Na}_2\\text{CO}_3\\cdot 10\\text{H}_2\\text{O}$", "Paani ki permanent hardness hatana"],
                ["Plaster of Paris (POP)", "$\\text{CaSO}_4\\cdot \\frac{1}{2}\\text{H}_2\\text{O}$", "Fracture plaster aur statues banana"],
              ],
            },
            sourcePages: [12, 13],
          },
          {
            heading: "2. POP ko Dry Dabbe mein kyun rakhte hain?",
            explanation: "Agar POP ko hawa ki nami (moisture) mil gayi toh woh turant jam kar Gypsum ban jaata hai aur phir kaam ka nahi rehta.",
            formulaLatex: "\\text{CaSO}_4\\cdot\\frac{1}{2}\\text{H}_2\\text{O} + 1\\frac{1}{2}\\text{H}_2\\text{O} \\rightarrow \\text{CaSO}_4\\cdot 2\\text{H}_2\\text{O (Gypsum)}",
            sourcePages: [13, 14],
          },
        ],
        keyTerms: [
          { term: "Water of Crystallization", definition: "Salt ke ek formula unit se jude fixed water molecules (jaise washing soda mein $10\\text{H}_2\\text{O}$)." },
          { term: "Chlor-Alkali Process", definition: "Namak ke paani (brine) mein bijli pass karke $\\text{NaOH}$, $\\text{Cl}_2$ aur $\\text{H}_2$ banana." },
        ],
        diagrams: [
          {
            title: "Namak se Salts ka Flow",
            svgSteps: [
              { label: "1. Brine + Electricity", detail: "Milta hai $\\text{NaOH} + \\text{Cl}_2 + \\text{H}_2$" },
              { label: "2. $\\text{Ca(OH)}_2 + \\text{Cl}_2$", detail: "Banta hai Bleaching Powder ($\\text{CaOCl}_2$)" },
            ],
          },
        ],
        summary: {
          keyPoints: [
            "Bleaching powder = $\\text{CaOCl}_2$ (water disinfection).",
            "Baking soda = $\\text{NaHCO}_3$ (heat karne par $\\text{CO}_2$ deta hai).",
            "Washing soda = $\\text{Na}_2\\text{CO}_3\\cdot 10\\text{H}_2\\text{O}$ (hardness remove).",
            "POP = $\\text{CaSO}_4\\cdot \\frac{1}{2}\\text{H}_2\\text{O}$, paani milne par Gypsum ($2\\text{H}_2\\text{O}$) banata hai.",
          ],
          definitionsAndFormulas: [
            { label: "POP Setting", detail: "POP + paani → Gypsum", formulaLatex: "\\text{CaSO}_4\\cdot\\frac{1}{2}\\text{H}_2\\text{O} + \\frac{3}{2}\\text{H}_2\\text{O} \\rightarrow \\text{CaSO}_4\\cdot 2\\text{H}_2\\text{O}" },
          ],
          mnemonic: "Baking mein H (Hydrogen), Washing mein 10 H2O (dhone ke liye zyada paani!), POP mein Half H2O!",
          likelyExamQuestions: [
            "Plaster of Paris ko moisture-proof container mein kyun store karte hain? Equation likho. (3 marks)",
            "Chlor-Alkali process kya hai aur iske 3 products batao. (3 marks)",
          ],
          sixtySecondCard: {
            headline: "60-Sec Check: Common Salts",
            bullets: ["Bleach = $\\text{CaOCl}_2$, Baking = $\\text{NaHCO}_3$", "Washing = $10\\text{H}_2\\text{O}$", "POP = $\\frac{1}{2}\\text{H}_2\\text{O}$ → Gypsum $2\\text{H}_2\\text{O}$"],
          },
        },
      },
    },
  ];

  for (const item of otherTopicsData) {
    for (const lang of ["en", "hi", "hinglish"] as const) {
      entries.push({
        id: `tc_${item.topicId}_${lang}`,
        topicId: item.topicId,
        userId,
        language: lang,
        ...item[lang],
        version: 1,
        updatedAt: now,
      });
    }
  }

  return entries;
}

/**
 * Generates rich, authentic question banks for all 4 demo topics in en, hi, and hinglish
 * so quizzes (10 mixed), 20-mark topic exams (6 MCQ, 3 short, 2 long), and 80-mark full exams
 * (20 MCQ, 10 short, 5 long, 4 case) assemble completely without duplicates!
 */
function buildSeedQuestions(userId: string, topicIds: [string, string, string, string]): QuestionItem[] {
  const [t1, t2, t3, t4] = topicIds;
  const result: QuestionItem[] = [];

  type RawQ = Omit<QuestionItem, "id" | "topicId" | "subjectId" | "userId" | "language">;

  const bank: Record<string, Record<Language, RawQ[]>> = {
    [t1]: {
      en: [
        { qType: "mcq", difficulty: "easy", marks: 1, prompt: "If the angle of incidence on a plane mirror is 35°, what is the angle of reflection?", options: ["35°", "55°", "70°", "90°"], correctAnswer: "35°", hint: "First law of reflection!", explanation: "By the first law of reflection, angle of incidence equals angle of reflection ($i = r = 35^\\circ$).", sourcePage: 1 },
        { qType: "mcq", difficulty: "easy", marks: 1, prompt: "Which mirror is used as a rear-view mirror in vehicles?", options: ["Concave mirror", "Convex mirror", "Plane mirror", "Parabolic mirror"], correctAnswer: "Convex mirror", hint: "Think wide field of view.", explanation: "A convex mirror always forms an erect, diminished image and gives a wider rear field of view.", sourcePage: 3 },
        { qType: "mcq", difficulty: "medium", marks: 1, prompt: "What is the focal length of a spherical mirror whose radius of curvature is 24 cm?", options: ["12 cm", "24 cm", "48 cm", "6 cm"], correctAnswer: "12 cm", hint: "Use $f = R/2$.", explanation: "Focal length $f = R / 2 = 24 / 2 = 12\\text{ cm}$.", sourcePage: 2 },
        { qType: "mcq", difficulty: "medium", marks: 1, prompt: "A concave mirror produces a magnification of $m = -2$. What does this tell us about the image?", options: ["Real, inverted and enlarged", "Virtual, erect and enlarged", "Real, inverted and diminished", "Virtual, erect and same size"], correctAnswer: "Real, inverted and enlarged", hint: "Negative $m$ means real & inverted; $|m| > 1$ means enlarged.", explanation: "Negative sign indicates a real and inverted image, and magnitude 2 means twice the object's size.", sourcePage: 4 },
        { qType: "mcq", difficulty: "hard", marks: 1, prompt: "Where should an object be placed in front of a concave mirror to obtain a virtual and magnified image?", options: ["At C", "Beyond C", "Between P and F", "At F"], correctAnswer: "Between P and F", hint: "Shaving/dentist mirror position!", explanation: "When the object lies between Pole P and Focus F, a concave mirror forms a virtual, erect, and magnified image.", sourcePage: 3 },
        { qType: "mcq", difficulty: "medium", marks: 1, prompt: "According to the New Cartesian Sign Convention, the object distance $u$ is always:", options: ["Positive", "Negative", "Zero", "Depends on mirror type"], correctAnswer: "Negative", explanation: "The object is always placed on the left of the mirror, so $u$ is measured against incident light and is negative.", sourcePage: 3 },
        { qType: "mcq", difficulty: "easy", marks: 1, prompt: "Which mirror do dentists use to see an enlarged image of teeth?", options: ["Convex mirror", "Concave mirror", "Plane mirror", "Cylindrical mirror"], correctAnswer: "Concave mirror", explanation: "Holding a concave mirror close puts the tooth between P and F, producing an erect magnified image.", sourcePage: 2 },
        { qType: "tf", difficulty: "easy", marks: 1, prompt: "True or False: A convex mirror can form a real inverted image on a screen.", correctAnswer: "false", explanation: "False — a convex mirror always diverges reflected rays and only forms virtual, erect images.", sourcePage: 3 },
        { qType: "fill", difficulty: "easy", marks: 1, prompt: "Fill in the blank: In the mirror formula, $\\frac{1}{f} = \\frac{1}{v} +$ ____.", correctAnswer: "1/u", hint: "Reciprocal of object distance.", explanation: "The mirror formula is $\\frac{1}{f} = \\frac{1}{v} + \\frac{1}{u}$.", sourcePage: 4 },
        { qType: "match", difficulty: "medium", marks: 1, prompt: "Match each mirror case with its property:", matchPairs: [{ left: "Concave $f$", right: "Negative" }, { left: "Convex $f$", right: "Positive" }, { left: "$m > 0$", right: "Virtual & Erect" }, { left: "$m < 0$", right: "Real & Inverted" }], correctAnswer: JSON.stringify({ "Concave $f$": "Negative", "Convex $f$": "Positive", "$m > 0$": "Virtual & Erect", "$m < 0$": "Real & Inverted" }), explanation: "Sign convention fixes $f < 0$ for concave, $f > 0$ for convex, and $m$ sign determines nature.", sourcePage: 4 },
        { qType: "short", difficulty: "easy", marks: 2, prompt: "State the two laws of reflection of light.", correctAnswer: "1) Angle of incidence equals angle of reflection. 2) Incident ray, reflected ray and normal lie in the same plane.", explanation: "Both laws apply to plane as well as curved mirrors.", rubricPoints: ["Angle i = Angle r (1 mark)", "Incident ray, reflected ray, and normal lie in the same plane (1 mark)"], modelAnswer: "1. The angle of incidence is always equal to the angle of reflection ($\\angle i = \\angle r$).\n2. The incident ray, the normal at the point of incidence, and the reflected ray all lie in the same plane.", sourcePage: 1 },
        { qType: "short", difficulty: "medium", marks: 2, prompt: "Why are convex mirrors preferred as rear-view mirrors in vehicles?", correctAnswer: "They always form erect images and have a wider field of view.", explanation: "Outward curve lets drivers see more traffic behind them upright.", rubricPoints: ["Always forms an erect (upright) diminished image (1 mark)", "Curves outward giving a wider field of view (1 mark)"], modelAnswer: "Convex mirrors are preferred as rear-view mirrors because (1) they always form an erect, though diminished, image of traffic behind, and (2) their outward curve provides a much wider field of view than a plane mirror.", sourcePage: 3 },
        { qType: "short", difficulty: "medium", marks: 2, prompt: "The radius of curvature of a spherical mirror is 20 cm. Find its focal length and state what type of mirror could have $f = +10$ cm.", correctAnswer: "f = 10 cm; convex mirror.", explanation: "$f = R/2 = 20/2 = 10$ cm; positive $f$ means convex.", rubricPoints: ["Correct calculation $f = R/2 = 10$ cm (1 mark)", "Identifies positive $f$ as convex mirror (1 mark)"], modelAnswer: "Focal length $f = R / 2 = 20 / 2 = 10\\text{ cm}$. Since $f = +10\\text{ cm}$ is positive, the mirror is a convex mirror.", sourcePage: 2 },
        { qType: "long", difficulty: "hard", marks: 4, prompt: "An object 4 cm in size is placed at 25 cm in front of a concave mirror of focal length 15 cm. At what distance from the mirror should a screen be placed to obtain a sharp image? Find the nature and size of the image.", correctAnswer: "v = -37.5 cm; real, inverted, h' = -6 cm.", explanation: "Using mirror formula $1/v = 1/f - 1/u$.", rubricPoints: ["Correct sign substitution u=-25, f=-15 (1 mark)", "Correct image distance v = -37.5 cm (1.5 marks)", "Nature: real & inverted (0.5 mark)", "Height h' = -6 cm (1 mark)"], modelAnswer: "Given: $h = +4\\text{ cm}$, $u = -25\\text{ cm}$, $f = -15\\text{ cm}$.\nUsing $\\frac{1}{v} = \\frac{1}{f} - \\frac{1}{u} = \\frac{1}{-15} - \\frac{1}{-25} = \\frac{-5+3}{75} = -\\frac{2}{75}$, so $v = -37.5\\text{ cm}$.\nThus the screen must be placed $37.5\\text{ cm}$ in front of the mirror.\nMagnification $m = -\\frac{v}{u} = -\\frac{-37.5}{-25} = -1.5$, so $h' = m \\times h = -1.5 \\times 4 = -6\\text{ cm}$.\nThe image is real, inverted, and enlarged ($6\\text{ cm}$ tall).", sourcePage: 4 },
        { qType: "long", difficulty: "medium", marks: 4, prompt: "Describe the image formed by a concave mirror when an object is placed (a) between P and F, and (b) at C. Give one practical application of each.", correctAnswer: "(a) Virtual, erect, enlarged (shaving/dentist mirror). (b) Real, inverted, same size at C (searchlight/headlight calibration).", explanation: "Position of object changes image nature and size.", rubricPoints: ["Case (a) image traits + use (2 marks)", "Case (b) image traits + use (2 marks)"], modelAnswer: "(a) Between P and F: The image is formed behind the mirror and is virtual, erect, and magnified. Used in shaving mirrors and by dentists.\n(b) At C: The image is formed at C itself and is real, inverted, and of the exact same size as the object. Used in laboratory optical benches and mirror calibration.", sourcePage: 3 },
        { qType: "case", difficulty: "hard", marks: 5, prompt: "Case Study: Rohit uses a spherical mirror in his solar cooker to concentrate sunlight on a pot 15 cm from the mirror pole. (a) Which type of mirror is it? (1m) (b) What is its focal length and radius of curvature? (2m) (c) Explain why a plane mirror would be less effective here. (2m)", correctAnswer: "Concave mirror; f = -15 cm, R = -30 cm; plane mirror cannot converge parallel rays to one hot focus.", explanation: "Parallel solar rays focus at F.", rubricPoints: ["Identifies concave mirror (1 mark)", "f = -15 cm and R = -30 cm (2 marks)", "Explains convergence of parallel rays to concentrate heat (2 marks)"], modelAnswer: "(a) It is a concave mirror.\n(b) Parallel sunrays converge at the focus, so $f = -15\\text{ cm}$ and $R = 2f = -30\\text{ cm}$.\n(c) A plane mirror only redirects light without converging rays to a single point, whereas a concave mirror concentrates solar energy onto the small pot area for faster heating.", sourcePage: 2 },
      ],
      hi: [],
      hinglish: [],
    },
    [t2]: {
      en: [
        { qType: "mcq", difficulty: "easy", marks: 1, prompt: "When light enters from air into glass, it bends:", options: ["Toward the normal", "Away from the normal", "Without bending", "Back into air"], correctAnswer: "Toward the normal", explanation: "Glass is optically denser than air, so light slows down and bends toward the normal.", sourcePage: 5 },
        { qType: "mcq", difficulty: "medium", marks: 1, prompt: "What is the SI unit of power of a lens?", options: ["Watt", "Dioptre", "Metre", "Joule"], correctAnswer: "Dioptre", explanation: "Power $P = 1/f$ (with $f$ in m) is measured in Dioptres (D).", sourcePage: 8 },
        { qType: "mcq", difficulty: "medium", marks: 1, prompt: "A doctor prescribes a corrective lens of power $+1.5\\text{ D}$. Which type of lens is it?", options: ["Convex (converging)", "Concave (diverging)", "Plane glass", "Bifocal cylindrical"], correctAnswer: "Convex (converging)", explanation: "Positive power indicates a convex (converging) lens.", sourcePage: 8 },
        { qType: "mcq", difficulty: "hard", marks: 1, prompt: "Which formula correctly represents the lens formula?", options: ["1/v - 1/u = 1/f", "1/v + 1/u = 1/f", "1/u - 1/v = 1/f", "v - u = f"], correctAnswer: "1/v - 1/u = 1/f", explanation: "Unlike mirrors (+), the lens formula has a minus sign: $1/v - 1/u = 1/f$.", sourcePage: 7 },
        { qType: "mcq", difficulty: "medium", marks: 1, prompt: "Speed of light in vacuum is $3 \\times 10^8\\text{ m/s}$. In glass of refractive index $1.5$, the speed is:", options: ["$2 \\times 10^8\\text{ m/s}$", "$4.5 \\times 10^8\\text{ m/s}$", "$1.5 \\times 10^8\\text{ m/s}$", "$3 \\times 10^8\\text{ m/s}$"], correctAnswer: "$2 \\times 10^8\\text{ m/s}$", explanation: "$v = c/n = 3\\times 10^8 / 1.5 = 2\\times 10^8\\text{ m/s}$.", sourcePage: 6 },
        { qType: "mcq", difficulty: "easy", marks: 1, prompt: "Which material has the highest optical refractive index ($2.42$)?", options: ["Water", "Crown glass", "Diamond", "Air"], correctAnswer: "Diamond", explanation: "Diamond has $n = 2.42$, which is why light bends strongly inside it.", sourcePage: 6 },
        { qType: "mcq", difficulty: "easy", marks: 1, prompt: "Find the power of a concave lens of focal length $2\\text{ m}$.", options: ["-0.5 D", "+0.5 D", "-2.0 D", "+2.0 D"], correctAnswer: "-0.5 D", explanation: "Concave lens has $f = -2\\text{ m}$, so $P = 1/(-2) = -0.5\\text{ D}$.", sourcePage: 8 },
        { qType: "tf", difficulty: "easy", marks: 1, prompt: "True or False: A concave lens always forms a virtual, erect and diminished image.", correctAnswer: "true", explanation: "True — for any real object position, a concave lens diverges light and forms a virtual, erect, smaller image.", sourcePage: 7 },
        { qType: "fill", difficulty: "medium", marks: 1, prompt: "Fill in the blank: The ratio $\\sin i / \\sin r$ is constant for two given media; this is called ____ Law.", correctAnswer: "Snell's", explanation: "Snell's law of refraction states $\\sin i / \\sin r = n_{21}$.", sourcePage: 5 },
        { qType: "match", difficulty: "medium", marks: 1, prompt: "Match each quantity to its formula or unit:", matchPairs: [{ left: "Lens Power", right: "1/f (in m)" }, { left: "Refractive Index", right: "c / v" }, { left: "Convex Power", right: "Positive (+D)" }, { left: "Concave Power", right: "Negative (-D)" }], correctAnswer: JSON.stringify({ "Lens Power": "1/f (in m)", "Refractive Index": "c / v", "Convex Power": "Positive (+D)", "Concave Power": "Negative (-D)" }), explanation: "Core optics relationships.", sourcePage: 8 },
        { qType: "short", difficulty: "easy", marks: 2, prompt: "Define 1 Dioptre of power of a lens.", correctAnswer: "1 Dioptre is the power of a lens whose focal length is 1 metre.", explanation: "$P = 1/f$ in metres.", rubricPoints: ["States SI unit of power (1 mark)", "Focal length = 1 metre (1 mark)"], modelAnswer: "1 Dioptre (D) is defined as the power of a lens whose focal length is exactly $1\\text{ metre}$ ($1\\text{ D} = 1\\text{ m}^{-1}$).", sourcePage: 8 },
        { qType: "short", difficulty: "medium", marks: 2, prompt: "The refractive index of diamond is 2.42. What is the meaning of this statement?", correctAnswer: "The ratio of speed of light in air/vacuum to the speed of light in diamond is 2.42.", explanation: "$n = c/v$.", rubricPoints: ["Mentions ratio of speed of light in air/vacuum to diamond (1 mark)", "Speed in diamond is 1/2.42 times c (1 mark)"], modelAnswer: "It means the ratio of the speed of light in air (or vacuum) to the speed of light in diamond is $2.42$, so light travels $2.42$ times slower in diamond than in vacuum.", sourcePage: 6 },
        { qType: "short", difficulty: "medium", marks: 2, prompt: "Distinguish between convex lens and concave lens based on focal length and image formation.", correctAnswer: "Convex converges (f > 0, real or virtual); concave diverges (f < 0, always virtual and diminished).", explanation: "Opposite optical actions.", rubricPoints: ["Focal length sign difference (1 mark)", "Converging vs diverging image difference (1 mark)"], modelAnswer: "A convex lens is thicker at the center, converges rays ($f > 0$), and can form both real and virtual images. A concave lens is thinner at the center, diverges rays ($f < 0$), and always forms a virtual, erect, diminished image.", sourcePage: 7 },
        { qType: "long", difficulty: "hard", marks: 4, prompt: "A concave lens has a focal length of 15 cm. At what distance should the object be placed so that it forms an image at 10 cm from the lens? Also find the magnification produced.", correctAnswer: "u = -30 cm; m = +1/3.", explanation: "Use lens formula $1/f = 1/v - 1/u$.", rubricPoints: ["Correct sign f=-15, v=-10 (1 mark)", "Correct u = -30 cm (2 marks)", "Magnification m = +1/3 (1 mark)"], modelAnswer: "For a concave lens, $f = -15\\text{ cm}$ and $v = -10\\text{ cm}$.\nUsing $\\frac{1}{u} = \\frac{1}{v} - \\frac{1}{f} = \\frac{1}{-10} - \\frac{1}{-15} = \\frac{-3 + 2}{30} = -\\frac{1}{30}$, we get $u = -30\\text{ cm}$.\nMagnification $m = \\frac{v}{u} = \\frac{-10}{-30} = +\\frac{1}{3}$ (virtual, erect, one-third size).", sourcePage: 7 },
        { qType: "case", difficulty: "hard", marks: 5, prompt: "Case Study: Two thin lenses of powers $+3.5\\text{ D}$ and $-1.5\\text{ D}$ are placed in contact. (a) Find net power of the combination. (2m) (b) Find focal length of the combination in cm. (2m) (c) Does the combination act as converging or diverging? (1m)", correctAnswer: "+2.0 D; +50 cm; converging.", explanation: "Net power $P = P_1 + P_2$.", rubricPoints: ["P = +2.0 D (2 marks)", "f = +0.5 m = +50 cm (2 marks)", "Converging because P > 0 (1 mark)"], modelAnswer: "(a) Net power $P = P_1 + P_2 = 3.5 + (-1.5) = +2.0\\text{ D}$.\n(b) Focal length $f = \\frac{1}{P} = \\frac{1}{2.0} = +0.5\\text{ m} = +50\\text{ cm}$.\n(c) Since the combined power is positive, the lens combination acts as a converging (convex) lens.", sourcePage: 8 },
      ],
      hi: [],
      hinglish: [],
    },
    [t3]: {
      en: [
        { qType: "mcq", difficulty: "easy", marks: 1, prompt: "A solution turns red litmus blue. Its pH is likely to be:", options: ["1", "4", "5", "10"], correctAnswer: "10", explanation: "Bases turn red litmus blue and have pH greater than 7.", sourcePage: 9 },
        { qType: "mcq", difficulty: "easy", marks: 1, prompt: "Which acid is present in our stomach to help digest food?", options: ["Acetic acid", "Hydrochloric acid (HCl)", "Nitric acid", "Citric acid"], correctAnswer: "Hydrochloric acid (HCl)", explanation: "Stomach produces dilute HCl (~pH 1.2).", sourcePage: 10 },
        { qType: "mcq", difficulty: "medium", marks: 1, prompt: "Tooth decay starts when the pH of the mouth falls below:", options: ["7.0", "6.5", "5.5", "8.0"], correctAnswer: "5.5", explanation: "Bacteria produce acid from sugar; below pH 5.5 tooth enamel corrodes.", sourcePage: 11 },
        { qType: "mcq", difficulty: "medium", marks: 1, prompt: "Phenolphthalein turns which color in a basic solution like NaOH?", options: ["Colorless", "Pink", "Yellow", "Green"], correctAnswer: "Pink", explanation: "Phenolphthalein is colorless in acid/neutral and pink in bases.", sourcePage: 9 },
        { qType: "mcq", difficulty: "easy", marks: 1, prompt: "What are the products when an acid reacts with a base?", options: ["Salt and Hydrogen", "Salt and Water", "CO2 and Water", "Only Salt"], correctAnswer: "Salt and Water", explanation: "Neutralization produces Salt + Water.", sourcePage: 11 },
        { qType: "mcq", difficulty: "hard", marks: 1, prompt: "Solution A has pH 3 and Solution B has pH 5. Which has more $H^+$ ion concentration?", options: ["Solution A", "Solution B", "Both equal", "Neither has H+"], correctAnswer: "Solution A", explanation: "Lower pH means higher concentration of hydrogen ($H^+$) ions.", sourcePage: 10 },
        { qType: "tf", difficulty: "easy", marks: 1, prompt: "True or False: Pure distilled water has a pH of 7.", correctAnswer: "true", explanation: "True — pure water is neutral with pH = 7 at 25°C.", sourcePage: 10 },
        { qType: "fill", difficulty: "easy", marks: 1, prompt: "Fill in the blank: Antacids like Milk of Magnesia contain a mild ____ to neutralize excess stomach acid.", correctAnswer: "base", explanation: "A mild base ($\text{Mg(OH)}_2$) neutralizes excess acid.", sourcePage: 11 },
        { qType: "match", difficulty: "medium", marks: 1, prompt: "Match each substance to its pH nature:", matchPairs: [{ left: "Lemon juice", right: "Acidic (pH ~2.2)" }, { left: "Pure water", right: "Neutral (pH 7)" }, { left: "Baking soda solution", right: "Mild Base (pH ~8.3)" }, { left: "NaOH solution", right: "Strong Base (pH ~14)" }], correctAnswer: JSON.stringify({ "Lemon juice": "Acidic (pH ~2.2)", "Pure water": "Neutral (pH 7)", "Baking soda solution": "Mild Base (pH ~8.3)", "NaOH solution": "Strong Base (pH ~14)" }), explanation: "Correct pH scale ranges.", sourcePage: 10 },
        { qType: "short", difficulty: "easy", marks: 2, prompt: "Why should curd and sour substances not be kept in brass and copper vessels?", correctAnswer: "Curd contains lactic acid which reacts with copper/brass to form toxic salts.", explanation: "Acid + Metal produces harmful compounds.", rubricPoints: ["Acids present in curd/sour food (1 mark)", "Reacts with brass/copper forming poisonous metal salts (1 mark)"], modelAnswer: "Curd and sour substances contain acids that react with copper and brass vessels to form toxic metal compounds unfit for human consumption.", sourcePage: 9 },
        { qType: "short", difficulty: "medium", marks: 2, prompt: "Fresh milk has a pH of 6. How do you think the pH will change as it turns into curd? Explain.", correctAnswer: "pH decreases below 6 because lactic acid is formed.", explanation: "More acid lowers pH.", rubricPoints: ["pH falls below 6 (1 mark)", "Due to formation of lactic acid (1 mark)"], modelAnswer: "As fresh milk turns into curd, its pH decreases below 6 because bacteria convert lactose into lactic acid, increasing acidity.", sourcePage: 10 },
        { qType: "short", difficulty: "medium", marks: 2, prompt: "How do toothpastes prevent tooth decay?", correctAnswer: "Toothpastes are generally basic and neutralize excess acid in the mouth.", explanation: "Neutralizes bacterial acids.", rubricPoints: ["Basic nature of toothpaste (1 mark)", "Neutralizes excess acid produced by bacteria (1 mark)"], modelAnswer: "Toothpastes are basic in nature; they neutralize the excess acid produced by mouth bacteria, keeping mouth pH above 5.5 and protecting enamel.", sourcePage: 11 },
        { qType: "long", difficulty: "medium", marks: 4, prompt: "What is a neutralization reaction? Explain with two balanced equations and two real-life examples.", correctAnswer: "Acid + Base → Salt + Water; equations with HCl+NaOH and antacid; bee sting / soil treatment examples.", explanation: "Core neutralization applications.", rubricPoints: ["Definition (1 mark)", "Two balanced equations (2 marks)", "Two everyday examples (1 mark)"], modelAnswer: "A neutralization reaction is one in which an acid reacts with a base to form salt and water.\n1) $\\text{HCl} + \\text{NaOH} \\rightarrow \\text{NaCl} + \\text{H}_2\\text{O}$\n2) $\\text{Mg(OH)}_2 + 2\\text{HCl} \\rightarrow \\text{MgCl}_2 + 2\\text{H}_2\\text{O}$\nReal-life examples: (a) Using baking soda on an ant/bee sting, (b) Taking Milk of Magnesia for stomach acidity.", sourcePage: 11 },
        { qType: "case", difficulty: "hard", marks: 5, prompt: "Case Study: A farmer tests his field soil and finds its pH is 4.5. Crops are failing to grow properly. (a) Is the soil acidic or basic? (1m) (b) Which substance should he add to treat it — quicklime (CaO) or compost? Why? (2m) (c) Explain why plants need a narrow pH range. (2m)", correctAnswer: "Acidic; quicklime (basic) to neutralize; extreme pH blocks nutrient absorption.", explanation: "Soil pH management.", rubricPoints: ["Acidic soil (1 mark)", "Quicklime/slaked lime/chalk as base (2 marks)", "Optimal pH needed for healthy root/nutrient uptake (2 marks)"], modelAnswer: "(a) The soil is strongly acidic (pH 4.5 < 7).\n(b) He should treat the soil with quicklime ($\text{CaO}$), slaked lime ($\text{Ca(OH)}_2$), or chalk ($\text{CaCO}_3$), as these are basic and neutralize excess acid.\n(c) Plants require a specific soil pH range near neutral (6.5–7.5) so roots can absorb minerals effectively without chemical stress.", sourcePage: 11 },
      ],
      hi: [],
      hinglish: [],
    },
    [t4]: {
      en: [
        { qType: "mcq", difficulty: "easy", marks: 1, prompt: "Which compound is used for disinfecting drinking water?", options: ["Baking soda", "Bleaching powder", "Washing soda", "Plaster of Paris"], correctAnswer: "Bleaching powder", explanation: "Bleaching powder ($\text{CaOCl}_2$) kills germs in water.", sourcePage: 12 },
        { qType: "mcq", difficulty: "easy", marks: 1, prompt: "What is the chemical formula of Plaster of Paris?", options: ["CaSO4.2H2O", "CaSO4.1/2H2O", "Na2CO3.10H2O", "NaHCO3"], correctAnswer: "CaSO4.1/2H2O", explanation: "Calcium sulphate hemihydrate is Plaster of Paris.", sourcePage: 13 },
        { qType: "mcq", difficulty: "medium", marks: 1, prompt: "Which sodium compound is used for softening hard water?", options: ["Sodium chloride", "Sodium carbonate (Washing soda)", "Sodium bicarbonate", "Sodium hydroxide"], correctAnswer: "Sodium carbonate (Washing soda)", explanation: "Washing soda removes permanent hardness of water.", sourcePage: 13 },
        { qType: "mcq", difficulty: "medium", marks: 1, prompt: "When baking soda is heated during cooking, which gas makes cake spongy?", options: ["Oxygen", "Hydrogen", "Carbon dioxide", "Chlorine"], correctAnswer: "Carbon dioxide", explanation: "Heating $\\text{NaHCO}_3$ releases $\\text{CO}_2$ bubbles.", sourcePage: 12 },
        { qType: "mcq", difficulty: "medium", marks: 1, prompt: "In the Chlor-Alkali process, which gas is liberated at the anode?", options: ["Hydrogen", "Chlorine", "Oxygen", "Nitrogen"], correctAnswer: "Chlorine", explanation: "$\\text{Cl}_2$ is given off at the anode and $\\text{H}_2$ at the cathode.", sourcePage: 12 },
        { qType: "tf", difficulty: "easy", marks: 1, prompt: "True or False: Washing soda contains 10 molecules of water of crystallization.", correctAnswer: "true", explanation: "True — formula is $\\text{Na}_2\\text{CO}_3\\cdot 10\\text{H}_2\\text{O}$.", sourcePage: 13 },
        { qType: "fill", difficulty: "medium", marks: 1, prompt: "Fill in the blank: Plaster of Paris sets into a hard mass called ____ when mixed with water.", correctAnswer: "Gypsum", explanation: "POP + water forms Gypsum ($\text{CaSO}_4\\cdot 2\\text{H}_2\\text{O}$).", sourcePage: 14 },
        { qType: "match", difficulty: "easy", marks: 1, prompt: "Match the salt with its chemical formula:", matchPairs: [{ left: "Bleaching Powder", right: "CaOCl2" }, { left: "Baking Soda", right: "NaHCO3" }, { left: "Washing Soda", right: "Na2CO3·10H2O" }, { left: "Gypsum", right: "CaSO4·2H2O" }], correctAnswer: JSON.stringify({ "Bleaching Powder": "CaOCl2", "Baking Soda": "NaHCO3", "Washing Soda": "Na2CO3·10H2O", "Gypsum": "CaSO4·2H2O" }), explanation: "Essential board exam formulas.", sourcePage: 13 },
        { qType: "short", difficulty: "easy", marks: 2, prompt: "Why should Plaster of Paris be stored in a moisture-proof container?", correctAnswer: "It absorbs moisture and hardens into Gypsum, losing its setting property.", explanation: "Reaction with water forms hard Gypsum.", rubricPoints: ["Absorbs moisture to form Gypsum (1 mark)", "Becomes hard and unusable (1 mark)"], modelAnswer: "Plaster of Paris must be stored in a moisture-proof container because absorbing even small moisture converts it into hard solid Gypsum ($\text{CaSO}_4\\cdot 2\\text{H}_2\\text{O}$), making it useless.", sourcePage: 14 },
        { qType: "short", difficulty: "medium", marks: 2, prompt: "Write the equation for preparing Bleaching Powder and give one use.", correctAnswer: "Ca(OH)2 + Cl2 -> CaOCl2 + H2O; used for disinfecting water.", explanation: "Chlorine passed over dry slaked lime.", rubricPoints: ["Balanced equation (1 mark)", "Valid use (1 mark)"], modelAnswer: "$\\text{Ca(OH)}_2 + \\text{Cl}_2 \\rightarrow \\text{CaOCl}_2 + \\text{H}_2\\text{O}$.\nUse: Disinfecting drinking water to make it free of germs.", sourcePage: 12 },
        { qType: "long", difficulty: "medium", marks: 4, prompt: "Explain the Chlor-Alkali process with its balanced chemical equation and write one use each of its three products.", correctAnswer: "Electrolysis of brine yields NaOH, Cl2, and H2 with balanced equation and uses.", explanation: "Key industrial salt process.", rubricPoints: ["Definition + equation (2 marks)", "Three products and uses (2 marks)"], modelAnswer: "When electricity passes through an aqueous solution of sodium chloride (brine), it decomposes to form sodium hydroxide, chlorine, and hydrogen:\n$2\\text{NaCl (aq)} + 2\\text{H}_2\\text{O (l)} \\rightarrow 2\\text{NaOH (aq)} + \\text{Cl}_2\\text{ (g)} + \\text{H}_2\\text{ (g)}$.\nUses:\n- $\\text{NaOH}$: Making soaps and detergents\n- $\\text{Cl}_2$: Water treatment and PVC\n- $\\text{H}_2$: Ammonia fertilizers and rocket fuel.", sourcePage: 12 },
        { qType: "case", difficulty: "hard", marks: 5, prompt: "Case Study: A baker forgot to add baking powder to cake batter and used plain baking soda instead. (a) What happens to the taste of the cake and why? (2m) (b) Write the equation when baking soda is heated. (2m) (c) How does tartaric acid in baking powder solve this taste issue? (1m)", correctAnswer: "Bitter taste due to Na2CO3; 2NaHCO3 -> Na2CO3 + H2O + CO2; tartaric acid neutralizes Na2CO3.", explanation: "Baking powder = baking soda + mild edible acid.", rubricPoints: ["Bitter due to sodium carbonate (2 marks)", "Balanced decomposition equation (2 marks)", "Edible acid neutralizes bitter carbonate (1 mark)"], modelAnswer: "(a) The cake tastes bitter because heating baking soda produces basic sodium carbonate ($\text{Na}_2\\text{CO}_3$).\n(b) $2\\text{NaHCO}_3 \\xrightarrow{\\Delta} \\text{Na}_2\\text{CO}_3 + \\text{H}_2\\text{O} + \\text{CO}_2$.\n(c) Tartaric acid in baking powder neutralizes the sodium carbonate formed, removing bitterness while keeping the cake spongy.", sourcePage: 12 },
      ],
      hi: [],
      hinglish: [],
    },
  };

  // Complete native Hindi & Hinglish translations for seeded questions
  const hiPromptsMap: Record<string, string> = {
    "If the angle of incidence on a plane mirror is 35°, what is the angle of reflection?": "यदि किसी समतल दर्पण पर आपतन कोण 35° है, तो परावर्तन कोण क्या होगा?",
    "Which mirror is used as a rear-view mirror in vehicles?": "वाहनों में पीछे का दृश्य (rear-view) देखने के लिए कौन-सा दर्पण उपयोग किया जाता है?",
    "What is the focal length of a spherical mirror whose radius of curvature is 24 cm?": "यदि किसी गोलीय दर्पण की वक्रता त्रिज्या 24 cm है, तो उसकी फोकस दूरी क्या होगी?",
    "A concave mirror produces a magnification of $m = -2$. What does this tell us about the image?": "एक अवतल दर्पण का आवर्धन $m = -2$ है। इससे प्रतिबिंब के बारे में क्या पता चलता है?",
    "Where should an object be placed in front of a concave mirror to obtain a virtual and magnified image?": "अवतल दर्पण से आभासी और बड़ा प्रतिबिंब पाने के लिए वस्तु को कहाँ रखना चाहिए?",
    "According to the New Cartesian Sign Convention, the object distance $u$ is always:": "नई कार्तीय चिह्न परिपाटी के अनुसार वस्तु की दूरी $u$ हमेशा होती है:",
    "Which mirror do dentists use to see an enlarged image of teeth?": "दंत चिकित्सक (Dentists) दाँतों का बड़ा प्रतिबिंब देखने के लिए कौन-सा दर्पण उपयोग करते हैं?",
    "True or False: A convex mirror can form a real inverted image on a screen.": "सही या गलत: उत्तल दर्पण पर्दे पर वास्तविक और उल्टा प्रतिबिंब बना सकता है।",
    "Fill in the blank: In the mirror formula, $\\frac{1}{f} = \\frac{1}{v} +$ ____.": "रिक्त स्थान भरें: दर्पण सूत्र में $\\frac{1}{f} = \\frac{1}{v} +$ ____ होता है।",
    "Match each mirror case with its property:": "प्रत्येक दर्पण स्थिति का उसके गुण से मिलान करें:",
    "State the two laws of reflection of light.": "प्रकाश के परावर्तन के दोनों नियम लिखिए।",
    "Why are convex mirrors preferred as rear-view mirrors in vehicles?": "वाहनों में पश्च-दृश्य दर्पण के रूप में उत्तल दर्पण को वरीयता क्यों दी जाती है?",
    "The radius of curvature of a spherical mirror is 20 cm. Find its focal length and state what type of mirror could have $f = +10$ cm.": "एक गोलीय दर्पण की वक्रता त्रिज्या 20 cm है। इसकी फोकस दूरी ज्ञात करें और बताएं कि $f = +10$ cm किस दर्पण की होगी?",
    "An object 4 cm in size is placed at 25 cm in front of a concave mirror of focal length 15 cm. At what distance from the mirror should a screen be placed to obtain a sharp image? Find the nature and size of the image.": "15 cm फोकस दूरी वाले अवतल दर्पण के सामने 25 cm दूरी पर 4 cm ऊँची वस्तु रखी है। स्पष्ट प्रतिबिंब प्राप्त करने के लिए पर्दा कहाँ रखें? प्रतिबिंब की प्रकृति व आकार ज्ञात करें।",
    "Describe the image formed by a concave mirror when an object is placed (a) between P and F, and (b) at C. Give one practical application of each.": "अवतल दर्पण द्वारा बने प्रतिबिंब का वर्णन करें जब वस्तु (a) P और F के बीच हो, तथा (b) C पर हो। प्रत्येक का एक उपयोग लिखिए।",
    "Case Study: Rohit uses a spherical mirror in his solar cooker to concentrate sunlight on a pot 15 cm from the mirror pole. (a) Which type of mirror is it? (1m) (b) What is its focal length and radius of curvature? (2m) (c) Explain why a plane mirror would be less effective here. (2m)": "केस स्टडी: रोहित सौर कुकर में धूप को ध्रुव से 15 cm दूर बर्तन पर केंद्रित करने के लिए गोलीय दर्पण उपयोग करता है। (a) यह कौन-सा दर्पण है? (1m) (b) इसकी फोकस दूरी और वक्रता त्रिज्या क्या है? (2m) (c) समतल दर्पण यहाँ कम प्रभावी क्यों होगा? (2m)",
    "When light enters from air into glass, it bends:": "जब प्रकाश हवा से काँच में प्रवेश करता है, तो वह मुड़ता है:",
    "What is the SI unit of power of a lens?": "लेंस की क्षमता का SI मात्रक क्या है?",
    "A doctor prescribes a corrective lens of power $+1.5\\text{ D}$. Which type of lens is it?": "एक डॉक्टर $+1.5\\text{ D}$ क्षमता का संशोधक लेंस निर्धारित करते हैं। यह किस प्रकार का लेंस है?",
    "Which formula correctly represents the lens formula?": "निम्न में से कौन-सा सूत्र लेंस सूत्र को सही दर्शाता है?",
    "Speed of light in vacuum is $3 \\times 10^8\\text{ m/s}$. In glass of refractive index $1.5$, the speed is:": "निर्वात में प्रकाश की चाल $3 \\times 10^8\\text{ m/s}$ है। 1.5 अपवर्तनांक वाले काँच में चाल होगी:",
    "Which material has the highest optical refractive index ($2.42$)?": "किस पदार्थ का प्रकाशीय अपवर्तनांक सबसे अधिक ($2.42$) होता है?",
    "Find the power of a concave lens of focal length $2\\text{ m}$.": "2 m फोकस दूरी वाले अवतल लेंस की क्षमता ज्ञात कीजिए।",
    "True or False: A concave lens always forms a virtual, erect and diminished image.": "सही या गलत: अवतल लेंस हमेशा आभासी, सीधा और छोटा प्रतिबिंब बनाता है।",
    "Fill in the blank: The ratio $\\sin i / \\sin r$ is constant for two given media; this is called ____ Law.": "रिक्त स्थान भरें: दो माध्यमों के लिए $\\sin i / \\sin r$ का अनुपात नियत रहता है; इसे ____ का नियम कहते हैं।",
    "Match each quantity to its formula or unit:": "प्रत्येक राशि का उसके सूत्र या मात्रक से मिलान करें:",
    "Define 1 Dioptre of power of a lens.": "लेंस की क्षमता के 1 डायोप्टर को परिभाषित कीजिए।",
    "The refractive index of diamond is 2.42. What is the meaning of this statement?": "हीरे का अपवर्तनांक 2.42 है। इस कथन का क्या अभिप्राय है?",
    "Distinguish between convex lens and concave lens based on focal length and image formation.": "फोकस दूरी और प्रतिबिंब निर्माण के आधार पर उत्तल और अवतल लेंस में अंतर लिखिए।",
    "A concave lens has a focal length of 15 cm. At what distance should the object be placed so that it forms an image at 10 cm from the lens? Also find the magnification produced.": "किसी अवतल लेंस की फोकस दूरी 15 cm है। वस्तु को लेंस से कितनी दूरी पर रखें कि प्रतिबिंब लेंस से 10 cm पर बने? आवर्धन भी ज्ञात कीजिए।",
    "Case Study: Two thin lenses of powers $+3.5\\text{ D}$ and $-1.5\\text{ D}$ are placed in contact. (a) Find net power of the combination. (2m) (b) Find focal length of the combination in cm. (2m) (c) Does the combination act as converging or diverging? (1m)": "केस स्टडी: $+3.5\\text{ D}$ और $-1.5\\text{ D}$ क्षमता वाले दो पतले लेंस संपर्क में रखे गए हैं। (a) संयोजन की कुल क्षमता ज्ञात करें। (2m) (b) फोकस दूरी cm में निकालें। (2m) (c) यह अभिसारी है या अपसारी? (1m)",
    "A solution turns red litmus blue. Its pH is likely to be:": "एक विलयन लाल लिटमस को नीला कर देता है। इसका pH मान संभवतः होगा:",
    "Which acid is present in our stomach to help digest food?": "हमारे आमाशय में भोजन पचाने में कौन-सा अम्ल सहायक होता है?",
    "Tooth decay starts when the pH of the mouth falls below:": "दाँतों का क्षय तब प्रारंभ होता है जब मुँह का pH कम हो जाता है:",
    "Phenolphthalein turns which color in a basic solution like NaOH?": "NaOH जैसे क्षारीय विलयन में फिनॉल्फथेलिन का रंग कैसा हो जाता है?",
    "What are the products when an acid reacts with a base?": "अम्ल और क्षार की अभिक्रिया से कौन-से उत्पाद बनते हैं?",
    "Solution A has pH 3 and Solution B has pH 5. Which has more $H^+$ ion concentration?": "विलयन A का pH 3 और विलयन B का pH 5 है। किसमें $H^+$ आयन की सांद्रता अधिक है?",
    "True or False: Pure distilled water has a pH of 7.": "सही या गलत: शुद्ध आसुत जल का pH मान 7 होता है।",
    "Fill in the blank: Antacids like Milk of Magnesia contain a mild ____ to neutralize excess stomach acid.": "रिक्त स्थान भरें: मिल्क ऑफ मैग्नीशिया जैसे एंटासिड में पेट के अतिरिक्त अम्ल को शांत करने के लिए एक दुर्बल ____ होता है।",
    "Match each substance to its pH nature:": "प्रत्येक पदार्थ का उसकी pH प्रकृति से मिलान करें:",
    "Why should curd and sour substances not be kept in brass and copper vessels?": "पीतल एवं ताँबे के बर्तनों में दही एवं खट्टे पदार्थ क्यों नहीं रखने चाहिए?",
    "Fresh milk has a pH of 6. How do you think the pH will change as it turns into curd? Explain.": "ताजे दूध का pH 6 होता है। दही बन जाने पर इसके pH में क्या बदलाव होगा? स्पष्ट करें।",
    "How do toothpastes prevent tooth decay?": "टूथपेस्ट दाँतों के क्षय को कैसे रोकते हैं?",
    "What is a neutralization reaction? Explain with two balanced equations and two real-life examples.": "उदासीनीकरण अभिक्रिया क्या है? दो संतुलित समीकरण और दो दैनिक जीवन के उदाहरण दीजिए।",
    "Case Study: A farmer tests his field soil and finds its pH is 4.5. Crops are failing to grow properly. (a) Is the soil acidic or basic? (1m) (b) Which substance should he add to treat it — quicklime (CaO) or compost? Why? (2m) (c) Explain why plants need a narrow pH range. (2m)": "केस स्टडी: एक किसान की मिट्टी का pH 4.5 पाया गया और फसल ठीक से नहीं बढ़ रही। (a) मिट्टी अम्लीय है या क्षारीय? (1m) (b) उपचार के लिए वह क्या मिलाए — बिना बुझा चूना (CaO) या खाद? क्यों? (2m) (c) पौधों को निश्चित pH परास क्यों चाहिए? (2m)",
    "Which compound is used for disinfecting drinking water?": "पीने के पानी को रोगाणुमुक्त करने के लिए किस यौगिक का उपयोग होता है?",
    "What is the chemical formula of Plaster of Paris?": "प्लास्टर ऑफ पेरिस (POP) का रासायनिक सूत्र क्या है?",
    "Which sodium compound is used for softening hard water?": "कठोर जल को मृदु करने के लिए किस सोडियम यौगिक का उपयोग किया जाता है?",
    "When baking soda is heated during cooking, which gas makes cake spongy?": "खाना पकाते समय बेकिंग सोडा को गर्म करने पर कौन-सी गैस केक को स्पंजी बनाती है?",
    "In the Chlor-Alkali process, which gas is liberated at the anode?": "क्लोर-क्षार प्रक्रिया में एनोड पर कौन-सी गैस मुक्त होती है?",
    "True or False: Washing soda contains 10 molecules of water of crystallization.": "सही या गलत: धोने के सोडे में क्रिस्टलन जल के 10 अणु होते हैं।",
    "Fill in the blank: Plaster of Paris sets into a hard mass called ____ when mixed with water.": "रिक्त स्थान भरें: जल मिलाने पर प्लास्टर ऑफ पेरिस ____ नामक कठोर ठोस में जम जाता है।",
    "Match the salt with its chemical formula:": "प्रत्येक लवण का उसके रासायनिक सूत्र से मिलान करें:",
    "Why should Plaster of Paris be stored in a moisture-proof container?": "प्लास्टर ऑफ पेरिस को आर्द्र-रोधी बर्तन में क्यों रखा जाना चाहिए?",
    "Write the equation for preparing Bleaching Powder and give one use.": "विरंजक चूर्ण बनाने का समीकरण लिखिए तथा इसका एक उपयोग बताइए।",
    "Explain the Chlor-Alkali process with its balanced chemical equation and write one use each of its three products.": "क्लोर-क्षार प्रक्रिया का संतुलित समीकरण लिखिए और इसके तीनों उत्पादों का एक-एक उपयोग बताइए।",
    "Case Study: A baker forgot to add baking powder to cake batter and used plain baking soda instead. (a) What happens to the taste of the cake and why? (2m) (b) Write the equation when baking soda is heated. (2m) (c) How does tartaric acid in baking powder solve this taste issue? (1m)": "केस स्टडी: एक बेकर ने केक में बेकिंग पाउडर की जगह केवल बेकिंग सोडा डाल दिया। (a) केक के स्वाद पर क्या असर होगा और क्यों? (2m) (b) बेकिंग सोडा गर्म करने का समीकरण लिखिए। (2m) (c) टार्टरिक अम्ल यह समस्या कैसे हल करता है? (1m)",
  };

  const hinglishPromptsMap: Record<string, string> = {
    "If the angle of incidence on a plane mirror is 35°, what is the angle of reflection?": "Agar plane mirror par angle of incidence 35° hai, toh angle of reflection kitna hoga?",
    "Which mirror is used as a rear-view mirror in vehicles?": "Vehicles mein rear-view mirror ke liye kaunsa mirror use hota hai?",
    "What is the focal length of a spherical mirror whose radius of curvature is 24 cm?": "Ek spherical mirror ka radius of curvature 24 cm hai, uski focal length kitni hogi?",
    "A concave mirror produces a magnification of $m = -2$. What does this tell us about the image?": "Ek concave mirror ka magnification $m = -2$ aata hai. Iska matlab image kaisi hai?",
    "Where should an object be placed in front of a concave mirror to obtain a virtual and magnified image?": "Concave mirror se virtual aur bada image paane ke liye object kahan rakhein?",
    "According to the New Cartesian Sign Convention, the object distance $u$ is always:": "Sign convention ke hisaab se object distance $u$ hamesha hota hai:",
    "Which mirror do dentists use to see an enlarged image of teeth?": "Dentists daant ka bada image dekhne ke liye kaunsa mirror use karte hain?",
    "True or False: A convex mirror can form a real inverted image on a screen.": "True or False: Convex mirror screen par real inverted image bana sakta hai.",
    "Fill in the blank: In the mirror formula, $\\frac{1}{f} = \\frac{1}{v} +$ ____.": "Blank bharo: Mirror formula mein $\\frac{1}{f} = \\frac{1}{v} +$ ____ hota hai.",
    "Match each mirror case with its property:": "Har mirror case ko uski property se match karo:",
    "State the two laws of reflection of light.": "Light ke reflection ke dono rules likho.",
    "Why are convex mirrors preferred as rear-view mirrors in vehicles?": "Car/bike mein rear-view mirror ke liye convex mirror hi kyun lagate hain?",
    "The radius of curvature of a spherical mirror is 20 cm. Find its focal length and state what type of mirror could have $f = +10$ cm.": "Spherical mirror ka radius of curvature 20 cm hai. Focal length nikalo aur batao $f = +10$ cm kis mirror ka hoga.",
    "An object 4 cm in size is placed at 25 cm in front of a concave mirror of focal length 15 cm. At what distance from the mirror should a screen be placed to obtain a sharp image? Find the nature and size of the image.": "15 cm focal length wale concave mirror ke saamne 25 cm par 4 cm object rakha hai. Sharp image ke liye screen kahan rakhein? Image ka nature aur size nikalo.",
    "Describe the image formed by a concave mirror when an object is placed (a) between P and F, and (b) at C. Give one practical application of each.": "Concave mirror se image kaisi banegi jab object (a) P aur F ke beech ho, aur (b) C par ho? Dono ka ek-ek use likho.",
    "Case Study: Rohit uses a spherical mirror in his solar cooker to concentrate sunlight on a pot 15 cm from the mirror pole. (a) Which type of mirror is it? (1m) (b) What is its focal length and radius of curvature? (2m) (c) Explain why a plane mirror would be less effective here. (2m)": "Case Study: Rohit apne solar cooker mein sunlight ko 15 cm door bartan par focus karne ke liye mirror lagata hai. (a) Kaunsa mirror hai? (1m) (b) Focal length aur radius batao. (2m) (c) Plane mirror yahan kam effective kyun hoga? (2m)",
    "When light enters from air into glass, it bends:": "Jab light air se glass mein jaati hai toh kahan bend hoti hai?",
    "What is the SI unit of power of a lens?": "Lens ki power ka SI unit kya hota hai?",
    "A doctor prescribes a corrective lens of power $+1.5\\text{ D}$. Which type of lens is it?": "Doctor ne $+1.5\\text{ D}$ power ka chashma likha hai. Yeh kaunsa lens hai?",
    "Which formula correctly represents the lens formula?": "Inme se kaunsa sahi Lens Formula hai?",
    "Speed of light in vacuum is $3 \\times 10^8\\text{ m/s}$. In glass of refractive index $1.5$, the speed is:": "Vacuum mein light speed $3 \\times 10^8\\text{ m/s}$ hai. $1.5$ refractive index wale glass mein speed kitni hogi?",
    "Which material has the highest optical refractive index ($2.42$)?": "Kis material ka refractive index sabse zyada ($2.42$) hota hai?",
    "Find the power of a concave lens of focal length $2\\text{ m}$.": "2 m focal length wale concave lens ki power nikalo.",
    "True or False: A concave lens always forms a virtual, erect and diminished image.": "True or False: Concave lens hamesha virtual, seedha aur chhota image banata hai.",
    "Fill in the blank: The ratio $\\sin i / \\sin r$ is constant for two given media; this is called ____ Law.": "Blank bharo: $\\sin i / \\sin r$ constant hota hai — ise ____ Law kehte hain.",
    "Match each quantity to its formula or unit:": "Har quantity ko uske formula ya unit se match karo:",
    "Define 1 Dioptre of power of a lens.": "Lens power ke 1 Dioptre ko define karo.",
    "The refractive index of diamond is 2.42. What is the meaning of this statement?": "Diamond ka refractive index 2.42 hai — is statement ka kya matlab hai?",
    "Distinguish between convex lens and concave lens based on focal length and image formation.": "Focal length aur image formation ke hisaab se convex aur concave lens mein difference likho.",
    "A concave lens has a focal length of 15 cm. At what distance should the object be placed so that it forms an image at 10 cm from the lens? Also find the magnification produced.": "Ek concave lens ki focal length 15 cm hai. Object kahan rakhein ki image 10 cm par bane? Magnification bhi nikalo.",
    "Case Study: Two thin lenses of powers $+3.5\\text{ D}$ and $-1.5\\text{ D}$ are placed in contact. (a) Find net power of the combination. (2m) (b) Find focal length of the combination in cm. (2m) (c) Does the combination act as converging or diverging? (1m)": "Case Study: $+3.5\\text{ D}$ aur $-1.5\\text{ D}$ ke 2 lenses chipka kar rakhe hain. (a) Total power nikalo. (2m) (b) Focal length cm mein nikalo. (2m) (c) Converging hai ya diverging? (1m)",
    "A solution turns red litmus blue. Its pH is likely to be:": "Ek solution red litmus ko blue karta hai. Uska pH lagbhag kya hoga?",
    "Which acid is present in our stomach to help digest food?": "Hamare pet mein khana digest karne ke liye kaunsa acid hota hai?",
    "Tooth decay starts when the pH of the mouth falls below:": "Tooth decay kab shuru hota hai jab muh ka pH kitne se kam ho jaaye?",
    "Phenolphthalein turns which color in a basic solution like NaOH?": "NaOH jaise base mein Phenolphthalein ka color kaisa ho jaata hai?",
    "What are the products when an acid reacts with a base?": "Jab Acid aur Base react karte hain toh kya banta hai?",
    "Solution A has pH 3 and Solution B has pH 5. Which has more $H^+$ ion concentration?": "Solution A ka pH 3 aur B ka pH 5 hai. Kisme $H^+$ ions zyada hain?",
    "True or False: Pure distilled water has a pH of 7.": "True or False: Pure water ka pH 7 hota hai.",
    "Fill in the blank: Antacids like Milk of Magnesia contain a mild ____ to neutralize excess stomach acid.": "Blank bharo: Milk of Magnesia jaise antacid mein acidity kam karne ke liye ek mild ____ hota hai.",
    "Match each substance to its pH nature:": "Har substance ko uske pH nature se match karo:",
    "Why should curd and sour substances not be kept in brass and copper vessels?": "Dahi ya khatti cheezein peetal aur tambe ke bartan mein kyun nahi rakhni chahiye?",
    "Fresh milk has a pH of 6. How do you think the pH will change as it turns into curd? Explain.": "Fresh milk ka pH 6 hai. Dahi banne par pH kaise badlega? Samjhao.",
    "How do toothpastes prevent tooth decay?": "Toothpaste daanton ko sadne se kaise bachata hai?",
    "What is a neutralization reaction? Explain with two balanced equations and two real-life examples.": "Neutralization reaction kya hoti hai? 2 balanced equations aur 2 daily-life examples do.",
    "Case Study: A farmer tests his field soil and finds its pH is 4.5. Crops are failing to grow properly. (a) Is the soil acidic or basic? (1m) (b) Which substance should he add to treat it — quicklime (CaO) or compost? Why? (2m) (c) Explain why plants need a narrow pH range. (2m)": "Case Study: Ek kisan ki mitti ka pH 4.5 aaya aur fasal nahi badh rahi. (a) Mitti acidic hai ya basic? (1m) (b) Quicklime (CaO) dalein ya compost aur kyun? (2m) (c) Plants ko sahi pH range kyun chahiye? (2m)",
    "Which compound is used for disinfecting drinking water?": "Peene ke paani ko germs-free karne ke liye kya use karte hain?",
    "What is the chemical formula of Plaster of Paris?": "Plaster of Paris (POP) ka chemical formula kya hai?",
    "Which sodium compound is used for softening hard water?": "Hard water ko soft banane ke liye kaunsa sodium compound use hota hai?",
    "When baking soda is heated during cooking, which gas makes cake spongy?": "Baking soda ko heat karne par kaunsi gas cake ko fluffy banati hai?",
    "In the Chlor-Alkali process, which gas is liberated at the anode?": "Chlor-Alkali process mein anode par kaunsi gas nikalti hai?",
    "True or False: Washing soda contains 10 molecules of water of crystallization.": "True or False: Washing soda mein 10 water molecules hote hain.",
    "Fill in the blank: Plaster of Paris sets into a hard mass called ____ when mixed with water.": "Blank bharo: POP mein paani milane par woh ____ naam ke hard solid mein jam jaata hai.",
    "Match the salt with its chemical formula:": "Har salt ko uske formula se match karo:",
    "Why should Plaster of Paris be stored in a moisture-proof container?": "POP ko dry/moisture-proof dabbe mein kyun store karte hain?",
    "Write the equation for preparing Bleaching Powder and give one use.": "Bleaching powder banane ki equation aur ek use likho.",
    "Explain the Chlor-Alkali process with its balanced chemical equation and write one use each of its three products.": "Chlor-Alkali process ki equation likho aur teeno products ke 1-1 use batao.",
    "Case Study: A baker forgot to add baking powder to cake batter and used plain baking soda instead. (a) What happens to the taste of the cake and why? (2m) (b) Write the equation when baking soda is heated. (2m) (c) How does tartaric acid in baking powder solve this taste issue? (1m)": "Case Study: Baker ne cake mein baking powder ki jagah sirf baking soda daal diya. (a) Taste kaisa hoga aur kyun? (2m) (b) Baking soda heat karne ki equation likho. (2m) (c) Tartaric acid bitterness kaise khatam karta hai? (1m)",
  };

  for (const tid of topicIds) {
    const enQs = bank[tid].en;
    enQs.forEach((q, idx) => {
      result.push({
        id: `q_${tid}_en_${idx}`,
        topicId: tid,
        subjectId: DEMO_SUBJECT_ID,
        userId,
        language: "en",
        ...q,
      });
      result.push({
        id: `q_${tid}_hi_${idx}`,
        topicId: tid,
        subjectId: DEMO_SUBJECT_ID,
        userId,
        language: "hi",
        ...q,
        prompt: hiPromptsMap[q.prompt] ?? q.prompt,
        explanation: q.explanation,
      });
      result.push({
        id: `q_${tid}_hinglish_${idx}`,
        topicId: tid,
        subjectId: DEMO_SUBJECT_ID,
        userId,
        language: "hinglish",
        ...q,
        prompt: hinglishPromptsMap[q.prompt] ?? q.prompt,
        explanation: q.explanation,
      });
    });
  }

  return result;
}
