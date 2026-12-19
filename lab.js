/* lab.js – chemische achtergrondkennis voor de nieuwe schermen: kleuren per functionele groep,
   hoofdgroep van een tekening, eigenschappen per stofklasse en feiten over bekende stoffen.
   Werkt ook in Node (tests). */
(function (G) {
'use strict';
const Chem = G.Chem;
const Lab = {};

/* functionele groepen: sleutel van Chem.groups → id, label, kleur (CSS-variabele) */
Lab.FG = {
  '–COOH (carbonzuur)': ['carbonzuur', 'carbonzuur', '--g-zuur'],
  '–COO⁻ (carboxylaat)': ['zout', 'carboxylaat', '--g-zuur'],
  '–CO–O–CO– (anhydride, per C=O)': ['anhydride', 'zuuranhydride', '--g-zuur'],
  '–COO– (ester)': ['ester', 'ester', '--g-co'],
  '–COX (zuurhalogenide)': ['zuurhalogenide', 'zuurhalogenide', '--g-co'],
  '–CONH– (amide)': ['amide', 'amide', '--g-n'],
  '–C≡N (nitril)': ['nitril', 'nitril', '--g-n'],
  '–CHO (aldehyde)': ['aldehyde', 'aldehyde', '--g-co'],
  'C=O (keton)': ['keton', 'keton', '--g-co'],
  '–OH (alcohol)': ['alcohol', 'alcohol', '--g-o'],
  '–OH (fenol)': ['fenol', 'fenol', '--g-o'],
  '–SH (thiol)': ['thiol', 'thiol', '--g-s'],
  '–NH₂ (amine)': ['amine1', 'primair amine', '--g-n'],
  '–NH– (amine)': ['amine23', 'secundair amine', '--g-n'],
  'N< (amine)': ['amine23', 'tertiair amine', '--g-n'],
  '–NO₂ (nitro)': ['nitro', 'nitro', '--g-n'],
  '–O– (ether)': ['ether', 'ether', '--g-o'],
  '–S– (sulfide)': ['sulfide', 'sulfide', '--g-s'],
  'C=C': ['alkeen', 'C=C (alkeen)', '--g-cc'],
  'C≡C': ['alkyn', 'C≡C (alkyn)', '--g-cc'],
  'halogeen': ['halogeen', 'halogeen', '--g-hal'],
  'benzeenring': ['benzeen1', 'benzeenring', '--g-ar']
};
const PRIO = ['–COOH (carbonzuur)', '–COO⁻ (carboxylaat)', '–CO–O–CO– (anhydride, per C=O)', '–COO– (ester)', '–COX (zuurhalogenide)', '–CONH– (amide)', '–C≡N (nitril)', '–CHO (aldehyde)', 'C=O (keton)', '–OH (fenol)', '–OH (alcohol)', '–SH (thiol)', '–NH₂ (amine)', '–NH– (amine)', 'N< (amine)', 'C=C', 'C≡C', '–O– (ether)', '–S– (sulfide)', '–NO₂ (nitro)', 'halogeen', 'benzeenring'];
Lab.groupsOf = g => Chem.groups(Chem.prepare(g));
/* id van de belangrijkste groep (hoogste prioriteit) of 'alkaan' */
Lab.mainGroupId = function (g) {
  const gr = Lab.groupsOf(g);
  for (const k of PRIO) if (gr[k]) return Lab.FG[k][0];
  return Chem.prepare(g).atoms.some(a => a.el !== 'C') ? 'anders' : 'alkaan';
};
Lab.chips = function (gr) {
  const keys = PRIO.filter(k => gr[k]);
  if (!keys.length) return '<span class="fgc" style="--c:var(--g-kw)">alleen C–C en C–H (alkaan)</span>';
  return keys.map(k => '<span class="fgc" style="--c:var(' + Lab.FG[k][2] + ')">' + Lab.FG[k][1] + (gr[k] > 1 ? ' ×' + gr[k] : '') + '</span>').join(' ');
};
Lab.colorOf = id => { for (const k in Lab.FG) if (Lab.FG[k][0] === id) return 'var(' + Lab.FG[k][2] + ')'; return 'var(--g-kw)'; };

/* algemene eigenschappen per stofklasse (hoofdgroep van de oefendatabank) */
Lab.KLAS = {
  alkaan: ['Alkanen', 'Apolair: enkel londonkrachten. Het kookpunt stijgt met de ketenlengte; vertakken verlaagt het kookpunt. Onoplosbaar in water, wel in apolaire oplosmiddelen.', 'Brandstoffen (aardgas, lpg, benzine), smeermiddelen, paraffine.'],
  halogeen: ['Halogeenalkanen', 'Polaire C–X-binding (behalve C–I nauwelijks). Hogere kookpunten dan het alkaan door de grotere massa. Slecht oplosbaar in water. Reageren via substitutie (SN1/SN2) en eliminatie.', 'Oplosmiddelen, koelmiddelen (vroeger cfk’s), grondstof voor synthese.'],
  alkeen: ['Alkenen', 'Apolair, kookpunten vergelijkbaar met alkanen. De π-binding is reactief: additie van H₂, X₂, HX en H₂O. Rond C=C geen vrije draaibaarheid, dus cis/trans- (Z/E-)isomerie mogelijk.', 'Grondstof voor kunststoffen (polyetheen, polypropeen), rijpingshormoon (etheen).'],
  dieen: ['Alkadiënen', 'Twee C=C-bindingen; geconjugeerde diënen (afwisselend dubbel-enkel-dubbel) zijn extra stabiel en geven 1,2- en 1,4-additie.', 'Synthetisch rubber (1,3-butadieen, isopreen).'],
  alkyn: ['Alkynen', 'Lineair rond C≡C (sp, 180°). Additiereacties zoals alkenen. Een eindstandig alkyn (C≡C–H) is zwak zuur.', 'Lassen en snijden (ethyn), synthese.'],
  eenyn: ['Alkenen en alkynen samen', 'Zowel C=C als C≡C in één keten. In de naam komt -een vóór -yn.', 'Vooral als tussenproduct in synthese.'],
  cyclo: ['Cycloalkanen', 'Ringvormige alkanen (CₙH₂ₙ). Kleine ringen (3–4 C) staan onder ringspanning; cyclohexaan is spanningsvrij in de stoelvorm.', 'Oplosmiddel (cyclohexaan), grondstof voor nylon.'],
  alcohol: ['Alcoholen', 'De –OH-groep vormt waterstofbruggen: veel hogere kookpunten dan alkanen van gelijke massa. Korte alcoholen mengen volledig met water. Primair → aldehyde → zuur bij oxidatie, secundair → keton.', 'Oplosmiddel, ontsmetting, brandstof, dranken (ethanol).'],
  polyol: ['Polyolen', 'Meerdere –OH-groepen: zeer veel waterstofbruggen, dus hoog kookpunt, stroperig en goed oplosbaar in water.', 'Antivries (glycol), cosmetica en voeding (glycerol).'],
  fenol: ['Fenolen', '–OH rechtstreeks op een benzeenring. Zwak zuur (sterker dan alcoholen) door resonantie in het fenolaation. Waterstofbruggen.', 'Ontsmetting, harsen (bakeliet), geneesmiddelen.'],
  ether: ['Ethers', 'C–O–C: polair maar geen H op O, dus geen waterstofbruggen onderling. Kookpunt laag (zoals alkanen), wel H-bruggen met water. Weinig reactief.', 'Oplosmiddel (diethylether, THF), vroeger narcose.'],
  sulfide: ['Sulfiden (thioethers)', 'C–S–C, de zwavelanaloog van een ether. Vaak een sterke geur.', 'Geur- en smaakstoffen, rubbervulkanisatie (S–S-bruggen).'],
  thiol: ['Thiolen', '–SH: zwakkere waterstofbruggen dan –OH, dus lagere kookpunten dan de alcohol. Zeer sterke, onaangename geur. Oxideren tot disulfiden.', 'Geurstof in aardgas, eiwitten (cysteïne).'],
  aldehyde: ['Aldehyden', 'Polaire C=O aan het einde van de keten (–CHO): dipool-dipoolkrachten, geen H-bruggen onderling. Makkelijk te oxideren tot carbonzuur (Tollens, Fehling). Nucleofiele additie.', 'Conservering (formol), harsen, geurstoffen (vanilline, benzaldehyde).'],
  keton: ['Ketonen', 'C=O midden in de keten: polair, dipool-dipoolkrachten. Niet makkelijk te oxideren (verschil met aldehyde). Nucleofiele additie.', 'Oplosmiddel (aceton), synthese.'],
  carbonzuur: ['Carbonzuren', '–COOH: zwak zuur (Kz ≈ 10⁻⁵), vormt dimeren via waterstofbruggen: zeer hoge kookpunten. Korte zuren mengen met water en ruiken scherp. Vormen esters met alcoholen.', 'Azijn (ethaanzuur), conserveermiddelen, zepen (lange vetzuren).'],
  dicarbonzuur: ['Dicarbonzuren', 'Twee –COOH-groepen: vaak vaste stoffen met een hoog smeltpunt, goed oplosbaar in water.', 'Nylon (hexaandizuur), voedingszuren.'],
  ester: ['Esters', 'Ontstaan uit een carbonzuur en een alcohol (verestering, evenwicht). Geen H-bruggen onderling: lagere kookpunten dan het zuur. Typische fruitgeur. Hydrolyse (verzeping met base).', 'Geur- en smaakstoffen, oplosmiddel, vetten (triglyceriden), polyester.'],
  zuurhalogenide: ['Zuurhalogeniden', '–COCl/–COBr: zeer reactief, reageren heftig met water (hydrolyse tot zuur). Uitstekende grondstof om esters en amiden te maken.', 'Synthese in het labo en de industrie.'],
  anhydride: ['Zuuranhydriden', '–CO–O–CO–: reactief, hydrolyseren tot twee zuren. Worden gebruikt om acylgroepen in te bouwen.', 'Synthese van aspirine (azijnzuuranhydride).'],
  amide: ['Amiden', '–CONH₂: sterke waterstofbruggen, hoge smelt- en kookpunten. Bijna niet basisch door resonantie met C=O. De amidebinding is de peptidebinding in eiwitten.', 'Eiwitten, nylon, geneesmiddelen (paracetamol).'],
  amine1: ['Primaire aminen', '–NH₂: zwakke base (neemt H⁺ op). Waterstofbruggen (zwakker dan bij alcoholen). Korte aminen ruiken naar vis.', 'Kleurstoffen, geneesmiddelen, grondstof voor amiden.'],
  amine23: ['Secundaire en tertiaire aminen', 'Stikstof met 2 of 3 koolstofgroepen. Tertiaire aminen hebben geen N–H en vormen onderling geen waterstofbruggen.', 'Geneesmiddelen, katalysatoren, oplosmiddelen.'],
  nitril: ['Nitrillen', '–C≡N: sterk polair, hoge kookpunten voor hun massa. Hydrolyse geeft een carbonzuur, reductie een amine.', 'Oplosmiddel (acetonitril), kunststoffen (acrylvezels).'],
  nitro: ['Nitroverbindingen', '–NO₂: sterk polair en elektronenzuigend. Veel nitroverbindingen zijn explosief. Reductie geeft een amine.', 'Springstoffen (TNT), grondstof voor aniline.'],
  zout: ['Zouten', 'Ionaire verbindingen (bv. natriumcarboxylaat): vaste stoffen met hoog smeltpunt, goed oplosbaar in water.', 'Zeep (natriumzouten van vetzuren), conserveermiddelen.'],
  benzeen1: ['Aromaten', 'Benzeenring: 6 gedelokaliseerde π-elektronen, extra stabiel. Geen additie maar elektrofiele aromatische substitutie. Apolair.', 'Grondstof voor kunststoffen, kleurstoffen en geneesmiddelen.'],
  heteroarom: ['Heterocyclische en meerkernige aromaten', 'Aromatische ringen met N, O of S in de ring, of meerdere gefuseerde ringen.', 'DNA-basen, geneesmiddelen, kleurstoffen.']
};
Lab.KLAS.benzeen2 = Lab.KLAS.benzeen1; Lab.KLAS.benzeen3 = Lab.KLAS.benzeen1; Lab.KLAS.vertakt = Lab.KLAS.alkaan;

/* bekende stoffen: [smeltpunt °C, kookpunt °C, toestand bij 25 °C, oplosbaarheid in water, toepassingen/weetje]
   Waarden bij 1 atm (afgerond). null = niet zinvol (ontleedt of sublimeert). */
Lab.FEIT = {
  methaan: [-182, -162, 'gas', 'zeer slecht', 'Hoofdbestanddeel van aardgas. Sterk broeikasgas.'],
  ethaan: [-183, -89, 'gas', 'zeer slecht', 'Bestanddeel van aardgas; grondstof voor etheen.'],
  propaan: [-188, -42, 'gas', 'zeer slecht', 'Lpg, gasflessen voor barbecue en camping.'],
  butaan: [-138, -1, 'gas', 'zeer slecht', 'Gas in aanstekers en campingbranders.'],
  pentaan: [-130, 36, 'vloeistof', 'onoplosbaar', 'Oplosmiddel; blaasmiddel voor isolatieschuim.'],
  hexaan: [-95, 69, 'vloeistof', 'onoplosbaar', 'Oplosmiddel om olie uit zaden te extraheren.'],
  heptaan: [-91, 98, 'vloeistof', 'onoplosbaar', 'Referentiestof met octaangetal 0.'],
  '2,2,4-trimethylpentaan': [-107, 99, 'vloeistof', 'onoplosbaar', 'Iso-octaan: referentiestof met octaangetal 100.'],
  cyclohexaan: [6.5, 81, 'vloeistof', 'onoplosbaar', 'Oplosmiddel; grondstof voor nylon.'],
  etheen: [-169, -104, 'gas', 'zeer slecht', 'Grondstof voor polyetheen (PE); plantenhormoon dat fruit laat rijpen.'],
  propeen: [-185, -48, 'gas', 'zeer slecht', 'Grondstof voor polypropeen (PP).'],
  ethyn: [null, -84, 'gas', 'slecht', 'Acetyleen: brandt met een zeer hete vlam (lassen en snijden). Sublimeert bij −84 °C.'],
  '1,3-butadieen': [-109, -4, 'gas', 'zeer slecht', 'Grondstof voor synthetisch rubber (autobanden).'],
  benzeen: [5.5, 80, 'vloeistof', 'zeer slecht', 'Grondstof voor kunststoffen en kleurstoffen. Kankerverwekkend.'],
  methylbenzeen: [-95, 111, 'vloeistof', 'onoplosbaar', 'Tolueen: oplosmiddel in verf en lijm.'],
  vinylbenzeen: [-31, 145, 'vloeistof', 'onoplosbaar', 'Styreen: grondstof voor polystyreen (piepschuim).'],
  naftaleen: [80, 218, 'vast', 'onoplosbaar', 'Vroeger in mottenballen; sublimeert langzaam (typische geur).'],
  chloormethaan: [-97, -24, 'gas', 'matig', 'Grondstof voor siliconen.'],
  dichloormethaan: [-97, 40, 'vloeistof', 'matig', 'Oplosmiddel voor extracties in het labo.'],
  trichloormethaan: [-64, 61, 'vloeistof', 'slecht', 'Chloroform: oplosmiddel, vroeger verdovingsmiddel.'],
  tetrachloormethaan: [-23, 77, 'vloeistof', 'zeer slecht', 'Vroeger blusmiddel en oplosmiddel; nu verboden (giftig, ozonafbrekend).'],
  methanol: [-98, 65, 'vloeistof', 'mengbaar', 'Oplosmiddel en brandstof. Giftig: kan blindheid veroorzaken.'],
  ethanol: [-114, 78, 'vloeistof', 'mengbaar', 'Alcohol in dranken; ontsmetting; biobrandstof.'],
  '1-propanol': [-126, 97, 'vloeistof', 'mengbaar', 'Oplosmiddel.'],
  '2-propanol': [-89, 82, 'vloeistof', 'mengbaar', 'Isopropylalcohol: ontsmettingsmiddel en reinigingsmiddel.'],
  '1-butanol': [-89, 118, 'vloeistof', 'matig', 'Oplosmiddel in lakken.'],
  'ethaan-1,2-diol': [-13, 197, 'vloeistof', 'mengbaar', 'Glycol: antivries in koelvloeistof; grondstof voor PET-flessen.'],
  '1,2,3-propaantriol': [18, 290, 'vloeistof (stroperig)', 'mengbaar', 'Glycerol: in cosmetica, zeep en voeding (E422).'],
  fenol: [41, 182, 'vast', 'matig', 'Eerste ontsmettingsmiddel in de chirurgie (Lister); grondstof voor bakeliet.'],
  ethoxyethaan: [-116, 35, 'vloeistof', 'matig', 'Diethylether: oplosmiddel, vroeger narcosemiddel. Zeer brandbaar.'],
  methanal: [-92, -19, 'gas', 'zeer goed', 'Formaldehyde: als oplossing (formol) om weefsels te bewaren; harsen voor spaanplaat.'],
  ethanal: [-123, 20, 'vloeistof', 'mengbaar', 'Aceetaldehyde: ontstaat in je lever uit ethanol (oorzaak van de kater).'],
  benzaldehyde: [-26, 178, 'vloeistof', 'slecht', 'Geur van bittere amandelen; aroma in voeding.'],
  propanon: [-95, 56, 'vloeistof', 'mengbaar', 'Aceton: nagellakremover en oplosmiddel.'],
  butanon: [-86, 80, 'vloeistof', 'goed', 'Oplosmiddel in lijm en lak.'],
  methaanzuur: [8, 101, 'vloeistof', 'mengbaar', 'Mierenzuur: in de beet van mieren en in brandnetels; ontkalker.'],
  ethaanzuur: [17, 118, 'vloeistof', 'mengbaar', 'Azijnzuur: azijn is een oplossing van ±5 % ethaanzuur in water.'],
  propaanzuur: [-21, 141, 'vloeistof', 'mengbaar', 'Conserveermiddel tegen schimmels in brood (E280).'],
  butaanzuur: [-8, 164, 'vloeistof', 'mengbaar', 'Boterzuur: geur van ranzige boter en zweet.'],
  benzoëzuur: [122, 249, 'vast', 'slecht', 'Conserveermiddel in frisdrank en sauzen (E210).'],
  hexaandizuur: [152, 337, 'vast', 'matig', 'Adipinezuur: grondstof voor nylon-6,6.'],
  ethylethanoaat: [-84, 77, 'vloeistof', 'matig', 'Ethylacetaat: oplosmiddel in nagellakremover en lijm; fruitige geur.'],
  methylamine: [-93, -6, 'gas', 'zeer goed', 'Visgeur; grondstof voor geneesmiddelen en pesticiden.'],
  aniline: [-6, 184, 'vloeistof', 'matig', 'Grondstof voor kleurstoffen (indigo) en polyurethaan.'],
  ethaannitril: [-45, 82, 'vloeistof', 'mengbaar', 'Acetonitril: oplosmiddel in de HPLC-analyse.'],
  nitrobenzeen: [6, 211, 'vloeistof', 'slecht', 'Grondstof voor aniline; amandelgeur maar giftig.'],
  ethaanthiol: [-148, 35, 'vloeistof', 'matig', 'Wordt aan aardgas toegevoegd zodat je een lek ruikt.'],
  '2-hydroxybenzoëzuur': [159, null, 'vast', 'slecht', 'Salicylzuur: tegen acne en wratten; grondstof voor aspirine.'],
  '2-hydroxypropaanzuur': [18, null, 'vloeistof (stroperig)', 'mengbaar', 'Melkzuur: ontstaat in spieren en bij melkverzuring (yoghurt).'],
  ethaandizuur: [190, null, 'vast', 'goed', 'Oxaalzuur: in rabarber en spinazie; ontleedt bij verhitting.'],
  methylbenzoaat: [-12, 199, 'vloeistof', 'slecht', 'Geurstof in parfums.'],
  '(3-methylbutyl)ethanoaat': [-78, 142, 'vloeistof', 'slecht', 'Isoamylacetaat: geur van banaan (en van peerdrups).'],
  '2,4,6-trinitrotolueen': [80, null, 'vast', 'zeer slecht', 'TNT: springstof; ontleedt bij verhitting (rond 240 °C) in plaats van te koken.'],
  propaannitril: [-92, 97, 'vloeistof', 'goed', 'Oplosmiddel en grondstof.']
};
Lab.feit = function (m) {
  const names = [m.namen.voorkeur].concat(m.namen.aanvaard || [], m.namen.triviaal || []);
  for (const n of names) if (Lab.FEIT[n]) return Lab.FEIT[n];
  return null;
};
/* eenvoudige, controleerbare eigenschappen uit de structuur */
Lab.derived = function (g) {
  const p = Chem.prepare(g), adj = Chem.adjacency(p);
  let don = 0, acc = 0;
  p.atoms.forEach((a, i) => {
    const s = adj[i].reduce((x, e) => x + e.o, 0), h = Chem.implicitH(a.el, a.charge || 0, s);
    if ((a.el === 'O' || a.el === 'N') && h > 0) don += h;
    if (a.el === 'O' || (a.el === 'N' && !(a.charge > 0))) acc++;
  });
  return { hbd: don, hba: acc, hbruggen: don > 0 };
};

G.Lab = Lab;
if (typeof module !== 'undefined') module.exports = Lab;
})(typeof window !== 'undefined' ? window : globalThis);
