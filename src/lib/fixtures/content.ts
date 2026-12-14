/**
 * Sample people and questions. All names are invented and common in Delhi;
 * any match with a real person is chance. Questions follow the NCERT syllabus style.
 */
import type { Question, SubjectId } from "@/lib/api/types";

export const FIRST_NAMES_GIRLS = [
  "Aanya", "Diya", "Ira", "Kavya", "Meher", "Myra", "Navya", "Pari", "Riya", "Saanvi",
  "Sara", "Tanvi", "Anika", "Ishita", "Khushi", "Nandini", "Pooja", "Simran", "Zoya", "Aditi",
] as const;
export const FIRST_NAMES_BOYS = [
  "Aarav", "Arjun", "Dev", "Kabir", "Krish", "Reyansh", "Rohan", "Vihaan", "Yash", "Aditya",
  "Ishaan", "Kunal", "Manav", "Om", "Parth", "Rudra", "Sahil", "Tanish", "Ayaan", "Harsh",
] as const;
export const SURNAMES = [
  "Gupta", "Sharma", "Verma", "Singh", "Khan", "Agarwal", "Malhotra", "Kapoor", "Yadav", "Jain",
  "Bansal", "Chauhan", "Mehta", "Arora", "Saxena", "Rawat", "Tiwari", "Mishra", "Bhatia", "Ansari",
] as const;
export const ADULT_FIRST = [
  "Asha", "Vikram", "Sunita", "Rajesh", "Neha", "Amit", "Priya", "Sanjay", "Ritu", "Manoj",
  "Kavita", "Deepak", "Anita", "Suresh", "Meena", "Ravi", "Pankaj", "Rekha", "Alok", "Shalini",
  "Naveen", "Geeta", "Harish", "Lata", "Mohit", "Seema", "Tarun", "Usha",
] as const;

export const SPORTS_EVENTS = [
  ["Inter-house kho-kho", "Winners"],
  ["100 m race", "2nd place"],
  ["Zonal chess", "Quarter-final"],
  ["Inter-school football", "Team member"],
  ["Annual sports day: long jump", "3rd place"],
  ["Yoga day", "Participation"],
  ["Badminton (under 14)", "Runner-up"],
] as const;

export const POSITIVE_REMARKS = [
  "Explained the fractions question to the class very clearly today.",
  "Homework has been neat and on time all week. Well done.",
  "Asked a thoughtful question about photosynthesis.",
  "Helped a classmate who was finding the sums hard.",
  "Big improvement in handwriting this month.",
] as const;
export const ATTENTION_REMARKS = [
  "Seems tired in the first period. Please check sleep time.",
  "Forgot the science notebook twice this week.",
  "Needs a little more practice with long division.",
  "Was talking during the test instructions. We have discussed it.",
] as const;

/** A question bank with a correct answer and a typical wrong answer for each question. */
interface BankQ {
  prompt: string;
  answer: string;
  wrong: string;
  feedback: string;
  marks: number;
}

export const BANK: Partial<Record<SubjectId, Record<number, { title: string; questions: BankQ[] }[]>>> = {
  maths: {
    6: [
      {
        title: "Fractions: addition and subtraction",
        questions: [
          { prompt: "1/4 + 2/4 = ?", answer: "3/4", wrong: "3/8", feedback: "Same denominator: add only the tops.", marks: 1 },
          { prompt: "5/6 − 1/6 = ?", answer: "4/6 = 2/3", wrong: "4/0", feedback: "Keep the denominator; subtract the numerators.", marks: 1 },
          { prompt: "1/2 + 1/3 = ?", answer: "5/6", wrong: "2/5", feedback: "Make the denominators equal first (6).", marks: 2 },
          { prompt: "Write 3/5 as a decimal.", answer: "0.6", wrong: "3.5", feedback: "Divide 3 by 5.", marks: 1 },
          { prompt: "Ravi ate 2/8 of a pizza and Sita ate 3/8. How much is left?", answer: "3/8", wrong: "5/8", feedback: "Subtract what was eaten from the whole (8/8).", marks: 2 },
        ],
      },
    ],
    7: [
      {
        title: "Integers",
        questions: [
          { prompt: "(−7) + 12 = ?", answer: "5", wrong: "−19", feedback: "Different signs: subtract and keep the sign of the bigger number.", marks: 1 },
          { prompt: "(−3) × (−4) = ?", answer: "12", wrong: "−12", feedback: "Minus times minus gives plus.", marks: 1 },
          { prompt: "15 − (−5) = ?", answer: "20", wrong: "10", feedback: "Subtracting a negative is the same as adding.", marks: 1 },
          { prompt: "(−36) ÷ 9 = ?", answer: "−4", wrong: "4", feedback: "Different signs give a negative answer.", marks: 1 },
          { prompt: "The temperature was −2 °C and rose by 9 °C. What is it now?", answer: "7 °C", wrong: "−11 °C", feedback: "Rising means adding: −2 + 9.", marks: 2 },
        ],
      },
    ],
    8: [
      {
        title: "Linear equations in one variable",
        questions: [
          { prompt: "Solve: x + 7 = 15", answer: "x = 8", wrong: "x = 22", feedback: "Move 7 to the other side by subtracting it.", marks: 1 },
          { prompt: "Solve: 3x = 27", answer: "x = 9", wrong: "x = 24", feedback: "Divide both sides by 3.", marks: 1 },
          { prompt: "Solve: 2x − 5 = 11", answer: "x = 8", wrong: "x = 3", feedback: "You subtracted 5 instead of adding it. 2x = 16.", marks: 2 },
          { prompt: "Solve: x/4 = 6", answer: "x = 24", wrong: "x = 1.5", feedback: "Multiply both sides by 4.", marks: 1 },
          { prompt: "The sum of two consecutive numbers is 41. Find them.", answer: "20 and 21", wrong: "20 and 22", feedback: "Consecutive means x and x + 1: 2x + 1 = 41.", marks: 3 },
        ],
      },
      {
        title: "Squares and square roots",
        questions: [
          { prompt: "Find √144", answer: "12", wrong: "72", feedback: "Square root, not half: 12 × 12 = 144.", marks: 1 },
          { prompt: "Find 15²", answer: "225", wrong: "30", feedback: "Square means 15 × 15.", marks: 1 },
          { prompt: "Is 50 a perfect square?", answer: "No", wrong: "Yes", feedback: "7² = 49 and 8² = 64, so 50 is not.", marks: 1 },
          { prompt: "Find √(81/16)", answer: "9/4", wrong: "81/4", feedback: "Take the root of top and bottom.", marks: 2 },
        ],
      },
    ],
    9: [
      {
        title: "Polynomials",
        questions: [
          { prompt: "Degree of 4x³ − 2x + 7?", answer: "3", wrong: "4", feedback: "Degree is the highest power of x.", marks: 1 },
          { prompt: "Find p(2) if p(x) = x² − 3x + 1", answer: "−1", wrong: "3", feedback: "4 − 6 + 1 = −1.", marks: 2 },
          { prompt: "Factorise x² + 5x + 6", answer: "(x + 2)(x + 3)", wrong: "(x + 1)(x + 6)", feedback: "Find two numbers that add to 5 and multiply to 6.", marks: 2 },
          { prompt: "Is (x − 1) a factor of x² − 1?", answer: "Yes", wrong: "No", feedback: "p(1) = 0, so yes.", marks: 1 },
        ],
      },
    ],
    10: [
      {
        title: "Quadratic equations",
        questions: [
          { prompt: "Solve x² − 9 = 0", answer: "x = 3 or −3", wrong: "x = 3", feedback: "Don't forget the negative root.", marks: 2 },
          { prompt: "Find the discriminant of x² + 4x + 4", answer: "0", wrong: "32", feedback: "b² − 4ac = 16 − 16.", marks: 1 },
          { prompt: "Solve x² − 5x + 6 = 0", answer: "x = 2 or 3", wrong: "x = −2 or −3", feedback: "(x − 2)(x − 3) = 0.", marks: 2 },
        ],
      },
    ],
    11: [
      {
        title: "Sets and functions",
        questions: [
          { prompt: "If A = {1, 2, 3} and B = {2, 3, 4}, find A ∩ B.", answer: "{2, 3}", wrong: "{1, 2, 3, 4}", feedback: "∩ means common elements; ∪ means all.", marks: 1 },
          { prompt: "How many subsets does a set with 3 elements have?", answer: "8", wrong: "6", feedback: "A set with n elements has 2ⁿ subsets.", marks: 1 },
          { prompt: "If f(x) = 2x + 3, find f(4).", answer: "11", wrong: "9", feedback: "Put x = 4: 2 × 4 + 3.", marks: 1 },
          { prompt: "Convert 60° to radians.", answer: "π/3", wrong: "π/6", feedback: "Multiply by π/180.", marks: 1 },
          { prompt: "Find the 10th term of 2, 5, 8, …", answer: "29", wrong: "32", feedback: "aₙ = a + (n − 1)d = 2 + 9 × 3.", marks: 2 },
        ],
      },
    ],
    12: [
      {
        title: "Derivatives",
        questions: [
          { prompt: "Differentiate x³.", answer: "3x²", wrong: "x²", feedback: "Bring the power down and reduce it by 1.", marks: 1 },
          { prompt: "d/dx (sin x) = ?", answer: "cos x", wrong: "−cos x", feedback: "The derivative of sin x is cos x.", marks: 1 },
          { prompt: "Differentiate 5x² + 2x.", answer: "10x + 2", wrong: "10x", feedback: "Differentiate each term: 2x gives 2.", marks: 2 },
          { prompt: "Find the slope of y = x² at x = 3.", answer: "6", wrong: "9", feedback: "Slope is dy/dx = 2x.", marks: 1 },
          { prompt: "d/dx (eˣ) = ?", answer: "eˣ", wrong: "x eˣ⁻¹", feedback: "eˣ is its own derivative.", marks: 1 },
        ],
      },
    ],
  },
  science: {
    6: [
      {
        title: "Food: where does it come from?",
        questions: [
          { prompt: "Name two plant parts we eat.", answer: "Roots (carrot), leaves (spinach)", wrong: "Bark, flowers", feedback: "Think of carrot and spinach.", marks: 2 },
          { prompt: "Honey is made by …", answer: "Bees", wrong: "Ants", feedback: "Bees collect nectar to make honey.", marks: 1 },
          { prompt: "Animals that eat only plants are called …", answer: "Herbivores", wrong: "Carnivores", feedback: "Herbi = plants.", marks: 1 },
        ],
      },
    ],
    7: [
      {
        title: "Nutrition in plants",
        questions: [
          { prompt: "Which gas do plants take in for photosynthesis?", answer: "Carbon dioxide", wrong: "Oxygen", feedback: "Plants give out oxygen and take in CO₂.", marks: 1 },
          { prompt: "Where does photosynthesis happen?", answer: "In the leaves (chlorophyll)", wrong: "In the roots", feedback: "The green part, chlorophyll, is in the leaves.", marks: 1 },
          { prompt: "Name one insect-eating plant.", answer: "Pitcher plant", wrong: "Cactus", feedback: "Pitcher plant traps insects.", marks: 1 },
          { prompt: "Write the word equation for photosynthesis.", answer: "CO₂ + water → glucose + oxygen", wrong: "Oxygen + water → CO₂", feedback: "Inputs are carbon dioxide and water, with sunlight.", marks: 2 },
        ],
      },
    ],
    8: [
      {
        title: "Force and pressure",
        questions: [
          { prompt: "SI unit of force?", answer: "Newton (N)", wrong: "Pascal", feedback: "Pascal is pressure; force is newton.", marks: 1 },
          { prompt: "Pressure = ?", answer: "Force ÷ Area", wrong: "Force × Area", feedback: "More area means less pressure.", marks: 1 },
          { prompt: "Why are school bag straps wide?", answer: "Wider area, less pressure on shoulders", wrong: "To look nice", feedback: "Link it to pressure = force ÷ area.", marks: 2 },
          { prompt: "Name a non-contact force.", answer: "Magnetic force / gravity", wrong: "Friction", feedback: "Friction needs contact.", marks: 1 },
        ],
      },
    ],
    9: [
      {
        title: "Motion",
        questions: [
          { prompt: "A car goes 120 km in 2 h. Speed?", answer: "60 km/h", wrong: "240 km/h", feedback: "Speed = distance ÷ time.", marks: 1 },
          { prompt: "SI unit of acceleration?", answer: "m/s²", wrong: "m/s", feedback: "Acceleration is change in speed per second.", marks: 1 },
          { prompt: "Define uniform motion.", answer: "Equal distance in equal time", wrong: "Moving fast", feedback: "It's about equal distances in equal intervals.", marks: 2 },
        ],
      },
    ],
    10: [
      {
        title: "Chemical reactions and equations",
        questions: [
          { prompt: "Balance: H₂ + O₂ → H₂O", answer: "2H₂ + O₂ → 2H₂O", wrong: "H₂ + O₂ → H₂O", feedback: "Count oxygen atoms on both sides.", marks: 2 },
          { prompt: "Rusting of iron is a … reaction.", answer: "Oxidation", wrong: "Reduction", feedback: "Iron combines with oxygen.", marks: 1 },
          { prompt: "Give one example of a decomposition reaction.", answer: "CaCO₃ → CaO + CO₂", wrong: "Mg + O₂ → MgO", feedback: "Decomposition breaks one substance into two.", marks: 2 },
        ],
      },
    ],
  },
};

/** Short-answer questions for subjects that are teacher-checked (any class). */
export const GENERIC_BANK: Partial<Record<SubjectId, { title: string; questions: BankQ[] }[]>> = {
  physics: [
    {
      title: "Units and motion",
      questions: [
        { prompt: "SI unit of force?", answer: "newton (N)", wrong: "joule (J)", feedback: "Joule is the unit of energy.", marks: 1 },
        { prompt: "A body starts from rest with a = 2 m/s². Velocity after 5 s?", answer: "10 m/s", wrong: "2.5 m/s", feedback: "v = u + at = 0 + 2 × 5.", marks: 2 },
        { prompt: "Dimensional formula of velocity?", answer: "[L T⁻¹]", wrong: "[L T]", feedback: "Velocity is length divided by time.", marks: 1 },
        { prompt: "Which law says F = ma?", answer: "Newton's second law", wrong: "Newton's first law", feedback: "The first law is about inertia.", marks: 1 },
      ],
    },
  ],
  chemistry: [
    {
      title: "Some basic concepts",
      questions: [
        { prompt: "Molar mass of water (H₂O)?", answer: "18 g/mol", wrong: "16 g/mol", feedback: "2 × 1 + 16 = 18.", marks: 1 },
        { prompt: "Avogadro's number?", answer: "6.022 × 10²³", wrong: "6.022 × 10²²", feedback: "Check the power of ten.", marks: 1 },
        { prompt: "Atomic number of carbon?", answer: "6", wrong: "12", feedback: "12 is its mass number.", marks: 1 },
        { prompt: "pH of a neutral solution at 25 °C?", answer: "7", wrong: "0", feedback: "Below 7 is acidic, above 7 is basic.", marks: 1 },
      ],
    },
  ],
  biology: [
    {
      title: "Cell: the unit of life",
      questions: [
        { prompt: "Powerhouse of the cell?", answer: "Mitochondria", wrong: "Nucleus", feedback: "Mitochondria make energy (ATP).", marks: 1 },
        { prompt: "Which organelle makes proteins?", answer: "Ribosome", wrong: "Lysosome", feedback: "Lysosomes break things down.", marks: 1 },
        { prompt: "Plant cell wall is made of?", answer: "Cellulose", wrong: "Chitin", feedback: "Chitin is in fungi and insects.", marks: 1 },
        { prompt: "Who proposed the cell theory (with Schwann)?", answer: "Schleiden", wrong: "Darwin", feedback: "Schleiden and Schwann, 1838–39.", marks: 1 },
      ],
    },
  ],
  english: [
    {
      title: "Grammar: tenses",
      questions: [
        { prompt: "Past tense of 'go'?", answer: "went", wrong: "goed", feedback: "'Go' is irregular: went.", marks: 1 },
        { prompt: "Fill in: She ___ to school every day.", answer: "goes", wrong: "go", feedback: "He/she/it takes 'goes'.", marks: 1 },
        { prompt: "Make it future: I play cricket.", answer: "I will play cricket.", wrong: "I played cricket.", feedback: "Future uses 'will'.", marks: 2 },
        { prompt: "Antonym of 'ancient'?", answer: "modern", wrong: "old", feedback: "Antonym means opposite.", marks: 1 },
      ],
    },
    {
      title: "Reading: The Little Girl",
      questions: [
        { prompt: "Who was Kezia afraid of?", answer: "Her father", wrong: "Her grandmother", feedback: "Read the first paragraph again.", marks: 1 },
        { prompt: "What did Kezia make for her father?", answer: "A pin-cushion", wrong: "A card", feedback: "It was a birthday present.", marks: 1 },
        { prompt: "Why did her feelings change?", answer: "He comforted her at night", wrong: "He gave her money", feedback: "Think of the night of the bad dream.", marks: 2 },
      ],
    },
  ],
  hindi: [
    {
      title: "व्याकरण: संज्ञा",
      questions: [
        { prompt: "'दिल्ली' कौन-सी संज्ञा है?", answer: "व्यक्तिवाचक", wrong: "जातिवाचक", feedback: "किसी खास स्थान का नाम व्यक्तिवाचक संज्ञा है।", marks: 1 },
        { prompt: "'मिठास' कौन-सी संज्ञा है?", answer: "भाववाचक", wrong: "द्रव्यवाचक", feedback: "गुण या भाव बताने वाली संज्ञा भाववाचक है।", marks: 1 },
        { prompt: "'लड़का' का बहुवचन?", answer: "लड़के", wrong: "लड़कों", feedback: "सीधा बहुवचन 'लड़के' है।", marks: 1 },
      ],
    },
    {
      title: "पाठ: दो बैलों की कथा",
      questions: [
        { prompt: "बैलों के नाम क्या थे?", answer: "हीरा और मोती", wrong: "राम और श्याम", feedback: "पाठ की शुरुआत दोबारा पढ़ें।", marks: 1 },
        { prompt: "बैल किसके घर भागे?", answer: "झूरी के घर", wrong: "गया के घर", feedback: "वे अपने मालिक झूरी के पास लौटे।", marks: 2 },
      ],
    },
  ],
  social: [
    {
      title: "The Indian Constitution",
      questions: [
        { prompt: "When did the Constitution come into force?", answer: "26 January 1950", wrong: "15 August 1947", feedback: "That is Republic Day.", marks: 1 },
        { prompt: "Who chaired the drafting committee?", answer: "Dr B. R. Ambedkar", wrong: "Jawaharlal Nehru", feedback: "He is called the father of the Constitution.", marks: 1 },
        { prompt: "Name two fundamental rights.", answer: "Right to equality, right to freedom", wrong: "Right to vote, right to drive", feedback: "Look at Part III of the Constitution.", marks: 2 },
      ],
    },
    {
      title: "Resources",
      questions: [
        { prompt: "Give one example of a renewable resource.", answer: "Solar energy", wrong: "Coal", feedback: "Renewable resources get replaced naturally.", marks: 1 },
        { prompt: "What is sustainable development?", answer: "Using resources while saving them for the future", wrong: "Using all resources now", feedback: "Think of future generations.", marks: 2 },
      ],
    },
  ],
};

/** Hindi sample lines, used to show that Hindi handwriting is supported. */
export const HINDI_SAMPLE_LINES = [
  "प्रश्न 1: पौधे भोजन कैसे बनाते हैं?",
  "उत्तर: पौधे सूर्य के प्रकाश, जल और",
  "कार्बन डाइऑक्साइड से भोजन बनाते हैं।",
  "इसे प्रकाश संश्लेषण कहते हैं।",
];

export function toQuestions(qs: BankQ[]): Question[] {
  return qs.map((q, i) => ({ no: i + 1, prompt: q.prompt, answer: q.answer, marks: q.marks, sampleMistake: { answer: q.wrong, feedback: q.feedback } }));
}
export type { BankQ };

/** The sample question sets for a subject and class. */
export function bankFor(subject: SubjectId, level: number): { title: string; questions: BankQ[] }[] {
  const byLevel = BANK[subject];
  if (byLevel) {
    const lv = byLevel[level] ?? byLevel[Math.min(10, Math.max(6, level))] ?? Object.values(byLevel)[0];
    if (lv?.length) return lv;
  }
  return GENERIC_BANK[subject] ?? [];
}
