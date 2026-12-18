/**
 * Phyrexian Linguistic & Bidirectional Translation Engine
 * Supports:
 *   - English <-> Phyrexian
 *   - Spanish <-> Phyrexian
 *   - Official WotC Orthography (Phi_normal_sf_3.1)
 *   - Morphological gloss, IPA, phonetic guide, plural vowel-lengthening,
 *     mood/tense particles, and WotC loanword adaptation.
 */

const VALID_PHI_CHARS = new Set([
  ' ', '!', '"', "'", '*', '+', ',', '-', '.', '/',
  '0', '1', '2', '3', '4', '5', '6', '7', '8', '9',
  ':', '?', '^',
  'a', 'b', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n', 'o',
  'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z',
  'ð', 'ø', 'č', 'ķ', 'ŋ', 'š', 'ţ', 'ť', 'ž', 'ǆ', 'ǥ', 'ǧ', 'ǩ',
  'ɒ', 'ə', 'ɢ', 'ɣ', 'ɬ', 'ɮ', 'ɴ', 'ʁ', 'θ', 'π', 'φ', 'χ', 'ẅ'
]);

// Extra everyday Spanish/English synonyms mapped to attested Phyrexian roots
const EXTRA_SYNONYMS = {
  // Spanish verbs / nouns / adjectives
  'hola': "xə šdeχd",
  'saludos': "xə šdeχd",
  'adios': "kont",
  'buenos': "šχa'θ",
  'dias': "sxɬəəčj",
  'dia': "sxɬəčj",
  'mundo': "keθəɢð",
  'mundos': "keθəəɢð",
  'tierra': "θəɢð",
  'tierras': "θəəɢð",
  'maquina': "jɒ'g",
  'maquinas': "jɒɒ'g",
  'criatura': "φe'x",
  'criaturas': "φee'x",
  'vida': "nsa'q",
  'vivir': "nsa'q",
  'vivo': "nsa'q",
  'muerte': "θuqx",
  'morir': "θuqx",
  'muerto': "θuqxiww",
  'sangre': "huqt",
  'carne': "'əpyrx",
  'piel': "txš",
  'metal': "koqšq",
  'aceite': "dlabz",
  'icor': "φørw",
  'fuego': "mɴyrx",
  'sol': "φarθ",
  'guerra': "tǆyφt",
  'guerrero': "naķmtǆyφt",
  'arma': "twøφt",
  'armas': "twøøφt",
  'poder': "nu'f",
  'fuerza': "nu'f",
  'gloria': "'ečel'",
  'perfeccion': "jnaķm",
  'perfecto': "φlnaķm",
  'perfeccionado': "plinexs",
  'compleat': "plinexs",
  'progreso': "ǩytπt",
  'evolucion': "ɢiss",
  'padre': "mo'θ",
  'madre': "žɒðʁ",
  'hijo': "'i'l",
  'hermana': "ǥo'θ",
  'familia': "kezn",
  'mente': "təɮirt",
  'corazon': "'əbə'w",
  'voz': "xušv",
  'idioma': "ɮɒ'ɣ",
  'lenguaje': "ɮɒ'ɣ",
  'lengua': "ɮɒ'ɣ",
  'palabra': "ɮɒ'ɣ",
  'hablar': "pihš",
  'habla': "pihš",
  'ver': "rukm",
  'mira': "χtena",
  'contempla': "χtena",
  'caminar': "ment",
  'camina': "ment",
  'venir': "močq",
  'ven': "močq",
  'destruir': "x'uφənx",
  'destruye': "x'uφənx",
  'matar': "qab'",
  'mata': "qab'",
  'atacar': "gʁičtx",
  'ataca': "gʁičtx",
  'crear': "naǩm",
  'crea': "naǩm",
  'hacer': "naķm",
  'haz': "naķm",
  'trabajo': "naķm",
  'obra': "naķm",
  'pensar': "gẅəww",
  'piensa': "gẅəww",
  'sanar': "mǆno'χ",
  'curar': "mǆno'χ",
  'reparar': "kiǆkø'χ",
  'adorar': "θpoŋkp",
  'temer': "xwixč",
  'miedo': "xwixč",
  'temor': "xwixč",
  'hambre': "gegg",
  'vacio': "əixiww",
  'nuevo': "šoprapt",
  'nueva': "šoprapt",
  'grande': "šχa'θ",
  'gran': "šχa'θ",
  'puro': "tunm",
  'pura': "tunm",
  'impuro': "əxtunm",
  'impureza': "əxtunm",
  'negro': "faxt",
  'verde': "ɮiww",
  'uno': "'ii",
  'dos': "ķu",
  'tres': "ķi",
  'todo': "pe",
  'todos': "pe",
  'toda': "pe",
  'todas': "pe",
  'nosotros': "porg",
  'yo': "φyrx",
  'tu': "nɒqč",
  'enemigo': "əxnɒqč",
  'enemigos': "əxnɒɒqč",
  'oponente': "əxnɒqč",
  'humano': "'ønəķ",
  'humanos': "'øønəķ",
  'demonio': "čmo'n",
  'monstruo': "fxarl",
  'bestia': "pnpe'k",
  'ciudad': "ždičp",
  'libro': "tekt",
  'tiempo': "šxẅonɣ",
  'camino': "sodrm",
  'voluntad': "xweq",
  'fe': "ʁaχǧ",
  'ley': "sə'mx",
  'regla': "sə'mx",
  'decreto': "'asm",
  'orden': "'uxq",
  'veneno': "ʁiheɬɬ",
  'toxico': "ɬaʁq",
  'infectar': "ɣwiɮəɣð",
  'corromper': "ɮəɣð",
  'sacrificar': "no'b'ugm",
  'sacrificio': "no'b'ugm",
  'rendirse': "pnsča'θ",
  'rendicion': "pnsča'θ",
  'victoria': "'ečel'",
  'pirexia': "φyrxkeθəɢð",
  'phyrexia': "φyrxkeθəɢð",
  'pirexiano': "φyrx",
  'phyrexiano': "φyrx",
  'pretor': "pxajtr",
  'cielo': "φarθ",
  'piedra': "na'istz",
  'nieve': "klesk",
  'bosque': "'oɢθəsð",
  'pantano': "qaškm",
  'montana': "ktakx",
  'isla': "kẅθəɢð",
  'llanura': "'ičql",
  'carta': "ɢwinš",
  'cartas': "ɢwiinš",
  'hechizo': "ʁums",
  'hechizos': "ʁuums",
  'mana': "ma'n",
  'artefacto': "qxuna'k",
  'encantamiento': "myθž",
  'cementerio': "θuqxiwwθəxt",
  'exilio': "čxət'θəxt",
  'biblioteca': "tektθəxt",
  'mano': "naql",
  'campo': "twøǩxθəxt",
  'batalla': "twøǩx",
  'combate': "twøǩx",
  'turno': "ronɣ",
  'robar': "mprasw",
  'daño': "ðpačk",
  'dano': "ðpačk",
  'ganar': "tapq",
  'perder': "'uɮč",
  'elegir': "ʁšθakɴ",
  'buscar': "brøtjt",
  'estudiar': "φə'q",
  'saber': "ɮirt",
  'conocimiento': "brøtjt",
  'susurrar': "'iǆe't",
  'cancion': "'eǆe't",
  'canto': "'eǆe't",
  'inevitable': "vriθkv",
  'inmortal': "əxťeθuqx",
  'mortal': "ťeθuqx",
  'seremos': "ko",
  'sera': "ko",
  'seran': "ko",
  'es': "xe",
  'son': "xe",
  'somos': "xe",
  'soy': "xe",
  'fue': "ta",
  'era': "ta",
  'no': "ni",
  'si': "ba",
  'cuando': "wa",
  'y': "na",
  'o': "lo",
  'en': "mə",
  'a': "mə",
  'de': "ke",
  'por': "sər",
  // English extras
  'hello': "xə šdeχd",
  'hi': "xə šdeχd",
  'greetings': "xə šdeχd",
  'goodbye': "kont",
  'enemy': "əxnɒqč",
  'enemies': "əxnɒɒqč",
  'phyrexia': "φyrxkeθəɢð",
  'die': "θuqx",
  'dead': "θuqxiww",
  'live': "nsa'q",
  'living': "nsa'q",
  'think': "gẅəww",
  'thought': "təɮirt",
  'know': "ɮirt",
  'talk': "pihš",
  'say': "pihš",
  'look': "χtena",
  'watch': "rukm",
  'destroy': "x'uφənx",
  'broken': "pən'g",
  'make': "naķm",
  'work': "naķm",
  'build': "naǩm",
  'perfect': "φlnaķm",
  'perfection': "jnaķm",
  'become': "ɢiss",
  'evolve': "ɢiss",
  'evolved': "ɢiss",
  'begin': "'iixtfu'q",
  'began': "'iixtfu'q",
  'start': "'iixtfu'q",
  'end': "lups",
  'we': "porg",
  'us': "porg",
  'i': "φyrx",
  'me': "φyrx",
  'you': "nɒqč",
  'they': "porg",
  'love': "ɢţrɒsd",
  'hate': "xwixč",
  'truth': "ʁaχǧ",
  'lie': "bytp",
  'light': "φarθ",
  'dark': "faxt",
  'darkness': "əixiww",
  'shadow': "əxťeķibrs",
  'king': "grjəťrk",
  'god': "jɒ'gmo'θ",
  'lord': "pxajtr",
  'master': "pxajtr",
  'servant': "'əqoq'",
  'slave': "'əqoq'",
  'soul': "'əbə'w",
  'spirit': "təɮirt",
  'body': "'əpyrx",
  'bone': "koqšq",
  'steel': "koqšq",
  'iron': "koqšq"
};

const STOP_ARTICLES = new Set([
  'the', 'a', 'an', 'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas'
]);

const FAMOUS_PHRASES = [
  {
    triggers: ['all will be one', 'todos seremos uno', 'todo sera uno', 'todos seran uno'],
    phyrexian: "xe pe φyrx 'ii",
    ipa: "xe pe ɸyrx ʔii",
    en: "All Will Be One",
    es: "Todos Seremos Uno",
    notes: "Official mantra of New Phyrexia (Phyrexia: All Will Be One)."
  },
  {
    triggers: ['glory to phyrexia', 'gloria a pirexia', 'gloria a phyrexia'],
    phyrexian: "xə 'ečel' mə φyrxkeθəɢð",
    ipa: "xə ʔetʃelʔ mə ɸyrxkeθəɢð",
    en: "Glory to Phyrexia",
    es: "Gloria a Pirexia",
    notes: "Ceremonial imperative salute to the plane of Phyrexia."
  },
  {
    triggers: ['welcome to new phyrexia', 'bienvenido a nueva pirexia', 'bienvenido a nueva phyrexia', 'bienvenidos a nueva pirexia'],
    phyrexian: "xə šdeχd mə šoprapt φyrxkeθəɢð",
    ipa: "xə ʃdeχd mə ʃoprapt ɸyrxkeθəɢð",
    en: "Welcome to New Phyrexia",
    es: "Bienvenido a Nueva Pirexia",
    notes: "Imperative greeting welcoming initiates into New Phyrexia."
  },
  {
    triggers: ['from void evolved phyrexia', 'del vacio evoluciono pirexia', 'del vacio evoluciono phyrexia'],
    phyrexian: "ta φyrxkeθəɢð əixiww ɢiss",
    ipa: "ta ɸyrxkeθəɢð əixiww ɢiss",
    en: "From void evolved Phyrexia",
    es: "Del vacío evolucionó Pirexia",
    notes: "Opening line of the Phyrexian Scriptures (Dominaria)."
  },
  {
    triggers: ['great yawgmoth father of machines', 'gran yawgmoth padre de las maquinas'],
    phyrexian: "šχa'θ jɒ'gmo'θ jɒɒ'g mo'θ",
    ipa: "ʃχaʔθ jɒʔgmoʔθ jɒɒʔg moʔθ",
    en: "Great Yawgmoth, Father of Machines",
    es: "Gran Yawgmoth, Padre de las Máquinas",
    notes: "From the Phyrexian Scriptures."
  },
  {
    triggers: ['elesh norn mother of machines', 'elesh norn madre de las maquinas'],
    phyrexian: "'elš norn jɒ'gžɒðʁ",
    ipa: "ʔelʃ norn jɒʔgʒɒðʁ",
    en: "Elesh Norn, Mother of Machines",
    es: "Elesh Norn, Madre de las Máquinas",
    notes: "Title of the Grand Cenobite and leader of the Machine Orthodoxy."
  }
];

function stripAccents(str) {
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/**
 * Official WotC Phyrexian Loanword Phonological Adaptation
 * Converts any unattested English/Spanish word or proper name into valid
 * Phyrexian orthography guaranteed to render 100% in Phi_normal_sf_3.1.
 */
function adaptLoanword(word) {
  let w = stripAccents(word.toLowerCase()).replace(/[^a-z0-9']/g, '');
  if (!w) return '';
  // Digraphs -> Phyrexian phonemes
  w = w
    .replace(/ph/g, 'φ')
    .replace(/ch/g, 'č')
    .replace(/sh/g, 'š')
    .replace(/th/g, 'θ')
    .replace(/qu/g, 'k')
    .replace(/ck/g, 'k')
    .replace(/ng/g, 'ŋ')
    .replace(/zh/g, 'ž')
    .replace(/gh/g, 'ɣ')
    .replace(/kh/g, 'χ')
    .replace(/c(?=[ei])/g, 's')
    .replace(/c/g, 'k')
    .replace(/ñ/g, 'nj');

  // WotC rule: Phyrexian words rarely begin with pure vowels -> prepend glottal stop '
  if (/^[aeiouyøəɒ]/.test(w)) {
    w = "'" + w;
  }
  // Filter strictly to valid Phi_normal_sf_3.1 characters
  let out = '';
  for (const ch of w) {
    if (VALID_PHI_CHARS.has(ch)) out += ch;
  }
  return out || "'ə";
}

function ipaToGuide(ipa) {
  if (!ipa) return '';
  return ipa
    .replace(/ʔ/g, "'")
    .replace(/ɸ/g, 'f')
    .replace(/ʃ/g, 'sh')
    .replace(/ʒ/g, 'zh')
    .replace(/tʃ/g, 'ch')
    .replace(/dʒ/g, 'j')
    .replace(/θ/g, 'th')
    .replace(/ð/g, 'dh')
    .replace(/χ/g, 'kh')
    .replace(/ʁ/g, 'gh')
    .replace(/ɢ/g, 'G')
    .replace(/ɣ/g, 'gh')
    .replace(/ɬ/g, 'hl')
    .replace(/ɮ/g, 'dl')
    .replace(/ŋ/g, 'ng')
    .replace(/ɴ/g, 'N')
    .replace(/ɒ/g, 'aw')
    .replace(/ə/g, 'uh')
    .replace(/ø/g, 'eu')
    .replace(/ɯ/g, 'oo')
    .replace(/ʰ/g, 'h');
}

class PhyrexianEngine {
  constructor() {
    this.entries = [];
    this.corpus = [];
    this.byPhyrexian = new Map();
    this.byPlural = new Map();
    this.byAlias = new Map();
    this.loaded = false;
  }

  async load() {
    if (this.loaded) return;
    const [lexRes, corpRes] = await Promise.all([
      fetch('data/lexicon.json'),
      fetch('data/corpus.json')
    ]);
    const lexData = await lexRes.json();
    const corpData = await corpRes.json();
    this.entries = lexData.entries || [];
    this.corpus = corpData.cards || [];

    for (const e of this.entries) {
      const pKey = e.phyrexian.toLowerCase();
      if (!this.byPhyrexian.has(pKey)) this.byPhyrexian.set(pKey, e);
      if (e.plural) {
        const plKey = e.plural.toLowerCase();
        if (!this.byPlural.has(plKey)) this.byPlural.set(plKey, e);
      }
      for (const a of (e.aliases || [])) {
        const norm = stripAccents(a.toLowerCase().trim());
        if (norm && !this.byAlias.has(norm)) {
          this.byAlias.set(norm, e);
        }
      }
    }
    this.loaded = true;
  }

  /**
   * Format Phyrexian text with official WotC start (^) and end (.) spine markers
   */
  formatScript(phyrexianText) {
    const clean = phyrexianText
      .replace(/^[\^]+/, '')
      .replace(/[.]+$/, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!clean) return '';
    // Ensure every char is valid in Phi_normal_sf_3.1
    let safe = '';
    for (const ch of clean) {
      if (VALID_PHI_CHARS.has(ch)) safe += ch;
    }
    return `^${safe}.`;
  }

  /**
   * Detect if input text is already Phyrexian orthography
   */
  isPhyrexianInput(text) {
    const t = text.trim();
    if (!t) return false;
    // Contains Phyrexian-specific Unicode chars or starts with ^
    if (/^[\\^]/.test(t)) return true;
    if (/[φθðøčķŋšţťžǆǥǧǩɒəɢɣɬɮɴʁπχẅ]/.test(t)) return true;
    // Or every token matches a known Phyrexian word
    const tokens = t.toLowerCase().replace(/[\^.,!?]/g, '').split(/\s+/).filter(Boolean);
    if (tokens.length > 0 && tokens.every(tok => this.byPhyrexian.has(tok) || this.byPlural.has(tok))) {
      return true;
    }
    return false;
  }

  /**
   * Look up a single English/Spanish word in the lexicon
   */
  lookupWord(rawWord) {
    const norm = stripAccents(rawWord.toLowerCase().replace(/[^a-záéíóúñü0-9'-]/gi, ''));
    if (!norm) return null;

    // 1. Direct synonym map
    if (EXTRA_SYNONYMS[norm]) {
      const targetPhi = EXTRA_SYNONYMS[norm];
      const entry = this.byPhyrexian.get(targetPhi) || this.byPlural.get(targetPhi);
      const isPlural = this.byPlural.has(targetPhi);
      return {
        phyrexian: targetPhi,
        ipa: entry ? entry.ipa : targetPhi,
        en: entry ? entry.en : rawWord,
        es: entry ? entry.es : rawWord,
        status: isPlural ? 'inflected' : 'attested',
        class: entry ? entry.class : 'root',
        notes: entry ? entry.notes : ''
      };
    }

    // 2. Direct alias match
    if (this.byAlias.has(norm)) {
      const e = this.byAlias.get(norm);
      return {
        phyrexian: e.phyrexian,
        ipa: e.ipa,
        en: e.en,
        es: e.es,
        status: e.type === 'particle' ? 'particle' : 'attested',
        class: e.class,
        notes: e.notes
      };
    }

    // 3. Plural check (English/Spanish -s / -es)
    const singularCandidates = [];
    if (norm.endsWith('es') && norm.length > 3) singularCandidates.push(norm.slice(0, -2));
    if (norm.endsWith('s') && norm.length > 2) singularCandidates.push(norm.slice(0, -1));
    if (norm.endsWith('ies') && norm.length > 4) singularCandidates.push(norm.slice(0, -3) + 'y');
    if (norm.endsWith('ing') && norm.length > 5) {
      singularCandidates.push(norm.slice(0, -3));
      singularCandidates.push(norm.slice(0, -3) + 'e');
    }
    if (norm.endsWith('ed') && norm.length > 4) {
      singularCandidates.push(norm.slice(0, -2));
      singularCandidates.push(norm.slice(0, -1));
    }
    // Spanish verb conjugations (3rd pl/sg present: -an, -en, -a, -e -> -ar, -er, -ir)
    if (norm.endsWith('an') && norm.length > 4) singularCandidates.push(norm.slice(0, -2) + 'ar');
    if (norm.endsWith('en') && norm.length > 4) {
      singularCandidates.push(norm.slice(0, -2) + 'er');
      singularCandidates.push(norm.slice(0, -2) + 'ir');
    }
    if (norm.endsWith('amos') && norm.length > 5) singularCandidates.push(norm.slice(0, -4) + 'ar');
    if (norm.endsWith('emos') && norm.length > 5) singularCandidates.push(norm.slice(0, -4) + 'er');
    if (norm.endsWith('imos') && norm.length > 5) singularCandidates.push(norm.slice(0, -4) + 'ir');

    for (const cand of singularCandidates) {
      if (EXTRA_SYNONYMS[cand]) {
        const targetPhi = EXTRA_SYNONYMS[cand];
        const e = this.byPhyrexian.get(targetPhi);
        const pluralPhi = (e && e.plural && norm.endsWith('s')) ? e.plural : targetPhi;
        return {
          phyrexian: pluralPhi,
          ipa: e ? e.ipa : pluralPhi,
          en: e ? e.en : rawWord,
          es: e ? e.es : rawWord,
          status: 'inflected',
          class: e ? e.class : 'root',
          notes: e && e.plural && norm.endsWith('s') ? 'Pluralized via Phyrexian vowel-lengthening' : ''
        };
      }
      if (this.byAlias.has(cand)) {
        const e = this.byAlias.get(cand);
        const usePlural = e.plural && norm.endsWith('s');
        return {
          phyrexian: usePlural ? e.plural : e.phyrexian,
          ipa: e.ipa,
          en: e.en,
          es: e.es,
          status: 'inflected',
          class: e.class,
          notes: usePlural ? 'Pluralized via Phyrexian vowel-lengthening' : ''
        };
      }
    }

    // 4. Loanword phonological adaptation
    const adapted = adaptLoanword(norm);
    return {
      phyrexian: adapted,
      ipa: adapted,
      en: rawWord,
      es: rawWord,
      status: 'loanword',
      class: 'loanword',
      notes: 'Phyrexianized loanword (WotC phonological rules)'
    };
  }

  /**
   * Translate English or Spanish -> Phyrexian
   */
  translateToPhyrexian(inputText) {
    const raw = inputText.trim();
    if (!raw) return null;

    const normFull = stripAccents(raw.toLowerCase()).replace(/[¡!¿?.,;:()"]/g, '').replace(/\s+/g, ' ').trim();

    // Check iconic canonical phrases first
    for (const fp of FAMOUS_PHRASES) {
      if (fp.triggers.includes(normFull)) {
        const parts = fp.phyrexian.split(/\s+/).map(p => {
          const e = this.byPhyrexian.get(p) || this.byPlural.get(p);
          return {
            source: p,
            phyrexian: p,
            ipa: e ? e.ipa : p,
            en: e ? e.en : p,
            es: e ? e.es : p,
            status: e && e.type === 'particle' ? 'particle' : 'attested',
            class: e ? e.class : 'root'
          };
        });
        return {
          direction: 'to-phyrexian',
          input: raw,
          phyrexian: fp.phyrexian,
          script: this.formatScript(fp.phyrexian),
          ipa: fp.ipa,
          guide: ipaToGuide(fp.ipa),
          en: fp.en,
          es: fp.es,
          notes: fp.notes,
          tokens: parts,
          attestedRatio: 1
        };
      }
    }

    // Detect mood from punctuation / opening words
    let moodParticle = null;
    const isCommand = raw.endsWith('!') || /^(behold|attack|destroy|create|kill|surrender|welcome|contempla|ataca|destruye|crea|mata|haz|ven|saluda)/i.test(normFull);
    const hasFuture = /\b(will|shall|sera|seran|seremos)\b/i.test(normFull);
    const hasPast = /\b(was|were|did|fue|era|evoluciono|comenzo)\b/i.test(normFull);
    const hasIf = /^(if|si)\b/i.test(normFull);
    const hasWhen = /^(when|whenever|cuando)\b/i.test(normFull);

    if (isCommand) moodParticle = { source: '[imperative]', phyrexian: 'xə', ipa: 'xə', en: '(imperative)', es: '(imperativo)', status: 'particle', class: 'particle' };
    else if (hasIf) moodParticle = null; // handled by token 'if/si'
    else if (hasWhen) moodParticle = null;
    else if (hasFuture) moodParticle = null;
    else if (hasPast) moodParticle = null;
    else if (normFull.split(/\s+/).length >= 3) {
      moodParticle = { source: '[indicative]', phyrexian: 'xe', ipa: 'xe', en: '(indicative)', es: '(indicativo)', status: 'particle', class: 'particle' };
    }

    const rawWords = raw.replace(/\([^)]*\)/g, ' ').replace(/\//g, ' ').split(/\s+/).filter(Boolean);
    const tokens = [];
    if (moodParticle) tokens.push(moodParticle);

    // Multi-word phrase check (2-word bigrams)
    let i = 0;
    while (i < rawWords.length) {
      const w1 = stripAccents(rawWords[i].toLowerCase().replace(/[^a-záéíóúñü0-9'-]/gi, ''));
      const w2 = rawWords[i + 1] ? stripAccents(rawWords[i + 1].toLowerCase().replace(/[^a-záéíóúñü0-9'-]/gi, '')) : '';

      if (w2 && this.byAlias.has(`${w1} ${w2}`)) {
        const e = this.byAlias.get(`${w1} ${w2}`);
        tokens.push({
          source: `${rawWords[i]} ${rawWords[i + 1]}`,
          phyrexian: e.phyrexian,
          ipa: e.ipa,
          en: e.en,
          es: e.es,
          status: 'attested',
          class: e.class
        });
        i += 2;
        continue;
      }

      if (!w1 || STOP_ARTICLES.has(w1)) {
        i++;
        continue;
      }

      // Avoid duplicating mood marker if already added
      if ((w1 === 'is' || w1 === 'are' || w1 === 'es' || w1 === 'son') && tokens[0]?.phyrexian === 'xe') {
        i++;
        continue;
      }

      const res = this.lookupWord(rawWords[i]);
      if (res) {
        // Avoid double mood particle if first token already carries a mood marker
        if (tokens.length === 1 && tokens[0].status === 'particle' && /^(xe|xə|ta|ko|ba|wa|pi)\b/.test(res.phyrexian)) {
          tokens.shift();
        }
        tokens.push({
          source: rawWords[i],
          ...res
        });
      }
      i++;
    }

    const phiString = tokens.map(t => t.phyrexian).join(' ');
    const ipaString = tokens.map(t => t.ipa).join(' ');
    const attestedCount = tokens.filter(t => t.status !== 'loanword').length;
    const ratio = tokens.length ? attestedCount / tokens.length : 0;

    return {
      direction: 'to-phyrexian',
      input: raw,
      phyrexian: phiString,
      script: this.formatScript(phiString),
      ipa: ipaString,
      guide: ipaToGuide(ipaString),
      en: raw,
      es: raw,
      notes: ratio === 1
        ? '100% vocabulario y gramática Phyrexiana oficial.'
        : `${Math.round(ratio * 100)}% raíces Phyrexianas oficiales; el resto adaptado fonéticamente.`,
      tokens,
      attestedRatio: ratio
    };
  }

  /**
   * Translate Phyrexian -> English & Spanish
   */
  translateFromPhyrexian(inputText) {
    const raw = inputText.trim();
    if (!raw) return null;

    // 1. Check if it matches an official MTG card corpus entry (gibberish or regular)
    const stripped = raw.replace(/\s+/g, '');
    for (const card of this.corpus) {
      if ((card.gibberish && card.gibberish.includes(stripped) && stripped.length > 6) ||
          (card.regular && card.regular.includes(raw) && raw.length > 5)) {
        return {
          direction: 'from-phyrexian',
          input: raw,
          phyrexian: raw,
          script: this.formatScript(raw),
          ipa: raw,
          guide: ipaToGuide(raw),
          en: card.english,
          es: `[Carta MTG: ${card.name}] ${card.english}`,
          notes: `Matched official Magic: The Gathering corpus card (${card.name}). ${card.notes || ''}`,
          breakdown: card.breakdown,
          tokens: [],
          attestedRatio: 1
        };
      }
    }

    // 2. Check canonical Phyrexian phrases for clean round-trip translation
    const cleaned = raw.replace(/[\^.,!?|]/g, ' ').replace(/\s+/g, ' ').trim();
    const normPhi = cleaned.toLowerCase();
    for (const fp of FAMOUS_PHRASES) {
      if (fp.phyrexian.toLowerCase() === normPhi) {
        const parts = fp.phyrexian.split(/\s+/).map(p => {
          const e = this.byPhyrexian.get(p) || this.byPlural.get(p);
          return {
            source: p,
            phyrexian: p,
            ipa: e ? e.ipa : p,
            en: e ? e.en : p,
            es: e ? e.es : p,
            status: e && e.type === 'particle' ? 'particle' : 'attested',
            class: e ? e.class : 'root'
          };
        });
        return {
          direction: 'from-phyrexian',
          input: raw,
          phyrexian: fp.phyrexian,
          script: this.formatScript(fp.phyrexian),
          ipa: fp.ipa,
          guide: ipaToGuide(fp.ipa),
          en: fp.en,
          es: fp.es,
          notes: 'Frase canónica oficial de Nueva Pirexia.',
          tokens: parts,
          attestedRatio: 1
        };
      }
    }

    // 3. Token-by-token Phyrexian orthography decoding
    const parts = cleaned.split(/\s+/).filter(Boolean);
    const tokens = [];

    for (const part of parts) {
      const pLower = part.toLowerCase();
      let entry = this.byPhyrexian.get(pLower);
      let isPlural = false;

      if (!entry && this.byPlural.has(pLower)) {
        entry = this.byPlural.get(pLower);
        isPlural = true;
      }

      // Fuzzy match (e.g. ASCII approximation like "phyrx" -> "φyrx", "sholdred" -> "šøldrd")
      if (!entry) {
        const approx = adaptLoanword(pLower);
        entry = this.byPhyrexian.get(approx) || this.byPlural.get(approx);
      }

      if (!entry) {
        // Substring / root match for compound Phyrexian words
        for (const e of this.entries) {
          if (e.phyrexian.length >= 3 && pLower.includes(e.phyrexian)) {
            entry = e;
            break;
          }
        }
      }

      if (entry) {
        tokens.push({
          source: part,
          phyrexian: part,
          ipa: entry.ipa,
          en: isPlural ? `${entry.en} (pl.)` : entry.en,
          es: isPlural ? `${entry.es} (pl.)` : entry.es,
          status: isPlural ? 'inflected' : (entry.type === 'particle' ? 'particle' : 'attested'),
          class: entry.class,
          notes: entry.notes
        });
      } else {
        tokens.push({
          source: part,
          phyrexian: part,
          ipa: part,
          en: `[${part}]`,
          es: `[${part}]`,
          status: 'unknown',
          class: 'unknown',
          notes: 'Unattested morpheme or proper name'
        });
      }
    }

    const cleanGloss = (str) => (str || '')
      .replace(/\([^)]*\)/g, '')
      .split('/')[0]
      .trim();

    const enSentence = tokens
      .filter(t => t.status !== 'particle' || !['xe', 'xə'].includes(t.phyrexian))
      .map(t => cleanGloss(t.en))
      .filter(Boolean)
      .join(' ');
    const esSentence = tokens
      .filter(t => t.status !== 'particle' || !['xe', 'xə'].includes(t.phyrexian))
      .map(t => cleanGloss(t.es))
      .filter(Boolean)
      .join(' ');
    const ipaString = tokens.map(t => t.ipa).join(' ');
    const attestedCount = tokens.filter(t => t.status !== 'unknown').length;
    const ratio = tokens.length ? attestedCount / tokens.length : 0;

    return {
      direction: 'from-phyrexian',
      input: raw,
      phyrexian: cleaned,
      script: this.formatScript(cleaned),
      ipa: ipaString,
      guide: ipaToGuide(ipaString),
      en: enSentence || tokens.map(t => t.en).join(' '),
      es: esSentence || tokens.map(t => t.es).join(' '),
      notes: `${attestedCount}/${tokens.length} morfemas Phyrexianos identificados en el léxico.`,
      tokens,
      attestedRatio: ratio
    };
  }

  /**
   * Search dictionary in English, Spanish, or Phyrexian
   */
  searchDictionary(query, category = 'all') {
    const q = stripAccents((query || '').toLowerCase().trim());
    return this.entries.filter(e => {
      if (category !== 'all' && !e.class.includes(category) && e.type !== category) {
        return false;
      }
      if (!q) return true;
      return (
        e.phyrexian.toLowerCase().includes(q) ||
        e.ipa.toLowerCase().includes(q) ||
        stripAccents(e.en.toLowerCase()).includes(q) ||
        stripAccents(e.es.toLowerCase()).includes(q) ||
        (e.aliases && e.aliases.some(a => stripAccents(a).includes(q)))
      );
    });
  }
}

window.PhyrexianEngine = PhyrexianEngine;
window.adaptPhyrexianLoanword = adaptLoanword;
window.ipaToGuide = ipaToGuide;
