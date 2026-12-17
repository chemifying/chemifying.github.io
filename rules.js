/* rules.js – het regelboek (spiekbriefje). Alle regels komen uit de cursusbestanden:
   "Organische chemie op 1 blad" (OC1B), lesslides L1–L10, oefeningen L8–L9 met oplossingen, toets L5 met oplossingen. */
(function (G) {
const R = {};
R.stappenplan = {
  titel: 'Stappenplan: van tekening naar naam', bron: 'OC1B ①',
  stappen: [
    ['Zoek alle functionele groepen.', 'De groep met de hoogste prioriteit wordt het achtervoegsel. Er is maar één achtervoegsel: alle andere groepen worden voorvoegsel.'],
    ['Kies de hoofdketen (= stam).', 'a. bevat de hoofdgroep · b. bevat zo veel mogelijk C=C / C≡C · c. is de langste · d. bij gelijke lengte: de keten met de meeste vertakkingen. Een benzeenring is nooit deel van een keten → fenyl- of stam benzeen.'],
    ['Nummer de keten.', 'Laagste nummers, in deze volgorde: a. de hoofdgroep (bij –COOH, –CHO, –C≡N, –COX, –COO–, –CONH₂ is dat C = 1) · b. de meervoudige bindingen (C=C en C≡C samen; bij gelijkheid C=C eerst) · c. de substituenten (kleinste som van de plaatsnummers) · d. nog gelijk? Het eerste in het alfabet krijgt het laagste nummer.'],
    ['Voorvoegsels in alfabetische volgorde, elk met een plaatsnummer.', 'Gelijke groepen: di-, tri-, tetra-. Die tellen niet mee voor het alfabet; ook sec-, tert-, N- niet. iso- en cyclo- tellen wel mee.'],
    ['Schrijf de naam.', 'Z/E · voorvoegsels · stam · -aan/-een/-yn · achtervoegsel. Cijfer,cijfer (komma) · cijfer-letter (streepje).']
  ]
};
R.prioriteit = {
  titel: 'Prioriteit van functionele groepen (hoog → laag)', bron: 'OC1B ④',
  kop: ['#', 'Klasse', 'Groep', 'Achtervoegsel', 'Voorvoegsel', 'Voorbeeld'],
  rijen: [
    ['1', 'carbonzuur', '–COOH', '-zuur · -carbonzuur*', 'carboxy-', 'ethaanzuur'],
    ['2', 'anhydride', '–CO–O–CO–', '-zuuranhydride', '–', 'azijnzuuranhydride'],
    ['3', 'ester', '–COO–R', 'alkyl…-oaat', 'alkoxycarbonyl-', 'methylethanoaat'],
    ['4', 'zuurhalogenide', '–COX', '-oylhalogenide', 'halogeencarbonyl-', 'ethanoylchloride'],
    ['5', 'amide', '–CONH₂', '-amide · -carbonamide*', 'carbamoyl-', 'propaanamide'],
    ['6', 'nitril', '–C≡N', '-nitril · -carbonitril*', 'cyano-', 'butaannitril'],
    ['7', 'aldehyde', '–CHO', '-al', 'oxo- (cursus: aldo-)', 'butanal'],
    ['8', 'keton', 'C–CO–C', '-on', 'oxo-', 'propanon'],
    ['9', 'alcohol / fenol', '–OH', '-ol', 'hydroxy-', 'butaan-2-ol'],
    ['10', 'thiol', '–SH', '-thiol', 'mercapto- (sulfanyl-)', 'ethaanthiol'],
    ['11', 'amine', '–NH₂', '-amine', 'amino-', 'propylamine'],
    ['12', 'alkeen / alkyn', 'C=C / C≡C', '-een / -yn (in de stam)', '', 'but-2-een'],
    ['13', 'alkaan', 'C–C', '-aan', 'alkyl-', 'hexaan']
  ],
  noot: '* op een ring (of bij 3+ groepen): -carbonzuur, -carbonitril, -carbonamide; dan telt de C van de groep niet mee in de stam. Altijd voorvoegsel (nooit achtervoegsel): ether → alkoxy- · halogeen → fluor-, chloor-, broom-, jood- · nitro- · alkyl → methyl-… · fenyl-.'
};
R.stammen = {
  titel: 'Stammen, telwoorden en alkylgroepen', bron: 'OC1B ③',
  kop: ['C', 'Stam', 'C', 'Stam', 'Telwoord'],
  rijen: [['1', 'meth', '6', 'hex', '2 di (bis)'], ['2', 'eth', '7', 'hept', '3 tri (tris)'], ['3', 'prop', '8', 'oct', '4 tetra (tetrakis)'], ['4', 'but', '9', 'non', '5 penta'], ['5', 'pent', '10', 'dec', '6 hexa'], ['', '', '12', 'dodec', ''], ['', '', '16 / 18', 'hexadec / octadec', '']],
  alkyl: [['methyl', 'CH₃–'], ['ethyl', 'CH₃CH₂–'], ['propyl', 'CH₃CH₂CH₂–'], ['isopropyl', '(CH₃)₂CH–'], ['butyl', 'CH₃(CH₂)₃–'], ['isobutyl', '(CH₃)₂CHCH₂–'], ['sec-butyl', 'CH₃CH₂CH(CH₃)–'], ['tert-butyl', '(CH₃)₃C–'], ['vinyl', 'CH₂=CH–'], ['fenyl', 'C₆H₅–'], ['benzyl', 'C₆H₅CH₂–']],
  noot: 'bis/tris gebruik je voor samengestelde groepen. Toegelaten triviale alkaannamen: isobutaan (2-methylpropaan), isopentaan (2-methylbutaan), neopentaan (2,2-dimethylpropaan), n-pentaan (n- = onvertakt). "Isopropaan" bestaat niet, "isopropyl" wel.'
};
R.schrijfwijze = {
  titel: 'Schrijfwijze', bron: 'OC1B ① stap 5, B; slides L3, L5, oefeningen L8',
  regels: [
    'Cijfers onderling met een komma (2,2,3-), cijfer en letter met een streepje (2-methyl).',
    'De klinker "a" vóór een medeklinker blijft: hexaandizuur, ethaandiol, butaandion. Vóór een klinker valt hij weg: butaan + ol → butanol, butaan + al → butanal.',
    'Twee schrijfwijzen zijn allebei goed: de oudere van de slides (2-butanol, 2-buteen, 4-hexeen-3-on, 1,3-butadieen) en de nieuwere (butaan-2-ol, but-2-een, hex-4-een-3-on, buta-1,3-dieen). De app aanvaardt beide.',
    'Groep op C1 (CHO, COOH, CN, COX, CONH₂): geen plaatsnummer (butanal, niet 1-butanal).',
    'Eén groep op een ring: geen plaatsnummer (methylcyclohexaan, chloorbenzeen, cyclohexanol).',
    'Bij etheen, propeen, propyn, ethanol, propanon, butanon en dergelijke is het plaatsnummer overbodig. Vanaf buteen moet je de plaats vermelden: but-1-een = 1-buteen.',
    'Ester: eerst de alkylgroep op de O, dan het zuur met -oaat, in één woord (methylethanoaat; met een streepje als er een cijfer volgt: methyl-3-chloorbutanoaat).',
    'Aminen: naam alkylamine (propylamine); groepen op N krijgen N- (N-methylethylamine). Ook toegelaten: alkaanamine (propaanamine, butaan-2-amine).',
    'Trema: de cursus schrijft benzoëzuur, diëthylether, maleïnezuur. In de modus Normaal en Mild mag de trema weg.'
  ]
};
R.stereo = {
  titel: 'Stereo-aanduiding: Z/E en cis/trans', bron: 'OC1B A (alkenen), L2',
  regels: [
    'Z/E vóór de naam: Z = zusammen (de zwaarste groepen aan dezelfde kant), E = entgegen (tegenover elkaar).',
    'cis/trans bij eenvoudige gevallen (elk C-atoom van de C=C draagt één groep en één H): cis = Z, trans = E.',
    'Kan het niet (twee gelijke groepen op één C), dan vermeld je niets.',
    'Schrijfwijzen die de app aanvaardt: (E)-2-buteen, E-2-buteen, (E)-but-2-een, trans-2-buteen, trans-but-2-een.',
    'Bij alkynen bestaat geen Z/E.'
  ]
};
R.aromaten = {
  titel: 'Aromaten', bron: 'OC1B A (aromaten), L9, oefeningen L9',
  regels: [
    'Eén groep: groep + benzeen (ethylbenzeen, nitrobenzeen, chloorbenzeen) of de triviale naam als stam (tolueen, fenol, aniline, benzoëzuur, benzaldehyde, benzonitril, styreen). Geen plaatsnummer.',
    'Twee groepen: o- (1,2), m- (1,3), p- (1,4) of met nummers (4-chloorfenol = p-chloorfenol).',
    'Meer groepen: nummers. De groep van de triviale stamnaam krijgt nummer 1; nummer daarna de kortste weg rond de ring (laagste plaatsnummers).',
    'Welke triviale stam? De groep met de hoogste prioriteit: –COOH (benzoëzuur) > –C≡N (benzonitril) > –CHO (benzaldehyde) > –OH (fenol) > –NH₂ (aniline) > –CH₃ (tolueen).',
    'Als substituent: fenyl (C₆H₅–), benzyl (C₆H₅CH₂–). Benzylalcohol (fenylmethanol) is geen fenol: de OH zit niet op de ring.',
    'Aromaat = vlak, cyclisch, 4n+2 π-elektronen (Hückel).'
  ]
};
R.klassen = [
  { id: 'alkaan', naam: 'Alkanen', les: 'L1', herkennen: 'enkel C–C en C–H (verzadigd), CnH2n+2', regels: ['Langste keten = stam + -aan; bij gelijke lengte: meeste vertakkingen.', 'Nummer zodat de vertakkingen de kleinste som krijgen.', 'Vertakkingen = alkyl (-yl), alfabetisch.', 'Gelijke groepen: di-, tri-, tetra-.'], vb: ['2,4-dimethylhexaan', '3-ethyl-2,4-dimethylhexaan'], fout: ['1,1,1,2-tetramethylbutaan → 2,2,3-trimethylpentaan', '3-isopropylhexaan → 3-ethyl-2-methylhexaan (langere/meer vertakte keten)'] },
  { id: 'cyclo', naam: 'Cycloalkanen', les: 'L1', herkennen: 'ring van C’s, CnH2n', regels: ['cyclo + alkaan.', 'Meerdere groepen: laagste nummers, alfabetisch: 1-ethyl-3-methylcyclohexaan.', 'Eén groep: geen nummer (methylcyclohexaan).', 'cis/trans mogelijk (cis-1,2-cyclohexaandiol).'], vb: ['methylcyclohexaan', '1-ethyl-3-methylcyclohexaan'], fout: ['1-methylcyclohexaan → methylcyclohexaan'] },
  { id: 'alkeen', naam: 'Alkenen', les: 'L2', herkennen: 'C=C, CnH2n', regels: ['Stam + -een (2 C=C: -dieen, 3: -trieen).', 'De keten moet de C=C bevatten (is dus niet altijd de langste).', 'C=C krijgt het laagste nummer (= laagste C van de binding).', 'Vanaf buteen de plaats vermelden: but-1-een = 1-buteen.', 'Z/E vóór de naam; cis/trans bij eenvoudige gevallen.', 'Gecumuleerd C=C=C (alleen) · geconjugeerd C=C–C=C.'], vb: ['(E)-but-2-een = trans-2-buteen', '2-methylbuta-1,3-dieen (isopreen)', '2-ethylbut-1-een'], fout: [] },
  { id: 'alkyn', naam: 'Alkynen', les: 'L2', herkennen: 'C≡C (rechte lijn, sp, 180°), CnH2n−2', regels: ['Stam + -yn.', 'Alkeen + alkyn samen: de naam eindigt op -een-yn.', 'Laagste nummers voor alle meervoudige bindingen samen; bij gelijkheid krijgt de C=C voorrang.'], vb: ['but-1-yn', '3-methylpent-1-een-4-yn'], fout: [] },
  { id: 'halogeen', naam: 'Halogeenalkanen', les: 'L1', herkennen: '–F, –Cl, –Br, –I', regels: ['Altijd voorvoegsel: fluor-, chloor-, broom-, jood-.', 'Alfabetisch tussen de alkylgroepen.'], vb: ['chloormethaan', '2-broombutaan'], fout: [] },
  { id: 'alcohol', naam: 'Alcoholen', les: 'L3', herkennen: '–OH op een C zonder =O', regels: ['Stam + -ol; de keten moet de OH dragen; nummer vanaf het eind dichtst bij OH.', 'Meer OH: -diol, -triol (de "a" van de stam blijft: ethaandiol).', 'OH gaat vóór C=C bij de nummering: prop-2-een-1-ol, ethenol (= vinylalcohol).', 'Is er een hogere groep: hydroxy-.', 'Zout: -olaat / alkoxide (natriumethanolaat = natriumethoxide).', 'Primair/secundair/tertiair = OH op een C met 1/2/3 C-buren.', 'Radicofunctionele naam alkylalcohol: NIET kennen (L3).'], vb: ['butaan-2-ol = 2-butanol', 'ethaan-1,2-diol (glycol)', 'propaan-1,2,3-triol (glycerol)'], fout: [] },
  { id: 'fenol', naam: 'Fenolen', les: 'L3, L9', herkennen: '–OH rechtstreeks op een benzeenring', regels: ['fenol = benzenol = hydroxybenzeen.', 'C met OH = 1; o (1,2), m (1,3), p (1,4).', 'Catechol (1,2-diol), resorcinol (1,3), hydrochinon (1,4), cresol (methylfenol), pikrinezuur (2,4,6-trinitrofenol).'], vb: ['3-methylfenol = m-cresol', '4-chloorfenol = p-chloorfenol'], fout: ['6-chloorfenol → 2-chloorfenol'] },
  { id: 'thiol', naam: 'Thiolen', les: 'L4', herkennen: '–SH', regels: ['Substitutief: stam + -thiol (ethaanthiol).', 'Radicofunctioneel: alkyl + mercaptaan (ethylmercaptaan).', 'Zout: -thiolaat (kaliumethaanthiolaat).', 'Lager dan alcohol → mercapto-: 4-mercaptopentaan-1-ol.'], vb: ['ethaanthiol = ethylmercaptaan'], fout: [] },
  { id: 'ether', naam: 'Ethers en sulfiden', les: 'L4', herkennen: 'O tussen twee C, geen =O', regels: ['Substitutief: alkoxy-alkaan; de langste rest is de stam (methoxyethaan, propoxypentaan, ethoxyethaan).', 'Radicofunctioneel: beide groepen alfabetisch + ether (butylmethylether, diethylether).', 'Thioether R–S–R\': sulfide (dimethylsulfide).'], vb: ['methoxyethaan = ethylmethylether'], fout: [] },
  { id: 'aldehyde', naam: 'Aldehyden', les: 'L5', herkennen: 'C=O op het eind van de keten', regels: ['Stam + -al; C van CHO = C1 (geen nummer nodig).', 'Triviaal: formaldehyde (methanal), acetaldehyde (ethanal), butyraldehyde; Griekse letters α, β… bij triviale namen.', 'Lager in rang: oxo- (4-oxopentanal).', 'Onverzadigd: but-2-enal.'], vb: ['2-methylpropanal', '3-chloorpentanal'], fout: ['1-butanal → butanal', '2-ethylpropanal → 2-methylbutanal'] },
  { id: 'keton', naam: 'Ketonen', les: 'L5', herkennen: 'C=O in de keten', regels: ['Stam + -on, C=O krijgt het laagste nummer.', '2× C=O: -dion.', 'Radicofunctioneel: twee groepen alfabetisch + keton (methylpropylketon, difenylketon = benzofenon).', 'Lager in rang: oxo-.'], vb: ['pentaan-2-on = methylpropylketon', '4-hexeen-3-on', '2,4-pentaandion'], fout: ['4-pentanon → 2-pentanon', 'propylethylketon → ethylpropylketon'] },
  { id: 'carbonzuur', naam: 'Carbonzuren', les: 'L6', herkennen: 'C(=O)OH', regels: ['Langste keten met COOH + -zuur; C van COOH = C1.', '2× COOH: -dizuur (hexaandizuur).', 'Op een ring of 3+ COOH: -carbonzuur (C telt niet).', 'Andere groepen: hydroxy-, oxo-, amino-, chloor-…', 'Zout: -zuur → -oaat (natriumethanoaat = natriumacetaat).', 'Acylgroep R–CO–: -oyl (ethanoyl = acetyl).'], vb: ['butaanzuur (boterzuur)', '2-hydroxypropaanzuur (melkzuur)', 'cyclohexaancarbonzuur'], fout: [] },
  { id: 'zuurhalogenide', naam: 'Zuurhalogeniden', les: 'L7', herkennen: 'C(=O)–Cl/Br', regels: ['Stam + -oyl + halogenide (ethanoylbromide); of zuurnaam + halogenide (azijnzuurbromide, acetylchloride).'], vb: ['ethanoylchloride = acetylchloride'], fout: [] },
  { id: 'ester', naam: 'Esters', les: 'L7', herkennen: 'C(=O)–O–C', regels: ['Eerst de alkylgroep op de O, dan het zuur met -oaat, in één woord.', 'Het =O-deel is het zuur.'], vb: ['methylethanoaat = methylacetaat', 'ethylbutanoaat', 'fenyl-2-methylpropanoaat'], fout: [] },
  { id: 'anhydride', naam: 'Zuuranhydriden', les: 'L7', herkennen: 'C(=O)–O–C(=O)', regels: ['Zuurnaam + anhydride: azijnzuuranhydride (ethaanzuuranhydride).', 'Twee verschillende zuren: alfabetisch (azijnzuur-mierenzuuranhydride).'], vb: ['3-methylbutaanzuuranhydride'], fout: [] },
  { id: 'amide', naam: 'Amiden', les: 'L7', herkennen: 'C(=O)–N', regels: ['Stam + -amide (propaanamide); op een ring -carbonamide.', 'Groepen op N krijgen N-: N-methylethanamide.'], vb: ['propaanamide', 'N-methylethanamide', '3-ethylcyclopentaancarbonamide'], fout: [] },
  { id: 'nitril', naam: 'Nitrillen', les: 'L8', herkennen: 'C≡N', regels: ['Stam + -nitril, het C van CN telt mee en is C1 (butaannitril).', 'Op een ring: -carbonitril (C telt niet).', 'Ook: alkyl + cyanide (methylcyanide = ethaannitril).', 'Lager in rang: cyano-. 2× CN: -dinitril.'], vb: ['3-ethylhexaannitril', 'cyclopentaancarbonitril', 'propeennitril (acrylonitril)'], fout: ['4-methylbutaannitril → pentaannitril', '2-propylbutaannitril → 2-ethylhexaannitril'] },
  { id: 'amine', naam: 'Aminen', les: 'L8', herkennen: 'N zonder =O ernaast', regels: ['Primair: alkyl + amine (propylamine = propaanamine).', 'Symmetrisch: di/tri (dimethylamine).', 'Asymmetrisch: langste groep = stam, andere met N- (N-methylethylamine).', 'Hogere groep aanwezig: amino-.', 'Primair/secundair/tertiair = 1/2/3 C op N; quaternair: R₄N⁺.'], vb: ['2-methylpropylamine', 'butaan-2-amine (2-butylamine)', 'N-propyl-2-methylbutylamine'], fout: ['N-ethylmethylamine → N-methylethylamine'] },
  { id: 'nitro', naam: 'Nitroverbindingen', les: 'L8', herkennen: '–NO₂ op C', regels: ['Enkel voorvoegsel nitro-.', 'Nitroglycerine is een ester, géén nitroverbinding.'], vb: ['nitromethaan', '2-nitropropaan', '2,4,6-trinitrotolueen (TNT)'], fout: [] },
  { id: 'aromaat', naam: 'Aromaten', les: 'L9', herkennen: 'benzeenring (zeshoek, 3 C=C)', regels: R.aromaten.regels, vb: ['ethylbenzeen', '4-methylaniline (p-toluidine)', '3,5-dibroomtolueen'], fout: ['1,5-dichloorbenzeen → 1,3-dichloorbenzeen', '2-aminobenzeen → aniline'] },
  { id: 'poly', naam: 'Polyfunctionele moleculen', les: 'L5–L7', herkennen: 'meerdere functionele groepen', regels: ['Hoogste groep = achtervoegsel, de rest voorvoegsels.'], vb: ['3-hydroxybut-2-eenzuur', '3-oxobutanal', '2-oxopropaanzuur', 'methyl-3-chloor-2-hydroxy-2-methylbutanoaat'], fout: [] }
];
R.triviaal = {
  titel: 'Triviale namen om te kennen', bron: 'OC1B C',
  rijen: [['ethyleen', 'etheen'], ['acetyleen', 'ethyn'], ['alleen', 'propadieen'], ['isopreen', '2-methylbuta-1,3-dieen'], ['glycol', 'ethaan-1,2-diol'], ['glycerol', 'propaan-1,2,3-triol'], ['vinylalcohol', 'ethenol'],
    ['formaldehyde · acetaldehyde', 'methanal · ethanal'], ['aceton', 'propanon'], ['benzofenon', 'difenylketon'], ['acetonitril', 'ethaannitril'], ['maleïnezuur / fumaarzuur', '(Z) / (E)-buteendizuur'],
    ['mierenzuur', 'methaanzuur'], ['azijnzuur', 'ethaanzuur'], ['propionzuur', 'propaanzuur'], ['boterzuur', 'butaanzuur'], ['palmitinezuur / stearinezuur', 'C16 / C18-zuur'], ['oxaalzuur · malonzuur', 'ethaandizuur · propaandizuur'],
    ['barnsteenzuur · glutaarzuur · adipinezuur', 'butaan- · pentaan- · hexaandizuur'], ['acrylzuur · crotonzuur', 'propeenzuur · but-2-eenzuur'], ['melkzuur', '2-hydroxypropaanzuur'], ['citroenzuur', '2-hydroxypropaan-1,2,3-tricarbonzuur'], ['glycine', '2-aminoethaanzuur'],
    ['acetaat · oxalaat · succinaat', 'zouten (-oaat)'], ['tolueen', 'methylbenzeen'], ['cumeen', 'isopropylbenzeen'], ['styreen', 'vinylbenzeen'], ['fenol', 'hydroxybenzeen'], ['aniline', 'aminobenzeen'], ['benzoëzuur', 'benzeencarbonzuur'],
    ['catechol · resorcinol · hydrochinon', '1,2- · 1,3- · 1,4-benzeendiol'], ['cresol', 'methylfenol'], ['pikrinezuur', '2,4,6-trinitrofenol'], ['TNT', '2,4,6-trinitrotolueen'], ['acrylonitril', 'propeennitril'], ['cadaverine · putrescine', 'pentaan-1,5- · butaan-1,4-diamine'],
    ['p-toluidine', '4-methylaniline'], ['pyridine · furaan · pyrrool · imidazool · thiazool', 'heteroaromaten (L9)'], ['naftaleen · antraceen · fenantreen · bifenyl · indeen', 'meerkernige aromaten (L9)']]
};
R.fouten = {
  titel: 'Typische fouten uit de oefeningen en toetsen', bron: 'OC1B A/B, toets L5 B5, oefeningen L8–L9 deel C',
  rijen: [
    ['1,1,1,2-tetramethylbutaan', '2,2,3-trimethylpentaan', 'Niet de langste keten: een methyl op C1 verlengt de keten.'],
    ['3-isopropylhexaan', '3-ethyl-2-methylhexaan', 'Even lange ketens: kies de keten met de meeste vertakkingen.'],
    ['isopropaan', 'isobutaan / 2-methylpropaan', '"Isopropaan" bestaat niet, "isopropyl" wel.'],
    ['4-pentanon', '2-pentanon', 'De carbonylgroep krijgt het laagst mogelijke nummer.'],
    ['1-butanal', 'butanal', 'Een aldehyde staat altijd op C1: het nummer laat je weg.'],
    ['2-ethylpropanal', '2-methylbutanal', 'Niet de langste keten: de ethyl hoort bij de hoofdketen.'],
    ['propylethylketon', 'ethylpropylketon', 'Radicofunctioneel: de alkylgroepen alfabetisch.'],
    ['4-methylbutaannitril', 'pentaannitril', 'De methyl op het eind verlengt de hoofdketen.'],
    ['2-propylbutaannitril', '2-ethylhexaannitril', 'Kies de langste keten mét het C van –CN.'],
    ['N-ethylmethylamine', 'N-methylethylamine', 'De langste alkylgroep is de stam.'],
    ['6-chloorfenol', '2-chloorfenol (o-chloorfenol)', 'Nummer zo dat de plaatsnummers zo laag mogelijk zijn.'],
    ['1,5-dichloorbenzeen', '1,3-dichloorbenzeen (m-)', 'Nummer de kortste weg rond de ring.'],
    ['2-aminobenzeen', 'aniline (aminobenzeen)', 'Eén groep op een ring krijgt geen nummer.'],
    ['1-methylcyclohexaan', 'methylcyclohexaan', 'Eén groep op een ring krijgt geen nummer.']
  ]
};
R.alfabet = { titel: 'Alfabetische volgorde', bron: 'OC1B ① stap 4, B', regels: ['di-, tri-, tetra-, sec-, tert- en N- tellen niet mee voor het alfabet.', 'iso-, cyclo- en neo- tellen wel mee (isopropyl staat bij de i).', 'Voorbeeld: 3-ethyl-2,2-dimethyl… (e vóór m).', 'Radicofunctionele namen: de groepen ook alfabetisch (ethylmethylether, ethylpropylketon).', 'Let op: bij aminen schrijft de cursus de N-groep vooraan: N-propyl-2-methylbutylamine (de app aanvaardt ook de alfabetische vorm 2-methyl-N-propylbutylamine).'] };
R.hoofdketen = { titel: 'Keuze van de hoofdketen', bron: 'OC1B ① stap 2, B', regels: R.stappenplan.stappen[1][1].split(' · ') };
R.nummering = { titel: 'Nummering', bron: 'OC1B ① stap 3, B', regels: ['a. laagste nummer voor de hoofdgroep (C van –COOH, –CHO, –C≡N, –COX, –COO–, –CONH₂ is altijd C1)', 'b. laagste nummers voor de meervoudige bindingen samen (bij gelijkheid krijgt C=C voorrang)', 'c. kleinste som van de plaatsnummers van de voorvoegsels', 'd. nog gelijk: het eerste voorvoegsel in het alfabet krijgt het laagste nummer', 'Benzeen: de groep van de triviale stam = 1, dan de kortste weg rond de ring.'] };
G.RULES = R;
if (typeof module !== 'undefined') module.exports = R;
})(typeof window !== 'undefined' ? window : globalThis);
