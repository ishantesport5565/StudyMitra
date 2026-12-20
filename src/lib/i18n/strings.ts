import type { Language } from "@/lib/types";

export const LANGUAGE_LABELS: Record<Language, { native: string; short: string; badge: string }> = {
  en: { native: "English", short: "EN", badge: "Simple English" },
  hi: { native: "हिंदी", short: "हिं", badge: "सरल हिंदी (Devanagari)" },
  hinglish: { native: "Hinglish", short: "Hing", badge: "Hinglish (Roman)" },
};

export interface UIStrings {
  nav: {
    dashboard: string;
    subjects: string;
    challenges: string;
    friends: string;
    pricing: string;
    settings: string;
    admin: string;
    logout: string;
    syllabusTree: string;
    searchTopics: string;
  };
  topicTabs: {
    learn: string;
    summary: string;
    quiz: string;
    challenge: string;
    game: string;
    exam: string;
  };
  topicNav: {
    prevTopic: string;
    nextTopic: string;
    markDone: string;
    completed: string;
    regenerate: string;
    regenerating: string;
    fromPage: string;
    extraHelp: string;
    whyItMatters: string;
    analogy: string;
    stepByStep: string;
    keyTermsHint: string;
    reportIssue: string;
    exportPdf: string;
    exportImage: string;
    sixtySecCard: string;
    mnemonic: string;
    likelyQuestions: string;
    keyPoints: string;
    definitionsFormulas: string;
  };
  dashboard: {
    welcomeBack: string;
    continueStudying: string;
    reviseToday: string;
    yourSubjects: string;
    createSubject: string;
    uploadNotes: string;
    topicsDone: string;
    quizAccuracy: string;
    currentStreak: string;
    days: string;
    xpTotal: string;
    level: string;
    demoTag: string;
    openSubject: string;
  };
  common: {
    loading: string;
    retry: string;
    save: string;
    cancel: string;
    submit: string;
    startNow: string;
    proRequired: string;
    upgradeToPro: string;
    aiDisclaimer: string;
    uploadNotice: string;
    offlineReady: string;
  };
}

export const UI_STRINGS: Record<Language, UIStrings> = {
  en: {
    nav: {
      dashboard: "Dashboard",
      subjects: "My Subjects",
      challenges: "Daily Challenges",
      friends: "Friends & Squads",
      pricing: "Plans & Pro",
      settings: "Settings",
      admin: "Admin Panel",
      logout: "Log out",
      syllabusTree: "Syllabus Topics",
      searchTopics: "Search topics...",
    },
    topicTabs: {
      learn: "Learn",
      summary: "Quick Summary",
      quiz: "Quiz",
      challenge: "Challenge",
      game: "Game",
      exam: "Quick Exam",
    },
    topicNav: {
      prevTopic: "Previous",
      nextTopic: "Next Topic",
      markDone: "Mark as done",
      completed: "Completed",
      regenerate: "Regenerate",
      regenerating: "Regenerating...",
      fromPage: "From page",
      extraHelp: "Extra help (beyond uploaded pages)",
      whyItMatters: "Why does this matter?",
      analogy: "Everyday Analogy",
      stepByStep: "Step-by-step",
      keyTermsHint: "Tap any highlighted term for its definition",
      reportIssue: "Report a problem",
      exportPdf: "Export PDF",
      exportImage: "Save Card Image",
      sixtySecCard: "60-Second Revision Card",
      mnemonic: "Memory Trick (Mnemonic)",
      likelyQuestions: "Most Likely Exam Questions",
      keyPoints: "Must-Know Key Points",
      definitionsFormulas: "Key Definitions & Formulas",
    },
    dashboard: {
      welcomeBack: "Welcome back",
      continueStudying: "Continue where you left off",
      reviseToday: "Revise today",
      yourSubjects: "Your Subjects",
      createSubject: "New Subject",
      uploadNotes: "Upload PDF / Photos",
      topicsDone: "Topics Completed",
      quizAccuracy: "Quiz Accuracy",
      currentStreak: "Study Streak",
      days: "days",
      xpTotal: "Total XP",
      level: "Level",
      demoTag: "Demo Subject",
      openSubject: "Open Syllabus",
    },
    common: {
      loading: "Loading...",
      retry: "Retry",
      save: "Save",
      cancel: "Cancel",
      submit: "Submit",
      startNow: "Start Studying",
      proRequired: "Pro Feature",
      upgradeToPro: "Upgrade to Pro",
      aiDisclaimer: "AI can make mistakes; verify with your textbook.",
      uploadNotice: "Upload only material you own or have the right to study from.",
      offlineReady: "Saved for offline study",
    },
  },
  hi: {
    nav: {
      dashboard: "डैशबोर्ड",
      subjects: "मेरे विषय",
      challenges: "दैनिक चैलेंज",
      friends: "दोस्त और ग्रुप",
      pricing: "प्लान और प्रो",
      settings: "सेटिंग्स",
      admin: "एडमिन पैनल",
      logout: "लॉग आउट",
      syllabusTree: "सिलेबस के विषय",
      searchTopics: "टॉपिक खोजें...",
    },
    topicTabs: {
      learn: "सीखें",
      summary: "त्वरित सारांश",
      quiz: "क्विज़",
      challenge: "चैलेंज",
      game: "गेम",
      exam: "त्वरित परीक्षा",
    },
    topicNav: {
      prevTopic: "पिछला",
      nextTopic: "अगला टॉपिक",
      markDone: "पूर्ण चिह्नित करें",
      completed: "पूर्ण",
      regenerate: "दोबारा बनाएं",
      regenerating: "बन रहा है...",
      fromPage: "पेज से",
      extraHelp: "अतिरिक्त मदद (अपलोड किए गए नोट्स के बाहर से)",
      whyItMatters: "यह क्यों महत्वपूर्ण है?",
      analogy: "आसान उदाहरण",
      stepByStep: "चरण-दर-चरण समझें",
      keyTermsHint: "परिभाषा देखने के लिए किसी भी शब्द पर टैप करें",
      reportIssue: "समस्या की रिपोर्ट करें",
      exportPdf: "PDF डाउनलोड करें",
      exportImage: "रिवीज़न कार्ड सेव करें",
      sixtySecCard: "60-सेकंड रिवीज़न कार्ड",
      mnemonic: "याद रखने की ट्रिक",
      likelyQuestions: "परीक्षा में आने वाले संभावित प्रश्न",
      keyPoints: "सबसे महत्वपूर्ण बिंदु",
      definitionsFormulas: "मुख्य परिभाषाएँ और सूत्र",
    },
    dashboard: {
      welcomeBack: "वापसी पर स्वागत है",
      continueStudying: "जहाँ छोड़ा था वहाँ से जारी रखें",
      reviseToday: "आज दोहराएं",
      yourSubjects: "आपके विषय",
      createSubject: "नया विषय जोड़ें",
      uploadNotes: "PDF / फ़ोटो अपलोड करें",
      topicsDone: "पूरे किए गए टॉपिक",
      quizAccuracy: "क्विज़ सटीकता",
      currentStreak: "अध्ययन स्ट्रीक",
      days: "दिन",
      xpTotal: "कुल XP",
      level: "लेवल",
      demoTag: "डेमो विषय",
      openSubject: "सिलेबस खोलें",
    },
    common: {
      loading: "लोड हो रहा है...",
      retry: "पुनः प्रयास करें",
      save: "सहेजें",
      cancel: "रद्द करें",
      submit: "सबमिट करें",
      startNow: "पढ़ाई शुरू करें",
      proRequired: "प्रो फ़ीचर",
      upgradeToPro: "प्रो में अपग्रेड करें",
      aiDisclaimer: "AI से गलती हो सकती है; कृपया अपनी पाठ्यपुस्तक से मिलान करें।",
      uploadNotice: "केवल वही सामग्री अपलोड करें जो आपकी हो या जिसे पढ़ने का आपके पास अधिकार हो।",
      offlineReady: "ऑफ़लाइन पढ़ने के लिए सहेजा गया",
    },
  },
  hinglish: {
    nav: {
      dashboard: "Dashboard",
      subjects: "Mere Subjects",
      challenges: "Daily Challenges",
      friends: "Friends & Squads",
      pricing: "Plans & Pro",
      settings: "Settings",
      admin: "Admin Panel",
      logout: "Log out",
      syllabusTree: "Syllabus Topics",
      searchTopics: "Topic search karein...",
    },
    topicTabs: {
      learn: "Samjho",
      summary: "Quick Summary",
      quiz: "Quiz",
      challenge: "Challenge",
      game: "Game",
      exam: "Quick Exam",
    },
    topicNav: {
      prevTopic: "Pichla",
      nextTopic: "Agla Topic",
      markDone: "Done mark karein",
      completed: "Complete ho gaya",
      regenerate: "Phir se banayein",
      regenerating: "Ban raha hai...",
      fromPage: "Page no.",
      extraHelp: "Extra help (uploaded notes ke alawa)",
      whyItMatters: "Yeh zaroori kyun hai?",
      analogy: "Daily life example",
      stepByStep: "Step-by-step breakdown",
      keyTermsHint: "Definition dekhne ke liye highlighted word par tap karein",
      reportIssue: "Problem report karein",
      exportPdf: "PDF Download",
      exportImage: "Card Image Save",
      sixtySecCard: "60-Second Revision Card",
      mnemonic: "Yaad rakhne ki trick",
      likelyQuestions: "Exam mein aane wale top questions",
      keyPoints: "Sabse important points",
      definitionsFormulas: "Key Definitions aur Formulas",
    },
    dashboard: {
      welcomeBack: "Wapas swagat hai",
      continueStudying: "Jahan chhoda tha wahin se shuru karein",
      reviseToday: "Aaj revise karein",
      yourSubjects: "Aapke Subjects",
      createSubject: "Naya Subject",
      uploadNotes: "PDF / Photos upload karein",
      topicsDone: "Topics Complete",
      quizAccuracy: "Quiz Accuracy",
      currentStreak: "Study Streak",
      days: "din",
      xpTotal: "Total XP",
      level: "Level",
      demoTag: "Demo Subject",
      openSubject: "Syllabus Kholen",
    },
    common: {
      loading: "Load ho raha hai...",
      retry: "Dobara try karein",
      save: "Save karein",
      cancel: "Cancel",
      submit: "Submit karein",
      startNow: "Padhai Shuru Karein",
      proRequired: "Pro Feature",
      upgradeToPro: "Pro Upgrade Karein",
      aiDisclaimer: "AI galti kar sakta hai; apni textbook se zaroor verify karein.",
      uploadNotice: "Sirf wohi notes ya PDF upload karein jo aapke hain ya jinhe padhne ka aapko haq hai.",
      offlineReady: "Offline padhne ke liye save ho gaya",
    },
  },
};
