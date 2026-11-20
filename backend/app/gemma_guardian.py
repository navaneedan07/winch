"""Human-like, pan-India multilingual (8-language) Gemma 4 Guardian conversation engine."""

import json
import re
from typing import Any, Dict, List, Optional, Tuple

SUPPORTED_INDIAN_LANGUAGES: List[Dict[str, str]] = [
    {
        "code": "en",
        "native_label": "English",
        "english_label": "English (India)",
        "speech_locale": "en-IN",
        "sample_greeting": "Take a slow breath — I'm here with you. Tell me what happened step by step.",
    },
    {
        "code": "hi",
        "native_label": "हिंदी",
        "english_label": "Hindi",
        "speech_locale": "hi-IN",
        "sample_greeting": "घबराएं नहीं — मैं आपकी मदद के लिए यहीं हूँ। बताइए अभी क्या हुआ है?",
    },
    {
        "code": "ta",
        "native_label": "தமிழ்",
        "english_label": "Tamil",
        "speech_locale": "ta-IN",
        "sample_greeting": "பதற்றப்பட வேண்டாம் — நான் உங்களுடன் இருக்கிறேன். என்ன நடந்தது என்று சொல்லுங்கள்.",
    },
    {
        "code": "te",
        "native_label": "తెలుగు",
        "english_label": "Telugu",
        "speech_locale": "te-IN",
        "sample_greeting": "భయపడకండి — నేను మీకు సహాయం చేయడానికి ఇక్కడ ఉన్నాను. ఏమి జరిగిందో చెప్పండి.",
    },
    {
        "code": "kn",
        "native_label": "ಕನ್ನಡ",
        "english_label": "Kannada",
        "speech_locale": "kn-IN",
        "sample_greeting": "ಗಾಬರಿಯಾಗಬೇಡಿ — ನಾನು ನಿಮ್ಮ ಸಹಾಯಕ್ಕೆ ಇಲ್ಲಿದ್ದೇನೆ. ಈಗ ಏನಾಯಿತು ಎಂದು ಹೇಳಿ.",
    },
    {
        "code": "ml",
        "native_label": "മലയാളം",
        "english_label": "Malayalam",
        "speech_locale": "ml-IN",
        "sample_greeting": "പേടിക്കേണ്ടതില്ല — ഞാൻ നിങ്ങളെ സഹായിക്കാൻ കൂടെയുണ്ട്. എന്താണ് സംഭവിച്ചതെന്ന് പറയൂ.",
    },
    {
        "code": "mr",
        "native_label": "मराठी",
        "english_label": "Marathi",
        "speech_locale": "mr-IN",
        "sample_greeting": "घाबरू नका — मी तुमच्या मदतीसाठी येथे आहे. नेमके काय झाले ते सांगा.",
    },
    {
        "code": "bn",
        "native_label": "বাংলা",
        "english_label": "Bengali",
        "speech_locale": "bn-IN",
        "sample_greeting": "ভয় পাবেন না — আমি আপনার সাহায্যের জন্য আছি। ঠিক কী ঘটেছে বলুন।",
    },
]

LANGUAGE_META_BY_CODE: Dict[str, Dict[str, str]] = {
    item["code"]: item for item in SUPPORTED_INDIAN_LANGUAGES
}

SCRIPT_RANGES: Tuple[Tuple[str, int, int], ...] = (
    ("ta", 0x0B80, 0x0BFF),
    ("te", 0x0C00, 0x0C7F),
    ("kn", 0x0C80, 0x0CFF),
    ("ml", 0x0D00, 0x0D7F),
    ("bn", 0x0980, 0x09FF),
)

MARATHI_DEVANAGARI_CUES = (
    "आहे",
    "माझे",
    "तुम्ही",
    "नाही",
    "झाले",
    "पैसे गेले",
    "मला",
    "सांगा",
    "कृपया मदत",
)

HINGLISH_CUES = (
    "mera paisa",
    "paise",
    "kat gaye",
    "kat gaya",
    "call pe",
    "kya karu",
    "madad",
    "batao",
    "dhoka",
    "fayda",
    "arre",
    "bhai",
    "sahab",
    "haan",
    "nahi",
)

TANGLISH_CUES = (
    "panam",
    "enaku",
    "sollunga",
    "panniten",
    "mudiyala",
    "poitu",
    "panna",
    "enna",
)

EMERGENCY_CONTACTS: List[Dict[str, str]] = [
    {
        "name": "National Cyber Crime Helpline",
        "channel": "Dial 1930 (24x7)",
        "purpose": "Immediate Golden-Hour fund trace & mule-account lien freeze",
    },
    {
        "name": "National Cyber Crime Portal (NCRP)",
        "channel": "https://cybercrime.gov.in",
        "purpose": "Submit formal financial cyber fraud complaint & evidence",
    },
    {
        "name": "DoT Sanchar Saathi Chakshu",
        "channel": "https://sancharsaathi.gov.in",
        "purpose": "Report suspected fraud calls, SMS, WhatsApp numbers & lost phones",
    },
    {
        "name": "RBI Banking Ombudsman (CMS)",
        "channel": "https://cms.rbi.org.in",
        "purpose": "Escalate bank resolution disputes & unauthorized debit claims",
    },
]

LOCALIZED_COPY: Dict[str, Dict[str, Any]] = {
    "en": {
        "greeting_lost": "I'm right here with you—stay calm. Because you're acting quickly, calling 1930 and your bank right now can help put an emergency lien hold on where the money went.",
        "greeting_remote": "Please stay calm and put the phone down from that caller right away. If AnyDesk or a screen-share app is open, turn off internet/Wi-Fi or restart your phone before doing anything else.",
        "greeting_call": "Please take a slow breath—your payment check is safe and no real CBI, police officer, RBI official, or bank ever conducts 'digital arrests' or asks for money over a call.",
        "greeting_qr": "Good thing you checked first! Remember one golden rule: you NEVER enter your UPI PIN to receive a refund, cashback, or buyer advance—a PIN only sends money out.",
        "greeting_task": "Please stop sending any more money immediately. Prepaid Telegram/WhatsApp 'task' unlocks and fake trading apps never release cash after extra deposits—that's how they trap people deeper.",
        "greeting_recovery_scam": "Wait—please stop before paying anyone offering 'paid recovery' or 'hacker tracing'! Genuine bank freezes happen ONLY for free through National Helpline 1930, cybercrime.gov.in, and your bank.",
        "greeting_general": "I'm listening. Tell me in your own words what happened—whether you're on a suspicious call right now, wondering why a transaction paused, or trying to recover money that already moved.",
        "followup_lost": [
            "Roughly how many minutes or hours ago did the money leave your account, and do you have the 12-digit UTR/reference number?",
            "Was it sent via UPI, netbanking, or card—and did you happen to share any OTP, PIN, or install a remote app?",
        ],
        "followup_active": [
            "Is the caller still on the line with you, or have you already disconnected the call?",
            "Did they ask you to install AnyDesk/TeamViewer, tap an APK file, or enter your UPI PIN/OTP?",
        ],
        "followup_item": [
            "Were you expecting this payment or talking to someone on a call when it started?",
            "Would you like me to draft a 1930 complaint checklist or walk through whether this looks safe?",
        ],
        "checklist_lost": [
            "Call 1930 right now (or file at cybercrime.gov.in) with exact amount, UTC/IST time, UTR number, and recipient UPI/account.",
            "Call your bank's 24x7 fraud desk to place a temporary block on UPI/cards and note down your written SR/complaint number.",
            "Keep call logs and screenshots intact (do not reset your phone) and ignore anyone demanding upfront fees to 'trace' money.",
        ],
        "checklist_active": [
            "Hang up the call immediately—no police/RBI/customs officer settles legal cases over UPI transfers.",
            "Uninstall AnyDesk/TeamViewer/QuickSupport or suspicious `.apk` files, and toggle Wi-Fi/mobile data off if screensharing was active.",
            "Verify your bank balance only from your official bank app after disconnecting, then call 1930 or cybercrime.gov.in if any money left.",
        ],
    },
    "hi": {
        "greeting_lost": "बिलकुल घबराएं नहीं, मैं आपके साथ हूँ। अभी तुरंत 1930 पर कॉल करने और बैंक फ्रॉड डेस्क को बताने से पैसे आगे जाने से रोके जा सकते हैं।",
        "greeting_remote": "कृपया शांत रहें और तुरंत उस कॉल को काट दें। अगर AnyDesk या स्क्रीन-शेयर ऐप खुला है, तो पहले मोबाइल डेटा/Wi-Fi बंद करें।",
        "greeting_call": "गहरी सांस लें—असली पुलिस, CBI, RBI या बैंक कभी फोन या वीडियो कॉल पर 'डिजिटल अरेस्ट' नहीं करते और न ही वेरिफिकेशन के पैसे मांगते हैं।",
        "greeting_qr": "अच्छा हुआ आपने पहले पूछ लिया! याद रखें—पैसे या रिफंड पाने के लिए कभी भी UPI PIN नहीं डाला जाता; PIN डालने से हमेशा पैसे कटते हैं।",
        "greeting_task": "कृपया तुरंत और पैसे भेजना बंद करें। Telegram या WhatsApp 'टास्क' और नकली ट्रेडिंग ऐप में एक्स्ट्रा पैसे जमा करने पर भी कभी निकासी नहीं मिलती।",
        "greeting_recovery_scam": "सावधान! अगर कोई 'पैसे वापस दिलाने' या 'हैकर ट्रेसिंग' के लिए फीस मांग रहा है तो वह भी दूसरा स्कैम है। असली मदद केवल 1930 और cybercrime.gov.in पर मुफ्त होती है।",
        "greeting_general": "मैं सुन रही हूँ—बेझिझक बताइए क्या हुआ? क्या आप अभी किसी संदिग्ध कॉल पर हैं, कोई ट्रांजैक्शन रुका है, या पैसे कट चुके हैं?",
        "followup_lost": [
            "पैसे कटे हुए लगभग कितनी देर हुई है, और क्या आपके पास बैंक का 12-अंकों वाला UTR नंबर या समय मौजूद है?",
            "क्या आपने कॉल पर कोई OTP, UPI PIN शेयर किया था या AnyDesk जैसा कोई ऐप डाउनलोड किया था?",
        ],
        "followup_active": [
            "क्या कॉल करने वाला व्यक्ति अभी भी लाइन पर है या आपने फोन काट दिया है?",
            "क्या उन्होंने आपसे स्क्रीन-शेयर ऐप (AnyDesk/TeamViewer) या कोई लिंक/OTP डालने को कहा?",
        ],
        "followup_item": [
            "क्या आप इस व्यक्ति को पहले से जानते हैं या किसी के कहने पर यह पेमेंट शुरू किया गया?",
            "क्या आप चाहेंगे कि मैं इसके 1930 रिपोर्ट चेकलिस्ट और कारण को आसान भाषा में समझाऊं?",
        ],
        "checklist_lost": [
            "तुरंत 1930 हेल्पलाइन पर कॉल करें या cybercrime.gov.in पर UTR, राशि और सामने वाले की UPI ID के साथ शिकायत दर्ज करें।",
            "अपने बैंक के 24x7 फ्रॉड नंबर पर कॉल करके UPI/कार्ड अस्थायी रूप से ब्लॉक कराएं और कंप्लेंट नंबर लिख लें।",
            "स्क्रीनशॉट और कॉल लॉग सुरक्षित रखें, और पैसे वापस दिलाने के नाम पर किसी एजेंट को कोई फीस न दें।",
        ],
        "checklist_active": [
            "सबसे पहले अनजान कॉल तुरंत काट दें—कोई सरकारी एजेंसी कॉल पर पैसे नहीं मांगती।",
            "AnyDesk/TeamViewer या संदिग्ध APK ऐप हटाएं और सुरक्षा के लिए बैंक ऐप का पासवर्ड बदलें।",
            "यदि किसी भी तरह की धमकी मिले तो 1930 या sancharsaathi.gov.in (Chakshu) पर नंबर रिपोर्ट करें।",
        ],
    },
    "ta": {
        "greeting_lost": "தயவுசெய்து பதற்றப்படாதீர்கள்—நான் உங்களுடன் இருக்கிறேன். இப்போது உடனடியாக 1930 மற்றும் உங்கள் வங்கி மோசடி பிரிவுக்கு தகவல் கொடுத்தால் பணம் அடுத்த கணக்கிற்கு செல்வதை தடுக்க வாய்ப்பு உள்ளது.",
        "greeting_remote": "அமைதியாக இருங்கள், முதலில் அந்த அழைப்பை துண்டிக்கவும். AnyDesk அல்லது திரைப் பகிர்வு செயலி திறந்திருந்தால் உடனே இன்டர்நெட்டை அணைக்கவும்.",
        "greeting_call": "ஒரு நொடி மூச்சு விடுங்கள்—உண்மையான காவல்துறை, CBI, RBI அல்லது வங்கி அதிகாரிகள் ஒருபோதும் வீடியோ அழைப்பில் 'டிஜிட்டல் கைது' செய்யவோ பணம் கேட்கவோ மாட்டார்கள்.",
        "greeting_qr": "நீங்கள் கேட்டது நல்லது! நினைவில் கொள்ளுங்கள்—பணம் அல்லது ரீஃபண்ட் பெற ஒருபோதும் UPI PIN போடத் தேவையில்லை; PIN போட்டால் பணம் வெளியில் மட்டுமே செல்லும்.",
        "greeting_task": "தயவுசெய்து இனிமேல் ஒரு ரூபாய் கூட அனுப்பாதீர்கள். Telegram/WhatsApp டாஸ்க் அல்லது போலி டிரேடிங் செயலிகளில் கூடுதல் பணம் போட்டாலும் பணம் திரும்ப வராது.",
        "greeting_recovery_scam": "எச்சரிக்கை! 'பணத்தை மீட்டுத் தருகிறேன்' என்று முன்பணம் கேட்கும் நபர்களை நம்பாதீர்கள். 1930 மற்றும் cybercrime.gov.in மட்டுமே இலவச அதிகாரப்பூர்வ வழிகள்.",
        "greeting_general": "நான் கேட்டுக்கொண்டிருக்கிறேன். இப்போது என்ன நடந்தது என்று சொல்லுங்கள்—சந்தேக அழைப்பில் இருக்கிறீர்களா, பணம் தடுக்கப்பட்டதா, அல்லது பணம் சென்றுவிட்டதா?",
        "followup_lost": [
            "பணம் சென்று எவ்வளவு நேரம் ஆகிறது? உங்களிடம் UTR எண் மற்றும் அனுப்பிய UPI ID உள்ளதா?",
            "அவர்கள் கேட்டதற்காக OTP, UPI PIN கொடுத்தீர்களா அல்லது AnyDesk போன்ற செயலி நிறுவினீர்களா?",
        ],
        "followup_active": [
            "அந்த நபர் இன்னும் அழைப்பில் இருக்கிறாரா, அல்லது அழைப்பை துண்டித்துவிட்டீர்களா?",
            "அவர்கள் AnyDesk, TeamViewer அல்லது ஏதேனும் APK கோப்பை நிறுவச் சொன்னார்களா?",
        ],
        "followup_item": [
            "இந்தப் பரிவர்த்தனை நீங்கள் நன்கு அறிந்த நபருக்கானதா, அல்லது யாரிடமாவது பேசும்போது நடந்ததா?",
            "1930 புகார் விவரங்களையும் இந்த எச்சரிக்கையின் காரணத்தையும் எளிமையாக விளக்கட்டுமா?",
        ],
        "checklist_lost": [
            "உடனே 1930 எண்ணுக்கு அழைக்கவும் அல்லது cybercrime.gov.in தளத்தில் UTR, தொகை மற்றும் நேரத்துடன் புகார் பதிவு செய்யவும்.",
            "உங்கள் வங்கி வாடிக்கையாளர் சேவை மையத்தை அழைத்து UPI மற்றும் கார்டை தற்காலிகமாக முடக்கி, புகார் எண்ணை பெற்றுக்கொள்ளவும்.",
            "அழைப்பு பதிவுகள் மற்றும் ரசீதுகளை அழிக்காதீர்கள்; பணம் மீட்க யாரும் பணம் கேட்டால் கொடுக்காதீர்கள்.",
        ],
        "checklist_active": [
            "உடனே அந்த அழைப்பை துண்டிக்கவும்—உண்மையான அதிகாரிகள் போனில் பணம் கேட்க மாட்டார்கள்.",
            "AnyDesk/TeamViewer அல்லது சந்தேக APK செயலிகளை நீக்கி, சுத்தமான சாதனத்தில் PIN-ஐ மாற்றவும்.",
            "தேவைப்பட்டால் sancharsaathi.gov.in (Chakshu) மற்றும் 1930-ல் உடனே புகார் அளிக்கவும்.",
        ],
    },
    "te": {
        "greeting_lost": "భయపడకండి—నేను మీకు తోడుగా ఉన్నాను. వెంటనే 1930 కు కాల్ చేసి మీ బ్యాంకుకు చెబితే వెళ్లిన డబ్బును ఆపే అవకాశం ఉంది.",
        "greeting_remote": "దయచేసి ప్రశాంతంగా ఉండి ముందు ఆ కాల్ కట్ చేయండి. AnyDesk లేదా స్క్రీన్-షేర్ యాప్ ఉంటే వెంటనే ఇంటర్నెట్ ఆఫ్ చేయండి.",
        "greeting_call": "ఒక్క నిమిషం ఊపిరి పీల్చుకోండి—నిజమైన పోలీసు, CBI, RBI లేదా బ్యాంక్ వారు ఎప్పుడూ ఫోన్ కాల్‌లో 'డిజిటల్ అరెస్ట్' చేసి డబ్బు అడగరు.",
        "greeting_qr": "మీరు ముందే చెక్ చేయడం చాలా మంచిది! గుర్తుంచుకోండి—డబ్బు లేదా రీఫండ్ రావడానికి ఎప్పుడూ UPI PIN ఎంటర్ చేయనక్కర్లేదు.",
        "greeting_task": "దయచేసి ఇంకా ఒక్క రూపాయి కూడా పంపకండి. Telegram/WhatsApp టాస్క్‌లు లేదా ఫేక్ ట్రేడింగ్ యాప్స్ లో అదనపు డబ్బు కట్టినా విత్‌డ్రా అవ్వదు.",
        "greeting_recovery_scam": "జాగ్రత్త! పోయిన డబ్బు తెచ్చిపెడతామని ఫీజు అడిగే వ్యక్తులను నమ్మకండి. 1930 మరియు cybercrime.gov.in మాత్రమే అసలైన ఉచిత మార్గాలు.",
        "greeting_general": "నేను వింటున్నాను—ఇప్పుడు ఏమి జరిగిందో మీ మాటల్లో చెప్పండి? అనుమానాస్పద కాల్‌లో ఉన్నారా లేక డబ్బు ఇప్పటికే వెళ్లిందా?",
        "followup_lost": [
            "డబ్బు వెళ్లి ఎంత సమయం అయింది? మీ దగ్గర 12-అంకెల UTR నంబర్ ఉందా?",
            "మీరు OTP, UPI PIN చెప్పారా లేదా ఏదైనా రిమోట్ యాప్ ఇన్‌స్టాల్ చేశారా?",
        ],
        "followup_active": [
            "ఆ వ్యక్తి ఇంకా కాల్‌లోనే ఉన్నారా లేక మీరు కాల్ కట్ చేశారా?",
            "వారు మిమ్మల్ని AnyDesk/TeamViewer లేదా APK ఫైల్ డౌన్‌లోడ్ చేయమన్నారా?",
        ],
        "followup_item": [
            "మీరు ఈ వ్యక్తికి నిజంగా డబ్బు పంపాలనుకున్నారా లేక ఎవరైనా కాల్‌లో ఒత్తిడి చేశారా?",
            "1930 రిపోర్ట్ వివరాలు మరియు ఈ అలర్ట్ కారణాన్ని వివరంగా చెప్పమంటారా?",
        ],
        "checklist_lost": [
            "వెంటనే 1930 కు కాల్ చేయండి లేదా cybercrime.gov.in లో UTR, సమయం, UPI ID తో రిపోర్ట్ చేయండి.",
            "మీ బ్యాంకు 24x7 ఫ్రాడ్ నంబర్‌కు ఫోన్ చేసి UPI/కార్డ్ తాత్కాలికంగా బ్లాక్ చేయండి.",
            "స్క్రీన్‌షాట్లు మరియు కాల్ లాగ్స్ భద్రపరచండి; డబ్బు రికవరీ పేరుతో ఎవరికీ డబ్బు కట్టకండి.",
        ],
        "checklist_active": [
            "వెంటనే కాల్ కట్ చేయండి—ప్రభుత్వ అధికారులు కాల్‌లో డబ్బు అడగరు.",
            "AnyDesk/TeamViewer లేదా అనుమానాస్పద APK తొలగించి బ్యాంకు PIN మార్చండి.",
            "అవసరమైతే 1930 లేదా sancharsaathi.gov.in లో ఆ నంబర్‌ను రిపోర్ట్ చేయండి.",
        ],
    },
    "kn": {
        "greeting_lost": "ಗಾಬರಿಯಾಗಬೇಡಿ—ನಾನು ನಿಮ್ಮ ಸಹಾಯಕ್ಕೆ ಇದ್ದೇನೆ. ತಕ್ಷಣ 1930 ಗೆ ಕರೆ ಮಾಡಿ ಬ್ಯಾಂಕ್ ಫ್ರಾಡ್ ಡೆಸ್ಕ್‌ಗೆ ತಿಳಿಸಿದರೆ ಹೋದ ಹಣವನ್ನು ತಡೆಯುವ ಸಾಧ್ಯತೆ ಇರುತ್ತದೆ.",
        "greeting_remote": "ದಯವಿಟ್ಟು ಶಾಂತವಾಗಿರಿ, ಮೊದಲು ಆ ಕರೆಯನ್ನು ಕಟ್ ಮಾಡಿ. AnyDesk ಅಥವಾ ಸ್ಕ್ರೀನ್-ಶೇರ್ ಆ್ಯಪ್ ಇದ್ದರೆ ತಕ್ಷಣ ಇಂಟರ್ನೆಟ್ ಆಫ್ ಮಾಡಿ.",
        "greeting_call": "ನಿಧಾನವಾಗಿ ಉಸಿರು ತೆಗೆದುಕೊಳ್ಳಿ—ನಿಜವಾದ ಪೊಲೀಸ್, CBI, RBI ಅಥವಾ ಬ್ಯಾಂಕ್ ಅಧಿಕಾರಿಗಳು ಎಂದಿಗೂ ಕರೆಯಲ್ಲಿ ಹಣ ಅಥವಾ 'ಡಿಜಿಟಲ್ ಅರೆಸ್ಟ್' ಕೇಳುವುದಿಲ್ಲ.",
        "greeting_qr": "ನೀವು ಮೊದಲೇ ಪರಿಶೀಲಿಸಿದ್ದು ಒಳ್ಳೆಯದು! ನೆನಪಿಡಿ—ಹಣ ಅಥವಾ ರೀಫಂಡ್ ಪಡೆಯಲು ಎಂದಿಗೂ UPI PIN ಹಾಕಬೇಕಾಗಿಲ್ಲ.",
        "greeting_task": "ದಯವಿಟ್ಟು ಇನ್ನು ಮುಂದೆ ಯಾವುದೇ ಹಣ ಕಳುಹಿಸಬೇಡಿ. Telegram/WhatsApp ಟಾಸ್ಕ್ ಅಥವಾ ನಕಲಿ ಟ್ರೇಡಿಂಗ್ ಆ್ಯಪ್‌ಗಳು ಹೆಚ್ಚುವರಿ ಹಣ ಹಾಕಿದರೂ ಹಣ ಹಿಂತಿರುಗಿಸುವುದಿಲ್ಲ.",
        "greeting_recovery_scam": "ಎಚ್ಚರಿಕೆ! ಹಣ ವಾಪಸ್ ತಂದುಕೊಡುತ್ತೇವೆ ಎಂದು ಹಣ ಕೇಳುವವರನ್ನು ನಂಬಬೇಡಿ. 1930 ಮತ್ತು cybercrime.gov.in ಮಾತ್ರ ನಿಜವಾದ ಉಚಿತ ಸಹಾಯ ಮಾರ್ಗಗಳು.",
        "greeting_general": "ನಾನು ಕೇಳಿಸಿಕೊಳ್ಳುತ್ತಿದ್ದೇನೆ—ಈಗ ಏನಾಯಿತು ಎಂದು ಹೇಳಿ? ನೀವು ಅನುಮಾನಾಸ್ಪದ ಕರೆಯಲ್ಲಿದ್ದೀರಾ ಅಥವಾ ಹಣ ಈಗಾಗಲೇ ಕಡಿತವಾಗಿದೆಯೇ?",
        "followup_lost": [
            "ಹಣ ಕಡಿತವಾಗಿ ಎಷ್ಟು ಸಮಯವಾಗಿದೆ? ನಿಮ್ಮ ಬಳಿ 12-ಅಂಕಿಯ UTR ಸಂಖ್ಯೆ ಇದೆಯೇ?",
            "ನೀವು OTP, UPI PIN ಹಂಚಿಕೊಂಡಿದ್ದೀರಾ ಅಥವಾ AnyDesk ಆ್ಯಪ್ ಇನ್‌ಸ್ಟಾಲ್ ಮಾಡಿದ್ದೀರಾ?",
        ],
        "followup_active": [
            "ಕರೆ ಮಾಡಿದವರು ಇನ್ನೂ ಲೈನ್‌ನಲ್ಲಿದ್ದಾರಾ ಅಥವಾ ನೀವು ಕಟ್ ಮಾಡಿದ್ದೀರಾ?",
            "ಅವರು AnyDesk/TeamViewer ಅಥವಾ ಯಾವುದೇ APK ಫೈಲ್ ಹಾಕಲು ಹೇಳಿದರಾ?",
        ],
        "followup_item": [
            "ನೀವು ಈ ಪಾವತಿಯನ್ನು ಪರಿಚಿತರಿಗೆ ಮಾಡುತ್ತಿದ್ದೀರಾ ಅಥವಾ ಯಾರಾದರೂ ಕರೆಯಲ್ಲಿ ಒತ್ತಡ ಹೇರಿದರಾ?",
            "1930 ದೂರು ವಿವರ ಮತ್ತು ಈ ಎಚ್ಚರಿಕೆಯ ಕಾರಣವನ್ನು ಸರಳವಾಗಿ ವಿವರಿಸಲೇ?",
        ],
        "checklist_lost": [
            "ತಕ್ಷಣ 1930 ಗೆ ಕರೆ ಮಾಡಿ ಅಥವಾ cybercrime.gov.in ನಲ್ಲಿ UTR ಮತ್ತು ಸಮಯದೊಂದಿಗೆ ದೂರು ದಾಖಲಿಸಿ.",
            "ನಿಮ್ಮ ಬ್ಯಾಂಕ್ 24x7 ಫ್ರಾಡ್ ಸಹಾಯವಾಣಿಗೆ ಕರೆ ಮಾಡಿ UPI/ಕಾರ್ಡ್ ತಾತ್ಕಾಲಿಕವಾಗಿ ಬ್ಲಾಕ್ ಮಾಡಿ.",
            "ಸ್ಕ್ರೀನ್‌ಶಾಟ್‌ಗಳನ್ನು ಉಳಿಸಿ ಇಟ್ಟುಕೊಳ್ಳಿ ಮತ್ತು ರಿಕವರಿ ಹೆಸರಿನಲ್ಲಿ ಯಾರಿಗೂ ಹಣ ಕೊಡಬೇಡಿ.",
        ],
        "checklist_active": [
            "ತಕ್ಷಣ ಕರೆಯನ್ನು ಕಟ್ ಮಾಡಿ—ಸರ್ಕಾರಿ ಅಧಿಕಾರಿಗಳು ಕರೆಯಲ್ಲಿ ಹಣ ಕೇಳುವುದಿಲ್ಲ.",
            "AnyDesk/TeamViewer ಅಥವಾ ಅನುಮಾನಾಸ್ಪದ APK ತೆಗೆದುಹಾಕಿ PIN ಬದಲಾಯಿಸಿ.",
            "1930 ಅಥವಾ sancharsaathi.gov.in ನಲ್ಲಿ ಅನುಮಾನಾಸ್ಪದ ಸಂಖ್ಯೆಯನ್ನು ವರದಿ ಮಾಡಿ.",
        ],
    },
    "ml": {
        "greeting_lost": "പേടിക്കേണ്ടതില്ല—ഞാൻ കൂടെയുണ്ട്. ഉടൻ തന്നെ 1930-ൽ വിളിക്കുകയും നിങ്ങളുടെ ബാങ്കിനെ അറിയിക്കുകയും ചെയ്താൽ പണം തടഞ്ഞുവയ്ക്കാൻ സാധിക്കും.",
        "greeting_remote": "ശാന്തമായിരിക്കൂ, ആദ്യം ആ കോൾ കട്ട് ചെയ്യുക. AnyDesk പോലുള്ള സ്ക്രീൻ-ഷെയർ ആപ്പ് തുറന്നിട്ടുണ്ടെങ്കിൽ ഉടനെ ഇന്റർനെറ്റ് ഓഫ് ചെയ്യുക.",
        "greeting_call": "ഒന്ന് ശ്വാസം എടുക്കൂ—യഥാർത്ഥ പോലീസോ CBI-യോ RBI-യോ ബാങ്കോ ഒരിക്കലും ഫോണിലൂടെ 'ഡിജിറ്റൽ അറസ്റ്റ്' ചെയ്യുകയോ പണം ആവശ്യപ്പെടുകയോ ചെയ്യില്ല.",
        "greeting_qr": "മുൻകൂട്ടി ചോദിച്ചത് നന്നായി! ഓർക്കുക—പണമോ റീഫണ്ടോ ലഭിക്കാൻ ഒരിക്കലും UPI PIN നൽകേണ്ടതില്ല; PIN നൽകിയാൽ പണം അയക്കുകയാണ് ചെയ്യുന്നത്.",
        "greeting_task": "ദയവായി ഇനി ഒരു രൂപ പോലും അയക്കരുത്. Telegram/WhatsApp ടാസ്ക്കുകളോ വ്യാജ ട്രേഡിംഗ് ആപ്പുകളോ കൂടുതൽ പണം അടച്ചാൽ തിരികെ നൽകില്ല.",
        "greeting_recovery_scam": "ശ്രദ്ധിക്കുക! പണം തിരികെ വാങ്ങിത്തരാം എന്ന് പറഞ്ഞ് ഫീസ് ചോദിക്കുന്നവരെ വിശ്വസിക്കരുത്. 1930 ഉം cybercrime.gov.in ഉം മാത്രമാണ് സൗജന്യ ഔദ്യോഗിക വഴികൾ.",
        "greeting_general": "ഞാൻ കേൾക്കുന്നുണ്ട്—ഇപ്പോൾ എന്താണ് സംഭവിച്ചത്? സംശയാസ്പദമായ കോളിലാണോ അതോ പണം നഷ്ടപ്പെട്ടോ?",
        "followup_lost": [
            "പണം നഷ്ടപ്പെട്ടിട്ട് എത്ര സമയമായി? നിങ്ങളുടെ കയ്യിൽ 12 അക്ക UTR നമ്പർ ഉണ്ടോ?",
            "OTP, UPI PIN പങ്കുവച്ചോ അതോ AnyDesk പോലുള്ള ആപ്പ് ഇൻസ്റ്റാൾ ചെയ്തോ?",
        ],
        "followup_active": [
            "വിളിച്ചയാൾ ഇപ്പോഴും കോളിലാണോ അതോ നിങ്ങൾ കോൾ കട്ട് ചെയ്തോ?",
            "AnyDesk/TeamViewer അല്ലെങ്കിൽ ഏതെങ്കിലും APK ഫയൽ ഡൗൺലോഡ് ചെയ്യാൻ പറഞ്ഞോ?",
        ],
        "followup_item": [
            "ഇത് നിങ്ങൾ അറിയുന്ന ഒരാൾക്കുള്ള പേയ്മെന്റാണോ അതോ ആരോ ഫോണിൽ ആവശ്യപ്പെട്ടതാണോ?",
            "1930 പരാതി വിവരങ്ങളും ഈ മുന്നറിയിപ്പിന്റെ കാരണവും ലളിതമായി വിശദീകരിക്കണോ?",
        ],
        "checklist_lost": [
            "ഉടനെ 1930-ൽ വിളിക്കുക അല്ലെങ്കിൽ cybercrime.gov.in-ൽ UTR ഉം സമയവും ചേർത്ത് പരാതി നൽകുക.",
            "നിങ്ങളുടെ ബാങ്കിന്റെ 24x7 ഫ്രോഡ് ഹെൽപ്പ്ലൈനിൽ വിളിച്ച് UPI/കാർഡ് താൽക്കാലികമായി ബ്ലോക്ക് ചെയ്യുക.",
            "സ്ക്രീൻഷോട്ടുകളും കോൾ ലോഗും സൂക്ഷിക്കുക; റിക്കവറിക്കായി ആർക്കും പണം നൽകരുത്.",
        ],
        "checklist_active": [
            "ഉടൻ തന്നെ ആ കോൾ കട്ട് ചെയ്യുക—ഉദ്യോഗസ്ഥർ ഫോണിൽ പണം ആവശ്യപ്പെടില്ല.",
            "AnyDesk/TeamViewer അല്ലെങ്കിൽ സംശയകരമായ APK നീക്കം ചെയ്ത് PIN മാറ്റുക.",
            "1930 അല്ലെങ്കിൽ sancharsaathi.gov.in വഴി നമ്പർ റിപ്പോർട്ട് ചെയ്യുക.",
        ],
    },
    "mr": {
        "greeting_lost": "घाबरू नका—मी तुमच्यासोबत आहे. आत्ता लगेच 1930 वर कॉल करून बँकेला कळवल्यास गेलेले पैसे पुढे जाण्यापासून थांबवता येऊ शकतात.",
        "greeting_remote": "शांत राहा आणि तो कॉल ताबडतोब कट करा. AnyDesk किंवा स्क्रीन-शेअर अ‍ॅप चालू असेल तर आधी इंटरनेट बंद करा.",
        "greeting_call": "दीर्घ श्वास घ्या—खरे पोलीस, CBI, RBI किंवा बँक कधीही फोनवर 'डिजिटल अटक' करत नाहीत आणि पैशांची मागणी करत नाहीत.",
        "greeting_qr": "तुम्ही आधी विचारले हे खूप छान झाले! लक्षात ठेवा—पैसे किंवा रिफंड मिळवण्यासाठी कधीही UPI PIN टाकावा लागत नाही.",
        "greeting_task": "कृपया ताबडतोब पैसे पाठवणे थांबवा. Telegram/WhatsApp टास्क किंवा बनावट ट्रेडिंग अ‍ॅप्समध्ये आणखी पैसे भरल्यासही पैसे परत मिळत नाहीत.",
        "greeting_recovery_scam": "सावधान! पैसे परत मिळवून देतो म्हणून फी मागणाऱ्या एजंटवर विश्वास ठेवू नका. खरी मदत फक्त 1930 आणि cybercrime.gov.in वर मोफत मिळते.",
        "greeting_general": "मी ऐकत आहे—नेमके काय झाले ते सांगा? तुम्ही सध्या एखाद्या संशयास्पद कॉलवर आहात की पैसे आधीच कट झाले आहेत?",
        "followup_lost": [
            "पैसे कट होऊन अंदाजे किती वेळ झाला आहे, आणि तुमच्याकडे 12-अंकी UTR क्रमांक आहे का?",
            "तुम्ही OTP किंवा UPI PIN सांगितला होता का, किंवा AnyDesk अ‍ॅप इन्स्टॉल केले होते का?",
        ],
        "followup_active": [
            "कॉल करणारी व्यक्ती अजूनही लाईनवर आहे की तुम्ही फोन कट केला आहे?",
            "त्यांनी तुम्हाला AnyDesk/TeamViewer किंवा एखादी APK फाईल डाउनलोड करण्यास सांगितले का?",
        ],
        "followup_item": [
            "तुम्ही हे पेमेंट ओळखीच्या व्यक्तीला करत होता की कोणीतरी फोनवर दबाव आणला होता?",
            "1930 तक्रारीची यादी आणि या अलर्टचे कारण सोप्या भाषेत समजावून सांगू का?",
        ],
        "checklist_lost": [
            "त्वरित 1930 वर कॉल करा किंवा cybercrime.gov.in वर UTR, रक्कम आणि वेळेसह तक्रार नोंदवा.",
            "तुमच्या बँकेच्या 24x7 फ्रॉड हेल्पलाइनवर कॉल करून UPI/कार्ड तात्पुरते ब्लॉक करा.",
            "स्क्रीनशॉट्स आणि कॉल लॉग जपून ठेवा; रिकव्हरीसाठी कोणालाही पैसे देऊ नका.",
        ],
        "checklist_active": [
            "प्रथम तो अनोळखी कॉल लगेच कट करा—कोणतीही सरकारी संस्था फोनवर पैसे मागत नाही.",
            "AnyDesk/TeamViewer किंवा संशयास्पद APK काढून टाका आणि बँक PIN बदला.",
            "1930 किंवा sancharsaathi.gov.in (Chakshu) वर संशयास्पद क्रमांकाची तक्रार करा.",
        ],
    },
    "bn": {
        "greeting_lost": "একদম ভয় পাবেন না—আমি আপনার পাশে আছি। এখনই 1930-এ ফোন করলে এবং আপনার ব্যাংককে জানালে টাকাটা পরবর্তী অ্যাকাউন্টে যাওয়া আটকে দেওয়া সম্ভব হতে পারে।",
        "greeting_remote": "শান্ত থাকুন এবং ওই কলটি এখনই কেটে দিন। AnyDesk বা স্ক্রিন-শেয়ার অ্যাপ খোলা থাকলে প্রথমে মোবাইল ডেটা বা Wi-Fi বন্ধ করুন।",
        "greeting_call": "একটা গভীর শ্বাস নিন—আসল পুলিশ, CBI, RBI বা ব্যাংক কখনো ফোনে 'ডিজিটাল অ্যারেস্ট' করে না বা ভেরিফিকেশনের জন্য টাকা চায় না।",
        "greeting_qr": "আগে যাচাই করেছেন, খুব ভালো করেছেন! মনে রাখবেন—টাকা বা রিফান্ড পেতে কখনোই UPI PIN দিতে হয় না; PIN দিলে টাকা কেবল চলেই যায়।",
        "greeting_task": "দয়া করে এখনই আর কোনো টাকা পাঠানো বন্ধ করুন। Telegram/WhatsApp টাস্ক বা ভুয়া ট্রেডিং অ্যাপে আরও টাকা জমা দিলেও কখনো টাকা ফেরত পাওয়া যায় না।",
        "greeting_recovery_scam": "সতর্ক থাকুন! 'টাকা ফেরত এনে দেব' বলে কেউ ফি চাইলে বিশ্বাস করবেন না। আসল সহায়তা একমাত্র 1930 এবং cybercrime.gov.in-এ বিনামূল্যে পাওয়া যায়।",
        "greeting_general": "আমি শুনছি—নিজের ভাষায় বলুন ঠিক কী হয়েছে? আপনি কি এখন কোনো সন্দেহজনক কলে আছেন, নাকি টাকা ইতিমধ্যে কেটে গেছে?",
        "followup_lost": [
            "টাকা কাটার পর কতক্ষণ হয়েছে, আর আপনার কাছে কি ১২-অঙ্কের UTR নম্বরটি আছে?",
            "আপনি কি কোনো OTP, UPI PIN বলেছিলেন বা AnyDesk-এর মতো অ্যাপ ইনস্টল করেছিলেন?",
        ],
        "followup_active": [
            "যিনি ফোন করেছিলেন তিনি কি এখনো লাইনে আছেন, নাকি কল কেটে দিয়েছেন?",
            "তারা কি আপনাকে AnyDesk/TeamViewer বা কোনো APK ফাইল ইনস্টল করতে বলেছিল?",
        ],
        "followup_item": [
            "আপনি কি এই পেমেন্টটি পরিচিত কাউকে করছিলেন, নাকি কেউ ফোনে চাপ দিয়েছিল?",
            "আমি কি 1930 অভিযোগের চেকলিস্ট এবং সতর্কতার কারণ সহজভাবে বুঝিয়ে দেব?",
        ],
        "checklist_lost": [
            "এখনই 1930 হেল্পলাইনে কল করুন অথবা cybercrime.gov.in-এ UTR ও সময়সহ অভিযোগ জানান।",
            "আপনার ব্যাংকের ২৪x৭ ফ্রড নম্বরে কল করে UPI/কার্ড সাময়িকভাবে ব্লক করুন এবং অভিযোগ নম্বর লিখে রাখুন।",
            "স্ক্রিনশট ও কল লগ রেখে দিন; টাকা উদ্ধারের নামে কাউকে আগাম টাকা দেবেন না।",
        ],
        "checklist_active": [
            "সবার আগে অচেনা কলটি কেটে দিন—কোনো সরকারি সংস্থা ফোনে টাকা চায় না।",
            "AnyDesk/TeamViewer বা সন্দেহজনক APK সরিয়ে পরিষ্কার ফোন থেকে PIN বদলে ফেলুন।",
            "1930 বা sancharsaathi.gov.in (Chakshu)-তে সন্দেহজনক নম্বরটি রিপোর্ট করুন।",
        ],
    },
}


def get_language_meta(code: str) -> Dict[str, str]:
    """Return canonical Indian language display metadata and BCP-47 speech locale."""
    return LANGUAGE_META_BY_CODE.get(code, LANGUAGE_META_BY_CODE["en"])


def detect_indian_language(text: str, preferred_language: str = "auto") -> str:
    """Detect one of the 8 supported Indian languages from text or explicit preference.

    Args:
        text: User query or transcribed voice message.
        preferred_language: Explicit UI language code or ``auto``.

    Returns:
        Normalized ISO-like language code (``en``, ``hi``, ``ta``, ``te``, ``kn``, ``ml``, ``mr``, ``bn``).
    """
    if preferred_language and preferred_language != "auto" and preferred_language in LANGUAGE_META_BY_CODE:
        return preferred_language

    raw = text or ""
    for lang_code, start_cp, end_cp in SCRIPT_RANGES:
        if any(start_cp <= ord(ch) <= end_cp for ch in raw):
            return lang_code

    if any(0x0900 <= ord(ch) <= 0x097F for ch in raw):
        if any(cue in raw for cue in MARATHI_DEVANAGARI_CUES):
            return "mr"
        return "hi"

    lower = raw.lower()
    if any(cue in lower for cue in TANGLISH_CUES):
        return "ta"
    if any(cue in lower for cue in HINGLISH_CUES):
        return "hi"
    return "en"


def extract_known_answers(
    message: str,
    history: List[Dict[str, str]],
) -> Dict[str, bool]:
    """Infer key facts already confirmed across conversation turns so questions stay non-repetitive."""
    combined = " ".join([message] + [item.get("content", "") for item in history]).lower()
    return {
        "has_utr": bool(re.search(r"\b\d{10,16}\b|utr|rrn|reference", combined)),
        "money_left": bool(
            re.search(r"lost|debited|deducted|sent already|transferred|went out|kat gay|கழிக்க|പോയി|कट गए|गया|کٹ", combined)
        ),
        "remote_app": bool(
            re.search(r"anydesk|teamviewer|quicksupport|rustdesk|screen\s*shar|remote app|\.apk|apk", combined)
        ),
        "call_hung_up": bool(
            re.search(r"hung up|cut the call|disconnected|ended the call|कॉल काट", combined)
        ),
        "otp_shared": bool(re.search(r"otp|upi pin|mpin|cvv|pin shared|told them pin", combined)),
    }


def classify_situation_stage(
    message: str,
    history: List[Dict[str, str]],
    context_type: Optional[str] = None,
    context_data: Optional[Dict[str, Any]] = None,
) -> str:
    """Classify the user's situation stage for empathetic triage, recovery, or item inspection."""
    text = f"{message} {' '.join(h.get('content', '') for h in history[-4:])}".lower()

    if any(kw in text for kw in ("recovery agent", "hacker", "pay fee to recover", "lawyer charging", "upfront fee")):
        return "SECONDARY_RECOVERY_SCAM"
    if any(
        kw in text
        for kw in (
            "already lost",
            "money left",
            "debited",
            "scammed me",
            "got scammed",
            "cut ho gaye",
            "kat gaye",
            "get my money back",
            "recover",
            "பணம் போய்",
            "డబ్బు పోయి",
        )
    ):
        return "MONEY_ALREADY_LOST"
    if any(kw in text for kw in ("anydesk", "teamviewer", "quicksupport", "screen share", "screenshare", ".apk", "apk file")):
        return "REMOTE_APP_COMPROMISE"
    if any(kw in text for kw in ("qr", "collect request", "olx", "refund link", "receive money pin")):
        return "UPI_QR_COLLECT_TRAP"
    if any(kw in text for kw in ("telegram", "prepaid task", "review task", "trading app", "ipo scam")):
        return "INVESTMENT_OR_TASK_SCAM"
    if any(kw in text for kw in ("cbi", "police", "digital arrest", "customs", "rbi officer", "trai", "active call", "calling me")):
        return "ACTIVE_CALL_THREAT"
    if context_type and context_data:
        return "ITEM_EXPLANATION"
    return "GENERAL_SAFETY_CHECK"


def summarize_item_context(
    context_type: Optional[str],
    context_data: Optional[Dict[str, Any]],
) -> str:
    """Format clicked UI metrics/transaction facts into a concise human-readable summary."""
    if not context_data:
        return ""

    parts: List[str] = []
    if context_data.get("transaction_id"):
        parts.append(f"Transaction {context_data['transaction_id']}")
    if context_data.get("amount") is not None:
        parts.append(f"INR {context_data['amount']}")
    if context_data.get("risk_index") is not None:
        parts.append(f"Risk Index {context_data['risk_index']}/100 ({context_data.get('risk_level', 'UNKNOWN')})")
    if context_data.get("recommendation"):
        parts.append(f"Action: {context_data['recommendation']}")
    if context_data.get("call_state"):
        parts.append(f"Call: {context_data['call_state']}")
    if context_data.get("screen_share_or_remote_access"):
        parts.append(f"Remote/Screen-Share: {context_data['screen_share_or_remote_access']}")
    if "is_new_beneficiary" in context_data:
        payee_kind = "New Payee" if context_data["is_new_beneficiary"] else "Established Known Payee"
        parts.append(f"Payee: {payee_kind}")
    if context_data.get("reason_codes"):
        parts.append(f"Reasons: {', '.join(context_data['reason_codes'][:3])}")
    if context_data.get("feature"):
        parts.append(
            f"Driver {context_data['feature']} (value={context_data.get('value')}, impact={context_data.get('impact')})"
        )
    if context_data.get("signal_coverage") is not None:
        parts.append(f"Signal Coverage: {round(float(context_data['signal_coverage']) * 100)}%")

    prefix = f"[{context_type}] " if context_type else ""
    return prefix + " | ".join(parts)


def build_guardian_system_prompt(
    message: str,
    target_lang: str,
    situation_stage: str,
    history: List[Dict[str, str]],
    context_type: Optional[str],
    context_data: Optional[Dict[str, Any]],
    retrieved_playbooks: List[Dict[str, Any]],
    text_coercion_score: float,
) -> str:
    """Build a warm, human, investigative Gemma 4 prompt grounded in WINCH facts & India SOPs."""
    lang_meta = get_language_meta(target_lang)
    item_summary = summarize_item_context(context_type, context_data)
    history_slice = history[-6:]

    return f"""
You are WINCH Guardian, a warm, calm, senior Indian banking fraud specialist powered by Google Gemma 4.
Speak like an empathetic, trustworthy human helper sitting beside the customer—NEVER robotic, NEVER blaming the victim.

LANGUAGE REQUIREMENT:
- Respond naturally in {lang_meta['english_label']} ({lang_meta['native_label']}).
- Write `reply`, `spoken_summary`, `follow_up_questions`, and `action_checklist` in that language.
- If explaining technical banking concepts (UPI PIN, UTR, lien freeze, 1930, cybercrime.gov.in), keep them simple and everyday.

CONVERSATION & INTERROGATION BEHAVIOR:
1. Acknowledge emotions calmly first.
2. If inspecting an item (`ITEM_EXPLANATION` or context provided), clearly explain in plain words WHY it was paused/allowed, WHICH exact signals & metrics drove the score, and what they should check next.
3. Ask 2 short, practical, non-repetitive diagnostic follow-up questions to pinpoint their situation (e.g., whether money already left, UTR number, active call status, AnyDesk/APK installed, or whether OTP/PIN was shared). Do not re-ask anything already answered in HISTORY.
4. For `MONEY_ALREADY_LOST`, immediately prioritize India's Golden-Hour recovery playbook: Dial 1930, file on cybercrime.gov.in with UTR + timestamp + recipient VPA, call issuing bank fraud desk for channel/lien hold, warn about RBI 3-day reporting protection, and warn against paid "recovery agents".
5. Be honest: say you are guiding them through verified steps; do NOT claim you automatically froze their real bank account or submitted a live 1930 police ticket in this PoC.

OUTPUT STRICT VALID JSON MATCHING THIS SCHEMA:
{{
  "reply": "2-4 warm, human sentences directly answering the user and explaining any inspected item clearly.",
  "spoken_summary": "1-2 concise natural sentences suited for text-to-speech playback.",
  "follow_up_questions": ["Targeted human question 1", "Targeted human question 2"],
  "action_checklist": ["Concrete step 1", "Concrete step 2", "Concrete step 3"],
  "scam_risk_assessment": "LOW_ROUTINE | VERIFY_CAREFULLY | HIGH_COERCION_RISK | POST_LOSS_URGENT"
}}

CONTEXT:
- Situation stage: {situation_stage}
- Advisory NLP coercion signal: {text_coercion_score}/100
- Inspected item context: {item_summary or 'None'}
- Raw context JSON: {json.dumps(context_data or {}, ensure_ascii=False)}
- Recent conversation history: {json.dumps(history_slice, ensure_ascii=False)}
- Retrieved India fraud & recovery SOPs: {json.dumps(retrieved_playbooks, ensure_ascii=False)}
- Current customer message: {json.dumps(message, ensure_ascii=False)}
"""


def _build_item_explanation_sentence(
    target_lang: str,
    context_data: Dict[str, Any],
) -> str:
    """Create a plain-language visual-card explanation when offline or complementing Gemma 4."""
    txn_id = context_data.get("transaction_id", "selected record")
    amount = context_data.get("amount")
    score = context_data.get("risk_index")
    level = context_data.get("risk_level")
    rec = context_data.get("recommendation")
    reasons = context_data.get("reason_codes") or []
    call_state = context_data.get("call_state")
    feature = context_data.get("feature")

    if feature:
        impact = context_data.get("impact", 0)
        direction = "increased risk" if float(impact) >= 0 else "lowered risk"
        return (
            f"The SHAP signal '{feature}' (value: {context_data.get('value')}) {direction} by {impact} on this check, "
            "helping the issuing bank separate rushed stranger transfers from normal family payments."
        )

    amt_text = f"INR {amount}" if amount is not None else "this payment"
    reason_text = ", ".join(reasons[:3]) if reasons else "baseline contextual telemetry"

    if target_lang == "hi":
        if rec == "ALLOW":
            return f"{txn_id} ({amt_text}) को सुरक्षित (ALLOW, स्कोर {score}/100) माना गया क्योंकि प्राप्तकर्ता पहले से परिचित है और डेटा ({reason_text}) सामान्य सीमा में है।"
        return f"{txn_id} ({amt_text}) को सुरक्षा जांच के लिए {rec} ({level}, स्कोर {score}/100) पर रखा गया। मुख्य कारण: {reason_text} (कॉल स्थिति: {call_state or 'जांच के अधीन'})।"

    if target_lang == "ta":
        if rec == "ALLOW":
            return f"{txn_id} ({amt_text}) பாதுகாப்பானது (ALLOW, மதிப்பெண் {score}/100) என அனுமதிக்கப்பட்டது; பெறுநர் ஏற்கனவே அறிமுகமானவர் மற்றும் அளவீடுகள் ({reason_text}) இயல்பாக உள்ளன."
        return f"{txn_id} ({amt_text}) உங்கள் பாதுகாப்பிற்காக {rec} ({level}, மதிப்பெண் {score}/100) நிலையில் வைக்கப்பட்டுள்ளது. முக்கிய காரணங்கள்: {reason_text}."

    if rec == "ALLOW":
        return (
            f"{txn_id} ({amt_text}) scored {score}/100 ({level} -> {rec}) because contextual signals "
            f"({reason_text}) matched safe everyday behavior—even if a routine phone call was active."
        )
    if score is not None:
        return (
            f"{txn_id} ({amt_text}) was flagged {level} ({score}/100 -> {rec}) based on {reason_text} "
            f"(call={call_state or 'observed'}). WINCH pauses high-risk transfers before money leaves so you can verify safely."
        )
    return (
        f"Here is a plain breakdown of {txn_id}: signals monitored here stay privacy-safe (zero call audio, zero SMS reading) "
        "and combine phone call/screen-share context with bank payee age before authorization."
    )


def build_offline_guardian_response(
    message: str,
    target_lang: str,
    situation_stage: str,
    history: List[Dict[str, str]],
    context_type: Optional[str],
    context_data: Optional[Dict[str, Any]],
    cited_playbooks: List[Dict[str, str]],
    guardrail_triggered: bool,
    text_coercion_score: float,
) -> Dict[str, Any]:
    """Generate a high-empathy, multi-turn 8-language response when remote GenAI credentials are absent."""
    lang_meta = get_language_meta(target_lang)
    pack = LOCALIZED_COPY.get(target_lang, LOCALIZED_COPY["en"])
    known = extract_known_answers(message, history)

    if situation_stage == "MONEY_ALREADY_LOST":
        base_reply = pack["greeting_lost"]
        checklist = list(pack["checklist_lost"])
        follow_ups = list(pack["followup_lost"])
        risk_tag = "POST_LOSS_URGENT"
    elif situation_stage == "REMOTE_APP_COMPROMISE":
        base_reply = pack["greeting_remote"]
        checklist = list(pack["checklist_active"])
        follow_ups = list(pack["followup_active"])
        risk_tag = "HIGH_COERCION_RISK"
    elif situation_stage == "UPI_QR_COLLECT_TRAP":
        base_reply = pack["greeting_qr"]
        checklist = list(pack["checklist_active"])
        follow_ups = list(pack["followup_active"])
        risk_tag = "HIGH_COERCION_RISK"
    elif situation_stage == "INVESTMENT_OR_TASK_SCAM":
        base_reply = pack["greeting_task"]
        checklist = list(pack["checklist_lost"])
        follow_ups = list(pack["followup_lost"])
        risk_tag = "POST_LOSS_URGENT"
    elif situation_stage == "SECONDARY_RECOVERY_SCAM":
        base_reply = pack["greeting_recovery_scam"]
        checklist = list(pack["checklist_lost"])
        follow_ups = list(pack["followup_lost"])
        risk_tag = "HIGH_COERCION_RISK"
    elif situation_stage == "ACTIVE_CALL_THREAT":
        base_reply = pack["greeting_call"]
        checklist = list(pack["checklist_active"])
        follow_ups = list(pack["followup_active"])
        risk_tag = "HIGH_COERCION_RISK"
    elif context_data:
        base_reply = _build_item_explanation_sentence(target_lang, context_data)
        checklist = list(pack["checklist_active"])
        follow_ups = list(pack["followup_item"])
        risk_tag = (
            "VERIFIED_LOW_RISK"
            if context_data.get("recommendation") == "ALLOW"
            else "VERIFY_CAREFULLY"
        )
    else:
        base_reply = pack["greeting_general"]
        checklist = list(pack["checklist_active"])
        follow_ups = list(pack["followup_active"])
        risk_tag = "VERIFY_CAREFULLY"

    if context_data and situation_stage != "ITEM_EXPLANATION":
        base_reply = f"{base_reply} {_build_item_explanation_sentence(target_lang, context_data)}"

    # Make follow-ups responsive across turns instead of repeating already answered questions
    if known["has_utr"] and situation_stage == "MONEY_ALREADY_LOST" and len(follow_ups) > 0:
        follow_ups[0] = (
            "Great that you have the reference number—have you already called 1930 and your issuing bank's fraud line, or should we verify the exact reporting order?"
            if target_lang == "en"
            else follow_ups[-1]
        )
    if known["call_hung_up"] and situation_stage in {"ACTIVE_CALL_THREAT", "REMOTE_APP_COMPROMISE"}:
        follow_ups[0] = (
            "Good that you hung up safely. Did any OTP get shared or did you notice AnyDesk/TeamViewer installed on your phone?"
            if target_lang == "en"
            else follow_ups[-1]
        )

    if guardrail_triggered:
        base_reply = (
            "I noticed an unsafe instruction attempt, so I focused strictly on safe, verified banking & 1930 guidance. "
            + base_reply
        )

    spoken_summary = base_reply.split("।")[0].split(".")[0].strip()
    if len(spoken_summary) > 190:
        spoken_summary = spoken_summary[:187].rstrip() + "..."
    elif spoken_summary:
        spoken_summary = spoken_summary + "."

    return {
        "reply": base_reply,
        "spoken_summary": spoken_summary or base_reply,
        "detected_language": target_lang,
        "language_label": f"{lang_meta['native_label']} • {lang_meta['english_label']}",
        "speech_locale": lang_meta["speech_locale"],
        "follow_up_questions": follow_ups[:2],
        "action_checklist": checklist[:3],
        "emergency_contacts": EMERGENCY_CONTACTS,
        "situation_stage": situation_stage,
        "scam_risk_assessment": risk_tag,
        "text_coercion_score": text_coercion_score,
        "cited_playbooks": cited_playbooks,
        "model_used": "gemma4-pan-india-offline-guardian",
        "guardrail_triggered": guardrail_triggered,
        "is_simulated_guidance": True,
    }
