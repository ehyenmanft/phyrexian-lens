const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CSV_PATH = path.join(ROOT, 'www', 'data', 'phrx_words.csv');
const TSV_PATH = path.join(ROOT, 'www', 'data', 'phrx_raw.tsv');
const OUT_LEXICON = path.join(ROOT, 'www', 'data', 'lexicon.json');
const OUT_CORPUS = path.join(ROOT, 'www', 'data', 'corpus.json');

function parseCSV(text) {
  const rows = [];
  let row = [], cur = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') inQ = false;
      else cur += c;
    } else {
      if (c === '"') inQ = true;
      else if (c === ',') { row.push(cur); cur = ''; }
      else if (c === '\n') { row.push(cur.replace(/\r$/, '')); rows.push(row); row = []; cur = ''; }
      else cur += c;
    }
  }
  if (cur || row.length) { row.push(cur.replace(/\r$/, '')); rows.push(row); }
  return rows;
}

// Comprehensive English -> Spanish translation map for all 345 attested Phyrexian entries
const ES_MAP = {
  'Ajani': 'Ajani',
  'Avaricta': 'Avaricta',
  'Elesh': 'Elesh',
  'Gitaxias': 'Gitaxias',
  'Jace': 'Jace',
  'Jin': 'Jin',
  "K'rrik": "K'rrik",
  'Lukka': 'Lukka',
  'Nahiri': 'Nahiri',
  'Nissa': 'Nissa',
  'Norn': 'Norn',
  'Phyrexia (plane)': 'Pirexia (plano)',
  'Sheoldred': 'Sheoldred',
  'Urabrask': 'Urabrask',
  'Vorinclex': 'Vorinclex',
  'Vraska': 'Vraska',
  'Tamiyo': 'Tamiyo',
  'Yawgmoth': 'Yawgmoth',
  'Basic': 'Básico',
  'Legendary': 'Legendario',
  'Artifact': 'Artefacto',
  'Creature': 'Criatura',
  'Enchantment': 'Encantamiento',
  'Instant': 'Instantáneo',
  'Sorcery': 'Conjuro',
  'Land': 'Tierra',
  'Planeswalker': 'Caminante de planos',
  'Plains': 'Llanura',
  'Island': 'Isla',
  'Swamp': 'Pantano',
  'Mountain': 'Montaña',
  'Forest': 'Bosque',
  'Beast': 'Bestia',
  'Blinkmoth': 'Polilla parpadeante',
  'Elf': 'Elfo',
  'Equipment': 'Equipo',
  'Horror': 'Horror',
  'Human': 'Humano',
  'Minion': 'Esbirro',
  'Phyrexian': 'Pirexiano',
  'Praetor': 'Pretor',
  'Rogue': 'Pícaro',
  'Treasure': 'Tesoro',
  'Warrior': 'Guerrero',
  'Compleated': 'Perfeccionado / Compleat',
  'Deathtouch': 'Toque mortal',
  'Equip': 'Equipar',
  'Flash': 'Destello',
  'Flying': 'Vuela',
  'Haste': 'Prisa',
  'Infect': 'Infectar',
  'Lifelink': 'Vínculo vital',
  'Proliferate': 'Proliferar',
  'Swampwalk': 'Cruza pantanos',
  'Trample': 'Arrolla',
  'Toxic': 'Tóxico',
  'Vigilance': 'Vigilancia',
  'Battlefield': 'Campo de batalla',
  'Exile (zone)': 'Exilio (zona)',
  'Graveyard': 'Cementerio',
  'Hand': 'Mano',
  'Library': 'Biblioteca',
  'Zone': 'Zona',
  'Upkeep': 'Mantenimiento',
  'Combat': 'Combate',
  'End step': 'Paso final',
  'Step': 'Paso',
  'Turn': 'Turno',
  'Black': 'Negro',
  'Green': 'Verde',
  'Ability': 'Habilidad',
  'Attack': 'Atacar',
  'Block (action)': 'Bloquear',
  'Card': 'Carta',
  'Spell': 'Hechizo',
  'Color': 'Color',
  'Control': 'Controlar',
  'Copy': 'Copiar',
  'Cost': 'Coste',
  'Counter (action)': 'Contrarrestar',
  'Counter (marker)': 'Contador',
  'Create': 'Crear',
  'Damage': 'Daño',
  'Kill': 'Matar',
  'Discard': 'Descartar',
  'Draw': 'Robar (carta)',
  'Emblem': 'Emblema',
  'Exile/Reject': 'Exiliar / Rechazar',
  'Foil': 'Brillante / Foil',
  'Loyalty': 'Lealtad',
  'Mana': 'Maná',
  'Mill': 'Moler',
  'Opponent': 'Oponente',
  'Owner/Herder': 'Propietario / Pastor',
  'Pay': 'Pagar',
  'Permanent': 'Permanente',
  'Play/Cast': 'Jugar / Lanzar',
  'Player': 'Jugador',
  'Poison': 'Veneno',
  'Power': 'Poder / Fuerza',
  'Reveal': 'Mostrar / Revelar',
  'Sacrifice': 'Sacrificar',
  'Tap/Turn': 'Girar',
  'Target': 'Objetivo',
  'Token': 'Ficha',
  'Trigger': 'Disparar / Activar',
  'Type': 'Tipo',
  'Number': 'Número',
  'One': 'Uno',
  'Two': 'Dos',
  'Three': 'Tres',
  'Twice': 'Dos veces',
  'Half': 'Mitad',
  'Access': 'Acceso',
  'Activate': 'Activar',
  'Add': 'Añadir',
  'Agent': 'Agente',
  'Animist': 'Animista',
  'Annex': 'Anexo',
  'Apocalypse': 'Apocalipsis',
  'Arena': 'Arena',
  'Ascended': 'Ascendido',
  'Beg': 'Rogar / Suplicar',
  'Beginning': 'Comienzo / Inicio',
  'Behold': 'Contemplar / He aquí',
  'Betrayal': 'Traición',
  'Blighted': 'Marchito / Infectado',
  'Blood': 'Sangre',
  'Book': 'Libro',
  'Bottom': 'Fondo / Parte inferior',
  'Bound': 'Atado / Vinculado',
  'Break': 'Romper',
  'By': 'Por',
  'Cenobite': 'Cenobita',
  'Choose': 'Elegir',
  'Cleanse': 'Purificar / Limpiar',
  'Come': 'Venir',
  'Complete': 'Completar / Perfecto',
  'Crawler': 'Reptador',
  'Death': 'Muerte',
  'Dismember': 'Desmembrar',
  'Distribute': 'Distribuir',
  'Each': 'Cada',
  'Early': 'Temprano',
  'Embrace': 'Abrazo / Abrazar',
  'Equal': 'Igual',
  'Evolution': 'Evolución',
  'Fall': 'Caer',
  'Fast': 'Rápido',
  'Father': 'Padre',
  'Father of Machines': 'Padre de las Máquinas',
  'Fear': 'Miedo / Temor',
  'February': 'Febrero',
  'Fill': 'Llenar',
  'Flay': 'Desollar',
  'Flesh': 'Carne',
  'Get': 'Obtener / Recibir',
  'Gitaxian': 'Gitaxiano',
  'Glisten': 'Brillar / Relucir',
  'Glory*': 'Gloria',
  'Goal': 'Meta / Objetivo',
  'Great': 'Gran / Grande',
  'Heretic': 'Hereje',
  'Hidden': 'Oculto',
  'Hunger': 'Hambre',
  'Immortality': 'Inmortalidad',
  'Impurity': 'Impureza',
  'Less than (fewer)': 'Menos que',
  'Life': 'Vida',
  'Machine': 'Máquina',
  'Make, Work': 'Hacer / Trabajar / Obra',
  'Mind': 'Mente',
  'Mirrodin': 'Mirrodin',
  'More (than)': 'Más (que)',
  'Mother': 'Madre',
  'Mother of Machines (title)': 'Madre de las Máquinas',
  'Move': 'Mover',
  'Moth': 'Polilla',
  'Next': 'Siguiente',
  'New': 'Nuevo',
  'Nexus': 'Nexo',
  'Note': 'Nota',
  'Notebook': 'Cuaderno',
  'Offer': 'Ofrecer / Ofrenda',
  'Other': 'Otro',
  'Perfect(ion)': 'Perfección / Perfecto',
  'Process': 'Proceso',
  'Produce': 'Producir',
  'Psychosis': 'Psicosis',
  'Put': 'Poner',
  'Reduce': 'Reducir',
  'Resistence': 'Resistencia',
  'Return': 'Regresar / Volver',
  'Ruin': 'Ruina',
  'Sage': 'Sabio',
  'Sective': 'Secta / Sectario',
  'See': 'Ver',
  'Skin': 'Piel',
  'Son': 'Hijo',
  'Sow': 'Sembrar',
  'Spend': 'Gastar',
  'Splinter': 'Astilla / Astillar',
  'Sting': 'Aguijón / Picar',
  'Stop': 'Detener / Parar',
  'Subscribe': 'Suscribir',
  'Surrender': 'Rendir / Rendirse',
  'Surveilance': 'Vigilancia / Espionaje',
  'Suspect': 'Sospechar',
  'Testament': 'Testamento',
  'Times (multiplication)': 'Veces',
  'Unforgiving': 'Implacable',
  'Voice*': 'Voz',
  'Void': 'Vacío',
  'Walk': 'Caminar',
  'Welcome': 'Bienvenido / Bienvenida',
  'Whisper': 'Susurrar / Susurro',
  'World': 'Mundo',
  'Biomechanical being': 'Ser biomecánico',
  'Fire/Spread': 'Fuego / Propagar',
  'Fly': 'Volar',
  'Furnace': 'Horno / Forja',
  'Heal*': 'Sanar / Curar',
  'Language': 'Idioma / Lenguaje',
  'Limit': 'Límite',
  'Link': 'Vínculo / Enlace',
  'Oil': 'Aceite',
  'Organic being': 'Ser orgánico',
  'Progress*': 'Progreso',
  'Pure': 'Puro',
  'Ring': 'Anillo',
  'Sleeper': 'Durmiente',
  'Slow': 'Lento',
  'Smash/Hit': 'Aplastar / Golpear',
  'Sun': 'Sol',
  'Touch': 'Tocar / Toque',
  'Toughness': 'Resistencia / Dureza',
  'Tyrant': 'Tirano',
  'War': 'Guerra',
  'Weapon': 'Arma',
  'Advice': 'Consejo',
  'Agony': 'Agonía',
  'Ask': 'Preguntar / Pedir',
  'Astray': 'Extraviado / Perdido',
  'Blame': 'Culpa',
  'Boil': 'Hervir',
  'Carrier': 'Portador',
  'Carry': 'Llevar / Portar',
  'Cave': 'Cueva',
  'Circle': 'Círculo',
  'City': 'Ciudad',
  'Child/Newt': 'Niño / Cría',
  'Command': 'Orden / Mandar',
  'Corpse': 'Cadáver',
  'Corrupt': 'Corromper',
  'Creation': 'Creación',
  'Day': 'Día',
  'Debris': 'Escombros',
  'Defile': 'Profanar',
  'Defiler': 'Profanador',
  'Demon': 'Demonio',
  'Destroy': 'Destruir',
  'Doomed': 'Condenado',
  'Doomsday': 'Día del juicio',
  'Energy': 'Energía',
  'Engine': 'Motor',
  'Faith (belief)': 'Fe (creencia)',
  'Faith (trust)': 'Confianza',
  'Family': 'Familia',
  'Forged': 'Forjado',
  'Glory': 'Gloria',
  'Greet': 'Saludar / Hola',
  'Group': 'Grupo',
  'Guard': 'Guardia / Proteger',
  'Heal': 'Sanar / Curar',
  'Heart': 'Corazón',
  'Herd/Stock': 'Rebaño / Ganado',
  'Hulk': 'Mole / Coloso',
  'Ichor': 'Icor',
  'Immortal': 'Inmortal',
  'Imprison': 'Encarcelar',
  'Inevitable': 'Inevitable',
  'Intelligent': 'Inteligente',
  'Knight': 'Caballero',
  'Leave': 'Dejar / Salir',
  'Level': 'Nivel',
  'List': 'Lista',
  'Long': 'Largo',
  'Matrix': 'Matriz',
  'Metal': 'Metal',
  'Monster': 'Monstruo',
  'Mortal': 'Mortal',
  'Obliterate': 'Aniquilar / Obliterar',
  'Orthodox': 'Ortodoxo',
  'Persistent': 'Persistente',
  'Practice': 'Práctica / Practicar',
  'Predator': 'Depredador',
  'Prediction': 'Predicción',
  'Progress': 'Progreso',
  'Raid': 'Incursión / Asalto',
  'Repair': 'Reparar',
  'Research': 'Investigación / Investigar',
  'Rest': 'Descanso / Descansar',
  'Sister': 'Hermana',
  'Snow': 'Nieve',
  'Soft': 'Suave / Blando',
  'Song': 'Canción / Canto',
  'Source': 'Fuente / Origen',
  'Speak': 'Hablar',
  'Speaker': 'Orador / Hablante',
  'Stone': 'Piedra',
  'Study': 'Estudiar / Estudio',
  'Synthesis': 'Síntesis',
  'Think (inorganic)': 'Pensar (máquina)',
  'Think (organic)': 'Pensar (orgánico)',
  'Time': 'Tiempo',
  'Torture': 'Tortura',
  'Voice': 'Voz',
  'Vow': 'Voto / Juramento',
  'Way': 'Camino / Vía',
  'Will': 'Voluntad',
  'Worship': 'Adorar / Culto',
  'Dominaria': 'Dominaria',
  'Sylex': 'Sylex',
  'Rule': 'Regla / Gobernar',
  'Commandment': 'Mandamiento',
  'Apostle': 'Apóstol',
  'Rise': 'Alzarse / Surgir',
  'Fair Basilica': 'Basílica Justa',
  'Surgical Bay': 'Bahía Quirúrgica',
  'Face': 'Rostro / Cara',
  'Decree': 'Decreto',
  'Stun': 'Aturdir',
  'Allow/Ignore': 'Permitir / Ignorar',
  'Effect': 'Efecto',
  'Happen': 'Suceder / Ocurrir',
  'First': 'Primero',
  'Second': 'Segundo',
  'Third': 'Tercero',
  'Remaining': 'Restante',
  'Batteskull': 'Cráneo de batalla',
  'Mistake': 'Error',
  'Lose': 'Perder',
  'Despite': 'A pesar de',
  'False': 'Falso',
  'Power/Energize': 'Potenciar / Energizar'
};

// Official WotC Phyrexian grammatical particles, mood/tense markers & core function words
const GRAMMAR_ENTRIES = [
  { phyrexian: 'xe', ipa: 'xe', en: 'is / are (indicative)', es: 'es / son (indicativo)', class: 'particle', notes: 'Indicative mood marker — opens factual statements.', aliases: ['is', 'are', 'be', 'ser', 'estar', 'es', 'son', 'indicative'] },
  { phyrexian: 'xə', ipa: 'xə', en: 'do! (imperative)', es: '¡haz! (imperativo)', class: 'particle', notes: 'Imperative mood marker — opens commands and decrees.', aliases: ['do', 'must', 'imperative', 'orden', 'haz'] },
  { phyrexian: 'ba', ipa: 'ba', en: 'if', es: 'si (condicional)', class: 'particle', notes: 'Conditional mood particle.', aliases: ['if', 'si', 'whether'] },
  { phyrexian: 'wa', ipa: 'wa', en: 'when / whenever', es: 'cuando / siempre que', class: 'particle', notes: 'Temporal conditional particle.', aliases: ['when', 'whenever', 'cuando', 'siempre'] },
  { phyrexian: 'pi', ipa: 'pi', en: 'may / can', es: 'puede / poder', class: 'particle', notes: 'Permissive / potential mood marker.', aliases: ['may', 'can', 'could', 'puede', 'puedo', 'poder'] },
  { phyrexian: 'ni', ipa: 'ni', en: 'not / no', es: 'no (negación)', class: 'particle', notes: 'Negation particle.', aliases: ['not', 'no', 'never', 'nunca', 'sin', 'without'] },
  { phyrexian: 'ta', ipa: 'ta', en: 'was / were (past narrative)', es: 'fue / era (pasado narrativo)', class: 'particle', notes: 'Past-narrative tense marker (as in Phyrexian Scriptures).', aliases: ['was', 'were', 'did', 'fue', 'era', 'habia', 'past'] },
  { phyrexian: 'ko', ipa: 'ko', en: 'will / shall (future)', es: 'será / futuro', class: 'particle', notes: 'Future / inevitability marker.', aliases: ['will', 'shall', 'future', 'sera', 'seran', 'va'] },
  { phyrexian: 'ka', ipa: 'ka', en: 'must', es: 'debe / deber', class: 'particle', notes: 'Obligative mood marker.', aliases: ['must', 'should', 'debe', 'deber', 'hay que'] },
  { phyrexian: 'lo', ipa: 'lo', en: 'or', es: 'o', class: 'particle', notes: 'Disjunction particle.', aliases: ['or', 'o', 'u'] },
  { phyrexian: 'na', ipa: 'na', en: 'and', es: 'y / e', class: 'particle', notes: 'Conjunction particle.', aliases: ['and', 'y', 'e', 'with', 'con'] },
  { phyrexian: 'pe', ipa: 'pe', en: 'all / every', es: 'todo / todos', class: 'adjective', notes: 'Universal quantifier ("All Will Be One").', aliases: ['all', 'every', 'everything', 'everyone', 'todo', 'todos', 'toda', 'todas'] },
  { phyrexian: 'θi', ipa: 'θi', en: 'this / that', es: 'este / esto / ese', class: 'particle', notes: 'Demonstrative particle.', aliases: ['this', 'that', 'these', 'those', 'este', 'esta', 'esto', 'ese', 'esa', 'eso'] },
  { phyrexian: 'mə', ipa: 'mə', en: 'in / into / to', es: 'en / hacia / a', class: 'preposition', notes: 'Locative / directional particle.', aliases: ['in', 'into', 'to', 'at', 'from', 'en', 'a', 'hacia', 'de', 'desde', 'para'] },
  { phyrexian: 'ke', ipa: 'ke', en: 'of / collective', es: 'de / colectivo', class: 'particle', notes: 'Collective / possessive prefix (e.g. keθəɢð = world, collection of lands).', aliases: ['of', 'de', 'del'] },
  { phyrexian: 'əx', ipa: 'əx', en: 'un- / non- / opposite', es: 'des- / in- / opuesto', class: 'particle', notes: 'Antonym / inversion prefix (e.g. əxtunm = impurity).', aliases: ['un', 'non', 'anti', 'against', 'contra'] },
  { phyrexian: 'xə šdeχd', ipa: 'xə ʃdeχd', en: 'Hello / Welcome', es: 'Hola / Bienvenido', class: 'phrase', notes: 'Imperative greeting: "Be welcomed!"', aliases: ['hello', 'hi', 'greetings', 'hola', 'saludos', 'bienvenido', 'bienvenida'] },
  { phyrexian: 'xe pe φyrx \'ii', ipa: 'xe pe ɸyrx ʔii', en: 'All Will Be One', es: 'Todos Seremos Uno', class: 'phrase', notes: 'Iconic mantra of New Phyrexia.', aliases: ['all will be one', 'todos seremos uno', 'todo sera uno'] },
  { phyrexian: 'xə \'ečel\' mə φyrxkeθəɢð', ipa: 'xə ʔetʃelʔ mə ɸyrxkeθəɢð', en: 'Glory to Phyrexia', es: 'Gloria a Pirexia', class: 'phrase', notes: 'Ceremonial Phyrexian salute.', aliases: ['glory to phyrexia', 'gloria a pirexia', 'gloria a phyrexia'] },
  { phyrexian: 'šχa\'θ jɒ\'gmo\'θ jɒ\'gmo\'yθ', ipa: 'ʃχaʔθ jɒʔgmoʔθ jɒʔgmoʔyθ', en: 'Great Yawgmoth, Father of Machines', es: 'Gran Yawgmoth, Padre de las Máquinas', class: 'phrase', notes: 'From the Phyrexian Scriptures.', aliases: ['yawgmoth father of machines', 'padre de las maquinas'] }
];

// Build phonetic pronunciation helper from IPA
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
    .replace(/ʰ/g, 'h')
    .replace(/'/g, "'");
}

const rawCsv = fs.readFileSync(CSV_PATH, 'utf8').replace(/^\uFEFF/, '');
const csvRows = parseCSV(rawCsv);
const entries = [];
const seen = new Set();

for (let i = 1; i < csvRows.length; i++) {
  const r = csvRows[i];
  if (!r[0]) continue;
  const phyrexian = r[0].trim();
  const ipa = (r[1] || phyrexian).trim();
  const plural = r[2] && r[2] !== 'FALSE' ? r[2].trim() : null;
  const enRaw = (r[3] || '').trim();
  const root = (r[4] || '').trim();
  const composition = (r[5] || '').trim();
  const cls = (r[7] || 'noun').replace(/"/g, '').trim();
  const native = r[8] === 'TRUE';
  const notes = (r[9] || '').trim();
  const type = (r[10] || 'root').trim();
  const confidence = (r[11] || 'solid').trim();

  const es = ES_MAP[enRaw] || enRaw;
  const enClean = enRaw.replace(/\*$/, '').trim();
  const key = `${phyrexian}::${enClean}`;
  if (seen.has(key)) continue;
  seen.add(key);

  const aliases = new Set();
  for (const part of enClean.toLowerCase().split(/[\/,;()]+/)) {
    const p = part.trim();
    if (p && p.length > 1) aliases.add(p);
  }
  for (const part of es.toLowerCase().split(/[\/,;()]+/)) {
    const p = part.trim();
    if (p && p.length > 1) {
      aliases.add(p);
      aliases.add(p.normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
    }
  }
  if (enClean.toLowerCase().includes('phyrexia')) {
    aliases.add('phyrexia');
    aliases.add('pirexia');
  }

  entries.push({
    phyrexian,
    ipa,
    guide: ipaToGuide(ipa),
    plural,
    en: enClean,
    es,
    root,
    composition,
    class: cls,
    native,
    notes,
    type,
    confidence,
    aliases: [...aliases]
  });
}

// Add grammar & phrase entries
for (const g of GRAMMAR_ENTRIES) {
  entries.push({
    phyrexian: g.phyrexian,
    ipa: g.ipa,
    guide: ipaToGuide(g.ipa),
    plural: null,
    en: g.en,
    es: g.es,
    root: g.phyrexian,
    composition: '',
    class: g.class,
    native: true,
    notes: g.notes,
    type: g.class === 'phrase' ? 'phrase' : 'particle',
    confidence: 'solid',
    aliases: g.aliases
  });
}

// Parse corpus TSV (real MTG Phyrexian cards)
const rawTsv = fs.readFileSync(TSV_PATH, 'utf8').replace(/^\uFEFF/, '');
const tsvLines = rawTsv.trim().split(/\r?\n/);
const corpus = [];
for (let i = 1; i < tsvLines.length; i++) {
  const cols = tsvLines[i].split('\t');
  if (cols.length < 4) continue;
  const name = (cols[0] || '').trim();
  const gibberish = (cols[1] || '').trim();
  const regular = (cols[2] || '').trim();
  const english = (cols[3] || '').replace(/^"|"$/g, '').trim();
  const notes = (cols[4] || '').replace(/^"|"$/g, '').trim();
  const breakdown = (cols[5] || '').replace(/^"|"$/g, '').trim();
  if (!name || !english) continue;
  corpus.push({ name, gibberish, regular, english, notes, breakdown });
}

fs.writeFileSync(OUT_LEXICON, JSON.stringify({ version: '1.0.0', count: entries.length, entries }, null, 2), 'utf8');
fs.writeFileSync(OUT_CORPUS, JSON.stringify({ version: '1.0.0', count: corpus.length, cards: corpus }, null, 2), 'utf8');

console.log(`Built lexicon.json with ${entries.length} entries and corpus.json with ${corpus.length} cards.`);
