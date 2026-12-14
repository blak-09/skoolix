/**
 * Hindi for the made-up demo data (test names, homework, teacher remarks, feedback…),
 * so the demo reads fully in Hindi when Hindi is chosen.
 *
 * DEMO ONLY. Real data is what a teacher typed, and it is always shown exactly as typed:
 * the real backend never translates it. Text not in this list is left unchanged.
 */

const TOPICS: Record<string, string> = {
  "Fractions: addition and subtraction": "भिन्न: जोड़ और घटाव",
  Integers: "पूर्णांक",
  "Linear equations in one variable": "एक चर वाले रैखिक समीकरण",
  "Squares and square roots": "वर्ग और वर्गमूल",
  Polynomials: "बहुपद",
  "Quadratic equations": "द्विघात समीकरण",
  "Sets and functions": "समुच्चय और फलन",
  Derivatives: "अवकलज",
  "Food: where does it come from?": "भोजन: यह कहाँ से आता है?",
  "Nutrition in plants": "पौधों में पोषण",
  "Force and pressure": "बल और दाब",
  Motion: "गति",
  "Chemical reactions and equations": "रासायनिक अभिक्रियाएँ और समीकरण",
  "Units and motion": "मात्रक और गति",
  "Some basic concepts": "कुछ मूल अवधारणाएँ",
  "Cell: the unit of life": "कोशिका: जीवन की इकाई",
  "Grammar: tenses": "व्याकरण: काल (tenses)",
  "Reading: The Little Girl": "पाठ: The Little Girl",
  "The Indian Constitution": "भारतीय संविधान",
  Resources: "संसाधन",
};

const EXACT: Record<string, string> = {
  // Homework instructions
  "Solve in your notebook and show your working. Upload a clear photo of each page.": "कॉपी में हल करें और पूरा तरीका लिखें। हर पन्ने की साफ़ फ़ोटो अपलोड करें।",
  "Write short answers in your notebook. Upload a clear photo.": "कॉपी में छोटे जवाब लिखें। एक साफ़ फ़ोटो अपलोड करें।",
  "Unwell (note from parent)": "तबीयत ठीक नहीं (माता-पिता का नोट)",

  // Teacher remarks
  "Explained the fractions question to the class very clearly today.": "आज भिन्न वाला सवाल पूरी कक्षा को बहुत साफ़ समझाया।",
  "Homework has been neat and on time all week. Well done.": "पूरे हफ़्ते होमवर्क साफ़-सुथरा और समय पर रहा। शाबाश।",
  "Asked a thoughtful question about photosynthesis.": "प्रकाश संश्लेषण पर एक सोच-समझकर सवाल पूछा।",
  "Helped a classmate who was finding the sums hard.": "एक सहपाठी की मदद की जिसे सवाल कठिन लग रहे थे।",
  "Big improvement in handwriting this month.": "इस महीने लिखावट में बड़ा सुधार।",
  "Seems tired in the first period. Please check sleep time.": "पहले पीरियड में थका हुआ लगता है। कृपया सोने का समय देखें।",
  "Forgot the science notebook twice this week.": "इस हफ़्ते दो बार विज्ञान की कॉपी भूल गया।",
  "Needs a little more practice with long division.": "लंबे भाग में थोड़े और अभ्यास की ज़रूरत है।",
  "Was talking during the test instructions. We have discussed it.": "टेस्ट के निर्देशों के समय बात कर रहा था। हमने इस पर बात कर ली है।",

  // Teacher comments on tests
  "Good effort. Revise the steps.": "अच्छी कोशिश। तरीका दोहराएँ।",
  "Well done. Keep practising.": "शाबाश। अभ्यास करते रहें।",
  "Careful with signs.": "चिह्नों (+/−) का ध्यान रखें।",
  "Neat work.": "साफ़-सुथरा काम।",

  // Homework feedback (overall)
  "All correct. Well done!": "सब सही। शाबाश!",
  "Not attempted. Please try this one.": "यह सवाल नहीं किया। इसे ज़रूर करके देखें।",

  // Feedback for each question
  "Same denominator: add only the tops.": "हर (नीचे की संख्या) एक जैसा है: सिर्फ़ ऊपर की संख्याएँ जोड़ें।",
  "Keep the denominator; subtract the numerators.": "हर वही रखें; अंश घटाएँ।",
  "Make the denominators equal first (6).": "पहले हर बराबर करें (6)।",
  "Divide 3 by 5.": "3 को 5 से भाग दें।",
  "Subtract what was eaten from the whole (8/8).": "पूरे (8/8) में से खाया हुआ हिस्सा घटाएँ।",
  "Think of carrot and spinach.": "गाजर और पालक के बारे में सोचें।",
  "Bees collect nectar to make honey.": "मधुमक्खियाँ शहद बनाने के लिए रस इकट्ठा करती हैं।",
  "Herbi = plants.": "शाकाहारी = पौधे खाने वाले।",
  "Different signs: subtract and keep the sign of the bigger number.": "चिह्न अलग हों: घटाएँ और बड़ी संख्या का चिह्न रखें।",
  "Minus times minus gives plus.": "माइनस गुणा माइनस = प्लस।",
  "Subtracting a negative is the same as adding.": "ऋणात्मक संख्या घटाना जोड़ने के बराबर है।",
  "Different signs give a negative answer.": "अलग चिह्नों का गुणनफल ऋणात्मक होता है।",
  "Rising means adding: −2 + 9.": "बढ़ने का मतलब जोड़ना: −2 + 9।",
  "Plants give out oxygen and take in CO₂.": "पौधे ऑक्सीजन छोड़ते हैं और CO₂ लेते हैं।",
  "The green part, chlorophyll, is in the leaves.": "हरा भाग, क्लोरोफ़िल, पत्तियों में होता है।",
  "Pitcher plant traps insects.": "घटपर्णी (पिचर प्लांट) कीड़ों को फँसाता है।",
  "Inputs are carbon dioxide and water, with sunlight.": "इसमें कार्बन डाइऑक्साइड और पानी लगते हैं, धूप के साथ।",
  "Move 7 to the other side by subtracting it.": "7 को घटाकर दूसरी तरफ़ ले जाएँ।",
  "Divide both sides by 3.": "दोनों तरफ़ 3 से भाग दें।",
  "You subtracted 5 instead of adding it. 2x = 16.": "आपने 5 जोड़ने की जगह घटा दिया। 2x = 16।",
  "Multiply both sides by 4.": "दोनों तरफ़ 4 से गुणा करें।",
  "Consecutive means x and x + 1: 2x + 1 = 41.": "क्रमागत का मतलब x और x + 1: 2x + 1 = 41।",
  "Square root, not half: 12 × 12 = 144.": "वर्गमूल, आधा नहीं: 12 × 12 = 144।",
  "Square means 15 × 15.": "वर्ग का मतलब 15 × 15।",
  "7² = 49 and 8² = 64, so 50 is not.": "7² = 49 और 8² = 64, इसलिए 50 पूर्ण वर्ग नहीं है।",
  "Take the root of top and bottom.": "ऊपर और नीचे दोनों का वर्गमूल लें।",
  "Pascal is pressure; force is newton.": "पास्कल दाब की इकाई है; बल की इकाई न्यूटन है।",
  "More area means less pressure.": "ज़्यादा क्षेत्रफल, कम दाब।",
  "Link it to pressure = force ÷ area.": "इसे दाब = बल ÷ क्षेत्रफल से जोड़ें।",
  "Friction needs contact.": "घर्षण के लिए छूना ज़रूरी है।",
  "Degree is the highest power of x.": "घात x की सबसे बड़ी घात होती है।",
  "Find two numbers that add to 5 and multiply to 6.": "ऐसी दो संख्याएँ ढूँढें जिनका जोड़ 5 और गुणा 6 हो।",
  "p(1) = 0, so yes.": "p(1) = 0, इसलिए हाँ।",
  "Speed = distance ÷ time.": "चाल = दूरी ÷ समय।",
  "Acceleration is change in speed per second.": "त्वरण यानी हर सेकंड चाल में बदलाव।",
  "It's about equal distances in equal intervals.": "बात बराबर समय में बराबर दूरी की है।",
  "Don't forget the negative root.": "ऋणात्मक मूल मत भूलें।",
  "Count oxygen atoms on both sides.": "दोनों तरफ़ ऑक्सीजन के परमाणु गिनें।",
  "Iron combines with oxygen.": "लोहा ऑक्सीजन से मिलता है।",
  "Decomposition breaks one substance into two.": "अपघटन में एक पदार्थ टूटकर दो बनते हैं।",
  "∩ means common elements; ∪ means all.": "∩ यानी साझा तत्व; ∪ यानी सभी।",
  "A set with n elements has 2ⁿ subsets.": "n तत्वों वाले समुच्चय के 2ⁿ उपसमुच्चय होते हैं।",
  "Put x = 4: 2 × 4 + 3.": "x = 4 रखें: 2 × 4 + 3।",
  "Multiply by π/180.": "π/180 से गुणा करें।",
  "Joule is the unit of energy.": "जूल ऊर्जा की इकाई है।",
  "Velocity is length divided by time.": "वेग = लंबाई ÷ समय।",
  "The first law is about inertia.": "पहला नियम जड़त्व के बारे में है।",
  "Bring the power down and reduce it by 1.": "घात को आगे लाएँ और उसमें से 1 घटाएँ।",
  "The derivative of sin x is cos x.": "sin x का अवकलज cos x है।",
  "Differentiate each term: 2x gives 2.": "हर पद का अवकलन करें: 2x से 2 मिलता है।",
  "Slope is dy/dx = 2x.": "ढलान dy/dx = 2x है।",
  "eˣ is its own derivative.": "eˣ का अवकलज ख़ुद eˣ है।",
  "Read the first paragraph again.": "पहला पैराग्राफ़ फिर से पढ़ें।",
  "It was a birthday present.": "वह जन्मदिन का तोहफ़ा था।",
  "Think of the night of the bad dream.": "बुरे सपने वाली रात के बारे में सोचें।",
  "'Go' is irregular: went.": "'Go' अनियमित क्रिया है: went।",
  "He/she/it takes 'goes'.": "He/she/it के साथ 'goes' आता है।",
  "Future uses 'will'.": "भविष्य काल में 'will' आता है।",
  "Antonym means opposite.": "Antonym यानी विलोम शब्द।",
  "Renewable resources get replaced naturally.": "नवीकरणीय संसाधन अपने-आप फिर बन जाते हैं।",
  "Think of future generations.": "आने वाली पीढ़ियों के बारे में सोचें।",
  "That is Republic Day.": "वह गणतंत्र दिवस है।",
  "He is called the father of the Constitution.": "उन्हें संविधान का जनक कहा जाता है।",
  "Look at Part III of the Constitution.": "संविधान का भाग III देखें।",
  "Check the power of ten.": "दस की घात जाँचें।",
  "12 is its mass number.": "12 इसकी द्रव्यमान संख्या है।",
  "Below 7 is acidic, above 7 is basic.": "7 से कम अम्लीय, 7 से ज़्यादा क्षारीय।",
  "Mitochondria make energy (ATP).": "माइटोकॉन्ड्रिया ऊर्जा (ATP) बनाते हैं।",
  "Lysosomes break things down.": "लाइसोसोम चीज़ों को तोड़ते हैं।",
  "Chitin is in fungi and insects.": "काइटिन कवक और कीड़ों में होता है।",
  "Schleiden and Schwann, 1838–39.": "श्लाइडेन और श्वान, 1838–39।",

  // Sports
  "Inter-school football": "अंतर-विद्यालय फ़ुटबॉल",
  "Inter-house kho-kho": "अंतर-सदन खो-खो",
  "Badminton (under 14)": "बैडमिंटन (14 से कम)",
  "Zonal chess": "ज़ोनल शतरंज",
  "Annual sports day: long jump": "वार्षिक खेल दिवस: लंबी कूद",
  "Yoga day": "योग दिवस",
  "100 m race": "100 मीटर दौड़",
  "Team member": "टीम सदस्य",
  Winners: "विजेता",
  "Runner-up": "उपविजेता",
  "Quarter-final": "क्वार्टर-फ़ाइनल",
  "3rd place": "तीसरा स्थान",
  Participation: "भागीदारी",
  "2nd place": "दूसरा स्थान",

  // Meetings
  "Would like to discuss maths practice at home.": "घर पर गणित के अभ्यास के बारे में बात करना चाहते हैं।",
  "Worried about recent test marks.": "हाल के टेस्ट के अंकों को लेकर चिंता है।",
  "Child finds homework too long.": "बच्चे को होमवर्क बहुत लंबा लगता है।",
  "Saturday, 10–11 AM": "शनिवार, सुबह 10–11",
  "Any weekday after 1 PM": "किसी भी कामकाजी दिन दोपहर 1 बजे के बाद",
  "Friday morning": "शुक्रवार सुबह",
  "Saturday 10:30 AM in the staff room works. See you then.": "शनिवार सुबह 10:30 बजे स्टाफ़ रूम में ठीक रहेगा। तब मिलते हैं।",

  // Activity log
  "Positive, shown to parent": "अच्छी बात, माता-पिता को दिखाई गई",
};

const has = (o: Record<string, string>, k: string) => Object.prototype.hasOwnProperty.call(o, k);

/** The Hindi for one piece of demo text, or the text unchanged. */
export function demoHindi(s: string): string {
  if (has(EXACT, s)) return EXACT[s];
  if (has(TOPICS, s)) return TOPICS[s];
  let m = /^Unit test (\d+)(?:: (.+))?$/.exec(s);
  if (m) return `यूनिट टेस्ट ${m[1]}${m[2] ? `: ${demoHindi(m[2])}` : ""}`;
  m = /^(.+) \(practice (\d+)\)$/.exec(s);
  if (m && has(TOPICS, m[1])) return `${TOPICS[m[1]]} (अभ्यास ${m[2]})`;
  m = /^(\d+) absent$/.exec(s);
  if (m) return `${m[1]} ग़ैरहाज़िर`;
  m = /^Q(\d+): (.+)$/.exec(s);
  if (m && has(EXACT, m[2])) return `Q${m[1]}: ${EXACT[m[2]]}`;
  if (s.includes(" · ")) {
    const parts = s.split(" · ");
    const out = parts.map(demoHindi);
    if (out.some((p, i) => p !== parts[i])) return out.join(" · ");
  }
  return s;
}

/** A copy of a data-layer result with demo text in Hindi. Shared objects are never changed. */
export function inHindi<T>(value: T): T {
  if (typeof value === "string") return demoHindi(value) as T;
  if (Array.isArray(value)) {
    let changed = false;
    const out = value.map((v) => {
      const n = inHindi(v);
      if (n !== v) changed = true;
      return n;
    });
    return (changed ? out : value) as T;
  }
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    let changed = false;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      // Ids, codes and what the student wrote stay as they are.
      const n = k === "id" || k.endsWith("Id") || k === "lines" || k === "kind" || k === "status" ? v : inHindi(v);
      if (n !== v) changed = true;
      out[k] = n;
    }
    return (changed ? out : value) as T;
  }
  return value;
}
