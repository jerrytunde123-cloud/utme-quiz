/* ==========================================================================
   JAMB '27 — CBT Practice
   Question bank: 5 questions per subject, 5 core subjects per stream.
   The quiz serves 1 random question from 4 randomly chosen core subjects.
   ========================================================================== */

const questionBank = {
    Science: {
        "Use of English": [
            { question: "Choose the option that best completes the gap: If she ______ early, she would have caught the bus.", options: ["A. leaves", "B. had left", "C. leaving", "D. leave"], correct: 1 },
            { question: "Choose the synonym of the word 'Candid':", options: ["A. Deceptive", "B. Honest", "C. Rude", "D. Secretive"], correct: 1 },
            { question: "The antonym of 'Scarce' is:", options: ["A. Rare", "B. Plenty", "C. Limited", "D. Sparse"], correct: 1 },
            { question: "Identify the correct spelling:", options: ["A. Occassion", "B. Ocassion", "C. Occasion", "D. Occasionn"], correct: 2 },
            { question: "He is fond ______ football.", options: ["A. of", "B. for", "C. at", "D. with"], correct: 0 }
        ],
        "Mathematics": [
            { question: "If 2x + 5 = 15, what is the value of x?", options: ["A. 5", "B. 10", "C. 15", "D. 20"], correct: 0 },
            { question: "Simplify: (3x^2)(4x^3)", options: ["A. 12x^5", "B. 7x^5", "C. 12x^6", "D. 12x"], correct: 0 },
            { question: "The sum of angles in a triangle is:", options: ["A. 90°", "B. 180°", "C. 270°", "D. 360°"], correct: 1 },
            { question: "Find the mean of 2, 4, 6, 8, 10:", options: ["A. 5", "B. 6", "C. 7", "D. 8"], correct: 1 },
            { question: "What is 15% of 200?", options: ["A. 20", "B. 25", "C. 30", "D. 35"], correct: 2 }
        ],
        "Physics": [
            { question: "Which of the following is a unit of electric current?", options: ["A. Volt", "B. Ohm", "C. Ampere", "D. Watt"], correct: 2 },
            { question: "Speed is a scalar quantity while velocity is a:", options: ["A. Scalar", "B. Vector", "C. Constant", "D. Force"], correct: 1 },
            { question: "The acceleration due to gravity on Earth is approximately:", options: ["A. 5.8 m/s²", "B. 9.8 m/s²", "C. 12.5 m/s²", "D. 3.2 m/s²"], correct: 1 },
            { question: "Which law states that action and reaction are equal and opposite?", options: ["A. Newton's 1st Law", "B. Newton's 2nd Law", "C. Newton's 3rd Law", "D. Hooke's Law"], correct: 2 },
            { question: "Energy is measured in:", options: ["A. Newtons", "B. Joules", "C. Watts", "D. Pascals"], correct: 1 }
        ],
        "Chemistry": [
            { question: "What is the chemical symbol for Sodium?", options: ["A. So", "B. Na", "C. Sd", "D. N"], correct: 1 },
            { question: "The pH of a neutral solution at 25°C is:", options: ["A. 0", "B. 5", "C. 7", "D. 14"], correct: 2 },
            { question: "Which gas is most abundant in the Earth's atmosphere?", options: ["A. Oxygen", "B. Nitrogen", "C. Carbon dioxide", "D. Hydrogen"], correct: 1 },
            { question: "The atomic number of Carbon is:", options: ["A. 4", "B. 6", "C. 8", "D. 12"], correct: 1 },
            { question: "Which of these is an alkali metal?", options: ["A. Calcium", "B. Potassium", "C. Iron", "D. Copper"], correct: 1 }
        ],
        "Biology": [
            { question: "The basic unit of life is the:", options: ["A. Atom", "B. Tissue", "C. Cell", "D. Organ"], correct: 2 },
            { question: "Photosynthesis takes place in the:", options: ["A. Mitochondria", "B. Chloroplast", "C. Ribosome", "D. Nucleus"], correct: 1 },
            { question: "Which blood cells fight infection?", options: ["A. Red blood cells", "B. White blood cells", "C. Platelets", "D. Plasma"], correct: 1 },
            { question: "The genetic material in living organisms is:", options: ["A. RNA", "B. DNA", "C. Protein", "D. Lipid"], correct: 1 },
            { question: "Which organ pumps blood round the human body?", options: ["A. Liver", "B. Lungs", "C. Heart", "D. Kidney"], correct: 2 }
        ]
    },
    Art: {
        "Use of English": [
            { question: "Choose the synonym of 'Candid':", options: ["A. Deceptive", "B. Honest", "C. Rude", "D. Secretive"], correct: 1 },
            { question: "Choose the antonym of 'Scarce':", options: ["A. Rare", "B. Plenty", "C. Limited", "D. Sparse"], correct: 1 },
            { question: "If she ______ early, she would have caught the bus.", options: ["A. leaves", "B. had left", "C. leaving", "D. leave"], correct: 1 },
            { question: "He is fond ______ football.", options: ["A. of", "B. for", "C. at", "D. with"], correct: 0 },
            { question: "Identify the correct spelling:", options: ["A. Occassion", "B. Ocassion", "C. Occasion", "D. Occasionn"], correct: 2 }
        ],
        "Literature in English": [
            { question: "A figure of speech comparing two things using 'like' or 'as' is a:", options: ["A. Metaphor", "B. Simile", "C. Personification", "D. Hyperbole"], correct: 1 },
            { question: "The main character in a literary work is called the:", options: ["A. Antagonist", "B. Protagonist", "C. Narrator", "D. Foil"], correct: 1 },
            { question: "A poem of 14 lines is called a:", options: ["A. Ballad", "B. Sonnet", "C. Ode", "D. Epic"], correct: 1 },
            { question: "The contrast between expectation and reality is known as:", options: ["A. Irony", "B. Symbolism", "C. Allusion", "D. Metonymy"], correct: 0 },
            { question: "Who wrote 'Things Fall Apart'?", options: ["A. Wole Soyinka", "B. Chinua Achebe", "C. Ngugi wa Thiong'o", "D. Chimamanda Ngozi Adichie"], correct: 1 }
        ],
        "Government": [
            { question: "Democracy is best defined as government by the:", options: ["A. Military", "B. People", "C. Elite", "D. Monarchy"], correct: 1 },
            { question: "The three arms of government are:", options: ["A. Executive, Legislature, Judiciary", "B. Federal, State, Local", "C. Army, Police, Customs", "D. Senate, House, Court"], correct: 0 },
            { question: "Nigeria gained independence in:", options: ["A. 1957", "B. 1960", "C. 1963", "D. 1966"], correct: 1 },
            { question: "A constitution that can be easily amended is known as:", options: ["A. Rigid", "B. Flexible", "C. Unitary", "D. Federal"], correct: 1 },
            { question: "The principle of separation of powers was propounded by:", options: ["A. John Locke", "B. Baron de Montesquieu", "C. Thomas Hobbes", "D. Karl Marx"], correct: 1 }
        ],
        "History": [
            { question: "The Berlin Conference of 1884–1885 was convened to:", options: ["A. End WWI", "B. Partition Africa", "C. Abolish slavery", "D. Form the UN"], correct: 1 },
            { question: "The ancient kingdom famous for bronze casting in Nigeria is:", options: ["A. Oyo", "B. Benin", "C. Kanem-Bornu", "D. Nok"], correct: 1 },
            { question: "Which European country colonized Nigeria?", options: ["A. France", "B. Britain", "C. Portugal", "D. Germany"], correct: 1 },
            { question: "The amalgamation of Northern and Southern Protectorates occurred in:", options: ["A. 1900", "B. 1914", "C. 1946", "D. 1960"], correct: 1 },
            { question: "The trans-Saharan trade involved the exchange of gold and:", options: ["A. Rubber", "B. Salt", "C. Timber", "D. Coal"], correct: 1 }
        ],
        "Christian Religious Studies": [
            { question: "How many books are in the Bible?", options: ["A. 60", "B. 66", "C. 72", "D. 80"], correct: 1 },
            { question: "Who led the Israelites out of Egypt?", options: ["A. Abraham", "B. Moses", "C. David", "D. Joshua"], correct: 1 },
            { question: "Jesus was born in:", options: ["A. Nazareth", "B. Bethlehem", "C. Jerusalem", "D. Jericho"], correct: 1 },
            { question: "The first book of the New Testament is:", options: ["A. Mark", "B. Matthew", "C. Luke", "D. John"], correct: 1 },
            { question: "Who betrayed Jesus for thirty pieces of silver?", options: ["A. Peter", "B. Judas Iscariot", "C. Thomas", "D. John"], correct: 1 }
        ]
    },
    Commercial: {
        "Use of English": [
            { question: "Choose the synonym of 'Candid':", options: ["A. Deceptive", "B. Honest", "C. Rude", "D. Secretive"], correct: 1 },
            { question: "The antonym of 'Scarce' is:", options: ["A. Rare", "B. Plenty", "C. Limited", "D. Sparse"], correct: 1 },
            { question: "Identify the correct spelling:", options: ["A. Occassion", "B. Ocassion", "C. Occasion", "D. Occasionn"], correct: 2 },
            { question: "He is fond ______ football.", options: ["A. of", "B. for", "C. at", "D. with"], correct: 0 },
            { question: "If she ______ early, she would have caught the bus.", options: ["A. leaves", "B. had left", "C. leaving", "D. leave"], correct: 1 }
        ],
        "Mathematics": [
            { question: "If 2x + 5 = 15, what is the value of x?", options: ["A. 5", "B. 10", "C. 15", "D. 20"], correct: 0 },
            { question: "What is 15% of 200?", options: ["A. 20", "B. 25", "C. 30", "D. 35"], correct: 2 },
            { question: "Find the simple interest on ₦10,000 for 2 years at 5% per annum:", options: ["A. ₦500", "B. ₦1,000", "C. ₦1,500", "D. ₦2,000"], correct: 1 },
            { question: "Find the mean of 2, 4, 6, 8, 10:", options: ["A. 5", "B. 6", "C. 7", "D. 8"], correct: 1 },
            { question: "The sum of angles in a triangle is:", options: ["A. 90°", "B. 180°", "C. 270°", "D. 360°"], correct: 1 }
        ],
        "Economics": [
            { question: "Economics is best defined as the study of:", options: ["A. Money", "B. Scarcity and choice", "C. Business", "D. Trade"], correct: 1 },
            { question: "The law of demand states that, all things being equal, as price rises, quantity demanded:", options: ["A. Rises", "B. Falls", "C. Stays constant", "D. Doubles"], correct: 1 },
            { question: "A market with only one seller is called a:", options: ["A. Monopoly", "B. Oligopoly", "C. Duopoly", "D. Perfect competition"], correct: 0 },
            { question: "GDP stands for:", options: ["A. General Domestic Price", "B. Gross Domestic Product", "C. Gross Development Plan", "D. General Demand Pattern"], correct: 1 },
            { question: "Opportunity cost is the:", options: ["A. Cost of production", "B. Next best alternative forgone", "C. Total revenue", "D. Fixed cost"], correct: 1 }
        ],
        "Commerce": [
            { question: "Trade between two countries is known as:", options: ["A. Home trade", "B. Foreign trade", "C. Retail trade", "D. Wholesale trade"], correct: 1 },
            { question: "A document used to correct an undercharge in an invoice is a:", options: ["A. Credit note", "B. Debit note", "C. Receipt", "D. Voucher"], correct: 1 },
            { question: "Which of these is an aid to trade?", options: ["A. Insurance", "B. Manufacturing", "C. Farming", "D. Mining"], correct: 0 },
            { question: "A person who buys goods in large quantities from producers and sells to retailers is a:", options: ["A. Consumer", "B. Wholesaler", "C. Retailer", "D. Agent"], correct: 1 },
            { question: "The main aim of a business organization is to:", options: ["A. Provide charity", "B. Make profit", "C. Increase taxes", "D. Employ everyone"], correct: 1 }
        ],
        "Financial Accounting": [
            { question: "The accounting equation is:", options: ["A. Assets = Liabilities + Capital", "B. Assets = Capital - Liabilities", "C. Capital = Assets + Liabilities", "D. Liabilities = Assets + Capital"], correct: 0 },
            { question: "A trial balance is prepared to check:", options: ["A. Profit", "B. Arithmetical accuracy of ledger accounts", "C. Bank balance", "D. Stock value"], correct: 1 },
            { question: "Double entry principle states that every debit has a corresponding:", options: ["A. Debit", "B. Credit", "C. Balance", "D. Asset"], correct: 1 },
            { question: "Which of these is a current asset?", options: ["A. Land", "B. Stock", "C. Machinery", "D. Goodwill"], correct: 1 },
            { question: "Depreciation is an example of:", options: ["A. Capital expenditure", "B. Revenue expenditure", "C. Non-expense", "D. Liability"], correct: 1 }
        ]
    }
};

const deptSubjects = {
    Science: ["Use of English", "Mathematics", "Physics", "Chemistry", "Biology"],
    Art: ["Use of English", "Literature in English", "Government", "History", "Christian Religious Studies"],
    Commercial: ["Use of English", "Mathematics", "Economics", "Commerce", "Financial Accounting"]
};
