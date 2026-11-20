'use strict';
const Language=(()=>{
  const entries=[
['Call speech protection','அழைப்புப் பேச்சுப் பாதுகாப்பு','कॉल पर बातचीत की सुरक्षा'],
['Expired','காலாவதியானது','समय समाप्त'],
['Cooling-off ends','காத்திருப்புக் காலம் முடியும் நேரம்','प्रतीक्षा अवधि समाप्त होगी'],
['Challenge this decision','இந்த முடிவை மறுபரிசீலிக்கக் கோரவும்','इस निर्णय की समीक्षा माँगें'],
['Review requested','மறுபரிசீலனை கோரப்பட்டது','समीक्षा का अनुरोध किया गया'],
['Recording visible','செயலித் திரை பதிவாகிறது','ऐप की स्क्रीन रिकॉर्ड हो रही है'],
['Recording not visible','செயலித் திரை பதிவாகவில்லை','ऐप की स्क्रीन रिकॉर्ड नहीं हो रही है'],
['Rules alone','விதிகளின் அடிப்படையில் மட்டும்','केवल नियमों के आधार पर'],
['Policy version','கொள்கைப் பதிப்பு','नीति संस्करण'],
['Recent transfer attempts','சமீபத்திய பணப் பரிமாற்ற முயற்சிகள்','हाल के भुगतान प्रयास'],
['Active call at payment entry','பணம் செலுத்தத் தொடங்கியபோது அழைப்பு','भुगतान शुरू करते समय कॉल'],
['Personal banking','தனிநபர் வங்கி','व्यक्तिगत बैंकिंग'],
['Hello, Ananya','வணக்கம், அனன்யா','नमस्ते, अनन्या'],
['Available balance','கிடைக்கும் இருப்பு','उपलब्ध शेष राशि'],
['Savings','சேமிப்பு','बचत'],['Hide balance','இருப்பை மறை','शेष राशि छिपाएँ'],['Show balance','இருப்பைக் காட்டு','शेष राशि दिखाएँ'],
['Send money','பணம் அனுப்பு','पैसे भेजें'],['Quick pay','விரைவாக அனுப்பு','तुरंत भुगतान'],['Recent activity','சமீபத்திய பரிவர்த்தனைகள்','हाल के लेनदेन'],
['View all','அனைத்தையும் காண்க','सभी देखें'],['No demo payments yet.','இதுவரை மாதிரிப் பரிவர்த்தனைகள் இல்லை.','अभी तक कोई डेमो भुगतान नहीं हुआ।'],
['Demo savings account · Simulated money','மாதிரி சேமிப்புக் கணக்கு · மாதிரிப் பணம்','डेमो बचत खाता · काल्पनिक राशि'],
['Home','முகப்பு','होम'],['Pay','செலுத்து','भुगतान'],['Activity','பரிவர்த்தனைகள்','लेनदेन'],['‹ Back','‹ பின்செல்','‹ वापस'],
['Account activity','கணக்குப் பரிவர்த்தனைகள்','खाते के लेनदेन'],['UPI transfer','UPI பணப் பரிமாற்றம்','UPI ट्रांसफ़र'],
['Pay someone','பணம் பெறுபவரைத் தேர்ந்தெடு','प्राप्तकर्ता चुनें'],['Find a saved recipient','சேமித்த பெறுநரைத் தேடு','सहेजा हुआ प्राप्तकर्ता खोजें'],
['Search name or UPI ID','பெயர் அல்லது UPI ஐடியைத் தேடு','नाम या UPI आईडी खोजें'],
['Pay a new UPI ID','புதிய UPI ஐடிக்கு அனுப்பு','नई UPI आईडी पर भेजें'],['Recipient UPI ID','பெறுநரின் UPI ஐடி','प्राप्तकर्ता की UPI आईडी'],
['Use this recipient','இவரைத் தேர்ந்தெடு','यह प्राप्तकर्ता चुनें'],['No matching saved recipients.','பொருந்தும் பெறுநர் இல்லை.','कोई प्राप्तकर्ता नहीं मिला।'],
['Enter amount','தொகையை உள்ளிடு','राशि दर्ज करें'],['Amount in rupees','தொகை (ரூபாயில்)','राशि (रुपये में)'],
['Note (optional)','குறிப்பு (விருப்பம்)','टिप्पणी (वैकल्पिक)'],['Add a payment note','குறிப்பைச் சேர்','भुगतान के लिए टिप्पणी लिखें'],
['Review payment','பரிவர்த்தனையைச் சரிபார்','भुगतान की जाँच करें'],['Demo authorisation','மாதிரி ஒப்புதல்','डेमो स्वीकृति'],
['Recipient','பெறுநர்','प्राप्तकर्ता'],['You pay','நீங்கள் செலுத்துவது','भुगतान राशि'],['From','செலுத்தும் கணக்கு','खाते से'],
['Note','குறிப்பு','टिप्पणी'],['Simulated payment · No PIN required','மாதிரிப் பரிவர்த்தனை · PIN தேவையில்லை','डेमो भुगतान · पिन आवश्यक नहीं'],
['Checking payment…','பரிவர்த்தனை சரிபார்க்கப்படுகிறது…','भुगतान की जाँच हो रही है…'],
['Held','நிறுத்தி வைக்கப்பட்டது','भुगतान रोका गया'],['Paid','செலுத்தப்பட்டது','भुगतान हुआ'],['Cancelled','ரத்து செய்யப்பட்டது','रद्द हुआ'],
['Needs confirmation','உறுதிப்படுத்தவும்','पुष्टि आवश्यक'],['Payment cancelled','பரிவர்த்தனை ரத்து செய்யப்பட்டது','भुगतान रद्द हुआ'],
['Aster Bank paused this payment.','ஆஸ்டர் வங்கி இந்தப் பரிவர்த்தனையை நிறுத்தி வைத்துள்ளது.','एस्टर बैंक ने यह भुगतान रोक दिया है।'],
['Please check this payment.','இந்தப் பரிவர்த்தனையைச் சரிபார்க்கவும்.','कृपया इस भुगतान की जाँच करें।'],
['A call is active','அழைப்பு நடக்கிறது','कॉल चालू है'],['New recipient','புதிய பெறுநர்','नया प्राप्तकर्ता'],
['At least 5× usual payment','வழக்கமான தொகையைவிட 5 மடங்கு அல்லது அதிகம்','सामान्य भुगतान से कम से कम 5 गुना'],
['Is anyone asking you to move money for safekeeping? Contact your bank independently before continuing.','உங்கள் பணத்தைப் பாதுகாக்க வேறு கணக்குக்கு அனுப்புமாறு யாராவது சொல்கிறார்களா? தொடரும் முன் வங்கியின் அதிகாரப்பூர்வ எண்ணில் தொடர்புகொள்ளுங்கள்.','क्या किसी ने पैसे सुरक्षित रखने के लिए दूसरे खाते में भेजने को कहा है? आगे बढ़ने से पहले बैंक के आधिकारिक नंबर पर संपर्क करें।'],
['Cancel payment','பரிவர்த்தனையை ரத்து செய்','भुगतान रद्द करें'],['I verified the recipient · Send','பெறுநரைச் சரிபார்த்தேன் · அனுப்பு','मैंने प्राप्तकर्ता की जाँच की · भेजें'],
['Get help from your bank','வங்கியின் உதவியைப் பெறுங்கள்','बैंक से सहायता लें'],['Report a problem','சிக்கலைத் தெரிவி','समस्या बताएँ'],['Return home','முகப்புக்குச் செல்','होम पर जाएँ'],
['Amount','தொகை','राशि'],['Account','கணக்கு','खाता'],['Date','தேதி','तारीख'],['Reference','பரிவர்த்தனை எண்','संदर्भ संख्या'],
['Get help','உதவி பெறு','सहायता लें'],['Aster Bank support','ஆஸ்டர் வங்கி உதவி','एस्टर बैंक सहायता'],['What happened?','என்ன நடந்தது?','क्या हुआ?'],
['Someone asked me to transfer money','பணம் அனுப்பும்படி ஒருவர் கூறினார்','किसी ने मुझसे पैसे भेजने को कहा'],
['I shared a PIN or account details','PIN அல்லது கணக்கு விவரங்களைப் பகிர்ந்தேன்','मैंने पिन या खाते का विवरण साझा किया'],
['I do not recognise this payment','இந்தப் பரிவர்த்தனை எனக்குத் தெரியவில்லை','मैं इस भुगतान को नहीं पहचानता/पहचानती'],
['Record incident','சம்பவத்தைப் பதிவு செய்','घटना दर्ज करें'],['Incident recorded','சம்பவம் பதிவானது','घटना दर्ज हुई'],
['Demo case only. No report is sent to a bank.','இது மாதிரிப் பதிவு. வங்கிக்கு அனுப்பப்படாது.','यह डेमो रिकॉर्ड है। बैंक को रिपोर्ट नहीं भेजी जाती।'],
['Open your bank’s official app or use the number on your card to secure the affected account.','உங்கள் வங்கியின் அதிகாரப்பூர்வ செயலியைத் திறக்கவும் அல்லது அட்டையில் உள்ள எண்ணை அழைத்து கணக்கைப் பாதுகாக்கவும்.','प्रभावित खाते को सुरक्षित करने के लिए बैंक का आधिकारिक ऐप खोलें या कार्ड पर दिए नंबर पर कॉल करें।'],
['Open the bank’s official dispute channel and give them this payment reference.','வங்கியின் அதிகாரப்பூர்வ புகார் சேவையில் இந்தப் பரிவர்த்தனை எண்ணைத் தெரிவிக்கவும்.','बैंक के आधिकारिक शिकायत माध्यम पर यह भुगतान संदर्भ दें।'],
['End the call. Contact your bank using the number on your card and give them this reference.','அழைப்பை முடிக்கவும். உங்கள் அட்டையில் உள்ள வங்கி எண்ணை அழைத்து இந்தப் பரிவர்த்தனை எண்ணைத் தெரிவிக்கவும்.','कॉल समाप्त करें। कार्ड पर दिए बैंक नंबर पर कॉल करके यह संदर्भ संख्या बताएँ।'],
['Device settings','சாதன அமைப்புகள்','डिवाइस सेटिंग्स'],['Cellular call','செல்லுலார் அழைப்பு','सेलुलर कॉल'],['Active','அழைப்பு நடக்கிறது','कॉल चालू है'],['Idle','அழைப்பு இல்லை','कोई कॉल नहीं'],['Ringing','அழைப்பு வருகிறது','घंटी बज रही है'],['Unknown','தெரியவில்லை','अज्ञात'],
['Read phone state','அழைப்பு நிலைக்கு அனுமதி கொடு','कॉल स्थिति की अनुमति दें'],['Android handset required','ஆண்ட்ராய்டு கைபேசி தேவை','Android फ़ोन आवश्यक है'],
['Incoming caller check','உள்வரும் அழைப்பாளர் சரிபார்ப்பு','इनकमिंग कॉलर जाँच'],['Enable caller ID screening','அழைப்பாளர் அடையாளச் சரிபார்ப்பை இயக்கு','कॉलर आईडी जाँच चालू करें'],
['Android may ask you to choose this app as your caller ID service.','அழைப்பாளர் அடையாளச் சேவையாக இந்தச் செயலியைத் தேர்ந்தெடுக்க ஆண்ட்ராய்டு கேட்கலாம்.','Android आपसे इस ऐप को कॉलर आईडी सेवा के रूप में चुनने को कह सकता है।'],
['No incoming call screened yet.','உள்வரும் அழைப்பு இன்னும் சரிபார்க்கப்படவில்லை.','अभी किसी इनकमिंग कॉल की जाँच नहीं हुई है।'],
['Network verification','நெட்வொர்க் அடையாளச் சரிபார்ப்பு','नेटवर्क सत्यापन'],['Passed','வெற்றி','सफल'],['Failed','தோல்வி','विफल'],['Unavailable','கிடைக்கவில்லை','अनुपलब्ध'],
['Caller report','அழைப்பாளர் புகார்','कॉलर रिपोर्ट'],['Previously reported on this phone','இந்தக் கைபேசியில் முன்பே புகார் அளிக்கப்பட்டது','इस फ़ोन पर पहले रिपोर्ट हुआ'],['No local report','இந்தச் சாதனத்தில் புகார் இல்லை','इस फ़ोन पर कोई रिपोर्ट नहीं'],
['Report last caller','கடைசி அழைப்பாளர் மீது புகார் செய்','पिछले कॉलर को रिपोर्ट करें'],['Remove local report','உள்ளூர் புகாரை நீக்கு','इस फ़ोन की रिपोर्ट हटाएँ'],
['Carrier verification checks caller ID. It does not establish caller intent.','நெட்வொர்க் சரிபார்ப்பு அழைப்பாளர் அடையாளத்தை மட்டுமே சோதிக்கிறது. அழைப்பின் நோக்கத்தை அது தீர்மானிக்காது.','नेटवर्क सत्यापन कॉलर आईडी की जाँच करता है। इससे कॉलर की मंशा पता नहीं चलती।'],
['Bank test payments','மாதிரி வங்கிப் பரிவர்த்தனைகள்','बैंक परीक्षण भुगतान'],['Saved recipient','சேமித்த பெறுநர்','सहेजा हुआ प्राप्तकर्ता'],
['Laptop console','மடிக்கணினி பணியகம்','लैपटॉप कंसोल'],['USB pairing code','USB இணைப்புக் குறியீடு','USB पेयरिंग कोड'],['Pair and sync','இணைத்து ஒத்திசை','जोड़ें और सिंक करें'],
['Open analyst console','ஆய்வாளர் பணியகத்தைத் திற','विश्लेषक कंसोल खोलें'],['Reset demo account','மாதிரிக் கணக்கை மீட்டமை','डेमो खाता रीसेट करें'],
['Open demo settings','அமைப்புகளைத் திற','सेटिंग्स खोलें'],['Main navigation','முதன்மை வழிசெலுத்தல்','मुख्य नेविगेशन'],
['Enter a UPI ID such as name@bank.','name@bank போன்ற UPI ஐடியை உள்ளிடவும்.','name@bank जैसी UPI आईडी दर्ज करें।'],
['Enter a positive amount within your balance, with up to two decimal places.','இருப்புக்குள் பூஜ்ஜியத்தை விட அதிகமான தொகையை அதிகபட்சம் இரண்டு தசம இடங்களுடன் உள்ளிடவும்.','उपलब्ध शेष राशि के भीतर शून्य से अधिक राशि दर्ज करें, अधिकतम दो दशमलव स्थान तक।'],
['Payment unavailable.','பரிவர்த்தனை கிடைக்கவில்லை.','भुगतान उपलब्ध नहीं है।'],
['Enter the eight-digit code shown on the laptop.','மடிக்கணினியில் உள்ள எட்டு இலக்கக் குறியீட்டை உள்ளிடவும்.','लैपटॉप पर दिखाया आठ अंकों का कोड दर्ज करें।'],
['Clear demo payments on this device and restore ₹48,500?','இந்தச் சாதனத்தில் மாதிரிப் பரிவர்த்தனைகளை அழித்து ₹48,500 இருப்பை மீட்டமைக்கவா?','इस फ़ोन के डेमो भुगतान हटाकर ₹48,500 वापस रखें?'],
['Received','அழைப்பு நேரம்','कॉल का समय'],['Refresh call details','அழைப்பு விவரங்களைப் புதுப்பி','कॉल विवरण रीफ़्रेश करें']
  ];
  entries.push(
    ['Incoming cellular call detected','உள்வரும் செல்லுலார் அழைப்பு கண்டறியப்பட்டது','इनकमिंग सेलुलर कॉल दर्ज हुई'],
    ['Last incoming event','கடைசி உள்வரும் அழைப்பு','पिछली इनकमिंग कॉल'],['Waiting for an incoming cellular call.','உள்வரும் செல்லுலார் அழைப்புக்காகக் காத்திருக்கிறது.','इनकमिंग सेलुलर कॉल की प्रतीक्षा है।'],
    ['Include saved callers','சேமித்த தொடர்புகளின் அழைப்புகளையும் சேர்','सहेजे गए कॉलर शामिल करें'],
    ['Last caller ID delivered by Android','ஆண்ட்ராய்டு வழங்கிய கடைசி அழைப்பாளர் அடையாளம்','Android से मिली आखिरी कॉलर आईडी'],
    ['Android detected the ring but has not supplied caller ID.','அழைப்பு வந்தது. ஆண்ட்ராய்டு அழைப்பாளர் அடையாளத்தை வழங்கவில்லை.','घंटी दर्ज हुई। Android ने कॉलर आईडी उपलब्ध नहीं कराई है।'],
    ['For calls from saved contacts, Android requires contacts permission to deliver caller ID. Aster does not read your address book.','சேமித்த தொடர்புகளின் அழைப்பாளர் அடையாளத்தை வழங்க ஆண்ட்ராய்டுக்கு தொடர்புகளுக்கான அனுமதி தேவை. ஆஸ்டர் உங்கள் தொடர்புப் பட்டியலைப் படிக்காது.','सहेजे गए नंबरों की कॉलर आईडी के लिए Android को संपर्क अनुमति चाहिए। एस्टर आपकी संपर्क सूची नहीं पढ़ता।'],
    ['Add ₹50,000 demo funds','₹50,000 மாதிரிப் பணத்தைச் சேர்','₹50,000 डेमो राशि जोड़ें'],
    ['Demo funds added','மாதிரிப் பணம் சேர்க்கப்பட்டது','डेमो राशि जोड़ी गई'],['Credited','வரவு வைக்கப்பட்டது','जमा हुआ'],['Demo account top-up','மாதிரிக் கணக்கு வரவு','डेमो खाते में जमा'],
    ['Payment decisions','பரிவர்த்தனை முடிவுகள்','भुगतान निर्णय'],['Decision details','முடிவு விவரங்கள்','निर्णय विवरण'],
    ['Fraud operations','மோசடி ஆய்வு','धोखाधड़ी जाँच'],['Transfer','பரிமாற்றம்','ट्रांसफ़र'],
    ['Rule score','விதி மதிப்பெண்','नियम स्कोर'],['Bank policy','வங்கிக் கொள்கை','बैंक की नीति'],['Current status','தற்போதைய நிலை','वर्तमान स्थिति'],
    ['Analyst outcome','ஆய்வாளர் முடிவு','विश्लेषक का निष्कर्ष'],['Unreviewed','ஆய்வு செய்யப்படவில்லை','समीक्षा बाकी है'],
    ['Signal evidence','முடிவிற்கான ஆதாரம்','संकेतों के प्रमाण'],['Audit trail','நிகழ்வுப் பதிவு','घटनाक्रम'],
    ['Mark suspected scam','சந்தேக மோசடி எனக் குறி','संदिग्ध धोखाधड़ी दर्ज करें'],['Mark legitimate','முறையானது எனக் குறி','वैध चिह्नित करें'],
    ['Export incident summary','சம்பவச் சுருக்கத்தை ஏற்றுமதி செய்','घटना का सारांश निर्यात करें'],
    ['Model assessment','மாதிரி மதிப்பீடு','मॉडल आकलन'],['Rule-based assessment','விதி அடிப்படையிலான மதிப்பீடு','नियम-आधारित आकलन'],
    ['This device’s demo ledger','இந்தச் சாதனத்தின் மாதிரிப் பரிவர்த்தனைப் பதிவு','इस डिवाइस के डेमो लेनदेन'],
    ['Decision summary','முடிவின் சுருக்கம்','निर्णय सारांश'],['Generate summary','சுருக்கத்தை உருவாக்கு','सारांश बनाएँ'],
    ['Allow','அனுமதி','अनुमति'],['Warn','எச்சரிக்கை','चेतावनी'],['Hold','நிறுத்தி வை','रोकें'],
    ['Suspected scam','சந்தேக மோசடி','संदिग्ध धोखाधड़ी'],['Legitimate','முறையான பரிவர்த்தனை','वैध भुगतान'],
    ['Beneficiary','பயனாளி','लाभार्थी'],['Payment size','பரிவர்த்தனைத் தொகை','भुगतान का आकार'],['Within demo range','மாதிரிக் கணக்கின் வழக்கமான வரம்பில்','डेमो खाते की सामान्य सीमा में'],
    ['Payment reviewed','பரிவர்த்தனை சரிபார்க்கப்பட்டது','भुगतान की समीक्षा हुई'],['Customer cancelled','வாடிக்கையாளர் ரத்து செய்தார்','ग्राहक ने रद्द किया'],
    ['Customer confirmed the recipient','பெறுநரை வாடிக்கையாளர் உறுதிசெய்தார்','ग्राहक ने प्राप्तकर्ता की पुष्टि की'],
    ['Enter the pairing code from the laptop relay.','மடிக்கணினியில் உள்ள இணைப்புக் குறியீட்டை உள்ளிடவும்.','लैपटॉप रिले पर दिखाया पेयरिंग कोड दर्ज करें।'],
    ['Laptop synced via USB.','USB மூலம் மடிக்கணினி ஒத்திசைக்கப்பட்டது.','USB से लैपटॉप सिंक हुआ।'],
    ['Pairing failed. Check the code on the laptop.','இணைக்க முடியவில்லை. மடிக்கணினியில் உள்ள குறியீட்டைச் சரிபார்க்கவும்.','पेयरिंग विफल। लैपटॉप पर कोड जाँचें।'],
    ['Offline. Reconnect USB and tap Pair and sync to retry.','இணைப்பு இல்லை. USB இணைப்பை மீட்டமைத்து மீண்டும் ஒத்திசைக்கவும்.','ऑफ़लाइन। USB दोबारा जोड़कर सिंक करें।'],
    ['Connecting through USB…','USB மூலம் இணைக்கப்படுகிறது…','USB से जोड़ा जा रहा है…'],
    ['Caller safety','அழைப்புப் பாதுகாப்பு','कॉलर सुरक्षा'],['View call details','அழைப்பு விவரங்கள்','कॉल विवरण देखें']
  );
  entries.push(
    ['Recovery assistant','மீட்பு உதவியாளர்','रिकवरी सहायक'],
    ['Review this payment decision','இந்தக் கட்டண முடிவை மீளாய்வு செய்யவும்','इस भुगतान निर्णय की समीक्षा करें'],
    ['Customer review','வாடிக்கையாளர் மீளாய்வு','ग्राहक समीक्षा'],
    ['Tell the bank what you want reviewed. This demo saves your choice locally; it does not send a request.','எதை மீளாய்வு செய்ய வேண்டும் என்பதைத் தெரிவிக்கவும். இந்த மாதிரி உங்கள் தேர்வை இந்தச் சாதனத்தில் மட்டும் சேமிக்கும்; கோரிக்கையை அனுப்பாது.','बताएँ कि आप किस बात की समीक्षा चाहते हैं। यह डेमो आपका चयन इसी डिवाइस पर सहेजता है; अनुरोध भेजता नहीं है।'],
    ['What should the bank review?','வங்கி எதை மீளாய்வு செய்ய வேண்டும்?','बैंक किस बात की समीक्षा करे?'],
    ['The recipient is someone I know','இந்தப் பெறுநரை எனக்குத் தெரியும்','मैं इस प्राप्तकर्ता को जानता/जानती हूँ'],
    ['I expected this payment','இந்தப் பணப்பரிவர்த்தனையை நான் எதிர்பார்த்தேன்','मुझे इस भुगतान की उम्मीद थी'],
    ['I need help deciding','முடிவு செய்ய எனக்கு உதவி தேவை','निर्णय लेने में मुझे मदद चाहिए'],
    ['Something else','வேறு காரணம்','कुछ और'],
    ['Send review request','மீளாய்வு கோரிக்கையை அனுப்பு','समीक्षा अनुरोध भेजें'],
    ['Your request is saved in this demo. It has not reached a bank.','உங்கள் கோரிக்கை இந்த மாதிரியில் சேமிக்கப்பட்டது. அது வங்கியை அடையவில்லை.','आपका अनुरोध इस डेमो में सहेजा गया है। यह बैंक तक नहीं पहुँचा है।'],
    ['Choose the closest description. For real support, use your bank’s official app or the number on your card.','உங்களுக்கு மிகவும் பொருந்தும் விளக்கத்தைத் தேர்ந்தெடுக்கவும். உண்மையான உதவிக்கு, வங்கியின் அதிகாரப்பூர்வ செயலி அல்லது அட்டையில் உள்ள எண்ணைப் பயன்படுத்தவும்.','सबसे सही विकल्प चुनें। वास्तविक सहायता के लिए बैंक का आधिकारिक ऐप या कार्ड पर दिया नंबर इस्तेमाल करें।'],
    ['I sent this payment and need urgent help','இந்தப் பணத்தை அனுப்பிவிட்டேன்; உடனடி உதவி தேவை','मैंने यह भुगतान भेज दिया है और मुझे तुरंत मदद चाहिए'],
    ['End the call. Open your bank’s official app or use the number on your card to secure the account and report the disclosure.','அழைப்பை நிறுத்தவும். கணக்கைப் பாதுகாக்கவும் தகவல் பகிர்ந்ததைப் புகாரளிக்கவும் வங்கியின் அதிகாரப்பூர்வ செயலி அல்லது அட்டையில் உள்ள எண்ணைப் பயன்படுத்தவும்.','कॉल समाप्त करें। खाते को सुरक्षित करने और जानकारी साझा होने की सूचना देने के लिए बैंक का आधिकारिक ऐप या कार्ड पर दिया नंबर इस्तेमाल करें।'],
    ['Open your bank’s official dispute channel and give them this payment reference.','வங்கியின் அதிகாரப்பூர்வ புகார் வழியைத் திறந்து இந்தப் பரிவர்த்தனை குறிப்பை வழங்கவும்.','बैंक के आधिकारिक शिकायत माध्यम पर यह भुगतान संदर्भ दें।'],
    ['Contact your bank now using its official app or the number on your card; share the payment reference.','வங்கியின் அதிகாரப்பூர்வ செயலி அல்லது அட்டையில் உள்ள எண்ணைப் பயன்படுத்தி உடனே தொடர்புகொண்டு பரிவர்த்தனை குறிப்பை வழங்கவும்.','बैंक के आधिकारिक ऐप या कार्ड पर दिए नंबर से अभी संपर्क करें और भुगतान संदर्भ दें।'],
    ['End the call and verify the request with the person using a number you already trust. Never send money to a so-called safe account.','அழைப்பை நிறுத்தி, உங்களுக்கு ஏற்கெனவே தெரிந்த எண்ணைப் பயன்படுத்தி அந்த நபரிடம் கோரிக்கையை உறுதிப்படுத்தவும். “பாதுகாப்பான கணக்கு” என்று கூறப்படும் கணக்கிற்கு பணம் அனுப்ப வேண்டாம்.','कॉल समाप्त करें और पहले से भरोसेमंद नंबर पर उस व्यक्ति से अनुरोध की पुष्टि करें। तथाकथित सुरक्षित खाते में कभी पैसे न भेजें।'],
    ['This demo records the selection on this device; it does not contact a bank.','இந்த மாதிரி உங்கள் தேர்வை இந்தச் சாதனத்தில் பதிவு செய்கிறது; வங்கியைத் தொடர்புகொள்ளாது.','यह डेमो आपका चयन इस डिवाइस पर दर्ज करता है; बैंक से संपर्क नहीं करता।'],
    ['Cooling-off period ended. No payment was sent.','காத்திருப்பு காலம் முடிந்தது. பணம் அனுப்பப்படவில்லை.','प्रतीक्षा अवधि समाप्त हुई। भुगतान नहीं भेजा गया।'],
    ['If you still want to pay, start a new transfer and review the recipient and amount.','இன்னும் பணம் அனுப்ப விரும்பினால், புதிய பரிமாற்றத்தைத் தொடங்கி பெறுநரையும் தொகையையும் சரிபார்க்கவும்.','यदि आप फिर भी भुगतान करना चाहते हैं, नया ट्रांसफ़र शुरू करें और प्राप्तकर्ता व राशि जाँचें।'],
    ['Capture diagnostic does not indicate remote access. Metadata only; no call audio or phone numbers.','திரைப் பதிவு குறிப்பு தொலைநிலை அணுகலைக் குறிக்காது. மெட்டாடேட்டா மட்டும்; அழைப்பு ஒலியோ தொலைபேசி எண்களோ இல்லை.','स्क्रीन कैप्चर संकेत रिमोट एक्सेस नहीं बताता। केवल मेटाडेटा; कॉल ऑडियो या नंबर नहीं।']
  );
  const dict=new Map(entries.map(([en,ta,hi])=>[en,{ta,hi}]));
  const supported=['en','ta','hi'];
  let lang=localStorage.getItem('winch-language')||navigator.language.split('-')[0];
  if(!supported.includes(lang))lang='en';
  function text(value){
    if(lang==='en')return value;
    const raw=value.trim();const direct=dict.get(raw)?.[lang];if(direct)return direct;
    if(/^\d+ attempts in five minutes$/.test(raw))return raw.split(' ')[0]+(lang==='ta'?' முயற்சிகள் ஐந்து நிமிடங்களில்':' प्रयास पाँच मिनट में');
    if(raw.includes(' · '))return raw.split(' · ').map(text).join(' · ');
    if(raw.endsWith('.')&&dict.has(raw.slice(0,-1)))return text(raw.slice(0,-1))+'.';
    if(raw.endsWith(' has not been sent'))return raw.split(' ')[0]+(lang==='ta'?' அனுப்பப்படவில்லை':' नहीं भेजे गए');
    if(/^₹[\d,.]+ sent$/.test(raw))return raw.split(' ')[0]+(lang==='ta'?' அனுப்பப்பட்டது':' भेजे गए');
    if(raw.startsWith('Pay ₹'))return raw.slice(4)+(lang==='ta'?' செலுத்து':' भेजें');
    if(raw.startsWith('Available ₹'))return (lang==='ta'?'இருப்பு ':'उपलब्ध ')+raw.slice(10);
    if(raw.startsWith('Savings'))return text('Savings')+raw.slice(7);
    return value;
  }
  function apply(root){
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    let node;while(node=walker.nextNode()){
      if(node.parentElement.closest('[translate=no],script,style'))continue;
      const source=node.nodeValue;
      if(node.parentElement.tagName==='OPTION'&&!node.parentElement.hasAttribute('value'))node.parentElement.value=source;
      node.nodeValue=text(source);
    }
    for(const el of root.querySelectorAll('[placeholder],[aria-label]'))for(const attr of ['placeholder','aria-label']){
      if(el.hasAttribute(attr))el.setAttribute(attr,text(el.getAttribute(attr)));
    }
  }
  return {get current(){return lang;},set(value){if(supported.includes(value)){lang=value;localStorage.setItem('winch-language',lang);}},text,apply};
})();
