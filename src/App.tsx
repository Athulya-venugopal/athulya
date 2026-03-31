import React, { useState, useRef, useEffect, Component, ErrorInfo, ReactNode } from 'react';
import { 
  Upload, Camera, Send, Loader2, CheckCircle2, AlertCircle, Leaf, 
  Languages, Mic, Volume2, History, Cloud, Info, Mail, User, LogOut,
  ChevronRight, Menu, X, ArrowRight, Smartphone, ShieldCheck, Zap, Share2,
  ShoppingBag, Store, Search, Filter, Check, ShoppingCart
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import { 
  analyzeCropImage, askAgriculturalAssistant, AnalysisResult, 
  Language, translateText, getBuyingOptions, BuyingOption 
} from './services/gemini';
import { auth, db, storage } from './firebase';
import { 
  signInWithPopup, GoogleAuthProvider, signOut, onAuthStateChanged, User as FirebaseUser 
} from 'firebase/auth';
import { 
  collection, addDoc, query, where, orderBy, onSnapshot, serverTimestamp, limit 
} from 'firebase/firestore';
import { ref, uploadString, getDownloadURL } from 'firebase/storage';
import { getWeatherData, WeatherData } from './services/weather';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Error Handling Spec for Firestore
enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Error Boundary Component
interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-stone-50 p-4">
          <div className="max-w-md w-full bg-white p-8 rounded-[32px] shadow-xl border border-stone-200 text-center space-y-6">
            <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center mx-auto">
              <AlertCircle className="w-10 h-10 text-red-600" />
            </div>
            <h1 className="text-2xl font-bold text-stone-900">Something went wrong</h1>
            <p className="text-stone-500">We're sorry for the inconvenience. Please try refreshing the page.</p>
            <button 
              onClick={() => window.location.reload()}
              className="w-full py-4 bg-emerald-600 text-white rounded-2xl font-bold hover:bg-emerald-700 transition-all"
            >
              Refresh Page
            </button>
            {this.state.error && (
              <details className="text-left text-xs text-stone-400 bg-stone-50 p-4 rounded-xl overflow-auto max-h-40">
                <summary className="cursor-pointer font-bold mb-2">Error Details</summary>
                <pre>{this.state.error.message}</pre>
              </details>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// Static UI Translations
const uiTranslations: Record<Language, any> = {
  en: {
    title: "AgroScan",
    subtitle: "AI-Powered Crop Disease Detection",
    tagline: "Empowering Indian Farmers with Intelligent Technology",
    upload: "Upload Image",
    analyze: "Analyze Crop",
    analyzing: "Analyzing...",
    healthy: "Plant looks healthy ✅",
    confidence: "Confidence",
    description: "Description",
    treatment: "Treatment",
    prevention: "Prevention",
    remedies: "Natural Remedies",
    askAssistant: "Ask Agricultural Assistant",
    history: "Detection History",
    weather: "Local Weather",
    about: "About Us",
    contact: "Contact & Feedback",
    features: "Features",
    howItWorks: "How It Works",
    login: "Login with Google",
    logout: "Logout",
    voiceInput: "Voice Input",
    voiceOutput: "Listen",
    placeholder: "Ask a follow-up question...",
    send: "Send",
    noHistory: "No history found. Start by analyzing a crop!",
    feedbackSent: "Thank you for your feedback!",
    name: "Name",
    email: "Email",
    message: "Message",
    submit: "Submit",
    step1: "Upload Image",
    step1Desc: "Take a clear photo of the affected crop part.",
    step2: "AI Detection",
    step2Desc: "Our AI identifies the disease and its severity.",
    step3: "Get Advice",
    step3Desc: "Receive organic and chemical treatment suggestions.",
    feature1: "Multilingual",
    feature1Desc: "Available in 5 Indian languages.",
    feature2: "AI Chatbot",
    feature2Desc: "24/7 agricultural guidance.",
    feature3: "Voice Access",
    feature3Desc: "Speak or listen to the results.",
    share: "Share Result",
    home: "Home",
    detect: "Detect",
    assistant: "Assistant",
    freeAi: "Free AI for Farmers",
    getStarted: "Get Started",
    learnMore: "Learn More",
    liveWeather: "Live Weather",
    humidity: "Humidity",
    featuresDesc: "Cutting-edge technology designed for simplicity and accessibility.",
    howItWorksDesc: "Simple steps to protect your harvest.",
    aboutTitle: "Empowering Agriculture",
    aboutDesc: "AgroScan is a student-led initiative dedicated to bridging the gap between advanced AI technology and rural Indian farmers. Our mission is to provide free, accessible, and multilingual tools that help protect the backbone of our nation.",
    visionTitle: "Our Vision",
    visionDesc: "To create a world where no crop is lost to preventable diseases due to lack of information.",
    teamTitle: "The Team",
    teamDesc: "A group of passionate developers and agricultural enthusiasts committed to sustainable farming.",
    contactDesc: "Have questions or suggestions? We'd love to hear from you. Your feedback helps us improve AgroScan for everyone.",
    quickLinks: "Quick Links",
    legal: "Legal",
    privacy: "Privacy Policy",
    terms: "Terms of Service",
    footerNote: "© 2026 AgroScan. All rights reserved. Built with ❤️ for Indian Farmers.",
    chatPlaceholder: "Start a conversation to get agricultural advice.",
    chatError: "Error generating response.",
    copied: "Result copied to clipboard!",
    analysisFailed: "Analysis failed. Please check your connection.",
    speechNotSupported: "Speech recognition not supported in this browser.",
    secure: "100% Secure",
    secureDesc: "Your data is stored securely in our cloud infrastructure.",
    onlineAi: "Online • AI Powered",
    footerDesc: "Advancing agriculture through artificial intelligence. Free, accessible, and multilingual disease detection for every Indian farmer.",
    shop: "Marketplace",
    shopSubtitle: "Buy Fertilizers & Treatments",
    buyNow: "Buy Now",
    price: "Price",
    category: "Category",
    searchShop: "Search products...",
    allProducts: "All Products",
    fertilizers: "Fertilizers",
    pesticides: "Pesticides",
    organic: "Organic",
    seeds: "Seeds",
    tools: "Tools",
    orderPlaced: "Order Placed Successfully! ✅",
    placeOrder: "Place Order",
    productDetails: "Product Details",
    close: "Close"
  },
  hi: {
    title: "एग्रोस्कैन",
    subtitle: "एआई-संचालित फसल रोग पहचान",
    tagline: "बुद्धिमान तकनीक के साथ भारतीय किसानों को सशक्त बनाना",
    upload: "छवि अपलोड करें",
    analyze: "फसल का विश्लेषण करें",
    analyzing: "विश्लेषण हो रहा है...",
    healthy: "पौधा स्वस्थ लग रहा है ✅",
    confidence: "आत्मविश्वास",
    description: "विवरण",
    treatment: "उपचार",
    prevention: "रोकथाम",
    remedies: "प्राकृतिक उपचार",
    askAssistant: "कृषि सहायक से पूछें",
    history: "पहचान इतिहास",
    weather: "स्थानीय मौसम",
    about: "हमारे बारे में",
    contact: "संपर्क और प्रतिक्रिया",
    features: "विशेषताएं",
    howItWorks: "यह कैसे काम करता है",
    login: "गूगल के साथ लॉगिन करें",
    logout: "लॉगआउट",
    voiceInput: "आवाज इनपुट",
    voiceOutput: "सुनें",
    placeholder: "एक अनुवर्ती प्रश्न पूछें...",
    send: "भेजें",
    noHistory: "कोई इतिहास नहीं मिला। फसल का विश्लेषण करके शुरू करें!",
    feedbackSent: "आपकी प्रतिक्रिया के लिए धन्यवाद!",
    name: "नाम",
    email: "ईमेल",
    message: "संदेश",
    submit: "जमा करें",
    step1: "छवि अपलोड करें",
    step1Desc: "प्रभावित फसल के हिस्से की स्पष्ट तस्वीर लें।",
    step2: "एआई पहचान",
    step2Desc: "हमारा एआई बीमारी और उसकी गंभीरता की पहचान करता है।",
    step3: "सलाह लें",
    step3Desc: "जैविक और रासायनिक उपचार सुझाव प्राप्त करें।",
    feature1: "बहुभाषी",
    feature1Desc: "5 भारतीय भाषाओं में उपलब्ध।",
    feature2: "एआई चैटबॉट",
    feature2Desc: "24/7 कृषि मार्गदर्शन।",
    feature3: "आवाज पहुंच",
    feature3Desc: "परिणाम बोलें या सुनें।",
    share: "परिणाम साझा करें",
    home: "होम",
    detect: "पहचान",
    assistant: "सहायक",
    freeAi: "किसानों के लिए मुफ्त एआई",
    getStarted: "शुरू करें",
    learnMore: "अधिक जानें",
    liveWeather: "लाइव मौसम",
    humidity: "नमी",
    featuresDesc: "सादगी और पहुंच के लिए डिज़ाइन की गई अत्याधुनिक तकनीक।",
    howItWorksDesc: "आपकी फसल की रक्षा के लिए सरल कदम।",
    aboutTitle: "कृषि को सशक्त बनाना",
    aboutDesc: "एग्रोस्कैन एक छात्र-नेतृत्व वाली पहल है जो उन्नत एआई तकनीक और ग्रामीण भारतीय किसानों के बीच की खाई को पाटने के लिए समर्पित है। हमारा मिशन मुफ्त, सुलभ और बहुभाषी उपकरण प्रदान करना है जो हमारे देश की रीढ़ की रक्षा करने में मदद करते हैं।",
    visionTitle: "हमारा दृष्टिकोण",
    visionDesc: "एक ऐसी दुनिया बनाना जहां जानकारी की कमी के कारण कोई भी फसल रोके जा सकने वाले रोगों से न खोए।",
    teamTitle: "टीम",
    teamDesc: "सतत खेती के लिए प्रतिबद्ध भावुक डेवलपर्स और कृषि उत्साही लोगों का एक समूह।",
    contactDesc: "प्रश्न या सुझाव हैं? हमें आपसे सुनना अच्छा लगेगा। आपकी प्रतिक्रिया हमें सभी के लिए एग्रोस्कैन को बेहतर बनाने में मदद करती है।",
    quickLinks: "त्वरित लिंक",
    legal: "कानूनी",
    privacy: "गोपनीयता नीति",
    terms: "सेवा की शर्तें",
    footerNote: "© 2026 एग्रोस्कैन। सर्वाधिकार सुरक्षित। भारतीय किसानों के लिए ❤️ के साथ बनाया गया।",
    chatPlaceholder: "कृषि सलाह प्राप्त करने के लिए बातचीत शुरू करें।",
    chatError: "प्रतिक्रिया उत्पन्न करने में त्रुटि।",
    copied: "परिणाम क्लिपबोर्ड पर कॉपी किया गया!",
    analysisFailed: "विश्लेषण विफल रहा। कृपया अपना कनेक्शन जांचें।",
    speechNotSupported: "इस ब्राउज़र में भाषण पहचान समर्थित नहीं है।",
    secure: "100% सुरक्षित",
    secureDesc: "आपका डेटा हमारे क्लाउड इंफ्रास्ट्रक्चर में सुरक्षित रूप से संग्रहीत है।",
    onlineAi: "ऑनलाइन • एआई संचालित",
    footerDesc: "कृत्रिम बुद्धिमत्ता के माध्यम से कृषि को आगे बढ़ाना। प्रत्येक भारतीय किसान के लिए मुफ्त, सुलभ और बहुभाषी रोग पहचान।",
    shop: "बाज़ार",
    shopSubtitle: "उर्वरक और उपचार खरीदें",
    buyNow: "अभी खरीदें",
    price: "कीमत",
    category: "श्रेणी",
    searchShop: "उत्पाद खोजें...",
    allProducts: "सभी उत्पाद",
    fertilizers: "उर्वरक",
    pesticides: "कीटनाशक",
    organic: "जैविक",
    seeds: "बीज",
    tools: "उपकरण",
    orderPlaced: "ऑर्डर सफलतापूर्वक दिया गया! ✅",
    placeOrder: "ऑर्डर दें",
    productDetails: "उत्पाद विवरण",
    close: "बंद करें"
  },
  ml: {
    title: "അഗ്രോസ്കാൻ",
    subtitle: "AI ഉപയോഗിച്ചുള്ള വിള രോഗനിർണ്ണയം",
    tagline: "ബുദ്ധിപരമായ സാങ്കേതികവിദ്യയിലൂടെ ഇന്ത്യൻ കർഷകരെ ശാക്തീകരിക്കുന്നു",
    upload: "ചിത്രം അപ്‌ലോഡ് ചെയ്യുക",
    analyze: "വിള പരിശോധിക്കുക",
    analyzing: "പരിശോധിക്കുന്നു...",
    healthy: "ചെടി ആരോഗ്യകരമായി കാണപ്പെടുന്നു ✅",
    confidence: "ആത്മവിശ്വാസം",
    description: "വിവരണം",
    treatment: "ചികിത്സ",
    prevention: "പ്രതിരോധം",
    remedies: "പ്രകൃതിദത്ത പരിഹാരങ്ങൾ",
    askAssistant: "കാർഷിക സഹായിയോട് ചോദിക്കുക",
    history: "ചരിത്രം",
    weather: "പ്രാദേശിക കാലാവസ്ഥ",
    about: "ഞങ്ങളെക്കുറിച്ച്",
    contact: "സമ്പർക്കം & അഭിപ്രായം",
    features: "സവിശേഷതകൾ",
    howItWorks: "ഇത് എങ്ങനെ പ്രവർത്തിക്കുന്നു",
    login: "Google ഉപയോഗിച്ച് ലോഗിൻ ചെയ്യുക",
    logout: "ലോഗ്ഔട്ട്",
    voiceInput: "ശബ്ദ ഇൻപുട്ട്",
    voiceOutput: "കേൾക്കുക",
    placeholder: "ചോദ്യങ്ങൾ ചോദിക്കുക...",
    send: "അയക്കുക",
    noHistory: "ചരിത്രം ലഭ്യമല്ല. ഒരു വിള പരിശോധിച്ചുകൊണ്ട് തുടങ്ങുക!",
    feedbackSent: "നിങ്ങളുടെ അഭിപ്രായത്തിന് നന്ദി!",
    name: "പേര്",
    email: "ഇമെയിൽ",
    message: "സന്ദേശം",
    submit: "സമർപ്പിക്കുക",
    step1: "ചിത്രം അപ്‌ലോഡ് ചെയ്യുക",
    step1Desc: "ബാധിച്ച ഭാഗത്തിന്റെ വ്യക്തമായ ചിത്രം എടുക്കുക.",
    step2: "AI തിരിച്ചറിയൽ",
    step2Desc: "ഞങ്ങളുടെ AI രോഗവും അതിന്റെ തീവ്രതയും തിരിച്ചറിയുന്നു.",
    step3: "ഉപദേശം നേടുക",
    step3Desc: "ജൈവ, രാസ ചികിത്സാ നിർദ്ദേശങ്ങൾ സ്വീകരിക്കുക.",
    feature1: "ബഹുഭാഷാ",
    feature1Desc: "5 ഇന്ത്യൻ ഭാഷകളിൽ ലഭ്യമാണ്.",
    feature2: "AI ചാറ്റ്ബോട്ട്",
    feature2Desc: "24/7 കാർഷിക മാർഗ്ഗനിർദ്ദേശം.",
    feature3: "വോയ്‌സ് ആക്‌സസ്",
    feature3Desc: "ഫലങ്ങൾ കേൾക്കുകയോ സംസാരിക്കുകയോ ചെയ്യാം.",
    share: "ഫലം പങ്കിടുക",
    home: "ഹോം",
    detect: "തിരിച്ചറിയുക",
    assistant: "സഹായി",
    freeAi: "കർഷകർക്കായി സൗജന്യ AI",
    getStarted: "ആരംഭിക്കുക",
    learnMore: "കൂടുതൽ അറിയുക",
    liveWeather: "തത്സമയ കാലാവസ്ഥ",
    humidity: "ആർദ്രത",
    featuresDesc: "ലളിതവും എളുപ്പവുമായ ഉപയോഗത്തിനായി രൂപകൽപ്പന ചെയ്ത അത്യാധുനിക സാങ്കേതികവിദ്യ.",
    howItWorksDesc: "നിങ്ങളുടെ വിളവെടുപ്പ് സംരക്ഷിക്കുന്നതിനുള്ള ലളിതമായ ഘട്ടങ്ങൾ.",
    aboutTitle: "കൃഷിയെ ശാക്തീകരിക്കുന്നു",
    aboutDesc: "അഡ്വാൻസ്ഡ് AI സാങ്കേതികവിദ്യയും ഗ്രാമീണ ഇന്ത്യൻ കർഷകരും തമ്മിലുള്ള ദൂരം കുറയ്ക്കുന്നതിനായി സമർപ്പിച്ചിരിക്കുന്ന ഒരു വിദ്യാർത്ഥി സംരംഭമാണ് അഗ്രോസ്കാൻ. നമ്മുടെ രാജ്യത്തിന്റെ നട്ടെല്ലിനെ സംരക്ഷിക്കാൻ സഹായിക്കുന്ന സൗജന്യവും ലളിതവും ബഹുഭാഷാപരവുമായ ഉപകരണങ്ങൾ നൽകുക എന്നതാണ് ഞങ്ങളുടെ ദൗത്യം.",
    visionTitle: "ഞങ്ങളുടെ കാഴ്ചപ്പാട്",
    visionDesc: "വിവരങ്ങളുടെ അഭാവം മൂലം ഒരു വിളയും തടയാവുന്ന രോഗങ്ങളാൽ നഷ്ടപ്പെടാത്ത ഒരു ലോകം സൃഷ്ടിക്കുക.",
    teamTitle: "ടീം",
    teamDesc: "സുസ്ഥിര കൃഷിക്കായി പ്രതിജ്ഞാബദ്ധരായ ഡെവലപ്പർമാരുടെയും കാർഷിക പ്രേമികളുടെയും ഒരു കൂട്ടം.",
    contactDesc: "ചോദ്യങ്ങളോ നിർദ്ദേശങ്ങളോ ഉണ്ടോ? നിങ്ങളിൽ നിന്ന് കേൾക്കാൻ ഞങ്ങൾ ആഗ്രഹിക്കുന്നു. നിങ്ങളുടെ അഭിപ്രായങ്ങൾ എല്ലാവർക്കും വേണ്ടി അഗ്രോസ്കാൻ മെച്ചപ്പെടുത്താൻ ഞങ്ങളെ സഹായിക്കുന്നു.",
    quickLinks: "ദ്രുത ലിങ്കുകൾ",
    legal: "നിയമപരം",
    privacy: "സ്വകാര്യതാ നയം",
    terms: "സേവന നിബന്ധനകൾ",
    footerNote: "© 2026 അഗ്രോസ്കാൻ. എല്ലാ അവകാശങ്ങളും നിക്ഷിപ്തം. ഇന്ത്യൻ കർഷകർക്കായി ❤️-ഓടെ നിർമ്മിച്ചത്।",
    chatPlaceholder: "കാർഷിക ഉപദേശം ലഭിക്കുന്നതിന് ഒരു സംഭാഷണം ആരംഭിക്കുക.",
    chatError: "പ്രതികരണം സൃഷ്ടിക്കുന്നതിൽ പിശക്.",
    copied: "ഫലം ക്ലിപ്പ്ബോർഡിലേക്ക് പകർത്തി!",
    analysisFailed: "പരിശോധന പരാജയപ്പെട്ടു. നിങ്ങളുടെ കണക്ഷൻ പരിശോധിക്കുക.",
    speechNotSupported: "ഈ ബ്രൗസറിൽ സ്പീച്ച് റെക്കഗ്നിഷൻ ലഭ്യമല്ല.",
    secure: "100% സുരക്ഷിതം",
    secureDesc: "നിങ്ങളുടെ ഡാറ്റ ഞങ്ങളുടെ ക്ലൗഡ് ഇൻഫ്രാസ്ട്രക്ചറിൽ സുരക്ഷിതമായി സൂക്ഷിച്ചിരിക്കുന്നു.",
    onlineAi: "ഓൺലൈൻ • AI പവർഡ്",
    footerDesc: "ആർട്ടിഫിഷ്യൽ ഇന്റലിജൻസിലൂടെ കൃഷിയെ പുരോഗമിപ്പിക്കുന്നു. ഓരോ ഇന്ത്യൻ കർഷകനും സൗജന്യവും ലളിതവും ബഹുഭാഷാപരവുമായ രോഗനിർണ്ണയം.",
    shop: "ചന്ത",
    shopSubtitle: "വളങ്ങളും ചികിത്സകളും വാങ്ങുക",
    buyNow: "ഇപ്പോൾ വാങ്ങുക",
    price: "വില",
    category: "വിഭാഗം",
    searchShop: "ഉൽപ്പന്നങ്ങൾ തിരയുക...",
    allProducts: "എല്ലാ ഉൽപ്പന്നങ്ങളും",
    fertilizers: "വളങ്ങൾ",
    pesticides: "കീടനാശിനികൾ",
    organic: "ജൈവം",
    seeds: "വിത്തുകൾ",
    tools: "ഉപകരണങ്ങൾ",
    orderPlaced: "ഓർഡർ വിജയകരമായി നൽകി! ✅",
    placeOrder: "ഓർഡർ നൽകുക",
    productDetails: "ഉൽപ്പന്ന വിവരങ്ങൾ",
    close: "അടയ്ക്കുക"
  },
  ta: {
    title: "அக்ரோஸ்கேன்",
    subtitle: "AI மூலம் பயிர் நோய் கண்டறிதல்",
    tagline: "புத்திசாலித்தனமான தொழில்நுட்பத்துடன் இந்திய விவசாயிகளுக்கு அதிகாரம் அளித்தல்",
    upload: "படத்தைப் பதிவேற்றவும்",
    analyze: "பயிரை ஆய்வு செய்",
    analyzing: "ஆய்வு செய்கிறது...",
    healthy: "செடி ஆரோக்கியமாக உள்ளது ✅",
    confidence: "நம்பிக்கை",
    description: "விளக்கம்",
    treatment: "சிகிச்சை",
    prevention: "தடுப்புமுறை",
    remedies: "இயற்கை வைத்தியம்",
    askAssistant: "விவசாய உதவியாளரிடம் கேளுங்கள்",
    history: "வரலாறு",
    weather: "உள்ளூர் வானிலை",
    about: "எங்களைப் பற்றி",
    contact: "தொடர்பு & கருத்து",
    features: "அம்சங்கள்",
    howItWorks: "இது எப்படி வேலை செய்கிறது",
    login: "Google மூலம் உள்நுழைக",
    logout: "வெளியேறு",
    voiceInput: "குரல் உள்ளீடு",
    voiceOutput: "கேளுங்கள்",
    placeholder: "கேள்விகளைக் கேளுங்கள்...",
    send: "அனுப்பு",
    noHistory: "வரலாறு இல்லை. ஒரு பயிரை ஆய்வு செய்வதன் மூலம் தொடங்கவும்!",
    feedbackSent: "உங்கள் கருத்துக்கு நன்றி!",
    name: "பெயர்",
    email: "மின்னஞ்சல்",
    message: "செய்தி",
    submit: "சமர்ப்பி",
    step1: "படத்தைப் பதிவேற்றவும்",
    step1Desc: "பாதிக்கப்பட்ட பகுதியின் தெளிவான படத்தை எடுக்கவும்.",
    step2: "AI கண்டறிதல்",
    step2Desc: "எங்கள் AI நோய் மற்றும் அதன் தீவிரத்தை அடையாளம் காணும்.",
    step3: "ஆலோசனை பெறுங்கள்",
    step3Desc: "இயற்கை மற்றும் ரசாயன சிகிச்சை பரிந்துரைகளைப் பெறுங்கள்.",
    feature1: "பல்மொழி",
    feature1Desc: "5 இந்திய மொழிகளில் கிடைக்கிறது.",
    feature2: "AI சாட்போட்",
    feature2Desc: "24/7 விவசாய வழிகாட்டுதல்.",
    feature3: "குரல் அணுகல்",
    feature3Desc: "முடிவுகளைக் கேட்கலாம் அல்லது பேசலாம்.",
    share: "முடிவைப் பகிரவும்",
    home: "முகப்பு",
    detect: "கண்டறி",
    assistant: "உதவியாளர்",
    freeAi: "விவசாயிகளுக்கு இலவச AI",
    getStarted: "தொடங்குங்கள்",
    learnMore: "மேலும் அறிய",
    liveWeather: "நேரடி வானிலை",
    humidity: "ஈரப்பதம்",
    featuresDesc: "எளிமை மற்றும் அணுகல்தன்மைக்காக வடிவமைக்கப்பட்ட அதிநவீன தொழில்நுட்பம்.",
    howItWorksDesc: "உங்கள் அறுவடையைப் பாதுகாக்க எளிய வழிமுறைகள்.",
    aboutTitle: "விவசாயத்தை மேம்படுத்துதல்",
    aboutDesc: "அக்ரோஸ்கேன் என்பது மேம்பட்ட AI தொழில்நுட்பத்திற்கும் கிராமப்புற இந்திய விவசாயிகளுக்கும் இடையிலான இடைவெளியைக் குறைக்க அர்ப்பணிக்கப்பட்ட ஒரு மாணவர் முன்முயற்சியாகும். நமது நாட்டின் முதுகெலும்பைப் பாதுகாக்க உதவும் இலவச, அணுகக்கூடிய மற்றும் பன்மொழி கருவிகளை வழங்குவதே எங்கள் நோக்கம்.",
    visionTitle: "எங்கள் பார்வை",
    visionDesc: "தகவல் பற்றாக்குறையால் தடுக்கக்கூடிய நோய்களால் எந்தப் பயிரும் இழக்கப்படாத உலகத்தை உருவாக்குதல்.",
    teamTitle: "குழு",
    teamDesc: "நிலையான விவசாயத்தில் உறுதியுள்ள ஆர்வமுள்ள டெவலப்பர்கள் மற்றும் விவசாய ஆர்வலர்களின் குழு.",
    contactDesc: "கேள்விகள் அல்லது பரிந்துரைகள் உள்ளதா? உங்களிடமிருந்து கேட்க நாங்கள் விரும்புகிறோம். உங்கள் கருத்து அனைவருக்கும் அக்ரோஸ்கேனை மேம்படுத்த உதவுகிறது.",
    quickLinks: "விரைவான இணைப்புகள்",
    legal: "சட்டம்",
    privacy: "தனியுரிமைக் கொள்கை",
    terms: "சேவை விதிமுறைகள்",
    footerNote: "© 2026 அக்ரோஸ்கேன். அனைத்து உரிமைகளும் பாதுகாக்கப்பட்டவை. இந்திய விவசாயிகளுக்காக ❤️ உடன் உருவாக்கப்பட்டது।",
    chatPlaceholder: "விவசாய ஆலோசனையைப் பெற உரையாடலைத் தொடங்குங்கள்.",
    chatError: "பதிலை உருவாக்குவதில் பிழை.",
    copied: "முடிவு கிளிப்போர்டுக்கு நகலெடுக்கப்பட்டது!",
    analysisFailed: "ஆய்வு தோல்வியடைந்தது. உங்கள் இணைப்பைச் சரிபார்க்கவும்.",
    speechNotSupported: "இந்த உலாவியில் பேச்சு அங்கீகாரம் ஆதரிக்கப்படவில்லை.",
    secure: "100% பாதுகாப்பானது",
    secureDesc: "உங்கள் தரவு எங்கள் கிளவுட் உள்கட்டமைப்பில் பாதுகாப்பாக சேமிக்கப்படுகிறது.",
    onlineAi: "ஆன்லைன் • AI மூலம் இயக்கப்படுகிறது",
    footerDesc: "செயற்கை நுண்ணறிவு மூலம் விவசாயத்தை மேம்படுத்துதல். ஒவ்வொரு இந்திய விவசாயிக்கும் இலவச, அணுகக்கூடிய மற்றும் பன்மொழி நோய் கண்டறிதல்.",
    shop: "சந்தை",
    shopSubtitle: "உரங்கள் மற்றும் சிகிச்சைகளை வாங்கவும்",
    buyNow: "இப்போது வாங்கவும்",
    price: "விலை",
    category: "வகை",
    searchShop: "தயாரிப்புகளைத் தேடுங்கள்...",
    allProducts: "அனைத்து தயாரிப்புகள்",
    fertilizers: "உரங்கள்",
    pesticides: "பூச்சிக்கொல்லிகள்",
    organic: "இயற்கை",
    seeds: "விதைகள்",
    tools: "கருவிகள்",
    orderPlaced: "ஆர்டர் வெற்றிகரமாக செய்யப்பட்டது! ✅",
    placeOrder: "ஆர்டர் செய்யுங்கள்",
    productDetails: "தயாரிப்பு விவரங்கள்",
    close: "மூடு"
  },
  te: {
    title: "అగ్రోస్కాన్",
    subtitle: "AI ఆధారిత పంట వ్యాధి గుర్తింపు",
    tagline: "తెలివైన సాంకేతికతతో భారతీయ రైతులకు సాధికారత",
    upload: "చిత్రాన్ని అప్‌లోడ్ చేయండి",
    analyze: "పంటను విశ్లేషించండి",
    analyzing: "విశ్లేషిస్తోంది...",
    healthy: "మొక్క ఆరోగ్యంగా ఉంది ✅",
    confidence: "నమ్మకం",
    description: "వివరణ",
    treatment: "చికిత్స",
    prevention: "నివారణ",
    remedies: "సహజ నివారణలు",
    askAssistant: "వ్యవసాయ సహాయకుడిని అడగండి",
    history: "చరిత్ర",
    weather: "స్థానిక వాతావరణం",
    about: "మా గురించి",
    contact: "సంప్రదింపులు & అభిప్రాయం",
    features: "ఫీచర్లు",
    howItWorks: "ఇది ఎలా పనిచేస్తుంది",
    login: "Google తో లాగిన్ అవ్వండి",
    logout: "లాగ్అవుట్",
    voiceInput: "వాయిస్ ఇన్‌పుట్",
    voiceOutput: "వినండి",
    placeholder: "ప్రశ్నలు అడగండి...",
    send: "పంపండి",
    noHistory: "చరిత్ర లేదు. పంటను విశ్లేషించడం ద్వారా ప్రారంభించండి!",
    feedbackSent: "మీ అభిప్రायానికి ధన్యవాదాలు!",
    name: "పేరు",
    email: "ఈమెయిల్",
    message: "సందేశం",
    submit: "సమర్పించండి",
    step1: "చిత్రాన్ని అప్‌లోడ్ చేయండి",
    step1Desc: "ప్రభావితమైన పంట భాగం యొక్క స్పష్టమైన ఫోటో తీయండి.",
    step2: "AI గుర్తింపు",
    step2Desc: "మా AI వ్యాధిని మరియు దాని తీవ్రతను గుర్తిస్తుంది.",
    step3: "సలహా పొందండి",
    step3Desc: "సేంద్రీయ మరియు రసాయన చికిత్స సూచనలను పొందండి.",
    feature1: "బహుభాషా",
    feature1Desc: "5 భారతీయ భాషలలో అందుబాటులో ఉంది.",
    feature2: "AI చాట్‌బాట్",
    feature2Desc: "24/7 వ్యవసాయ మార్గదర్శకత్వం.",
    feature3: "వాయిస్ యాక్సెస్",
    feature3Desc: "ఫలితాలను వినండి లేదా మాట్లాడండి.",
    share: "ఫలితాన్ని పంచుకోండి",
    home: "హోమ్",
    detect: "గుర్తించు",
    assistant: "సహాయకుడు",
    freeAi: "రైతుల కోసం ఉచిత AI",
    getStarted: "ప్రారంభించండి",
    learnMore: "మరింత తెలుసుకోండి",
    liveWeather: "లైవ్ వాతావరణం",
    humidity: "తేమ",
    featuresDesc: "సరళత మరియు ప్రాప్యత కోసం రూపొందించబడిన అత్యాధునిక సాంకేతికత.",
    howItWorksDesc: "మీ పంటను రక్షించడానికి సాధారణ దశలు.",
    aboutTitle: "వ్యవసాయాన్ని బలోపేతం చేయడం",
    aboutDesc: "అగ్రోస్కాన్ అనేది అధునాతన AI సాంకేతికత మరియు గ్రామీణ భారతీయ రైతుల మధ్య అంతరాన్ని తగ్గించడానికి అంకితమైన విద్యార్థుల చొరవ. మన దేశానికి వెన్నెముకగా ఉన్న రైతులను రక్షించడంలో సహాయపడే ఉచిత, అందుబాటులో ఉండే మరియు బహుభాషా సాధనాలను అందించడమే మా లక్ష్యం.",
    visionTitle: "మా విజన్",
    visionDesc: "సమాచార లోపం వల్ల నివారించదగిన వ్యాధుల కారణంగా ఏ పంటా నష్టపోని ప్రపంచాన్ని సృష్టించడం.",
    teamTitle: "బృందం",
    teamDesc: "స్థిరమైన వ్యవసాయానికి కట్టుబడిన డెవలపర్లు మరియు వ్యవసాయ ఔత్సాహికుల బృందం.",
    contactDesc: "ప్రశ్నలు లేదా సూచనలు ఉన్నాయా? మీ నుండి వినడానికి మేము ఇష్టపడతాము. మీ అభిప్రాయం అందరి కోసం అగ్రోస్కాన్‌ను మెరుగుపరచడంలో మాకు సహాయపడుతుంది.",
    quickLinks: "త్వరిత లింకులు",
    legal: "చట్టపరమైన",
    privacy: "గోప్యత విధానం",
    terms: "సేవా నిబంధనలు",
    footerNote: "© 2026 అగ్రోస్కాన్. సర్వ హక్కులు కలవు. భారతీయ రైతుల కోసం ❤️ తో నిర్మించబడింది.",
    chatPlaceholder: "వ్యవసాయ సలహా పొందడానికి సంభాషణను ప్రారంభించండి.",
    chatError: "ప్రతిస్పందనను రూపొందించడంలో లోపం.",
    copied: "ఫలితం క్లిప్‌బోర్డ్‌కు కాపీ చేయబడింది!",
    analysisFailed: "విశ్లేషణ విఫలమైంది. దయచేసి మీ కనెక్షన్‌ని తనిఖీ చేయండి.",
    speechNotSupported: "ఈ బ్రൗజర్‌లో స్పీచ్ రికగ్నిషన్ సపోర్ట్ చేయబడదు.",
    secure: "100% సురక్షితం",
    secureDesc: "మీ డేటా మా క్లൗడ్ ఇన్‌ఫ్రాస్ట్రక్చర్‌లో సురక్షితంగా నిల్వ చేయబడుతుంది.",
    onlineAi: "ఆన్‌లైన్ • AI పవర్డ్",
    footerDesc: "కృత్రిమ మేధస్సు ద్వారా వ్యవసాయాన్ని అభివృద్ధి చేయడం. ప్రతి భారతీయ రైతుకు ఉచిత, అందుబాటులో ఉండే మరియు బహుభాషా వ్యాధి గుర్తింపు.",
    shop: "మార్కెట్",
    shopSubtitle: "ఎరువులు మరియు చికిత్సలను కొనుగోలు చేయండి",
    buyNow: "ఇప్పుడే కొనండి",
    price: "ధర",
    category: "వర్గం",
    searchShop: "ఉత్పత్తుల కోసం వెతకండి...",
    allProducts: "అన్ని ఉత్పత్తులు",
    fertilizers: "ఎరువులు",
    pesticides: "పురుగుమందులు",
    organic: "సేంద్రీయ",
    seeds: "విత్తనాలు",
    tools: "పరికరాలు",
    orderPlaced: "ఆర్డర్ విజయవంతంగా చేయబడింది! ✅",
    placeOrder: "ఆర్డర్ చేయండి",
    productDetails: "ఉత్పత్తి వివరాలు",
    close: "మూసివేయి"
  }
};

const products = [
  { 
    id: 1, 
    name: "Urea Fertilizer", 
    category: "fertilizers", 
    price: "₹450", 
    image: "https://images.unsplash.com/photo-1625246333195-78d9c38ad449?auto=format&fit=crop&q=80&w=800",
    shots: {
      hero: "https://images.unsplash.com/photo-1625246333195-78d9c38ad449?auto=format&fit=crop&q=80&w=800",
      macro: "https://images.unsplash.com/photo-1585314062340-f1a5a7c9328d?auto=format&fit=crop&q=80&w=800",
      lifestyle: "https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&q=80&w=800",
      scale: "https://images.unsplash.com/photo-1589923188900-85dae523342b?auto=format&fit=crop&q=80&w=800"
    }
  },
  { 
    id: 2, 
    name: "NPK 19-19-19", 
    category: "fertilizers", 
    price: "₹350", 
    image: "https://images.unsplash.com/photo-1628352081506-83c43123ed6d?auto=format&fit=crop&q=80&w=800",
    shots: {
      hero: "https://images.unsplash.com/photo-1628352081506-83c43123ed6d?auto=format&fit=crop&q=80&w=800",
      macro: "https://images.unsplash.com/photo-1585314062340-f1a5a7c9328d?auto=format&fit=crop&q=80&w=800",
      lifestyle: "https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&q=80&w=800",
      scale: "https://images.unsplash.com/photo-1589923188900-85dae523342b?auto=format&fit=crop&q=80&w=800"
    }
  },
  { 
    id: 3, 
    name: "Neem Oil (Organic)", 
    category: "organic", 
    price: "₹200", 
    image: "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e1/Neem_oil.jpg/640px-Neem_oil.jpg",
    shots: {
      hero: "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e1/Neem_oil.jpg/640px-Neem_oil.jpg",
      macro: "https://images.unsplash.com/photo-1585314062340-f1a5a7c9328d?auto=format&fit=crop&q=80&w=800",
      lifestyle: "https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&q=80&w=800",
      scale: "https://images.unsplash.com/photo-1589923188900-85dae523342b?auto=format&fit=crop&q=80&w=800"
    }
  },
  { 
    id: 4, 
    name: "Potassium Chloride", 
    category: "fertilizers", 
    price: "₹550", 
    image: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/23/Potassium_chloride.jpg/640px-Potassium_chloride.jpg",
    shots: {
      hero: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/23/Potassium_chloride.jpg/640px-Potassium_chloride.jpg",
      macro: "https://images.unsplash.com/photo-1585314062340-f1a5a7c9328d?auto=format&fit=crop&q=80&w=800",
      lifestyle: "https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&q=80&w=800",
      scale: "https://images.unsplash.com/photo-1589923188900-85dae523342b?auto=format&fit=crop&q=80&w=800"
    }
  },
  { 
    id: 5, 
    name: "Copper Oxychloride", 
    category: "pesticides", 
    price: "₹400", 
    image: "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Copper_oxychloride.jpg/640px-Copper_oxychloride.jpg",
    shots: {
      hero: "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Copper_oxychloride.jpg/640px-Copper_oxychloride.jpg",
      macro: "https://images.unsplash.com/photo-1585314062340-f1a5a7c9328d?auto=format&fit=crop&q=80&w=800",
      lifestyle: "https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&q=80&w=800",
      scale: "https://images.unsplash.com/photo-1589923188900-85dae523342b?auto=format&fit=crop&q=80&w=800"
    }
  },
  { 
    id: 6, 
    name: "Vermicompost", 
    category: "organic", 
    price: "₹150", 
    image: "https://images.unsplash.com/photo-1591130901020-ef93581c62ba?auto=format&fit=crop&q=80&w=800",
    shots: {
      hero: "https://images.unsplash.com/photo-1591130901020-ef93581c62ba?auto=format&fit=crop&q=80&w=800",
      macro: "https://images.unsplash.com/photo-1585314062340-f1a5a7c9328d?auto=format&fit=crop&q=80&w=800",
      lifestyle: "https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&q=80&w=800",
      scale: "https://images.unsplash.com/photo-1589923188900-85dae523342b?auto=format&fit=crop&q=80&w=800"
    }
  },
  { 
    id: 7, 
    name: "Tomato Seeds", 
    category: "seeds", 
    price: "₹50", 
    image: "https://images.unsplash.com/photo-1592841200221-a6898f307baa?auto=format&fit=crop&q=80&w=800",
    shots: {
      hero: "https://images.unsplash.com/photo-1592841200221-a6898f307baa?auto=format&fit=crop&q=80&w=800",
      macro: "https://images.unsplash.com/photo-1585314062340-f1a5a7c9328d?auto=format&fit=crop&q=80&w=800",
      lifestyle: "https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&q=80&w=800",
      scale: "https://images.unsplash.com/photo-1589923188900-85dae523342b?auto=format&fit=crop&q=80&w=800"
    }
  },
  { 
    id: 8, 
    name: "Garden Sprayer", 
    category: "tools", 
    price: "₹850", 
    image: "https://images.unsplash.com/photo-1589923188900-85dae523342b?auto=format&fit=crop&q=80&w=800",
    shots: {
      hero: "https://images.unsplash.com/photo-1589923188900-85dae523342b?auto=format&fit=crop&q=80&w=800",
      macro: "https://images.unsplash.com/photo-1585314062340-f1a5a7c9328d?auto=format&fit=crop&q=80&w=800",
      lifestyle: "https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&q=80&w=800",
      scale: "https://images.unsplash.com/photo-1589923188900-85dae523342b?auto=format&fit=crop&q=80&w=800"
    }
  },
  { 
    id: 9, 
    name: "Bio-Fertilizer (Liquid)", 
    category: "organic", 
    price: "₹300", 
    image: "https://images.unsplash.com/photo-1585314062340-f1a5a7c9328d?auto=format&fit=crop&q=80&w=800",
    shots: {
      hero: "https://images.unsplash.com/photo-1585314062340-f1a5a7c9328d?auto=format&fit=crop&q=80&w=800",
      macro: "https://images.unsplash.com/photo-1585314062340-f1a5a7c9328d?auto=format&fit=crop&q=80&w=800",
      lifestyle: "https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&q=80&w=800",
      scale: "https://images.unsplash.com/photo-1589923188900-85dae523342b?auto=format&fit=crop&q=80&w=800"
    }
  },
  { 
    id: 10, 
    name: "Cucumber Seeds", 
    category: "seeds", 
    price: "₹40", 
    image: "https://images.unsplash.com/photo-1596333100300-24447160c487?auto=format&fit=crop&q=80&w=800",
    shots: {
      hero: "https://images.unsplash.com/photo-1596333100300-24447160c487?auto=format&fit=crop&q=80&w=800",
      macro: "https://images.unsplash.com/photo-1585314062340-f1a5a7c9328d?auto=format&fit=crop&q=80&w=800",
      lifestyle: "https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&q=80&w=800",
      scale: "https://images.unsplash.com/photo-1589923188900-85dae523342b?auto=format&fit=crop&q=80&w=800"
    }
  },
  { 
    id: 11, 
    name: "Hand Trowel", 
    category: "tools", 
    price: "₹250", 
    image: "https://images.unsplash.com/photo-1617576621084-3b2112f955b4?auto=format&fit=crop&q=80&w=800",
    shots: {
      hero: "https://images.unsplash.com/photo-1617576621084-3b2112f955b4?auto=format&fit=crop&q=80&w=800",
      macro: "https://images.unsplash.com/photo-1585314062340-f1a5a7c9328d?auto=format&fit=crop&q=80&w=800",
      lifestyle: "https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&q=80&w=800",
      scale: "https://images.unsplash.com/photo-1589923188900-85dae523342b?auto=format&fit=crop&q=80&w=800"
    }
  },
  { 
    id: 12, 
    name: "Organic Pesticide", 
    category: "organic", 
    price: "₹450", 
    image: "https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&q=80&w=800",
    shots: {
      hero: "https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&q=80&w=800",
      macro: "https://images.unsplash.com/photo-1585314062340-f1a5a7c9328d?auto=format&fit=crop&q=80&w=800",
      lifestyle: "https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&q=80&w=800",
      scale: "https://images.unsplash.com/photo-1589923188900-85dae523342b?auto=format&fit=crop&q=80&w=800"
    }
  },
];

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export default function App() {
  const [lang, setLang] = useState<Language>('en');
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [image, setImage] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [isChatting, setIsChatting] = useState(false);
  const [history, setHistory] = useState<any[]>([]);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('home');
  const [shopSearch, setShopSearch] = useState('');
  const [shopCategory, setShopCategory] = useState('all');
  const [isListening, setIsListening] = useState(false);
  const [feedback, setFeedback] = useState({ name: '', email: '', message: '' });
  const [feedbackStatus, setFeedbackStatus] = useState<string | null>(null);
  const [buyingOptions, setBuyingOptions] = useState<BuyingOption[]>([]);
  const [isFetchingOptions, setIsFetchingOptions] = useState(false);
  const [showOptionsModal, setShowOptionsModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<any | null>(null);
  const [activeShot, setActiveShot] = useState<'hero' | 'macro' | 'lifestyle' | 'scale'>('hero');
  const [orderSuccess, setOrderSuccess] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const t = uiTranslations[lang];

  const handleFetchBuyingOptions = async (productName: string) => {
    setIsFetchingOptions(true);
    setShowOptionsModal(true);
    try {
      const options = await getBuyingOptions(productName);
      setBuyingOptions(options);
    } catch (err) {
      console.error(err);
    } finally {
      setIsFetchingOptions(false);
    }
  };

  const handlePlaceOrder = () => {
    setOrderSuccess(true);
    setTimeout(() => {
      setOrderSuccess(false);
      setSelectedProduct(null);
    }, 3000);
  };

  // Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (u) fetchHistory(u.uid);
    });
    return unsubscribe;
  }, []);

  // Weather Fetcher
  useEffect(() => {
    navigator.geolocation.getCurrentPosition(async (pos) => {
      try {
        const data = await getWeatherData(pos.coords.latitude, pos.coords.longitude);
        setWeather(data);
      } catch (err) {
        console.error(err);
      }
    });
  }, []);

  const fetchHistory = (uid: string) => {
    const q = query(
      collection(db, 'detections'),
      where('uid', '==', uid),
      orderBy('timestamp', 'desc'),
      limit(10)
    );
    onSnapshot(q, (snapshot) => {
      setHistory(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
  };

  const handleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (err) {
      console.error(err);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setHistory([]);
    setUser(null);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImage(reader.result as string);
        setResult(null);
        setError(null);
        setMessages([]);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAnalyze = async () => {
    if (!image) return;
    setIsAnalyzing(true);
    setError(null);
    try {
      const analysis = await analyzeCropImage(image, lang);
      setResult(analysis);
      
      // Save to Firestore if logged in
      if (user) {
        let imageUrl = image;
        
        // Upload to Storage
        try {
          const storageRef = ref(storage, `detections/${user.uid}/${Date.now()}.jpg`);
          await uploadString(storageRef, image, 'data_url');
          imageUrl = await getDownloadURL(storageRef);
        } catch (storageErr) {
          console.error("Storage upload failed, using base64 fallback:", storageErr);
        }

        try {
          await addDoc(collection(db, 'detections'), {
            uid: user.uid,
            disease: analysis.disease,
            confidence: analysis.confidence,
            description: analysis.description,
            treatment: analysis.treatment,
            prevention: analysis.prevention,
            remedies: analysis.remedies,
            language: lang,
            imageUrl: imageUrl,
            timestamp: serverTimestamp()
          });
        } catch (dbErr) {
          handleFirestoreError(dbErr, OperationType.WRITE, 'detections');
        }
      }
    } catch (err) {
      setError(t.analysisFailed);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!chatInput.trim() || isChatting) return;

    const userMessage = chatInput.trim();
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setChatInput('');
    setIsChatting(true);

    try {
      const response = await askAgriculturalAssistant(userMessage, {
        disease: result?.disease || "None",
        description: result?.description || "No context available",
      }, lang);
      setMessages(prev => [...prev, { role: 'assistant', content: response }]);
    } catch (err) {
      setMessages(prev => [...prev, { role: 'assistant', content: t.chatError }]);
    } finally {
      setIsChatting(false);
    }
  };

  const handleVoiceInput = () => {
    if (!('webkitSpeechRecognition' in window)) {
      alert(t.speechNotSupported);
      return;
    }
    const recognition = new (window as any).webkitSpeechRecognition();
    recognition.lang = lang === 'hi' ? 'hi-IN' : lang === 'ml' ? 'ml-IN' : lang === 'ta' ? 'ta-IN' : lang === 'te' ? 'te-IN' : 'en-US';
    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setChatInput(transcript);
    };
    recognition.start();
  };

  const handleTextToSpeech = (text: string) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang === 'hi' ? 'hi-IN' : lang === 'ml' ? 'ml-IN' : lang === 'ta' ? 'ta-IN' : lang === 'te' ? 'te-IN' : 'en-US';
    window.speechSynthesis.speak(utterance);
  };

  const handleShare = async () => {
    if (!result) return;
    const shareText = `${t.title} - ${t.subtitle}\n\n${t.disease}: ${result.disease}\n${t.confidence}: ${result.confidence}\n\n${t.description}: ${result.description}\n\n${t.treatment}: ${result.treatment}\n\n${t.remedies}: ${result.remedies}\n\n${t.prevention}: ${result.prevention}`;
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${t.title} - ${result.disease}`,
          text: shareText,
          url: window.location.href
        });
      } catch (err) {
        console.error("Error sharing:", err);
      }
    } else {
      // Fallback: Copy to clipboard
      navigator.clipboard.writeText(shareText);
      alert(t.copied);
    }
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'feedback'), {
        ...feedback,
        timestamp: serverTimestamp()
      });
      setFeedbackStatus(t.feedbackSent);
      setFeedback({ name: '', email: '', message: '' });
      setTimeout(() => setFeedbackStatus(null), 3000);
    } catch (err) {
      console.error(err);
    }
  };

  const NavItem = ({ section, label }: { section: string, label: string }) => (
    <button 
      onClick={() => { setActiveSection(section); setIsMenuOpen(false); }}
      className={cn(
        "px-4 py-2 rounded-full text-sm font-medium transition-all",
        activeSection === section ? "bg-emerald-600 text-white" : "text-stone-600 hover:bg-emerald-50"
      )}
    >
      {label}
    </button>
  );

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-stone-50 text-stone-900 font-sans selection:bg-emerald-100">
      {/* Navigation */}
      <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-stone-200 px-4 py-3">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => setActiveSection('home')}>
            <div className="p-2 bg-emerald-600 rounded-xl">
              <Leaf className="w-6 h-6 text-white" />
            </div>
            <span className="text-xl font-bold tracking-tight text-stone-800">{t.title}</span>
          </div>

          {/* Desktop Nav */}
          <div className="hidden md:flex items-center gap-2">
            <NavItem section="home" label={t.home} />
            <NavItem section="detect" label={t.detect} />
            <NavItem section="assistant" label={t.assistant} />
            <NavItem section="shop" label={t.shop} />
            <NavItem section="about" label={t.about} />
            <NavItem section="contact" label={t.contact} />
          </div>

          <div className="flex items-center gap-3">
            {/* Language Selector */}
            <div className="relative group">
              <button className="p-2 hover:bg-stone-100 rounded-full transition-colors flex items-center gap-1">
                <Languages className="w-5 h-5 text-stone-600" />
                <span className="text-xs font-bold uppercase">{lang}</span>
              </button>
              <div className="absolute right-0 top-full mt-2 w-48 bg-white rounded-2xl shadow-xl border border-stone-100 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50 overflow-hidden">
                {(['en', 'hi', 'ml', 'ta', 'te'] as Language[]).map((l) => (
                  <button 
                    key={l}
                    onClick={() => setLang(l)}
                    className={cn(
                      "w-full px-4 py-3 text-left text-sm hover:bg-emerald-50 transition-colors",
                      lang === l ? "bg-emerald-50 text-emerald-700 font-bold" : "text-stone-600"
                    )}
                  >
                    {l === 'en' ? 'English' : l === 'hi' ? 'हिन्दी' : l === 'ml' ? 'മലയാളം' : l === 'ta' ? 'தமிழ்' : 'తెలుగు'}
                  </button>
                ))}
              </div>
            </div>

            {user ? (
              <div className="flex items-center gap-3 pl-3 border-l border-stone-200">
                <img src={user.photoURL || ''} className="w-8 h-8 rounded-full border border-stone-200" alt="User" />
                <button onClick={handleLogout} className="p-2 hover:bg-red-50 hover:text-red-600 rounded-full transition-all">
                  <LogOut className="w-5 h-5" />
                </button>
              </div>
            ) : (
              <button 
                onClick={handleLogin}
                className="hidden md:flex items-center gap-2 px-4 py-2 bg-stone-900 text-white rounded-full text-sm font-medium hover:bg-stone-800 transition-all"
              >
                <User className="w-4 h-4" />
                {t.login}
              </button>
            )}

            <button className="md:hidden p-2" onClick={() => setIsMenuOpen(!isMenuOpen)}>
              {isMenuOpen ? <X /> : <Menu />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        <AnimatePresence>
          {isMenuOpen && (
            <motion.div 
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="md:hidden bg-white border-t border-stone-100 overflow-hidden"
            >
              <div className="flex flex-col p-4 gap-2">
                <NavItem section="home" label={t.home} />
                <NavItem section="detect" label={t.detect} />
                <NavItem section="assistant" label={t.assistant} />
                <NavItem section="shop" label={t.shop} />
                <NavItem section="about" label={t.about} />
                <NavItem section="contact" label={t.contact} />
                {!user && (
                  <button onClick={handleLogin} className="mt-2 flex items-center justify-center gap-2 px-4 py-3 bg-stone-900 text-white rounded-2xl text-sm font-medium">
                    <User className="w-4 h-4" />
                    {t.login}
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>

      {/* Main Content */}
      <main className={cn("py-8 relative min-h-screen", activeSection !== 'home' && "max-w-7xl mx-auto px-4")}>
        {activeSection === 'home' && (
          <>
            <div className="absolute inset-0 -z-10 h-full w-full overflow-hidden pointer-events-none">
              <img 
                src="https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&q=80&w=2000" 
                className="w-full h-full object-cover opacity-[0.03]" 
                alt="Crop background" 
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-stone-50/0 via-stone-50/80 to-stone-50" />
            </div>
            <div className="max-w-7xl mx-auto px-4 space-y-24">
            {/* Hero Section */}
            <section className="grid lg:grid-cols-2 gap-12 items-center pt-8">
              <motion.div 
                initial={{ opacity: 0, x: -30 }}
                animate={{ opacity: 1, x: 0 }}
                className="space-y-8"
              >
                <div className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-100 text-emerald-700 rounded-full text-sm font-bold uppercase tracking-wider">
                  <Zap className="w-4 h-4" />
                  {t.freeAi}
                </div>
                <h1 className="text-6xl md:text-8xl font-serif font-light tracking-tight text-stone-900 leading-[0.9]">
                  {t.subtitle}
                </h1>
                <p className="text-xl text-stone-600 leading-relaxed max-w-xl font-sans">
                  {t.tagline}
                </p>
                <div className="flex flex-wrap gap-4">
                  <button 
                    onClick={() => setActiveSection('detect')}
                    className="px-10 py-5 bg-emerald-800 text-white rounded-full font-sans font-semibold text-lg hover:bg-emerald-900 shadow-2xl shadow-emerald-200/50 transition-all flex items-center gap-3 active:scale-95"
                  >
                    {t.getStarted}
                    <ArrowRight className="w-5 h-5" />
                  </button>
                  <button 
                    onClick={() => setActiveSection('about')}
                    className="px-10 py-5 bg-white text-stone-800 border border-stone-200 rounded-full font-sans font-semibold text-lg hover:bg-stone-50 transition-all active:scale-95"
                  >
                    {t.learnMore}
                  </button>
                </div>
                
                {weather && (
                  <div className="flex items-center gap-6 p-6 bg-white/80 backdrop-blur-sm rounded-[32px] border border-stone-100 shadow-sm max-w-md">
                    <div className="p-4 bg-emerald-50 rounded-2xl">
                      <Cloud className="w-8 h-8 text-emerald-700" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-stone-400 uppercase tracking-[0.2em] mb-1">{t.weather}</p>
                      <div className="flex items-center gap-3">
                        <span className="text-3xl font-serif font-medium text-stone-800">{weather.temp}°C</span>
                        <span className="text-stone-500 font-sans italic">{weather.description}</span>
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>

              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="relative"
              >
                <div className="absolute -inset-4 bg-emerald-100 blur-[100px] opacity-20 rounded-full" />
                <div className="relative aspect-[4/5] overflow-hidden rounded-[60px] shadow-2xl border-[12px] border-white">
                  <img 
                    src="https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&q=80&w=1000" 
                    className="w-full h-full object-cover hover:scale-105 transition-transform duration-700"
                    alt="Indian Farmer in Field"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="absolute -bottom-10 -left-10 bg-white p-8 rounded-[40px] shadow-2xl border border-stone-50 max-w-xs hidden md:block">
                  <div className="flex items-center gap-4 mb-4">
                    <ShieldCheck className="w-6 h-6 text-emerald-600" />
                    <span className="font-bold text-stone-800">{t.secure}</span>
                  </div>
                  <p className="text-sm text-stone-500">{t.secureDesc}</p>
                </div>
              </motion.div>
            </section>

            {/* Features Section */}
            <section className="space-y-16">
              <div className="text-center space-y-4">
                <h2 className="text-5xl font-serif font-light text-stone-900">{t.features}</h2>
                <p className="text-stone-500 max-w-2xl mx-auto font-sans text-lg">{t.featuresDesc}</p>
              </div>
              <div className="grid md:grid-cols-3 gap-8">
                {[
                  { icon: Languages, title: t.feature1, desc: t.feature1Desc },
                  { icon: Leaf, title: t.feature2, desc: t.feature2Desc },
                  { icon: Mic, title: t.feature3, desc: t.feature3Desc }
                ].map((f, i) => (
                  <div key={i} className="bg-white p-10 rounded-[40px] border border-stone-100 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all group">
                    <div className="w-16 h-16 bg-emerald-50 rounded-2xl flex items-center justify-center mb-8 group-hover:bg-emerald-800 transition-colors">
                      <f.icon className="w-8 h-8 text-emerald-700 group-hover:text-white transition-colors" />
                    </div>
                    <h3 className="text-2xl font-serif font-medium text-stone-800 mb-4">{f.title}</h3>
                    <p className="text-stone-500 leading-relaxed font-sans">{f.desc}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* How It Works */}
            <section className="bg-stone-900 rounded-[60px] p-12 md:p-24 text-white overflow-hidden relative">
              <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-600/20 blur-[120px] rounded-full" />
              <div className="relative z-10 space-y-20">
                <div className="text-center space-y-4">
                  <h2 className="text-5xl font-serif font-light">{t.howItWorks}</h2>
                  <p className="text-stone-400 font-sans text-lg">{t.howItWorksDesc}</p>
                </div>
                <div className="grid md:grid-cols-3 gap-16">
                  {[
                    { step: "01", title: t.step1, desc: t.step1Desc },
                    { step: "02", title: t.step2, desc: t.step2Desc },
                    { step: "03", title: t.step3, desc: t.step3Desc }
                  ].map((s, i) => (
                    <div key={i} className="space-y-8 relative">
                      <span className="text-8xl font-serif italic text-emerald-500/20 absolute -top-10 -left-4 select-none">{s.step}</span>
                      <div className="relative pt-4">
                        <h3 className="text-3xl font-serif font-medium mb-4">{s.title}</h3>
                        <p className="text-stone-400 leading-relaxed font-sans">{s.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>
        </>
      )}

        {activeSection === 'detect' && (
          <div className="grid lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-8">
              {/* Detection Area */}
              <section className="bg-white p-8 rounded-[40px] shadow-sm border border-stone-200">
                <div className="flex flex-col items-center gap-8">
                  {!image ? (
                    <div 
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full h-80 border-2 border-dashed border-stone-300 rounded-[32px] flex flex-col items-center justify-center gap-4 cursor-pointer hover:border-emerald-500 hover:bg-emerald-50 transition-all group"
                    >
                      <div className="p-6 bg-stone-100 rounded-3xl group-hover:bg-emerald-100 transition-colors">
                        <Upload className="w-10 h-10 text-stone-500 group-hover:text-emerald-600" />
                      </div>
                      <p className="text-stone-600 font-bold text-lg">{t.upload}</p>
                      <p className="text-sm text-stone-400">Supports JPG, PNG</p>
                    </div>
                  ) : (
                    <div className="relative w-full max-w-xl">
                      <img src={image} className="w-full h-auto rounded-[32px] shadow-2xl border-4 border-white" alt="Crop" />
                      <button 
                        onClick={() => setImage(null)}
                        className="absolute -top-4 -right-4 bg-white p-3 rounded-full shadow-xl border border-stone-200 hover:bg-stone-50 transition-colors"
                      >
                        <X className="w-6 h-6 text-stone-400" />
                      </button>
                    </div>
                  )}

                  <input type="file" ref={fileInputRef} onChange={handleImageUpload} accept="image/*" className="hidden" />

                  <button
                    onClick={handleAnalyze}
                    disabled={!image || isAnalyzing}
                    className={cn(
                      "px-12 py-5 rounded-2xl font-bold text-white text-xl transition-all flex items-center gap-3 shadow-xl",
                      !image || isAnalyzing ? "bg-stone-300 cursor-not-allowed shadow-none" : "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-200 active:scale-95"
                    )}
                  >
                    {isAnalyzing ? <><Loader2 className="w-6 h-6 animate-spin" /> {t.analyzing}</> : <><Camera className="w-6 h-6" /> {t.analyze}</>}
                  </button>
                </div>
              </section>

              {/* Results Area */}
              <AnimatePresence>
                {result && (
                  <motion.section 
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-white p-10 rounded-[40px] shadow-sm border border-stone-200 space-y-10"
                  >
                    <div className="flex items-start justify-between">
                      <div className="space-y-2">
                        <h2 className="text-3xl font-bold text-stone-900">{result.disease}</h2>
                        <div className="flex items-center gap-3">
                          <span className="px-3 py-1 bg-emerald-100 text-emerald-700 text-xs font-black uppercase rounded-full">
                            {t.confidence}: {result.confidence}
                          </span>
                          <button 
                            onClick={() => handleTextToSpeech(`${result.disease}. ${result.description}`)}
                            className="p-2 hover:bg-stone-100 rounded-full transition-colors"
                          >
                            <Volume2 className="w-5 h-5 text-stone-500" />
                          </button>
                          <button 
                            onClick={handleShare}
                            className="p-2 hover:bg-stone-100 rounded-full transition-colors"
                          >
                            <Share2 className="w-5 h-5 text-stone-500" />
                          </button>
                        </div>
                      </div>
                      <CheckCircle2 className="w-12 h-12 text-emerald-500" />
                    </div>

                    <div className="grid md:grid-cols-2 gap-10">
                      <div className="space-y-8">
                        <div>
                          <h3 className="text-xs font-black text-stone-400 uppercase tracking-[0.2em] mb-3">{t.description}</h3>
                          <p className="text-stone-700 leading-relaxed text-lg">{result.description}</p>
                        </div>
                        <div>
                          <h3 className="text-xs font-black text-stone-400 uppercase tracking-[0.2em] mb-3">{t.treatment}</h3>
                          <p className="text-stone-700 leading-relaxed text-lg">{result.treatment}</p>
                        </div>
                        <div>
                          <h3 className="text-xs font-black text-stone-400 uppercase tracking-[0.2em] mb-3">{t.remedies}</h3>
                          <p className="text-stone-700 leading-relaxed text-lg italic">{result.remedies}</p>
                        </div>
                      </div>
                      <div>
                        <h3 className="text-xs font-black text-stone-400 uppercase tracking-[0.2em] mb-3">{t.prevention}</h3>
                        <p className="text-stone-700 leading-relaxed text-lg mb-8">{result.prevention}</p>
                        
                        {result.disease !== 'Healthy' && (
                          <button 
                            onClick={() => handleFetchBuyingOptions(result.treatment)}
                            className="w-full py-4 bg-emerald-600 text-white rounded-2xl font-bold hover:bg-emerald-700 transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-100"
                          >
                            <ShoppingBag className="w-5 h-5" />
                            {t.buyNow}
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.section>
                )}
              </AnimatePresence>
            </div>

            {/* Sidebar: History & Weather */}
            <div className="space-y-8">
              <section className="bg-white p-8 rounded-[40px] shadow-sm border border-stone-200">
                <h3 className="text-xl font-bold text-stone-800 mb-6 flex items-center gap-2">
                  <History className="w-5 h-5 text-emerald-600" />
                  {t.history}
                </h3>
                <div className="space-y-4">
                  {history.length > 0 ? history.map((h) => (
                    <div key={h.id} className="group p-4 bg-stone-50 rounded-2xl hover:bg-emerald-50 transition-all cursor-pointer border border-transparent hover:border-emerald-100">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-stone-200 rounded-xl overflow-hidden">
                          <img src={h.imageUrl} className="w-full h-full object-cover" alt="History" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-stone-800 truncate">{h.disease}</p>
                          <p className="text-xs text-stone-400">{new Date(h.timestamp?.toDate()).toLocaleDateString()}</p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-stone-300 group-hover:text-emerald-500" />
                      </div>
                    </div>
                  )) : (
                    <p className="text-sm text-stone-400 italic text-center py-8">{t.noHistory}</p>
                  )}
                </div>
              </section>

              {weather && (
                <section className="bg-emerald-600 p-8 rounded-[40px] shadow-xl shadow-emerald-100 text-white">
                  <div className="flex items-center justify-between mb-6">
                    <Cloud className="w-8 h-8" />
                    <span className="text-xs font-black uppercase tracking-widest opacity-60">{t.liveWeather}</span>
                  </div>
                  <div className="space-y-1">
                    <p className="text-4xl font-black">{weather.temp}°C</p>
                    <p className="text-emerald-100 font-medium">{weather.description}</p>
                  </div>
                  <div className="mt-6 pt-6 border-t border-emerald-500/30 flex justify-between text-sm">
                    <span>{t.humidity}: {weather.humidity}%</span>
                    <span>{weather.city}</span>
                  </div>
                </section>
              )}
            </div>
          </div>
        )}

        {activeSection === 'assistant' && (
          <section className="max-w-4xl mx-auto bg-white rounded-[40px] shadow-sm border border-stone-200 overflow-hidden flex flex-col h-[700px]">
            <div className="p-8 border-b border-stone-100 bg-emerald-50/50 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-emerald-600 rounded-2xl">
                  <Leaf className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-stone-800">{t.askAssistant}</h2>
                  <p className="text-xs text-emerald-600 font-bold uppercase">{t.onlineAi}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => setActiveSection('shop')}
                  className="flex items-center gap-2 px-4 py-2 bg-stone-100 text-stone-600 hover:bg-stone-200 rounded-xl transition-all text-sm font-bold"
                >
                  <ShoppingBag className="w-4 h-4" />
                  {t.shop}
                </button>
                <button onClick={handleVoiceInput} className={cn("p-3 rounded-full transition-all", isListening ? "bg-red-100 text-red-600 animate-pulse" : "bg-stone-100 text-stone-600 hover:bg-stone-200")}>
                  <Mic className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-8 space-y-6 custom-scrollbar">
              {messages.length === 0 && (
                <div className="h-full flex flex-col items-center justify-center text-center space-y-4 opacity-40">
                  <div className="p-6 bg-stone-100 rounded-full">
                    <Leaf className="w-12 h-12 text-stone-400" />
                  </div>
                  <p className="text-lg font-medium">{t.chatPlaceholder}</p>
                </div>
              )}
              {messages.map((msg, idx) => (
                <div key={idx} className={cn("flex", msg.role === 'user' ? "justify-end" : "justify-start")}>
                  <div className={cn(
                    "max-w-[80%] p-5 rounded-3xl text-lg leading-relaxed shadow-sm",
                    msg.role === 'user' ? "bg-emerald-600 text-white rounded-tr-none" : "bg-stone-100 text-stone-800 rounded-tl-none border border-stone-200"
                  )}>
                    <div className="markdown-body">
                      <ReactMarkdown>{msg.content}</ReactMarkdown>
                    </div>
                    {msg.role === 'assistant' && (
                      <button onClick={() => handleTextToSpeech(msg.content)} className="mt-3 block p-1 hover:bg-stone-200 rounded-full transition-colors">
                        <Volume2 className="w-4 h-4 text-stone-400" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {isChatting && (
                <div className="flex justify-start">
                  <div className="bg-stone-100 p-5 rounded-3xl rounded-tl-none border border-stone-200">
                    <Loader2 className="w-6 h-6 animate-spin text-stone-400" />
                  </div>
                </div>
              )}
            </div>

            <form onSubmit={handleSendMessage} className="p-8 bg-stone-50 border-t border-stone-100 flex gap-4">
              <input 
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={t.placeholder}
                className="flex-1 bg-white border border-stone-200 rounded-2xl px-6 py-4 text-lg focus:outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all shadow-sm"
              />
              <button 
                type="submit"
                disabled={!chatInput.trim() || isChatting}
                className="px-8 bg-emerald-600 text-white rounded-2xl hover:bg-emerald-700 disabled:bg-stone-300 transition-all active:scale-95 shadow-lg shadow-emerald-200"
              >
                <Send className="w-6 h-6" />
              </button>
            </form>
          </section>
        )}

      {/* Marketplace Section */}
      {activeSection === 'shop' && (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-7xl mx-auto px-4 py-16"
        >
          <div className="text-center mb-20 space-y-4">
            <h1 className="text-6xl font-serif font-light text-stone-900">{t.shop}</h1>
            <p className="text-xl text-stone-500 font-sans max-w-2xl mx-auto">{t.shopSubtitle}</p>
          </div>

          <div className="flex flex-col md:flex-row gap-6 mb-16 items-center justify-between bg-white p-8 rounded-[40px] border border-stone-100 shadow-sm">
            <div className="relative flex-1">
              <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-stone-400 w-5 h-5" />
              <input 
                type="text" 
                placeholder={t.searchShop}
                value={shopSearch}
                onChange={(e) => setShopSearch(e.target.value)}
                className="w-full pl-14 pr-8 py-5 bg-stone-50 border border-stone-100 rounded-full focus:outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-sans"
              />
            </div>
            <div className="flex gap-3 overflow-x-auto pb-2 md:pb-0 no-scrollbar">
              {['all', 'fertilizers', 'pesticides', 'organic', 'seeds', 'tools'].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setShopCategory(cat as any)}
                  className={cn(
                    "px-8 py-4 rounded-full font-sans font-semibold whitespace-nowrap transition-all border",
                    shopCategory === cat 
                      ? "bg-emerald-800 text-white border-emerald-800 shadow-xl shadow-emerald-100" 
                      : "bg-white text-stone-600 border-stone-200 hover:border-emerald-200"
                  )}
                >
                  {cat === 'all' ? t.allProducts : t[cat as keyof typeof t]}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-10">
            {products
              .filter(p => (shopCategory === 'all' || p.category === shopCategory) && p.name.toLowerCase().includes(shopSearch.toLowerCase()))
              .map((product) => (
                <motion.div 
                  key={product.id}
                  whileHover={{ y: -12 }}
                  className="bg-white rounded-[48px] overflow-hidden border border-stone-100 shadow-sm hover:shadow-2xl transition-all group"
                >
                  <div className="relative aspect-[4/3] overflow-hidden">
                    <img 
                      src={product.image} 
                      alt={product.name}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute top-6 left-6">
                      <span className="px-4 py-2 bg-white/90 backdrop-blur-md text-emerald-800 text-xs font-bold rounded-full uppercase tracking-[0.15em] shadow-sm">
                        {t[product.category as keyof typeof t]}
                      </span>
                    </div>
                  </div>
                  <div className="p-8">
                    <h3 className="text-2xl font-serif font-medium text-stone-800 mb-4 group-hover:text-emerald-800 transition-colors">{product.name}</h3>
                    <div className="flex items-center justify-between mb-8">
                      <div>
                        <p className="text-[10px] text-stone-400 uppercase font-black tracking-[0.2em] mb-1">{t.price}</p>
                        <p className="text-3xl font-serif font-medium text-emerald-700">{product.price}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] text-stone-400 uppercase font-black tracking-[0.2em] mb-1">{t.category}</p>
                        <p className="text-sm font-sans font-medium text-stone-600">{t[product.category as keyof typeof t]}</p>
                      </div>
                    </div>
                    <button 
                      onClick={() => setSelectedProduct(product)}
                      className="w-full py-5 bg-stone-900 text-white rounded-full font-sans font-bold hover:bg-emerald-800 transition-all flex items-center justify-center gap-3 group/btn"
                    >
                      <ShoppingBag className="w-5 h-5 group-hover/btn:scale-110 transition-transform" />
                      {t.buyNow}
                    </button>
                  </div>
                </motion.div>
              ))}
            {products.filter(p => (shopCategory === 'all' || p.category === shopCategory) && p.name.toLowerCase().includes(shopSearch.toLowerCase())).length === 0 && (
              <div className="col-span-full py-20 text-center space-y-6 bg-stone-50 rounded-[40px] border border-dashed border-stone-200">
                <div className="p-6 bg-white rounded-full w-fit mx-auto shadow-sm">
                  <Search className="w-10 h-10 text-stone-300" />
                </div>
                <div className="space-y-2">
                  <p className="text-xl font-bold text-stone-800">No local products found</p>
                  <p className="text-stone-500">Would you like to search for buying options online?</p>
                </div>
                <button 
                  onClick={() => handleFetchBuyingOptions(shopSearch)}
                  className="px-8 py-4 bg-emerald-600 text-white rounded-2xl font-bold hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-100"
                >
                  Search Online Options
                </button>
              </div>
            )}
          </div>
        </motion.div>
      )}

      {activeSection === 'about' && (
          <div className="max-w-5xl mx-auto space-y-24 py-12">
            <section className="text-center space-y-8">
              <h2 className="text-6xl font-serif font-light text-stone-900">{t.aboutTitle}</h2>
              <p className="text-2xl text-stone-600 leading-relaxed font-sans max-w-3xl mx-auto">
                {t.aboutDesc}
              </p>
            </section>
            
            <div className="grid md:grid-cols-2 gap-16 items-center">
              <div className="space-y-8">
                <div className="p-10 bg-emerald-900 text-white rounded-[48px] shadow-2xl shadow-emerald-100">
                  <h3 className="text-3xl font-serif font-medium mb-6">{t.visionTitle}</h3>
                  <p className="text-emerald-50/80 leading-relaxed font-sans text-lg">{t.visionDesc}</p>
                </div>
                <div className="p-10 bg-white border border-stone-100 rounded-[48px] shadow-sm">
                  <h3 className="text-3xl font-serif font-medium text-stone-800 mb-6">{t.teamTitle}</h3>
                  <p className="text-stone-500 leading-relaxed font-sans text-lg">{t.teamDesc}</p>
                </div>
              </div>
              <div className="relative aspect-[3/4] rounded-[60px] overflow-hidden shadow-2xl">
                <img 
                  src="https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&q=80&w=1000" 
                  className="w-full h-full object-cover" 
                  alt="Agriculture Landscape" 
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
          </div>
        )}

        {activeSection === 'contact' && (
          <div className="max-w-5xl mx-auto grid md:grid-cols-2 gap-16 py-12">
            <div className="space-y-10">
              <h2 className="text-6xl font-serif font-light text-stone-900">{t.contact}</h2>
              <p className="text-xl text-stone-500 leading-relaxed font-sans">{t.contactDesc}</p>
              
              <div className="space-y-4">
                <div className="flex items-center gap-4 p-4 bg-white rounded-2xl border border-stone-100 shadow-sm">
                  <Mail className="w-6 h-6 text-emerald-600" />
                  <span className="font-medium">support@agroscan.in</span>
                </div>
                <div className="flex items-center gap-4 p-4 bg-white rounded-2xl border border-stone-100 shadow-sm">
                  <Smartphone className="w-6 h-6 text-emerald-600" />
                  <span className="font-medium">+91 98765 43210</span>
                </div>
              </div>
            </div>

            <form onSubmit={handleFeedbackSubmit} className="bg-white p-10 rounded-[40px] shadow-sm border border-stone-200 space-y-6">
              {feedbackStatus && (
                <div className="p-4 bg-emerald-50 text-emerald-700 rounded-2xl text-sm font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5" />
                  {feedbackStatus}
                </div>
              )}
              <div className="space-y-2">
                <label className="text-xs font-black text-stone-400 uppercase tracking-widest">{t.name}</label>
                <input 
                  type="text" 
                  required
                  value={feedback.name}
                  onChange={(e) => setFeedback({...feedback, name: e.target.value})}
                  className="w-full bg-stone-50 border border-stone-200 rounded-2xl px-6 py-4 focus:outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-black text-stone-400 uppercase tracking-widest">{t.email}</label>
                <input 
                  type="email" 
                  required
                  value={feedback.email}
                  onChange={(e) => setFeedback({...feedback, email: e.target.value})}
                  className="w-full bg-stone-50 border border-stone-200 rounded-2xl px-6 py-4 focus:outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-black text-stone-400 uppercase tracking-widest">{t.message}</label>
                <textarea 
                  required
                  rows={4}
                  value={feedback.message}
                  onChange={(e) => setFeedback({...feedback, message: e.target.value})}
                  className="w-full bg-stone-50 border border-stone-200 rounded-2xl px-6 py-4 focus:outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all resize-none"
                />
              </div>
              <button 
                type="submit"
                className="w-full py-5 bg-stone-900 text-white rounded-full font-bold text-xl hover:bg-emerald-800 shadow-xl shadow-emerald-100 transition-all active:scale-95"
              >
                {t.submit}
              </button>
            </form>
          </div>
        )}
      </main>

      {/* Buying Options Modal */}
      <AnimatePresence>
        {showOptionsModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowOptionsModal(false)}
              className="absolute inset-0 bg-stone-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-2xl bg-white rounded-[40px] shadow-2xl overflow-hidden"
            >
              <div className="p-8 border-b border-stone-100 flex items-center justify-between bg-emerald-50/50">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-emerald-600 rounded-2xl text-white">
                    <ShoppingBag className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold text-stone-800">{t.buyNow}</h2>
                    <p className="text-sm text-stone-500">{t.shopSubtitle}</p>
                  </div>
                </div>
                <button 
                  onClick={() => setShowOptionsModal(false)}
                  className="p-2 hover:bg-stone-200 rounded-full transition-colors"
                >
                  <X className="w-6 h-6 text-stone-400" />
                </button>
              </div>

              <div className="p-8 max-h-[60vh] overflow-y-auto custom-scrollbar">
                {isFetchingOptions ? (
                  <div className="py-20 flex flex-col items-center justify-center space-y-4">
                    <Loader2 className="w-10 h-10 animate-spin text-emerald-600" />
                    <p className="text-stone-500 font-medium">Finding best options for you...</p>
                  </div>
                ) : buyingOptions.length > 0 ? (
                  <div className="grid gap-6">
                    {buyingOptions.map((option, idx) => (
                      <motion.div 
                        key={idx}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: idx * 0.1 }}
                        className="p-6 bg-stone-50 rounded-3xl border border-stone-100 hover:border-emerald-200 transition-all group"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="space-y-1">
                            <h3 className="text-lg font-bold text-stone-800 group-hover:text-emerald-700 transition-colors">{option.name}</h3>
                            <p className="text-sm text-stone-600 leading-relaxed">{option.description}</p>
                            <p className="text-emerald-600 font-bold">{option.price_range}</p>
                          </div>
                          <a 
                            href={option.buy_link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-stone-900 text-white rounded-xl font-bold hover:bg-emerald-600 transition-all whitespace-nowrap"
                          >
                            Buy Online
                            <ArrowRight className="w-4 h-4" />
                          </a>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                ) : (
                  <div className="py-20 text-center space-y-4 opacity-40">
                    <AlertCircle className="w-12 h-12 mx-auto text-stone-400" />
                    <p className="text-lg font-medium">No specific buying options found. Please try searching in the marketplace.</p>
                  </div>
                )}
              </div>
              
              <div className="p-8 bg-stone-50 border-t border-stone-100 text-center">
                <button 
                  onClick={() => { setShowOptionsModal(false); setActiveSection('shop'); }}
                  className="text-emerald-600 font-bold hover:underline"
                >
                  View all products in Marketplace
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Footer */}
      {/* Product Details Modal */}
      <AnimatePresence>
        {selectedProduct && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedProduct(null)}
              className="absolute inset-0 bg-stone-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-5xl bg-white rounded-[40px] overflow-hidden shadow-2xl flex flex-col md:flex-row"
            >
              <div className="md:w-1/2 bg-stone-50 p-8 flex flex-col items-center justify-center relative">
                <motion.img 
                  key={activeShot}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  src={selectedProduct.shots?.[activeShot] || selectedProduct.image} 
                  alt={selectedProduct.name}
                  className="w-full h-auto max-h-[400px] object-contain drop-shadow-xl rounded-2xl"
                  referrerPolicy="no-referrer"
                />
                
                {/* Shot Selector */}
                <div className="flex gap-3 mt-8">
                  {(['hero', 'macro', 'lifestyle', 'scale'] as const).map((shot) => (
                    <button
                      key={shot}
                      onClick={() => setActiveShot(shot)}
                      className={clsx(
                        "w-16 h-16 rounded-xl border-2 transition-all overflow-hidden relative group",
                        activeShot === shot ? "border-emerald-500 scale-110 shadow-lg" : "border-transparent opacity-60 hover:opacity-100"
                      )}
                    >
                      <img 
                        src={selectedProduct.shots?.[shot] || selectedProduct.image} 
                        alt={shot}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                      <div className="absolute inset-0 bg-black/20 group-hover:bg-transparent transition-colors" />
                    </button>
                  ))}
                </div>
                
                <div className="absolute top-4 left-4 bg-white/80 backdrop-blur-md px-3 py-1 rounded-full text-[10px] uppercase tracking-widest font-bold text-stone-500 border border-stone-200">
                  {activeShot} shot
                </div>

                <button 
                  onClick={() => setSelectedProduct(null)}
                  className="absolute top-6 right-6 p-2 bg-black/10 hover:bg-black/20 text-stone-600 rounded-full backdrop-blur-md transition-all md:hidden"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
              
              <div className="md:w-1/2 p-10 flex flex-col relative">
                <button 
                  onClick={() => setSelectedProduct(null)}
                  className="absolute top-6 right-6 p-2 bg-stone-100 hover:bg-stone-200 text-stone-600 rounded-full transition-all hidden md:block"
                >
                  <X className="w-6 h-6" />
                </button>

                <div className="flex-1 space-y-8">
                  <div>
                    <span className="px-3 py-1 bg-emerald-100 text-emerald-700 text-xs font-bold rounded-full uppercase tracking-wider">
                      {t[selectedProduct.category as keyof typeof t]}
                    </span>
                    <h2 className="text-4xl font-bold text-stone-800 mt-4 leading-tight">{selectedProduct.name}</h2>
                  </div>
                  
                  <div className="space-y-4">
                    <h3 className="text-sm font-black uppercase tracking-widest text-stone-400">{t.productDetails}</h3>
                    <p className="text-stone-600 leading-relaxed text-lg">
                      This high-quality {selectedProduct.name} is specially formulated for Indian soil conditions. 
                      It provides essential nutrients to your crops, ensuring healthy growth and maximum yield.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 bg-stone-50 rounded-2xl border border-stone-100">
                      <p className="text-[10px] uppercase font-bold text-stone-400 tracking-widest mb-1">Quality</p>
                      <p className="text-stone-700 font-bold">Premium Grade</p>
                    </div>
                    <div className="p-4 bg-stone-50 rounded-2xl border border-stone-100">
                      <p className="text-[10px] uppercase font-bold text-stone-400 tracking-widest mb-1">Origin</p>
                      <p className="text-stone-700 font-bold">Local Sourced</p>
                    </div>
                  </div>
                </div>

                <div className="mt-10 flex items-center justify-between p-6 bg-emerald-50 rounded-[32px] border border-emerald-100">
                  <div>
                    <p className="text-xs text-emerald-600 uppercase font-bold tracking-wider mb-1">{t.price}</p>
                    <p className="text-4xl font-black text-emerald-700">{selectedProduct.price}</p>
                  </div>
                  <button 
                    onClick={handlePlaceOrder}
                    className="px-10 py-5 bg-emerald-600 text-white rounded-2xl font-bold hover:bg-emerald-700 transition-all shadow-xl shadow-emerald-200 active:scale-95 flex items-center gap-2"
                  >
                    <ShoppingCart className="w-5 h-5" />
                    {t.placeOrder}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Order Success Modal */}
      <AnimatePresence>
        {orderSuccess && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-emerald-900/40 backdrop-blur-md"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.5 }}
              className="relative bg-white p-12 rounded-[50px] shadow-2xl text-center space-y-6 max-w-sm w-full"
            >
              <div className="w-24 h-24 bg-emerald-100 rounded-full flex items-center justify-center mx-auto">
                <Check className="w-12 h-12 text-emerald-600" />
              </div>
              <div className="space-y-2">
                <h2 className="text-3xl font-bold text-stone-800">{t.orderPlaced}</h2>
                <p className="text-stone-500">Your order is being processed and will be delivered soon.</p>
              </div>
              <button 
                onClick={() => { setOrderSuccess(false); setSelectedProduct(null); }}
                className="w-full py-4 bg-stone-100 text-stone-600 rounded-2xl font-bold hover:bg-stone-200 transition-all"
              >
                {t.close}
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <footer className="bg-stone-900 text-white py-16 mt-24">
        <div className="max-w-7xl mx-auto px-4 grid md:grid-cols-4 gap-12">
          <div className="col-span-2 space-y-6">
            <div className="flex items-center gap-2">
              <Leaf className="w-8 h-8 text-emerald-500" />
              <span className="text-2xl font-bold tracking-tight">{t.title}</span>
            </div>
            <p className="text-stone-400 max-w-sm leading-relaxed">
              {t.footerDesc}
            </p>
          </div>
          <div className="space-y-6">
            <h4 className="text-sm font-black uppercase tracking-widest text-stone-500">{t.quickLinks}</h4>
            <div className="flex flex-col gap-3">
              <button onClick={() => setActiveSection('home')} className="text-left text-stone-400 hover:text-emerald-500 transition-colors">{t.home}</button>
              <button onClick={() => setActiveSection('detect')} className="text-left text-stone-400 hover:text-emerald-500 transition-colors">{t.detect}</button>
              <button onClick={() => setActiveSection('assistant')} className="text-left text-stone-400 hover:text-emerald-500 transition-colors">{t.assistant}</button>
              <button onClick={() => setActiveSection('shop')} className="text-left text-stone-400 hover:text-emerald-500 transition-colors">{t.shop}</button>
            </div>
          </div>
          <div className="space-y-6">
            <h4 className="text-sm font-black uppercase tracking-widest text-stone-500">{t.legal}</h4>
            <div className="flex flex-col gap-3">
              <span className="text-stone-400">{t.privacy}</span>
              <span className="text-stone-400">{t.terms}</span>
            </div>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-4 mt-16 pt-8 border-t border-stone-800 text-center text-stone-500 text-sm">
          <p>{t.footerNote}</p>
        </div>
      </footer>

      <style>{`
        .markdown-body p {
          margin-bottom: 1rem;
        }
        .markdown-body p:last-child {
          margin-bottom: 0;
        }
        .markdown-body ul, .markdown-body ol {
          margin-bottom: 1rem;
          padding-left: 1.5rem;
        }
        .markdown-body li {
          margin-bottom: 0.5rem;
        }
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #e7e5e4;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #d6d3d1;
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: .5; }
        }
        .animate-pulse {
          animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
        }
      `}</style>
      </div>
    </ErrorBoundary>
  );
}
