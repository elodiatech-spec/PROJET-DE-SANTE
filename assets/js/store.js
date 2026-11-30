/* ==========================================================================
   store.js — État applicatif, persistance et sélecteurs calculés
   Source de données : jeu de démonstration local, ou Google Sheets via
   un script Apps Script publié en application web (voir docs/).
   ========================================================================== */

const STORAGE_KEY = 'elodiatech.plateforme.v4';

/**
 * Identifiant unique pour un élément créé dans l'interface.
 * Le compteur est indispensable : deux créations dans la même milliseconde
 * produiraient sinon le même identifiant, et la seconde écraserait la première
 * dans la feuille Google Sheets.
 */
let _sequence = 0;
function idUnique(prefixe) {
  _sequence += 1;
  return prefixe + Date.now().toString(36) + _sequence.toString(36);
}

/* --------------------------------------------------------------------------
   Utilitaires de date
   -------------------------------------------------------------------------- */
const Dates = {
  /** Ajoute n jours à une date et renvoie une chaîne ISO (AAAA-MM-JJ). */
  addDays(date, n) {
    const d = new Date(date);
    d.setDate(d.getDate() + n);
    return d.toISOString().slice(0, 10);
  },
  today() {
    return new Date().toISOString().slice(0, 10);
  },
  /** Nombre de jours entre aujourd'hui et une date ISO (négatif = passé). */
  daysUntil(iso) {
    if (!iso) return null;
    const ms = new Date(iso + 'T00:00:00') - new Date(Dates.today() + 'T00:00:00');
    return Math.round(ms / 86400000);
  },
  format(iso, opts) {
    if (!iso) return '—';
    const d = new Date(iso + (iso.length === 10 ? 'T00:00:00' : ''));
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('fr-FR', opts || { day: '2-digit', month: 'short', year: 'numeric' });
  },
  formatLong(iso) {
    return Dates.format(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  },
};

/* --------------------------------------------------------------------------
   Génération du jeu de démonstration
   -------------------------------------------------------------------------- */

/**
 * Prestations actives pour une formule donnée.
 *
 * `typeStructure` ('MSP' ou 'CDS') écarte les formalités propres à l'autre
 * type — l'engagement de conformité ne concerne que les centres de santé.
 * `modeleJuridique` ('sisa', 'assoc'), quand il est connu, départage les
 * prestations qui portent `modeles` : un centre de santé porté par une
 * collectivité n'a pas d'association à déclarer. Inconnu, `types` décide.
 * Sans type, aucun filtrage : le catalogue complet du périmètre.
 */
function prestationsDeFormule(codeFormule, typeStructure, modeleJuridique) {
  const formule = FORMULES[codeFormule];
  if (!formule) return [];
  return PRESTATIONS.filter((p) => formule.lots.includes(p.lot) && prestationApplicable(p, typeStructure, modeleJuridique));
}

function prestationApplicable(p, typeStructure, modeleJuridique) {
  if (!typeStructure) return true;
  if (p.modeles && modeleJuridique && MODELES_JURIDIQUES[modeleJuridique]) return p.modeles.includes(modeleJuridique);
  return !p.types || p.types.includes(typeStructure);
}

/** État d'une prestation encore jamais suivie : « À faire », sauf exception du catalogue. */
function etatInitialPrestation(presta, echeance = '') {
  return { statut: presta.statutDefaut || 'a_faire', echeance, dateRealisation: '', note: '', livrableUrl: '' };
}

/**
 * Construit l'état des prestations d'un projet.
 * Les prestations validées reçoivent une échéance passée, calculée depuis le
 * démarrage ; les autres un rétroplanning à partir d'aujourd'hui.
 * @param {string} codeFormule
 * @param {string} dateDebut      date ISO de démarrage
 * @param {number} nbValidees     nombre de prestations déjà validées
 * @param {object} overrides      { P12: 'bloque', ... }
 * @param {string[]} retards      identifiants dont l'échéance est dépassée
 */
function seedPrestations(codeFormule, dateDebut, nbValidees, overrides = {}, retards = []) {
  const actives = prestationsDeFormule(codeFormule);
  const etat = {};
  let curseurPasse = 0;
  let curseurFutur = 0;

  actives.forEach((p, i) => {
    let statut;
    if (i < nbValidees) statut = 'valide';
    else if (i === nbValidees) statut = 'a_valider';
    else if (i <= nbValidees + 2) statut = 'en_cours';
    else statut = 'a_faire';

    if (p.statutDefaut) statut = p.statutDefaut;
    if (overrides[p.id]) statut = overrides[p.id];

    let echeance;
    if (statut === 'valide') {
      curseurPasse += p.jours;
      echeance = Dates.addDays(dateDebut, curseurPasse);
    } else if (retards.includes(p.id)) {
      echeance = Dates.addDays(Dates.today(), -Math.max(5, p.jours));
    } else {
      curseurFutur += p.jours;
      echeance = Dates.addDays(Dates.today(), curseurFutur);
    }

    etat[p.id] = {
      statut, echeance,
      // Le jeu de démonstration n'a pas de vraie date de réalisation à
      // proposer : une validée en emprunte une plausible à son échéance.
      dateRealisation: statut === 'valide' ? echeance : '',
      note: '', livrableUrl: '', majLe: Dates.today(),
    };
  });

  return etat;
}

function demoProjets() {
  const t = new Date();
  const iso = (moisEcoules) => {
    const d = new Date(t);
    d.setMonth(d.getMonth() - moisEcoules);
    return d.toISOString().slice(0, 10);
  };

  return [
    {
      id: 'msp-fort-de-france',
      nom: 'MSP Santé Caraïbes',
      type: 'MSP',
      ville: 'Fort-de-France',
      departement: 'Martinique (972)',
      adresse: '124 avenue de la Liberté, 97232 Le Lamentin',
      coords: [14.615, -61.002],
      reference: 'MSP-972-0048',
      formule: 'F3',
      options: { immobilier: true },
      modeleJuridique: 'sisa',
      dateDebut: iso(9),
      client: { nom: 'Dr Marc Dubois', fonction: 'Médecin généraliste · porteur du projet', email: 'm.dubois@msp-caraibes.fr', tel: '0696 00 00 00', indicatif: '596' },
      consultant: { nom: 'ARNOBE Frédéric', email: 'frederic.arnobe@elodiatech.fr' },
      equipe: 9,
      surface: 280,
      gdocProjetSante: 'https://docs.google.com/document/d/EXEMPLE_MSP_CARAIBES/edit',
      driveUrl: 'https://drive.google.com/drive/folders/EXEMPLE_MSP_CARAIBES',
      siteUrl: '',
      notes: '',
      prestations: seedPrestations('F3', iso(9), 24, { P32: 'en_cours', P27: 'bloque' }, ['P27']),
    },
    {
      id: 'msp-pointe-a-pitre',
      nom: 'MSP Archipel',
      type: 'MSP',
      ville: 'Pointe-à-Pitre',
      departement: 'Guadeloupe (971)',
      adresse: '8 rue Frébault, 97110 Pointe-à-Pitre',
      coords: [16.2412, -61.5344],
      reference: 'MSP-971-0112',
      formule: 'F2',
      options: { immobilier: true },
      modeleJuridique: 'sisa',
      dateDebut: iso(5),
      client: { nom: 'Dr Aline Mercier', fonction: 'Médecin généraliste · coordinatrice', email: 'a.mercier@msp-archipel.fr', tel: '0690 00 00 00', indicatif: '590' },
      consultant: { nom: 'ARNOBE Frédéric', email: 'frederic.arnobe@elodiatech.fr' },
      equipe: 6,
      surface: 195,
      gdocProjetSante: 'https://docs.google.com/document/d/EXEMPLE_MSP_ARCHIPEL/edit',
      driveUrl: 'https://drive.google.com/drive/folders/EXEMPLE_MSP_ARCHIPEL',
      siteUrl: '',
      notes: '',
      prestations: seedPrestations('F2', iso(5), 15, {}, ['P21']),
    },
    {
      id: 'cds-gros-morne',
      nom: 'Centre de Santé Nord',
      type: 'CDS',
      ville: 'Gros-Morne',
      departement: 'Martinique (972)',
      adresse: '15 rue Schoelcher, 97213 Gros-Morne',
      coords: [14.7333, -61.0167],
      reference: 'CDS-972-0031',
      formule: 'F1',
      options: { immobilier: false },
      modeleJuridique: 'assoc',
      dateDebut: iso(2),
      client: { nom: 'Mme Sophie Rivière', fonction: 'Directrice · structure gestionnaire', email: 's.riviere@cds-nord.fr', tel: '0696 11 22 33', indicatif: '596' },
      consultant: { nom: 'ARNOBE Frédéric', email: 'frederic.arnobe@elodiatech.fr' },
      equipe: 12,
      surface: 240,
      gdocProjetSante: 'https://docs.google.com/document/d/EXEMPLE_CDS_NORD/edit',
      driveUrl: 'https://drive.google.com/drive/folders/EXEMPLE_CDS_NORD',
      siteUrl: '',
      notes: '',
      prestations: seedPrestations('F1', iso(2), 7),
    },
    {
      id: 'cds-cayenne',
      nom: 'Centre de Santé Amazonie',
      type: 'CDS',
      ville: 'Cayenne',
      departement: 'Guyane (973)',
      adresse: '42 avenue du Général de Gaulle, 97300 Cayenne',
      coords: [4.9224, -52.3135],
      reference: 'CDS-973-0007',
      formule: 'F2',
      options: { immobilier: false },
      modeleJuridique: 'assoc',
      dateDebut: iso(1),
      client: { nom: 'Dr Paul Anselme', fonction: 'Médecin coordonnateur', email: 'p.anselme@cds-amazonie.fr', tel: '0694 00 00 00', indicatif: '594' },
      consultant: { nom: 'ARNOBE Frédéric', email: 'frederic.arnobe@elodiatech.fr' },
      equipe: 8,
      surface: 310,
      gdocProjetSante: '',
      driveUrl: '',
      siteUrl: '',
      notes: '',
      prestations: seedPrestations('F2', iso(1), 4),
    },
  ];
}

function demoDonnees() {
  const projets = demoProjets();
  const j = (n) => Dates.addDays(Dates.today(), n);

  return {
    projets,
    documents: {
      'msp-fort-de-france': [
        { id: 'doc1', nom: 'Projet_de_sante_MSP_Caraibes_V4.pdf', cat: 'Projet', type: 'pdf', taille: '4,2 Mo', date: j(-26), auteur: 'ARNOBE Frédéric', url: '', piece: 'D07' },
        { id: 'doc2', nom: 'Statuts_SISA_signes.pdf', cat: 'Juridique', type: 'pdf', taille: '1,1 Mo', date: j(-61), auteur: 'ARNOBE Frédéric', url: '', piece: 'D02' },
        { id: 'doc3', nom: 'Dossier_ARS_depot.zip', cat: 'ARS', type: 'zip', taille: '18,4 Mo', date: j(-40), auteur: 'ARNOBE Frédéric', url: '' },
        { id: 'doc4', nom: 'Plan_financement_triennal.xlsx', cat: 'Finances', type: 'xls', taille: '286 Ko', date: j(-18), auteur: 'ARNOBE Frédéric', url: '', piece: 'D08' },
        { id: 'doc5', nom: 'Plans_execution_BPE.pdf', cat: 'Immobilier', type: 'pdf', taille: '12,7 Mo', date: j(-33), auteur: 'ArchiSanté Caraïbes', url: '' },
        { id: 'doc6', nom: 'Charte_graphique_MSP.pdf', cat: 'Identité', type: 'pdf', taille: '6,8 Mo', date: j(-9), auteur: 'Studio ElodiaTech', url: '' },
      ],
      'msp-pointe-a-pitre': [
        { id: 'doc7', nom: 'Diagnostic_territorial_971.pdf', cat: 'Projet', type: 'pdf', taille: '3,4 Mo', date: j(-52), auteur: 'ARNOBE Frédéric', url: '' },
        { id: 'doc8', nom: 'Projet_de_sante_V2_travail.docx', cat: 'Projet', type: 'doc', taille: '780 Ko', date: j(-6), auteur: 'ARNOBE Frédéric', url: '' },
      ],
      'cds-gros-morne': [
        { id: 'doc9', nom: 'Questionnaire_faisabilite.pdf', cat: 'Projet', type: 'pdf', taille: '520 Ko', date: j(-48), auteur: 'Sophie Rivière', url: '' },
        { id: 'doc10', nom: 'Analyse_besoins_sante_Nord.pdf', cat: 'Projet', type: 'pdf', taille: '2,9 Mo', date: j(-11), auteur: 'ARNOBE Frédéric', url: '' },
      ],
      'cds-cayenne': [
        { id: 'doc11', nom: 'Compte_rendu_cadrage.pdf', cat: 'Projet', type: 'pdf', taille: '410 Ko', date: j(-14), auteur: 'ARNOBE Frédéric', url: '' },
      ],
    },
    signatures: {
      'msp-fort-de-france': [
        { id: 'sig1', titre: "Mandat d'accompagnement ElodiaTech", desc: "Devis et mandat d'accompagnement Formule 3.", statut: 'signe', date: j(-255), url: '' },
        { id: 'sig2', titre: 'Statuts constitutifs SISA', desc: 'Acte constitutif à déposer au greffe du tribunal de commerce.', statut: 'signe', date: j(-190), url: '' },
        { id: 'sig3', titre: 'Projet de santé — validation équipe', desc: "Validation collégiale du projet de santé avant transmission à l'ARS.", statut: 'signe', date: j(-30), url: '' },
        { id: 'sig4', titre: 'Contrat ACI (CPAM)', desc: "Contrat tripartite d'engagement interprofessionnel.", statut: 'a_signer', date: '', url: '' },
        { id: 'sig5', titre: 'Convention CCAS Le Lamentin', desc: "Convention de partenariat avec le centre communal d'action sociale.", statut: 'a_signer', date: '', url: '' },
      ],
      'msp-pointe-a-pitre': [
        { id: 'sig6', titre: "Mandat d'accompagnement ElodiaTech", desc: 'Devis et mandat Formule 2.', statut: 'signe', date: j(-150), url: '' },
        { id: 'sig7', titre: 'Statuts constitutifs SISA', desc: 'Statuts en attente de signature des associés.', statut: 'a_signer', date: '', url: '' },
      ],
      'cds-gros-morne': [
        { id: 'sig8', titre: "Mandat d'accompagnement ElodiaTech", desc: 'Devis et mandat Formule 1.', statut: 'signe', date: j(-60), url: '' },
      ],
      'cds-cayenne': [
        { id: 'sig9', titre: "Mandat d'accompagnement ElodiaTech", desc: 'Devis et mandat Formule 2.', statut: 'signe', date: j(-28), url: '' },
      ],
    },
    messages: {
      'msp-fort-de-france': [
        { id: 'm1', auteur: 'ARNOBE Frédéric', role: 'expert', texte: "Bonjour Docteur, le dossier ARS a bien été déposé. Nous sommes en attente de l'accusé de réception.", date: j(-12) },
        { id: 'm2', auteur: 'Dr Marc Dubois', role: 'client', texte: "Parfait, merci. Où en est le contrat ACI ?", date: j(-11) },
        { id: 'm3', auteur: 'ARNOBE Frédéric', role: 'expert', texte: "Le contrat ACI est prêt et déposé sur le parapheur électronique. Il attend votre signature.", date: j(-10) },
      ],
      'msp-pointe-a-pitre': [
        { id: 'm4', auteur: 'ARNOBE Frédéric', role: 'expert', texte: "Le diagnostic territorial est finalisé, vous pouvez le consulter dans vos Documents.", date: j(-8) },
      ],
      'cds-gros-morne': [
        { id: 'm5', auteur: 'ARNOBE Frédéric', role: 'expert', texte: "Bonjour, l'analyse des besoins de santé est terminée. Je vous propose une visio la semaine prochaine.", date: j(-5) },
      ],
      'cds-cayenne': [
        { id: 'm6', auteur: 'ARNOBE Frédéric', role: 'expert', texte: "Bienvenue sur votre espace de suivi. Le questionnaire de faisabilité est disponible.", date: j(-14) },
      ],
    },
    evenements: {
      'msp-fort-de-france': [
        { id: 'e1', titre: 'Comité de pilotage mensuel', type: 'echange', canal: 'visio', date: j(4), heure: '14:30', lieu: '', lien: 'https://meet.google.com/exemple-copil' },
        { id: 'e2', titre: 'Commission ARS — instruction du dossier', type: 'jalon', canal: '', date: j(21), heure: '09:00', lieu: 'ARS Martinique', lien: '' },
        { id: 'e3', titre: 'Livraison de la maquette du site internet', type: 'livrable', canal: '', date: j(12), heure: '', lieu: '', lien: '' },
        { id: 'e4', titre: 'Formation équipe — logiciel métier', type: 'formation', canal: '', date: j(35), heure: '09:00', lieu: 'Sur site', lien: '' },
      ],
      'msp-pointe-a-pitre': [
        { id: 'e5', titre: 'Atelier rédaction — exercice coordonné', type: 'echange', canal: 'visio', date: j(6), heure: '18:00', lieu: '', lien: 'https://meet.google.com/exemple-atelier' },
        { id: 'e6', titre: 'Clôture du dépôt FEDER', type: 'jalon', canal: '', date: j(18), heure: '23:59', lieu: 'Portail e-Synergie', lien: '' },
      ],
      'cds-gros-morne': [
        { id: 'e7', titre: 'Restitution du diagnostic territorial', type: 'echange', canal: 'presentiel', date: j(9), heure: '10:00', lieu: 'Cabinet, Gros-Morne', lien: '' },
      ],
      'cds-cayenne': [
        { id: 'e8', titre: 'Rendez-vous découverte', type: 'echange', canal: 'visio', date: j(3), heure: '15:00', lieu: '', lien: 'https://meet.google.com/exemple-decouverte' },
      ],
    },
    comptesRendus: {
      'msp-fort-de-france': [
        { id: 'cr1', date: j(-12), objet: 'Comité de pilotage — juillet', type: 'visio', participants: "Dr Dubois, Jean-Philippe B., ArchiSanté", decisions: "Validation des plans d'exécution. Lancement de la charte graphique.", statut: 'valide', lienMeet: 'https://meet.google.com/exemple-copil', lienDoc: 'https://docs.google.com/document/d/EXEMPLE_CR_JUILLET/edit' },
        { id: 'cr2', date: j(-40), objet: 'Cadrage des statuts SISA', type: 'presentiel', participants: 'Associés, ARNOBE Frédéric, cabinet comptable', decisions: 'Modèle SISA approuvé à l\'unanimité des associés.', statut: 'valide', lienMeet: '', lienDoc: '' },
      ],
      'msp-pointe-a-pitre': [
        { id: 'cr3', date: j(-20), objet: 'Restitution du diagnostic territorial', type: 'visio', participants: 'Dr Mercier, équipe, ARNOBE Frédéric', decisions: "Priorisation de trois axes : diabète, santé mentale, prévention.", statut: 'valide', lienMeet: '', lienDoc: '' },
      ],
      'cds-gros-morne': [],
      'cds-cayenne': [
        { id: 'cr4', date: j(-14), objet: 'Point téléphonique de lancement', type: 'telephone', participants: 'Dr Anselme, ARNOBE Frédéric', decisions: 'Calendrier validé, démarrage du diagnostic territorial.', statut: 'valide', lienMeet: '', lienDoc: '' },
      ],
    },
    financements: {
      'msp-fort-de-france': [
        { id: 'f1', source: 'FIR — ARS Martinique', montant: 120000, statut: 'accorde', echeance: j(-60) },
        { id: 'f2', source: 'FEDER — programme régional', montant: 240000, statut: 'instruction', echeance: j(45) },
        { id: 'f3', source: 'ACI — CPAM', montant: 68000, statut: 'depose', echeance: j(30) },
        { id: 'f4', source: 'Collectivité territoriale', montant: 45000, statut: 'instruction', echeance: j(60) },
      ],
      'msp-pointe-a-pitre': [
        { id: 'f5', source: 'FIR — ARS Guadeloupe', montant: 85000, statut: 'depose', echeance: j(25) },
        { id: 'f6', source: 'FEDER — programme régional', montant: 150000, statut: 'etude', echeance: j(90) },
      ],
      'cds-gros-morne': [],
      'cds-cayenne': [
        { id: 'f7', source: 'FIR — ARS Guyane', montant: 95000, statut: 'etude', echeance: j(75) },
      ],
    },
    partenaires: {
      'msp-fort-de-france': [
        { id: 'pa1', nom: 'CCAS du Lamentin', type: 'Collectivité', statut: 'a_signer' },
        { id: 'pa2', nom: 'CHU de Martinique', type: 'Établissement hospitalier', statut: 'signe' },
        { id: 'pa3', nom: 'HAD Martinique', type: 'Hospitalisation à domicile', statut: 'signe' },
        { id: 'pa4', nom: 'Réseau prévention diabète 972', type: 'Prévention', statut: 'en_cours' },
      ],
      'msp-pointe-a-pitre': [
        { id: 'pa5', nom: 'CHU de Guadeloupe', type: 'Établissement hospitalier', statut: 'en_cours' },
      ],
      'cds-gros-morne': [],
      'cds-cayenne': [],
    },
    // Rédaction avec Claude : { [projetId]: { [chapitre]: { statut, docUrl, … } } }.
    // Réservée à l'expert ; vide en démonstration, la rédaction exigeant le script.
    redaction: {},
    // Signature interne : signataires et liens personnels, par projet (expert).
    signataires: {},
    // Devis et factures, par projet (expert). Quelques exemples en démonstration.
    facturation: {
      'msp-fort-de-france': [
        { id: 'facdemo1', type: 'devis', numero: 'D26-00001', statut: 'accepte', libelle: 'Formule F2', tranche: '', montantHt: 8900, tauxTva: 8.5, montantTva: 756.5, montantTtc: 9656.5,
          devisId: '', dateDoc: Dates.addDays(Dates.today(), -50), echeance: Dates.addDays(Dates.today(), -20), accepteLe: Dates.addDays(Dates.today(), -45), arsValideLe: '', payeLe: '', modePaiement: '', relances: [], docUrl: '', notes: '' },
        { id: 'facdemo2', type: 'facture', numero: 'F26-00001', statut: 'emise', libelle: "Facture d'acompte — 60 %", tranche: 'commande', montantHt: 5340, tauxTva: 8.5, montantTva: 453.9, montantTtc: 5793.9,
          devisId: 'facdemo1', dateDoc: Dates.addDays(Dates.today(), -44), echeance: Dates.addDays(Dates.today(), -44), accepteLe: '', arsValideLe: '', payeLe: '', modePaiement: '', relances: [{ date: Dates.addDays(Dates.today(), -28), niveau: 1 }], docUrl: '', notes: '' },
      ],
    },
    // Envois aux administrations et organismes, par projet (expert). Quelques exemples en démonstration.
    envois: {
      'msp-fort-de-france': [
        { id: 'envdemo1', destinataire: 'ARS', objet: 'Transmission du projet de santé', canal: 'courriel', statut: 'envoye',
          courrielDest: 'ars-martinique-dossiers@exemple.invalid', reference: '', pieces: [{ nom: 'Projet de santé', url: '' }, { nom: 'Statuts de la SISA', url: '' }],
          dossierUrl: '', lettreUrl: '', envoyeLe: Dates.addDays(Dates.today(), -21), arLe: '', relanceLe: '', reponse: '', notes: '' },
        { id: 'envdemo2', destinataire: 'Assurance Maladie', objet: "Adhésion à l'accord conventionnel interprofessionnel (ACI)", canal: 'teleservice', statut: 'a_preparer',
          courrielDest: '', reference: '', pieces: [], dossierUrl: '', lettreUrl: '', envoyeLe: '', arLe: '', relanceLe: '', reponse: '', notes: '' },
      ],
    },
    // Nombre de fichiers par dossier de sources (« Commun », « Chapitre 1 »…), par projet.
    inventaires: {},
    // Actes générés avec Claude : même forme, réservés à l'expert.
    actes: {},
    // Informations fournies par le client (module « Informations du projet »).
    // Une entrée par rubrique de QUESTIONNAIRE : { donnees, majLe, majPar }.
    questionnaire: {
      'msp-fort-de-france': {
        structure: { majPar: 'client', majLe: `${j(-3)}T10:00:00.000Z`, donnees: {
          type: 'Maison de santé pluriprofessionnelle (MSP)', nom: 'MSP Caraïbes', forme: 'SISA',
          commune: 'Fort-de-France', porteur: 'Dr Exemple, médecin généraliste' } },
        horaires: { majPar: 'client', majLe: `${j(-3)}T10:05:00.000Z`, donnees: {
          horaires: [{ site: 'Site principal', lun: '7 h – 19 h', mar: '7 h – 19 h', mer: '7 h – 19 h', jeu: '7 h – 19 h', ven: '7 h – 19 h', sam: '8 h – 12 h' }] } },
      },
      'msp-pointe-a-pitre': {},
      'cds-gros-morne': {},
      'cds-cayenne': {},
    },
    // Demandes de pièces propres à un dossier, ajoutées par l'expert en plus
    // du socle de PIECES_DOSSIER.
    pieces: {
      'msp-fort-de-france': [],
      'msp-pointe-a-pitre': [],
      'cds-gros-morne': [],
      'cds-cayenne': [],
    },
    // Équipe ElodiaTech. Le référent d'un projet est choisi dans cette liste.
    experts: [
      { id: 'exp1', nom: 'ARNOBE Frédéric', fonction: 'Expert projets de santé · fondateur',
        email: 'frederic.arnobe@elodiatech.fr', tel: '', principal: 'OUI' },
    ],
    // Société émettrice des devis, factures et contrats (voir EMETTEUR_DEFAUT).
    emetteur: { ...EMETTEUR_DEFAUT },

    prestataires: [
      { id: 'v1', nom: 'ComptaSanté Antilles', metier: 'Expert-comptable', specialite: 'SISA, paie et fiscalité des structures de santé', contact: 'contact@comptasante.fr', lot: 'LE' },
      { id: 'v2', nom: 'WEDA', metier: 'Logiciel médical', specialite: 'Solution labellisée Ségur, lecteurs CPx', contact: 'commercial@weda.fr', lot: 'LE' },
      { id: 'v3', nom: 'Maiia / Cegedim', metier: 'Logiciel médical', specialite: 'Agenda partagé, téléconsultation, Ségur', contact: 'contact@maiia.com', lot: 'LE' },
      { id: 'v4', nom: 'ArchiSanté Caraïbes', metier: 'Architecte', specialite: 'ERP catégorie 5, accessibilité PMR', contact: 'agence@archisante.fr', lot: 'LE' },
      { id: 'v5', nom: 'BET Tropic Ingénierie', metier: "Bureau d'études", specialite: 'Fluides, thermique, acoustique en milieu tropical', contact: 'etudes@tropic-ing.fr', lot: 'LE' },
      { id: 'v6', nom: 'Studio ElodiaTech', metier: 'Identité visuelle', specialite: 'Logo, charte graphique, site internet', contact: 'studio@elodiatech.com', lot: 'LF' },
    ],
    intervenantsImmo: [
      { id: 'i1', etape: 'Recherche de local ou de terrain', icone: 'fa-solid fa-magnifying-glass', statut: 'valide' },
      { id: 'i2', etape: "Sélection de l'architecte", icone: 'fa-solid fa-compass-drafting', statut: 'valide' },
      { id: 'i3', etape: "Désignation du maître d'œuvre (AMO / MOE)", icone: 'fa-solid fa-helmet-safety', statut: 'valide' },
      { id: 'i4', etape: "Mandat des bureaux d'études (BET)", icone: 'fa-solid fa-calculator', statut: 'en_cours' },
      { id: 'i5', etape: 'Consultation des entreprises et artisans', icone: 'fa-solid fa-trowel-bricks', statut: 'a_faire' },
    ],
  };
}

/* --------------------------------------------------------------------------
   Adaptateur Google Sheets
   Le script Apps Script publié en application web doit exposer :
     GET  ?action=getAll                     → { projets, documents, ... }
     POST { action:'update', entite, id, payload }
   Voir docs/connexion-google-sheets.md
   -------------------------------------------------------------------------- */
const SheetsAdapter = {
  /**
   * Charge les données autorisées par le porte-clés fourni.
   * `porteCles` vaut { cle } pour l'expert, { jeton } pour un client.
   * Le serveur décide de ce qu'il renvoie : un jeton client ne rapporte
   * jamais que son propre projet.
   */
  async chargerTout(webAppUrl, porteCles) {
    const data = await this.envoyer(webAppUrl, { action: 'getAll', ...porteCles });
    if (!data || !Array.isArray(data.projets)) {
      throw new Error("Format inattendu : la clé 'projets' est absente");
    }
    return data;
  },

  /**
   * Envoie une écriture au script. `corps` suit l'un de ces formats :
   *   { action:'upsert', entite, id, payload }
   *   { action:'delete', entite, id }
   *   { action:'batch',  operations:[ … ] }
   */
  async envoyer(webAppUrl, corps) {
    let rep;
    try {
      // text/plain évite la requête préliminaire CORS refusée par Apps Script.
      rep = await fetch(webAppUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(corps),
      });
    } catch {
      // « Failed to fetch » ne dit rien à personne : on traduit.
      throw new Error('la base est injoignable — vérifiez votre connexion');
    }
    if (!rep.ok) throw new Error(`réponse ${rep.status} du script Google`);
    const data = await rep.json();
    if (data && data.erreur) {
      const err = new Error(data.erreur);
      // Le script distingue un refus attendu — sur lequel l'appelant peut se
      // rabattre — d'une panne à signaler. Sans ce report, l'appelant devrait
      // deviner en lisant le message, ce qui casserait au premier reformulage.
      if (data.code) err.code = data.code;
      throw err;
    }
    return data;
  },
};

/* --------------------------------------------------------------------------
   Store
   -------------------------------------------------------------------------- */
const Store = {
  state: null,
  _abonnes: [],

  /* ---- Cycle de vie ---- */

  init() {
    const sauvegarde = this._lire();
    const donnees = demoDonnees();

    this.state = {
      // Session — `cle` et `jeton` sont les porte-clés envoyés au serveur.
      session: { connecte: false, identifiant: '', cle: '', jeton: '', expire: 0 },
      chargement: false,
      role: 'client',            // 'client' | 'expert'
      theme: 'dark',
      projetActifId: donnees.projets[0].id,
      route: 'dashboard',
      // Réglages
      reglages: { source: 'demo', webAppUrl: '', derniereSync: '' },
      // Données
      ...donnees,
    };

    if (sauvegarde) {
      // On ne restaure que ce qui a du sens : réglages, session et données modifiées.
      Object.assign(this.state, {
        session: { ...this.state.session, ...(sauvegarde.session || {}) },
        role: sauvegarde.role || 'client',
        theme: sauvegarde.theme || 'dark',
        projetActifId: sauvegarde.projetActifId || this.state.projetActifId,
        reglages: { ...this.state.reglages, ...(sauvegarde.reglages || {}) },
      });
      ['projets', 'documents', 'signatures', 'messages', 'evenements',
       'comptesRendus', 'financements', 'partenaires', 'pieces', 'prestataires',
       'intervenantsImmo', 'questionnaire', 'redaction', 'actes', 'emetteur', 'signataires', 'inventaires', 'envois', 'facturation'].forEach((cle) => {
        if (sauvegarde[cle]) this.state[cle] = sauvegarde[cle];
      });
    }

    // L'adresse inscrite dans la configuration fait foi : elle vaut pour tous
    // les navigateurs, alors que le réglage local ne vaut que pour celui-ci.
    // Sans elle, les liens envoyés aux clients n'aboutiraient nulle part.
    if (WEB_APP_URL) {
      this.state.reglages.webAppUrl = WEB_APP_URL;
      this.state.reglages.source = 'sheets';
    }

    // Une session expirée ramène à la page de connexion.
    const s = this.state.session;
    if (s.connecte && s.expire && Date.now() > s.expire) {
      this.state.session = { connecte: false, identifiant: '', cle: '', jeton: '', expire: 0 };
      this.state.role = 'client';
    }

    // Sur source réelle les données n'ont pas été conservées : il faudra les
    // redemander au serveur avant d'afficher quoi que ce soit.
    this.state.chargement = this.estConnecte() && this.state.reglages.source === 'sheets';

    // Sécurité : le projet actif doit exister.
    if (!this.projet()) this.state.projetActifId = this.state.projets[0].id;
    return this.state;
  },

  /** Durée d'une session avant nouvelle authentification : 12 heures. */
  DUREE_SESSION_MS: 12 * 60 * 60 * 1000,

  _lire() {
    try {
      const brut = localStorage.getItem(STORAGE_KEY);
      return brut ? JSON.parse(brut) : null;
    } catch {
      return null;
    }
  },

  sauvegarder() {
    try {
      const aEnregistrer = { ...this.state };

      // Sur source réelle, le portefeuille ne doit pas rester en clair dans le
      // navigateur entre deux visites : il est redemandé au serveur à chaque
      // ouverture, avec le porte-clés. Seuls les réglages et la session restent.
      if (this.state.reglages.source === 'sheets') {
        ['projets', 'documents', 'signatures', 'messages', 'evenements',
         'comptesRendus', 'financements', 'partenaires', 'pieces',
         'experts', 'prestataires', 'questionnaire', 'redaction', 'actes', 'emetteur', 'signataires', 'inventaires', 'envois', 'facturation'].forEach((cle) => {
          delete aEnregistrer[cle];
        });
      }

      localStorage.setItem(STORAGE_KEY, JSON.stringify(aEnregistrer));
    } catch {
      /* quota dépassé ou mode privé : la session reste fonctionnelle en mémoire */
    }
  },

  reinitialiser() {
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
    const theme = this.state.theme;
    this.init();
    this.state.theme = theme;
    this.sauvegarder();
    this.emit();
  },

  /* ---- Abonnements ---- */

  subscribe(fn) { this._abonnes.push(fn); },
  emit() { this._abonnes.forEach((fn) => fn(this.state)); },

  /** Mutation + persistance + notification. */
  commit(fn) {
    fn(this.state);
    this.sauvegarder();
    this.emit();
  },

  /* ---- Sélecteurs ---- */

  projet(id) {
    return this.state.projets.find((p) => p.id === (id || this.state.projetActifId));
  },

  formule(projet) {
    return FORMULES[(projet || this.projet()).formule];
  },

  estExpert() { return this.state.role === 'expert'; },

  /**
   * Vrai pour une session cliente réelle : ouverte par jeton auprès du
   * serveur, jamais par code expert. Sert de garde-fou local — le serveur
   * refuse de toute façon toute écriture hors du seul projet du jeton, mais
   * l'interface ne doit même pas suggérer qu'un basculement est possible.
   */
  estClientReel() {
    const s = this.state.session || {};
    return this.state.reglages.source === 'sheets' && !!s.jeton && !s.cle;
  },

  /** Prestations actives du projet, enrichies de leur état. */
  prestations(projetId) {
    const p = this.projet(projetId);
    if (!p) return [];
    return prestationsDeFormule(p.formule, p.type, p.modeleJuridique).map((presta) => {
      const mode = modeCloture(presta);
      let etat = p.prestations[presta.id] || etatInitialPrestation(presta);
      // Ancien fonctionnement : toute étape passait par « À valider par le client ».
      // Hors validation du client, elle redevient « En cours » ; l'expert la termine.
      if (etat.statut === 'a_valider' && mode !== 'client') etat = { ...etat, statut: 'en_cours' };
      // Clôture automatique : signature complète, accusé de réception de l'ARS.
      if (etat.statut !== 'valide' && etat.statut !== 'bloque') {
        const auto = this._clotureAuto(presta, projetId);
        if (auto) etat = { ...etat, statut: 'valide', dateRealisation: auto.date || etat.dateRealisation, auto: auto.motif };
      }
      return {
        ...presta,
        // `variantes` réécrit titre, libellé du livrable ou description selon le
        // type de structure : une MSP tient une charte interne là où un centre de
        // santé tient un règlement de fonctionnement.
        ...(presta.variantes?.[p.type] || {}),
        cloture: mode,
        etat,
      };
    });
  },

  /**
   * Fait qui termine d'office une prestation, ou null :
   * dossier contractuel signé, projet de santé signé par l'équipe, statuts signés,
   * accusé de réception (ou réponse) de l'ARS sur le dépôt du projet de santé.
   */
  _clotureAuto(presta, projetId) {
    const signee = (re) => this.liste('signatures', projetId).find((s) => s.statut === 'signe' && re.test(s.titre || ''));
    if (presta.id === 'P04') {
      const d = this.facturation(projetId).find((f) => f.type === 'devis' && f.contratSigneLe);
      return d ? { date: d.contratSigneLe, motif: 'Dossier contractuel signé' } : null;
    }
    if (presta.id === 'P38') {
      const s = signee(/projet de sant/i);
      return s ? { date: s.date, motif: `Signé : ${s.titre}` } : null;
    }
    if (presta.id === 'P17') {
      const titres = ACTES_GENERES.filter((a) => a.prestation === 'P17' && /^Statuts/.test(a.titre)).map((a) => a.titre);
      const s = this.liste('signatures', projetId).find((x) => x.statut === 'signe' && titres.includes(x.titre));
      return s ? { date: s.date, motif: `Signé : ${s.titre}` } : null;
    }
    if (presta.id === 'P19') {
      const e = this.envois(projetId).find((x) => x.destinataire === 'ars' && ['accuse', 'reponse', 'clos'].includes(x.statut) && /projet de sant/i.test(x.objet || ''));
      return e ? { date: e.arLe || e.envoyeLe || '', motif: `ARS : ${STATUTS_ENVOI[e.statut]?.label || e.statut}` } : null;
    }
    return null;
  },

  /**
   * Prérequis non atteints d'une prestation : les jalons qu'elle attend
   * (`prerequis`), ni validés ni écartés comme non nécessaires.
   */
  prerequisManquants(idPrestation, projetId) {
    const liste = this.prestations(projetId);
    const presta = liste.find((x) => x.id === idPrestation);
    if (!presta?.prerequis) return [];
    return presta.prerequis
      .map((id) => liste.find((x) => x.id === id))
      .filter((j) => j && !['valide', 'bloque'].includes(j.etat.statut));
  },

  /**
   * Ce qui reste après le périmètre souscrit, pour que le client sache où
   * s'arrête l'accompagnement : prestations du catalogue hors formule (pour
   * son type de structure), puis l'ouverture et le suivi qui durent.
   */
  apresPerimetre(projetId) {
    const p = this.projet(projetId);
    if (!p) return { horsFormule: [], ouvertureCouverte: false, suivi: [] };
    const formule = FORMULES[p.formule];
    const horsFormule = PRESTATIONS.filter((x) => !formule.lots.includes(x.lot)
      && prestationApplicable(x, p.type, p.modeleJuridique))
      .map((x) => ({ ...x, ...(x.variantes?.[p.type] || {}) }));
    return {
      horsFormule,
      ouvertureCouverte: formule.lots.includes('LG'),
      suivi: APRES_PERIMETRE.suivi.filter((e) => !e.types || e.types.includes(p.type)),
    };
  },

  /**
   * Prestations qui comptent dans l'avancement du dossier — tout sauf celles
   * jugées non nécessaires. Une prestation « non nécessaire » reste visible
   * dans la feuille de route, mais ne pèse plus dans aucune moyenne : le
   * dossier progresse sur ce qui reste réellement à faire.
   */
  prestationsApplicables(projetId) {
    return this.prestations(projetId).filter((p) => p.etat.statut !== 'bloque');
  },

  /** Avancement 0-100 pondéré par le statut, hors prestations non nécessaires. */
  avancement(projetId) {
    const liste = this.prestationsApplicables(projetId);
    if (!liste.length) return 0;
    const total = liste.reduce((s, p) => s + (STATUTS[p.etat.statut]?.poids ?? 0), 0);
    return Math.round((total / liste.length) * 100);
  },

  /**
   * Avancement par lot : [{ lot, nom, couleur, icone, pct, total, valides, horsPerimetre }].
   * `total` et `valides` ne comptent que les prestations applicables ;
   * `horsPerimetre` dit combien ont été écartées, pour que l'exclusion reste
   * visible plutôt que silencieuse.
   */
  avancementParLot(projetId) {
    const p = this.projet(projetId);
    if (!p) return [];
    const liste = this.prestations(projetId);
    return FORMULES[p.formule].lots.map((idLot) => {
      const items = liste.filter((x) => x.lot === idLot);
      const applicables = items.filter((x) => x.etat.statut !== 'bloque');
      const somme = applicables.reduce((s, x) => s + (STATUTS[x.etat.statut]?.poids ?? 0), 0);
      return {
        ...LOTS[idLot],
        pct: applicables.length ? Math.round((somme / applicables.length) * 100) : 0,
        total: applicables.length,
        valides: applicables.filter((x) => x.etat.statut === 'valide').length,
        horsPerimetre: items.length - applicables.length,
      };
    });
  },

  /** Répartition des prestations par statut. */
  repartitionStatuts(projetId) {
    const liste = this.prestations(projetId);
    const res = {};
    Object.keys(STATUTS).forEach((s) => { res[s] = 0; });
    liste.forEach((p) => { res[p.etat.statut] = (res[p.etat.statut] || 0) + 1; });
    return res;
  },

  /** Ce que l'on attend du client, pour le compteur de l'expert. */
  attentesClient(projetId) {
    return {
      validations: this.actionsClient(projetId),
      signatures: this.signaturesEnAttente(projetId),
      pieces: this.piecesManquantes(projetId).filter((x) => x.par === 'client'),
    };
  },

  /** Étapes à mener par l'expert dont l'échéance tombe dans les `jours` prochains jours. */
  echeancesExpert(projetId, jours = 15) {
    return this.prestationsApplicables(projetId).filter((p) => {
      if (['valide', 'a_valider'].includes(p.etat.statut) || p.cloture === 'piece') return false;
      const j = Dates.daysUntil(p.etat.echeance);
      return j !== null && j >= 0 && j <= jours;
    }).sort((a, b) => a.etat.echeance.localeCompare(b.etat.echeance));
  },

  /** Livrables soumis à la validation du client (logo, charte, déclinaisons, site, projet de santé finalisé). */
  actionsClient(projetId) {
    return this.prestations(projetId).filter((p) => p.etat.statut === 'a_valider' && p.cloture === 'client');
  },

  /** Prestations en retard (échéance dépassée, ni validée ni sans objet). */
  enRetard(projetId) {
    return this.prestationsApplicables(projetId).filter((p) => {
      if (p.etat.statut === 'valide') return false;
      const j = Dates.daysUntil(p.etat.echeance);
      return j !== null && j < 0;
    });
  },

  /** Modules visibles selon la formule du projet et le rôle courant. */
  modulesVisibles(projetId) {
    const p = this.projet(projetId);
    if (!p) return [];
    return MODULES.filter((m) => {
      if (m.roles && !m.roles.includes(this.state.role)) return false;
      if (m.formules && !m.formules.includes(p.formule)) return false;
      if (m.option && !p.options?.[m.option]) return false;
      return true;
    });
  },

  moduleAccessible(idModule, projetId) {
    idModule = this.resoudreRoute(idModule, projetId);
    return this.modulesVisibles(projetId).some((m) => m.id === idModule);
  },

  /**
   * Adresse effective d'une page : anciennes adresses redirigées, et page
   * équivalente pour l'autre rôle (l'atelier de l'expert / la lecture du client).
   */
  resoudreRoute(route, projetId) {
    route = ALIAS_MODULES[route] || route;
    const visibles = this.modulesVisibles(projetId).map((m) => m.id);
    if (visibles.includes(route)) return route;
    const equivalents = {
      'projet-sante': 'atelier-final', 'atelier-collecte': 'projet-sante', 'atelier-redaction': 'projet-sante',
      'atelier-final': 'projet-sante', 'a-produire': 'documents',
    };
    return equivalents[route] && visibles.includes(equivalents[route]) ? equivalents[route] : route;
  },

  /** Rubrique du menu qui contient une page. */
  rubriqueDe(route) {
    return RUBRIQUES.find((r) => r.pages.includes(route)) || null;
  },

  /** Pages visibles d'une rubrique, dans l'ordre des onglets. */
  pagesRubrique(idRubrique, projetId) {
    const r = RUBRIQUES.find((x) => x.id === idRubrique);
    if (!r) return [];
    const visibles = this.modulesVisibles(projetId);
    return r.pages.map((id) => visibles.find((m) => m.id === id)).filter(Boolean);
  },

  /** Rubriques ayant au moins une page visible. */
  rubriquesVisibles(projetId) {
    return RUBRIQUES.filter((r) => this.pagesRubrique(r.id, projetId).length);
  },

  /** Documents, signatures, etc. du projet courant. */
  liste(entite, projetId) {
    const id = projetId || this.state.projetActifId;
    return this.state[entite]?.[id] || [];
  },

  /**
   * État des pièces justificatives d'un projet.
   * Une pièce est fournie dès qu'un document de l’espace Documents lui est rattaché
   * (champ `piece`). Les pièces ne concernant aucun dossier ouvert restent
   * listées : elles seront demandées le moment venu.
   */
  pieces(projetId) {
    const docs = this.liste('documents', projetId);

    // Socle commun du catalogue, puis les demandes propres à ce dossier.
    // `sur_mesure` distingue celles que l'expert peut modifier ou retirer.
    const surMesure = this.liste('pieces', projetId).map((p) => ({
      id: p.id,
      nom: p.nom || '',
      cat: p.cat || 'Projet',
      par: p.par === 'expert' ? 'expert' : 'client',
      aide: p.aide || '',
      // La feuille ne stocke qu'une chaîne : on la rend à l'interface en liste.
      pour: String(p.pour || '').split(',').map((x) => x.trim()).filter(Boolean),
      sur_mesure: true,
    }));

    return [...PIECES_DOSSIER, ...surMesure].map((p) => ({
      ...p,
      document: docs.find((d) => d.piece === p.id) || null,
    }));
  },

  /* ---- Demandes de pièces ajoutées par l'expert ---- */

  ajouterPiece(donnees) {
    const item = {
      id: idUnique('dem'),
      nom: donnees.nom || '',
      cat: donnees.cat || 'Projet',
      par: donnees.par === 'expert' ? 'expert' : 'client',
      aide: donnees.aide || '',
      pour: Array.isArray(donnees.pour) ? donnees.pour.join(',') : (donnees.pour || ''),
    };
    this.commit((s) => {
      const id = s.projetActifId;
      if (!s.pieces[id]) s.pieces[id] = [];
      s.pieces[id].push(item);
    });
    this._pousserItem('pieces', item);
    return item;
  },

  majPiece(pieceId, champs) {
    const normalise = { ...champs };
    if (Array.isArray(normalise.pour)) normalise.pour = normalise.pour.join(',');

    this.commit((s) => {
      const p = (s.pieces[s.projetActifId] || []).find((x) => x.id === pieceId);
      if (p) Object.assign(p, normalise);
    });
    const p = this.liste('pieces').find((x) => x.id === pieceId);
    if (p) this._pousserItem('pieces', p);
  },

  /**
   * Retire une demande de pièce.
   * Le document déjà rattaché n'est pas supprimé — il reste dans l’espace Documents,
   * simplement détaché : retirer une demande ne doit pas détruire une pièce
   * que le client a réellement fournie.
   */
  supprimerPiece(pieceId) {
    const rattache = this.liste('documents').find((d) => d.piece === pieceId);
    if (rattache) this.majDocument(rattache.id, { piece: '' });

    this.commit((s) => {
      const id = s.projetActifId;
      s.pieces[id] = (s.pieces[id] || []).filter((p) => p.id !== pieceId);
    });
    this._pousserItem('pieces', { id: pieceId }, 'delete');
  },

  /** Pièces que le client doit fournir et qui manquent encore. */
  piecesManquantes(projetId) {
    return this.pieces(projetId).filter((p) => !p.document && p.par === 'client');
  },

  /** Signatures en attente du client. */
  signaturesEnAttente(projetId) {
    return this.liste('signatures', projetId).filter((s) => s.statut === 'a_signer');
  },

  /**
   * Planning consolidé de tout le portefeuille, réservé à l'expert.
   * Chaque entrée porte le projet dont elle provient.
   */
  planningGlobal() {
    const entrees = [];

    this.state.projets.forEach((p) => {
      (this.state.evenements[p.id] || []).forEach((e) => {
        entrees.push({
          id: e.id, date: e.date, heure: e.heure || '', titre: e.titre, type: e.type,
          canal: e.canal || '', lieu: e.lieu || '', lien: e.lien || '',
          projetId: p.id, projetNom: p.nom, projetVille: p.ville,
        });
      });

      this.prestationsApplicables(p.id)
        .filter((x) => x.etat.statut !== 'valide' && x.etat.echeance)
        .forEach((x) => {
          entrees.push({
            date: x.etat.echeance, heure: '', titre: x.titre, type: 'prestation',
            lieu: LOTS[x.lot].nom, lien: '',
            projetId: p.id, projetNom: p.nom, projetVille: p.ville,
          });
        });
    });

    return entrees.sort((a, b) => (a.date + a.heure).localeCompare(b.date + b.heure));
  },

  /** Prochaines échéances à venir (événements + prestations), triées. */
  echeances(projetId, limite = 6) {
    const aujourdhui = Dates.today();
    const evts = this.liste('evenements', projetId).map((e) => ({
      type: e.type, titre: e.titre, date: e.date, detail: [e.heure, e.lieu].filter(Boolean).join(' · '),
    }));
    const prestas = this.prestationsApplicables(projetId)
      .filter((p) => p.etat.statut !== 'valide' && p.etat.echeance)
      .map((p) => ({ type: 'prestation', titre: p.titre, date: p.etat.echeance, detail: LOTS[p.lot].nom }));

    return [...evts, ...prestas]
      .filter((x) => x.date && x.date >= aujourdhui)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, limite);
  },

  /** Notifications calculées à partir de l'état réel du projet. */
  notifications(projetId) {
    const n = [];
    const p = this.projet(projetId);
    if (!p) return n;

    // Livrables soumis au client : ce sont ses actions, pas celles de l'expert.
    const aValider = this.actionsClient(projetId);
    if (aValider.length && !this.estExpert()) {
      n.push({
        ton: 'warn', icone: 'fa-solid fa-hourglass-half',
        titre: `${aValider.length} livrable${aValider.length > 1 ? 's' : ''} à valider`,
        texte: aValider.map((x) => x.titre).slice(0, 3).join(' · '),
        route: 'feuille-route',
      });
    }

    // Accès du client : à ouvrir dès le projet activé, à relancer s'il n'a pas suivi.
    if (this.estExpert()) {
      const acces = this.etatInvitation(projetId);
      if (acces?.etat === 'a_inviter' && acces.pret) {
        n.push({
          ton: 'warn', icone: 'fa-solid fa-user-plus', titre: 'Inviter le client dans son espace',
          texte: 'Dossier contractuel signé et acompte encaissé : envoyez le courriel de bienvenue avec le livret d\'accueil',
          action: 'inviter-client', bouton: 'Inviter', route: 'admin-projets',
        });
      } else if (acces?.etat === 'a_relancer') {
        n.push({
          ton: 'warn', icone: 'fa-solid fa-user-clock', titre: 'Invitation sans suite',
          texte: `${acces.label} : relancez le client`, action: 'inviter-client', bouton: 'Relancer', route: 'admin-projets',
        });
      }
    }

    // Informations du projet encore incomplètes.
    const q = this.completudeQuestionnaire(projetId);
    if (q.pct < 100) {
      n.push({
        ton: 'info', icone: 'fa-solid fa-clipboard-list',
        titre: `Informations du projet : ${q.pct} % renseignées`,
        texte: `${q.total - q.faits} élément${q.total - q.faits > 1 ? 's' : ''} attendu${q.total - q.faits > 1 ? 's' : ''} pour la rédaction du projet de santé`,
        route: 'questionnaire',
      });
    }

    // Prochain chapitre à rédiger : l'expert est prévenu de ce qui manque avant de lancer Claude.
    if (this.estExpert()) {
      const etats = this.redactionProjet(projetId);
      const prochain = CHAPITRES_REDACTION.find((c) => !['valide', 'en_cours'].includes(etats[c.id]?.statut));
      const m = prochain ? this.manquantsChapitre(prochain.id, projetId) : null;
      if (m?.bloquants.length) {
        n.push({
          ton: 'danger', icone: 'fa-solid fa-pen-ruler',
          titre: `« ${prochain.titre} » : ${m.bloquants.length} élément${m.bloquants.length > 1 ? 's' : ''} primordia${m.bloquants.length > 1 ? 'ux' : 'l'} manquant${m.bloquants.length > 1 ? 's' : ''}`,
          texte: m.bloquants.map((x) => x.texte).slice(0, 2).join(' · '),
          route: 'atelier-redaction',
        });
      }
    }

    const sigs = this.estExpert() ? [] : this.signaturesEnAttente(projetId);
    if (sigs.length) {
      n.push({
        ton: 'warn', icone: 'fa-solid fa-file-signature',
        titre: `${sigs.length} document${sigs.length > 1 ? 's' : ''} à signer`,
        texte: sigs.map((s) => s.titre).join(' · '),
        route: 'signatures',
      });
    }

    // Facturation : factures échues, acompte ou solde à émettre (expert).
    if (this.estExpert()) {
      const dues = this.facturesEnRetard(projetId);
      if (dues.length) {
        n.push({
          ton: 'danger', icone: 'fa-solid fa-file-invoice',
          titre: `${dues.length} facture${dues.length > 1 ? 's' : ''} impayée${dues.length > 1 ? 's' : ''} échue${dues.length > 1 ? 's' : ''}`,
          texte: dues.map((f) => `${f.numero} · ${f.montantTtc.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}`).slice(0, 3).join(' · '),
          route: 'facturation',
        });
      }
      this.facturesAEmettre(projetId).forEach((a) => n.push({
        ton: 'warn', icone: 'fa-solid fa-file-invoice-dollar', titre: a.titre, texte: a.texte, route: 'facturation',
      }));
    }

    // Envois sans réponse depuis trop longtemps : à relancer (expert).
    if (this.estExpert()) {
      const relances = this.envoisARelancer(projetId);
      if (relances.length) {
        n.push({
          ton: 'warn', icone: 'fa-solid fa-paper-plane',
          titre: `${relances.length} envoi${relances.length > 1 ? 's' : ''} à relancer`,
          texte: relances.map((e) => `${e.destinataire} : ${e.objet}`).slice(0, 2).join(' · '),
          route: 'envois',
        });
      }
    }

    // Signatures : refus, relances à faire, liens à envoyer (expert).
    if (this.estExpert()) {
      const refus = this.signataires(projetId).filter((x) => x.statut === 'refuse');
      if (refus.length) {
        n.push({
          ton: 'danger', icone: 'fa-solid fa-ban',
          titre: `${refus.length} signature${refus.length > 1 ? 's' : ''} refusée${refus.length > 1 ? 's' : ''}`,
          texte: refus.map((x) => `${x.nom} : ${x.motifRefus}`).slice(0, 2).join(' · '),
          route: 'signatures',
        });
      }
      const rel = this.signaturesARelancer(projetId);
      const nbRel = rel.signataires.length + rel.parapheurs.length;
      if (nbRel) {
        n.push({
          ton: 'warn', icone: 'fa-solid fa-pen-nib',
          titre: `${nbRel} signature${nbRel > 1 ? 's' : ''} à relancer`,
          texte: [...rel.signataires.map((x) => `${x.nom} : ${x.docTitre}`), ...rel.parapheurs.map((x) => x.titre)].slice(0, 2).join(' · '),
          route: 'signatures',
        });
      }
      const aEnvoyer = this.signataires(projetId).filter((x) => x.statut === 'en_attente' && !x.envoyeLe);
      if (aEnvoyer.length) {
        n.push({
          ton: 'info', icone: 'fa-solid fa-envelope',
          titre: `${aEnvoyer.length} lien${aEnvoyer.length > 1 ? 's' : ''} de signature à envoyer`,
          texte: aEnvoyer.map((x) => x.nom).slice(0, 3).join(' · '),
          route: 'signatures',
        });
      }
    }

    // Pièces à fournir : seulement si le projet a des financements en jeu.
    const projetCourant = this.projet(projetId);
    if (projetCourant && FORMULES[projetCourant.formule]?.lots.includes('LC')) {
      const manquantes = this.piecesManquantes(projetId);
      if (manquantes.length) {
        n.push({
          ton: 'warn', icone: 'fa-solid fa-file-arrow-up',
          titre: `${manquantes.length} pièce${manquantes.length > 1 ? 's' : ''} à fournir`,
          texte: manquantes.map((p) => p.nom).slice(0, 3).join(' · '),
          route: 'depot',
        });
      }
    }

    const retard = this.enRetard(projetId);
    if (retard.length) {
      n.push({
        ton: 'danger', icone: 'fa-solid fa-triangle-exclamation',
        titre: `${retard.length} prestation${retard.length > 1 ? 's' : ''} en retard`,
        texte: retard.map((x) => x.titre).slice(0, 3).join(' · '),
        route: 'feuille-route',
      });
    }

    // Échanges programmés : le client doit savoir quand et par quel moyen.
    const aujourdhui = Dates.today();
    this.liste('evenements', projetId)
      .filter((e) => estUnEchange(e.type) && e.date >= aujourdhui)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 3)
      .forEach((e) => {
        const j = Dates.daysUntil(e.date);
        if (j === null || j > 14) return;
        const canal = CANAUX[e.canal] || CANAUX.visio;
        n.push({
          ton: j <= 2 ? 'warn' : 'ok',
          icone: canal.icone,
          titre: e.titre,
          texte: `${canal.label} · ${j === 0 ? "aujourd'hui" : `dans ${j} jour${j > 1 ? 's' : ''}`}`
                 + `${e.heure ? ' à ' + e.heure : ''} · ${Dates.format(e.date)}`,
          route: 'planning',
        });
      });

    // Autres échéances du planning et des prestations.
    this.echeances(projetId, 3)
      .filter((e) => e.type !== 'echange' && e.type !== 'reunion')
      .forEach((e) => {
        const j = Dates.daysUntil(e.date);
        if (j !== null && j >= 0 && j <= 14) {
          n.push({
            ton: j <= 5 ? 'warn' : 'ok', icone: 'fa-solid fa-calendar-day',
            titre: e.titre,
            texte: j === 0 ? "Aujourd'hui" : `Dans ${j} jour${j > 1 ? 's' : ''} · ${Dates.format(e.date)}`,
            route: 'planning',
          });
        }
      });

    // Comptes rendus récents : le client retrouve ce qui a été dit.
    if (!this.estExpert()) {
      this.liste('comptesRendus', projetId)
        .filter((cr) => cr.date && Dates.daysUntil(cr.date) >= -14)
        .slice(0, 2)
        .forEach((cr) => {
          const canal = CANAUX[cr.type] || CANAUX.visio;
          n.push({
            ton: 'ok', icone: 'fa-solid fa-clipboard-check',
            titre: `Compte rendu — ${cr.objet}`,
            texte: `${canal.label} du ${Dates.format(cr.date)}`,
            route: 'comptes-rendus',
          });
        });
    }

    return n;
  },

  /* ---- Mutations ---- */

  /* ---- Session ---- */

  estConnecte() { return !!this.state.session?.connecte; },

  /**
   * Reconnaît une adresse parmi les référents et les porteurs de projet.
   * Il ne s'agit pas d'une authentification : aucun secret n'est vérifié.
   * Le contrôle d'accès réel devra être assuré par le serveur.
   */
  identifier(email) {
    const e = String(email || '').trim().toLowerCase();
    if (!e) return null;

    const commeExpert = this.state.projets.find(
      (p) => String(p.consultant?.email || '').toLowerCase() === e);
    if (commeExpert) return { role: 'expert', projetId: commeExpert.id, nom: commeExpert.consultant.nom };

    const commeClient = this.state.projets.find(
      (p) => String(p.client?.email || '').toLowerCase() === e);
    if (commeClient) return { role: 'client', projetId: commeClient.id, nom: commeClient.client.nom };

    return null;
  },

  connecter({ role, projetId, identifiant, cle, jeton }) {
    this.commit((s) => {
      s.session = {
        connecte: true,
        identifiant: identifiant || '',
        cle: cle || '',
        jeton: jeton || '',
        expire: Date.now() + this.DUREE_SESSION_MS,
      };
      s.chargement = false;
      s.role = role === 'expert' ? 'expert' : 'client';
      if (projetId && s.projets.some((p) => p.id === projetId)) s.projetActifId = projetId;
      s.route = s.role === 'expert' ? 'accueil' : 'dashboard';
    });
  },

  deconnecter() {
    // Les fichiers déjà lus quittent la mémoire avec la session : sans cela, le
    // visiteur suivant sur ce navigateur pourrait rouvrir des pièces du
    // précédent sans que le serveur ne soit jamais réinterrogé.
    this.oublierFichiers();
    this.commit((s) => {
      s.session = { connecte: false, identifiant: '', cle: '', jeton: '', expire: 0 };
      s.role = 'client';
      s.route = 'dashboard';
      s.chargement = false;
      // Le portefeuille quitte la mémoire : l'écran suivant ne peut rien montrer.
      if (s.reglages.source === 'sheets') {
        const neuf = demoDonnees();
        Object.keys(neuf).forEach((cle) => { s[cle] = neuf[cle]; });
        s.projetActifId = neuf.projets[0].id;
      }
    });
  },

  /**
   * Redemande les données au serveur avec le porte-clés en mémoire.
   * Appelée à chaque ouverture : c'est ce qui garantit qu'un code révoqué
   * ferme réellement l'accès, et non seulement à la prochaine connexion.
   */
  async revalider() {
    const { webAppUrl } = this.state.reglages;
    const porteCles = this.porteCles();
    if (!webAppUrl || !Object.keys(porteCles).length) {
      throw new Error('session incomplète');
    }

    const data = await SheetsAdapter.chargerTout(webAppUrl, porteCles);

    this.commit((s) => {
      Object.keys(data).forEach((k) => { if (k in s) s[k] = data[k]; });
      s.reglages.derniereSync = new Date().toISOString();
      s.chargement = false;
      s.role = porteCles.cle ? 'expert' : 'client';
      if (!s.projets.some((p) => p.id === s.projetActifId)) {
        s.projetActifId = data.projets[0].id;
      }
      if (!this.moduleAccessible(s.route)) s.route = 'dashboard';
    });

    return data.projets.length;
  },

  /**
   * Ouvre une session serveur : le script vérifie le porte-clés et ne renvoie
   * que ce à quoi il donne droit. C'est lui qui décide du rôle, pas le
   * navigateur — un client ne peut pas se déclarer expert.
   */
  async connecterAuServeur({ cle, jeton, identifiant }) {
    const url = this.state.reglages.webAppUrl;
    if (!url) throw new Error("Aucune source Google Sheets n'est configurée.");

    // Une nouvelle session repart d'un cache vide : les fichiers de la
    // précédente ne doivent pas être resservis sans contrôle du serveur.
    this.oublierFichiers();

    const data = await SheetsAdapter.chargerTout(url, cle ? { cle } : { jeton });

    // Un jeton client ne rapporte qu'un projet : le serveur a filtré.
    const role = cle ? 'expert' : 'client';

    this.commit((s) => {
      Object.keys(data).forEach((k) => { if (k in s) s[k] = data[k]; });
      s.reglages.source = 'sheets';
      s.reglages.derniereSync = new Date().toISOString();
      s.session = {
        connecte: true, identifiant: identifiant || '',
        cle: cle || '', jeton: jeton || '',
        expire: Date.now() + this.DUREE_SESSION_MS,
      };
      s.chargement = false;
      s.role = role;
      s.projetActifId = data.projets[0].id;
      s.route = role === 'expert' ? 'accueil' : 'dashboard';
    });

    return { role, projets: data.projets.length };
  },

  setRole(role) {
    // Une session cliente réelle reste cliente, quoi que demande l'interface :
    // le serveur trancherait de toute façon dans ce sens à la prochaine
    // écriture, mais autant ne jamais afficher un rôle qu'on ne peut pas tenir.
    if (role === 'expert' && this.estClientReel()) return;

    this.commit((s) => {
      s.role = role;
      // Un client ne doit jamais rester sur une route réservée à l'expert.
      if (!this.moduleAccessible(s.route)) s.route = 'dashboard';
    });
  },

  setTheme(theme) {
    this.commit((s) => { s.theme = theme; });
  },

  setProjet(id) {
    this.commit((s) => {
      s.projetActifId = id;
      if (!this.moduleAccessible(s.route, id)) s.route = 'dashboard';
    });
  },

  setRoute(route) {
    route = this.resoudreRoute(route);
    if (!this.moduleAccessible(route)) return;
    this.commit((s) => { s.route = route; });
  },

  majPrestation(idPrestation, champs) {
    this.commit((s) => {
      const p = s.projets.find((x) => x.id === s.projetActifId);
      if (!p) return;
      p.prestations[idPrestation] = {
        ...(p.prestations[idPrestation] || {}),
        ...champs,
        majLe: Dates.today(),
      };
    });
    this.pousser('prestations', `${this.state.projetActifId}:${idPrestation}`,
      this.projet().prestations[idPrestation]);
  },

  majProjet(champs, projetId) {
    const id = projetId || this.state.projetActifId;
    this.commit((s) => {
      const p = s.projets.find((x) => x.id === id);
      if (p) Object.assign(p, champs);
    });
    const p = this.projet(id);
    if (p) this.pousser('projets', p.id, this._ligneProjet(p));
  },

  /** Change la formule d'un projet et complète l'état des prestations ajoutées. */
  changerFormule(projetId, codeFormule) {
    const ajoutees = [];

    this.commit((s) => {
      const p = s.projets.find((x) => x.id === projetId);
      if (!p || !FORMULES[codeFormule]) return;
      p.formule = codeFormule;
      let curseur = 0;
      prestationsDeFormule(codeFormule, p.type, p.modeleJuridique).forEach((presta) => {
        curseur += presta.jours;
        if (!p.prestations[presta.id]) {
          p.prestations[presta.id] = {
            ...etatInitialPrestation(presta, Dates.addDays(p.dateDebut, curseur)),
            majLe: Dates.today(),
          };
          ajoutees.push(presta.id);
        }
      });
      if (s.projetActifId === projetId && !this.moduleAccessible(s.route, projetId)) {
        s.route = 'dashboard';
      }
    });

    const p = this.projet(projetId);
    if (!p) return;

    // Une seule requête : la nouvelle formule et les prestations créées.
    this.pousserLot([
      { action: 'upsert', entite: 'projets', id: p.id, payload: this._ligneProjet(p) },
      ...ajoutees.map((idPresta) => ({
        action: 'upsert', entite: 'prestations',
        id: `${p.id}:${idPresta}`, payload: p.prestations[idPresta],
      })),
    ]);
  },

  /** Applique des valeurs en notation point\u00e9e (\u00ab client.nom \u00bb) \u00e0 un objet. */
  _appliquerChemins(cible, valeurs) {
    Object.keys(valeurs).forEach((chemin) => {
      const segments = chemin.split('.');
      let noeud = cible;
      segments.slice(0, -1).forEach((seg) => {
        if (typeof noeud[seg] !== 'object' || noeud[seg] === null) noeud[seg] = {};
        noeud = noeud[seg];
      });
      noeud[segments[segments.length - 1]] = valeurs[chemin];
    });
    return cible;
  },

  /** Enregistre la fiche client d'un projet existant. */
  majFicheClient(projetId, valeurs) {
    let formuleAvant = null;
    this.commit((s) => {
      const p = s.projets.find((x) => x.id === projetId);
      if (!p) return;
      formuleAvant = p.formule;
      const { formule, ...reste } = valeurs;
      this._appliquerChemins(p, reste);
      p.equipe = Number(p.equipe) || 0;
      p.surface = Number(p.surface) || 0;
    });

    // La formule passe par son propre chemin : elle cr\u00e9e des prestations.
    if (valeurs.formule && valeurs.formule !== formuleAvant) {
      this.changerFormule(projetId, valeurs.formule);
    } else {
      const p = this.projet(projetId);
      if (p) this.pousser('projets', p.id, this._ligneProjet(p));
    }
  },

  ajouterProjet(donnees) {
    const id = (donnees.nom || 'projet')
      .toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + idUnique('').slice(-5);

    this.commit((s) => {
      const debut = donnees.dateDebut || Dates.today();
      const type = donnees.type || 'MSP';
      const formule = donnees.formule || 'F1';

      const projet = {
        id,
        nom: donnees.nom,
        type,
        ville: '',
        departement: '',
        adresse: '',
        coords: [14.6415, -61.0242],
        reference: donnees.reference || `${type}-${Date.now().toString().slice(-6)}`,
        formule,
        options: { immobilier: formule === 'F3' },
        modeleJuridique: type === 'CDS' ? 'assoc' : 'sisa',
        dateDebut: debut,
        client: { nom: '', fonction: '', email: '', tel: '', indicatif: INDICATIFS[0].code },
        consultant: { nom: '', email: '' },
        equipe: 0,
        surface: 0,
        gdocProjetSante: '', driveUrl: '', siteUrl: '', notes: '',
        prestations: seedPrestations(formule, debut, 0),
      };

      // Les champs de la fiche arrivent en notation point\u00e9e.
      const { formule: _ignore, type: _ignore2, ...reste } = donnees;
      this._appliquerChemins(projet, reste);
      projet.equipe = Number(projet.equipe) || 0;
      projet.surface = Number(projet.surface) || 0;

      s.projets.push(projet);
      ['documents', 'signatures', 'messages', 'evenements', 'comptesRendus', 'financements', 'partenaires', 'pieces']
        .forEach((cle) => { s[cle][id] = []; });
      s.projetActifId = id;
      s.route = 'dashboard';
    });

    const p = this.projet(id);
    // Le projet et toutes ses prestations initiales, en une requête.
    this.pousserLot([
      { action: 'upsert', entite: 'projets', id, payload: this._ligneProjet(p) },
      ...Object.keys(p.prestations).map((idPresta) => ({
        action: 'upsert', entite: 'prestations',
        id: `${id}:${idPresta}`, payload: p.prestations[idPresta],
      })),
    ]);

    return id;
  },

  supprimerProjet(projetId) {
    let supprime = false;
    this.commit((s) => {
      if (s.projets.length <= 1) return;
      s.projets = s.projets.filter((p) => p.id !== projetId);
      ['documents', 'signatures', 'messages', 'evenements', 'comptesRendus', 'financements', 'partenaires', 'pieces']
        .forEach((cle) => { delete s[cle][projetId]; });
      if (s.projetActifId === projetId) s.projetActifId = s.projets[0].id;
      supprime = true;
    });
    // Le script retire aussi les lignes filles du projet dans les autres onglets.
    if (supprime) this.pousser('projets', projetId, null, 'delete');
  },

  /* --- Entités rattachées à un projet ---
     Chaque ajout ou modification est répercuté sous la clé « projet:id ». */

  _pousserItem(entite, item, mode) {
    this.pousser(entite, `${this.state.projetActifId}:${item.id}`, mode === 'delete' ? null : item, mode);
  },

  ajouterMessage(texte, auteur, role) {
    const msg = { id: idUnique('m'), auteur, role, texte, date: new Date().toISOString() };
    this.commit((s) => {
      const id = s.projetActifId;
      if (!s.messages[id]) s.messages[id] = [];
      s.messages[id].push(msg);
    });
    this._pousserItem('messages', { ...msg, date: msg.date.slice(0, 10) });
  },

  ajouterDocument(doc) {
    const item = { id: idUnique('doc'), date: Dates.today(), piece: '', ...doc };
    this.commit((s) => {
      const id = s.projetActifId;
      if (!s.documents[id]) s.documents[id] = [];
      s.documents[id].unshift(item);
    });
    this._pousserItem('documents', item);
  },

  majDocument(docId, champs) {
    this.commit((s) => {
      const d = (s.documents[s.projetActifId] || []).find((x) => x.id === docId);
      if (d) Object.assign(d, champs);
    });
    const d = this.liste('documents').find((x) => x.id === docId);
    if (d) this._pousserItem('documents', d);
  },

  supprimerDocument(docId) {
    this.commit((s) => {
      const id = s.projetActifId;
      s.documents[id] = (s.documents[id] || []).filter((d) => d.id !== docId);
    });
    this._pousserItem('documents', { id: docId }, 'delete');
  },

  majSignature(sigId, champs) {
    this.commit((s) => {
      const liste = s.signatures[s.projetActifId] || [];
      const sig = liste.find((x) => x.id === sigId);
      if (sig) Object.assign(sig, champs);
    });
    const sig = this.liste('signatures').find((x) => x.id === sigId);
    if (sig) this._pousserItem('signatures', sig);
  },

  ajouterEvenement(evt) {
    const item = {
      id: idUnique('e'),
      titre: '', type: 'echange', canal: 'visio', date: Dates.today(), heure: '', lieu: '', lien: '',
      ...evt,
    };
    this.commit((s) => {
      const id = s.projetActifId;
      if (!s.evenements[id]) s.evenements[id] = [];
      s.evenements[id].push(item);
      s.evenements[id].sort((a, b) => a.date.localeCompare(b.date));
    });
    this._pousserItem('evenements', item);
    return item;
  },

  ajouterCompteRendu(cr) {
    const item = {
      id: idUnique('cr'),
      date: Dates.today(), objet: '', type: 'visio', participants: '', decisions: '',
      statut: 'valide', lienMeet: '', lienDoc: '',
      ...cr,
    };
    this.commit((s) => {
      const id = s.projetActifId;
      if (!s.comptesRendus[id]) s.comptesRendus[id] = [];
      s.comptesRendus[id].unshift(item);
      s.comptesRendus[id].sort((a, b) => String(b.date).localeCompare(String(a.date)));
    });
    this._pousserItem('comptesRendus', item);
    return item;
  },

  majCompteRendu(crId, champs) {
    this.commit((s) => {
      const cr = (s.comptesRendus[s.projetActifId] || []).find((x) => x.id === crId);
      if (cr) Object.assign(cr, champs);
    });
    const cr = this.liste('comptesRendus').find((x) => x.id === crId);
    if (cr) this._pousserItem('comptesRendus', cr);
  },

  supprimerCompteRendu(crId) {
    this.commit((s) => {
      const id = s.projetActifId;
      s.comptesRendus[id] = (s.comptesRendus[id] || []).filter((c) => c.id !== crId);
    });
    this._pousserItem('comptesRendus', { id: crId }, 'delete');
  },

  /**
   * Retire un événement du planning.
   * `projetId` permet de le supprimer depuis le planning général du
   * portefeuille, où l'événement n'appartient pas forcément au projet
   * actuellement ouvert — sans lui, la suppression viserait le mauvais projet.
   */
  supprimerEvenement(evtId, projetId) {
    const id = projetId || this.state.projetActifId;
    this.commit((s) => {
      s.evenements[id] = (s.evenements[id] || []).filter((e) => e.id !== evtId);
    });
    this.pousser('evenements', `${id}:${evtId}`, null, 'delete');
  },

  ajouterFinancement(donnees) {
    const item = {
      id: idUnique('f'), source: donnees.source,
      montant: Number(donnees.montant) || 0,
      statut: donnees.statut || 'etude', echeance: donnees.echeance || '',
    };
    this.commit((s) => {
      const id = s.projetActifId;
      if (!s.financements[id]) s.financements[id] = [];
      s.financements[id].push(item);
    });
    this._pousserItem('financements', item);
  },

  majFinancement(finId, champs) {
    this.commit((s) => {
      const f = (s.financements[s.projetActifId] || []).find((x) => x.id === finId);
      if (f) Object.assign(f, champs);
    });
    const f = this.liste('financements').find((x) => x.id === finId);
    if (f) this._pousserItem('financements', f);
  },

  ajouterPartenaire(donnees) {
    const item = {
      id: idUnique('pa'), nom: donnees.nom, type: donnees.type,
      statut: donnees.statut || 'a_faire',
    };
    this.commit((s) => {
      const id = s.projetActifId;
      if (!s.partenaires[id]) s.partenaires[id] = [];
      s.partenaires[id].push(item);
    });
    this._pousserItem('partenaires', item);
  },

  majPartenaire(partId, champs) {
    this.commit((s) => {
      const p = (s.partenaires[s.projetActifId] || []).find((x) => x.id === partId);
      if (p) Object.assign(p, champs);
    });
    const p = this.liste('partenaires').find((x) => x.id === partId);
    if (p) this._pousserItem('partenaires', p);
  },

  /* ---- Questionnaire (« Informations du projet ») ---- */

  /** Réponses d'un projet : { rubrique: { donnees, majLe, majPar } }. */
  questionnaire(projetId) {
    const id = projetId || this.state.projetActifId;
    return (this.state.questionnaire && this.state.questionnaire[id]) || {};
  },

  reponsesRubrique(rubriqueId, projetId) {
    return this.questionnaire(projetId)[rubriqueId]?.donnees || {};
  },

  /** Documents déposés depuis un champ « fichiers » : rattachés par `Q:rubrique.champ`. */
  fichiersQuestion(rubriqueId, champId, projetId) {
    return this.liste('documents', projetId).filter((d) => d.piece === `Q:${rubriqueId}.${champId}`);
  },

  champRempli(rubrique, champ, projetId) {
    if (champ.type === 'fichiers') return this.fichiersQuestion(rubrique.id, champ.id, projetId).length > 0;
    const v = this.reponsesRubrique(rubrique.id, projetId)[champ.id];
    if (champ.type === 'tableau') {
      return Array.isArray(v) && v.some((l) => Object.values(l || {}).some((x) => String(x || '').trim()));
    }
    return String(v || '').trim() !== '';
  },

  /** Champs obligatoires d'une rubrique, en tenant compte du choix des axes. */
  champsRequis(rubrique, projetId) {
    return rubrique.champs.filter((c) => {
      if (!c.requis) return false;
      return true;
    }).concat(
      // Si le client propose lui-même ses axes, le tableau devient attendu.
      rubrique.id === 'axes' && /^Je propose/.test(this.reponsesRubrique('axes', projetId).choix || '')
        ? rubrique.champs.filter((c) => c.id === 'axes') : [],
    );
  },

  completudeRubrique(rubrique, projetId) {
    const requis = this.champsRequis(rubrique, projetId);
    const faits = requis.filter((c) => this.champRempli(rubrique, c, projetId)).length;
    return { faits, total: requis.length, pct: requis.length ? Math.round((100 * faits) / requis.length) : 100 };
  },

  /**
   * La prochaine chose à faire sur le dossier, pour le bouton « Prochaine étape »
   * du tableau de bord : { titre, texte, route }.
   */
  prochaineEtape() {
    const expert = this.estExpert();
    const retard = this.enRetard();
    const q = this.completudeQuestionnaire();
    const sigs = this.signaturesEnAttente();
    const piecesManquantes = this.pieces().filter((p) => !p.document && (expert || p.par === 'client'));
    if (!expert) {
      const aValider = this.actionsClient();
      if (aValider.length) return { titre: `Valider : ${aValider[0].titre}`, texte: `${aValider.length} élément(s) attendent votre validation`, route: 'feuille-route' };
      if (q.pct < 100) return { titre: 'Compléter les informations du projet', texte: `${q.pct} % renseigné`, route: 'questionnaire' };
      if (piecesManquantes.length) return { titre: 'Transmettre vos pièces', texte: `${piecesManquantes.length} document(s) à déposer`, route: 'depot' };
      if (sigs.length) return { titre: `Signer : ${sigs[0].titre}`, texte: `${sigs.length} signature(s) en attente`, route: 'signatures' };
      return { titre: 'Suivre la feuille de route', texte: 'Rien ne vous attend pour le moment', route: 'feuille-route' };
    }
    if (retard.length) return { titre: `Traiter ${retard.length} prestation(s) en retard`, texte: retard[0].titre, route: 'feuille-route' };
    if (q.pct < 80) return { titre: 'Compléter les informations du projet', texte: `${q.pct} % renseigné, nécessaire à la rédaction`, route: 'questionnaire' };
    const etats = this.redactionProjet();
    const enCours = CHAPITRES_REDACTION.find((c) => etats[c.id]?.statut === 'en_cours');
    if (enCours) return { titre: `Suivre la rédaction : ${enCours.titre}`, texte: 'Claude rédige ce chapitre', route: 'atelier-redaction' };
    const pret = CHAPITRES_REDACTION.find((c) => etats[c.id]?.statut === 'pret');
    if (pret) return { titre: `Relire et valider : ${pret.titre}`, texte: 'Brouillon prêt dans Google Docs', route: 'atelier-redaction' };
    const aRediger = CHAPITRES_REDACTION.find((c) => etats[c.id]?.statut !== 'valide');
    if (aRediger) return { titre: `Rédiger : ${aRediger.titre}`, texte: 'Chapitre suivant du projet de santé', route: 'atelier-redaction' };
    if (etats[DOCUMENT_FINAL.id]?.statut !== 'valide') return { titre: 'Assembler le document final', texte: 'Les chapitres sont tous validés', route: 'atelier-final' };
    if (piecesManquantes.length) return { titre: 'Réunir les pièces du dépôt', texte: `${piecesManquantes.length} pièce(s) manquante(s)`, route: 'depot' };
    if (sigs.length) return { titre: `Faire signer : ${sigs[0].titre}`, texte: `${sigs.length} signature(s) en attente`, route: 'signatures' };
    return { titre: 'Suivre la feuille de route', texte: 'Le dossier est à jour', route: 'feuille-route' };
  },

  completudeQuestionnaire(projetId) {
    let faits = 0, total = 0;
    QUESTIONNAIRE.forEach((r) => {
      const c = this.completudeRubrique(r, projetId);
      faits += c.faits; total += c.total;
    });
    return { faits, total, pct: total ? Math.round((100 * faits) / total) : 100 };
  },

  /**
   * Enregistre une rubrique. `pousser:false` garde la saisie en cours sans
   * l'envoyer (ajout ou retrait d'une ligne de tableau avant enregistrement).
   */
  enregistrerRubrique(rubriqueId, donnees, { pousser = true } = {}) {
    const projetId = this.state.projetActifId;
    const entree = {
      donnees,
      majLe: pousser ? new Date().toISOString() : (this.questionnaire()[rubriqueId]?.majLe || ''),
      majPar: pousser ? (this.estExpert() ? 'expert' : 'client') : (this.questionnaire()[rubriqueId]?.majPar || ''),
    };
    this.commit((s) => {
      if (!s.questionnaire) s.questionnaire = {};
      if (!s.questionnaire[projetId]) s.questionnaire[projetId] = {};
      s.questionnaire[projetId][rubriqueId] = entree;
    });
    if (pousser) this.pousser('questionnaire', `${projetId}:${rubriqueId}`, { donnees: JSON.stringify(donnees) });
  },

  /* ---- Recherche globale ---- */

  rechercher(terme) {
    const q = (terme || '').trim().toLowerCase();
    if (q.length < 2) return [];
    const res = [];
    const ajoute = (type, icone, label, meta, route) => res.push({ type, icone, label, meta, route });

    this.modulesVisibles().forEach((m) => {
      if (m.label.toLowerCase().includes(q)) ajoute('Module', m.icone, m.label, 'Navigation', m.id);
    });

    this.prestations().forEach((p) => {
      if (p.titre.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q)) {
        ajoute('Prestation', LOTS[p.lot].icone, p.titre, LOTS[p.lot].nom, 'feuille-route');
      }
    });

    this.liste('documents').forEach((d) => {
      if (d.nom.toLowerCase().includes(q)) ajoute('Document', 'fa-solid fa-file', d.nom, d.cat, 'documents');
    });

    this.liste('signatures').forEach((s) => {
      if (s.titre.toLowerCase().includes(q)) ajoute('Signature', 'fa-solid fa-file-signature', s.titre, STATUTS_SIGNATURE[s.statut]?.label || '', 'signatures');
    });

    this.state.prestataires.forEach((v) => {
      if (v.nom.toLowerCase().includes(q) || v.metier.toLowerCase().includes(q)) {
        ajoute('Prestataire', 'fa-solid fa-screwdriver-wrench', v.nom, v.metier, 'prestataires');
      }
    });

    FAQ.forEach((f) => {
      if (f.q.toLowerCase().includes(q) || f.r.toLowerCase().includes(q)) {
        ajoute('FAQ', 'fa-solid fa-circle-question', f.q, f.cat, 'faq');
      }
    });

    if (this.estExpert()) {
      this.state.projets.forEach((p) => {
        if (p.nom.toLowerCase().includes(q) || p.ville.toLowerCase().includes(q)) {
          ajoute('Projet', 'fa-solid fa-diagram-project', p.nom, `${p.ville} · ${FORMULES[p.formule].nom}`, 'admin-projets');
        }
      });
    }

    return res.slice(0, 12);
  },

  /* ---- Google Sheets ---- */

  /** Vrai lorsque les écritures doivent être répercutées vers la feuille. */
  ecritureActive() {
    const { source, webAppUrl } = this.state.reglages;
    return source === 'sheets' && !!webAppUrl;
  },

  /**
   * Répercute une modification vers Google Sheets si la source externe est active.
   * Sans effet en mode démonstration. L'échec n'interrompt jamais l'utilisateur :
   * la modification reste enregistrée localement et un message l'en informe.
   */
  /**
   * Obtient le lien d'accès d'un client, en le créant au besoin.
   * Sur source réelle c'est le serveur qui produit le jeton et l'inscrit dans
   * la feuille ; en démonstration on en fabrique un localement pour pouvoir
   * essayer la fonction.
   */
  async genererLienClient(projetId) {
    const projet = this.projet(projetId);
    if (!projet) throw new Error('projet introuvable');
    if (projet.jeton) return projet.jeton;

    let jeton;
    if (this.ecritureActive()) {
      const rep = await SheetsAdapter.envoyer(this.state.reglages.webAppUrl, {
        action: 'genererJeton', projetId, ...this.porteCles(),
      });
      jeton = rep.jeton;
      if (!jeton) throw new Error('le serveur n\'a pas renvoyé de lien');
    } else {
      jeton = 'demo' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
    }

    this.commit((s) => {
      const p = s.projets.find((x) => x.id === projetId);
      if (p) p.jeton = jeton;
    });
    return jeton;
  },

  /**
   * Demande au serveur de créer l'arborescence Drive.
   * Sans identifiant de projet, tous ceux qui n'ont pas encore de dossier
   * sont traités. Réservé à l'expert par le script.
   */
  async creerDossiersDrive(projetId) {
    if (!this.ecritureActive()) {
      throw new Error('la source Google Sheets doit être connectée');
    }
    const rep = await SheetsAdapter.envoyer(this.state.reglages.webAppUrl, {
      action: 'creerDossiers', projetId: projetId || '', ...this.porteCles(),
    });

    // Le script renvoie les adresses créées : on les applique sans resynchroniser.
    this.commit((s) => {
      (rep.dossiers || []).forEach(({ id, url }) => {
        const p = s.projets.find((x) => x.id === id);
        if (p) p.driveUrl = url;
      });
    });

    return rep.dossiers || [];
  },

  /**
   * Dépose un fichier du poste dans le Drive du projet et renvoie sa
   * référence : { id, nom, url, taille, dossier }.
   *
   * C'est le script qui choisit le sous-dossier d'après la catégorie —
   * le navigateur n'a pas à connaître l'arborescence Drive. Le fichier est
   * créé par le compte propriétaire du script : un client dépose ses pièces
   * sans qu'aucun dossier ne lui soit partagé.
   */
  async televerserFichier({ nom, mimeType, categorie, base64, sousDossier }) {
    if (!this.ecritureActive()) {
      throw new Error('la source Google Sheets doit être connectée');
    }
    const rep = await SheetsAdapter.envoyer(this.state.reglages.webAppUrl, {
      action: 'televerser',
      projetId: this.state.projetActifId,
      nom, mimeType, categorie, contenu: base64, sousDossier: sousDossier || '',
      ...this.porteCles(),
    });
    if (!rep.fichier || !rep.fichier.url) {
      throw new Error("le script n'a pas renvoyé l'adresse du fichier");
    }
    return rep.fichier;
  },

  /**
   * Récupère un fichier du dossier Drive du projet et le rend sous forme
   * d'adresse `blob:` affichable sans aucune connexion Google.
   *
   * C'est le script qui lit le fichier, avec les droits du propriétaire, après
   * avoir vérifié qu'il relève bien du projet demandé. Ni le client ni l'expert
   * n'ont donc besoin d'un accès Drive, et rien n'est rendu public.
   *
   * Le résultat est mémorisé pour la durée de la session : rouvrir la même
   * pièce ne refait pas monter les octets.
   */
  _cacheFichiers: new Map(),

  async fichierDuDrive(fileId) {
    if (!fileId) throw new Error('aucun identifiant de fichier');
    if (this._cacheFichiers.has(fileId)) return this._cacheFichiers.get(fileId);

    if (!this.ecritureActive()) {
      throw new Error('la source Google Sheets doit être connectée');
    }

    const rep = await SheetsAdapter.envoyer(this.state.reglages.webAppUrl, {
      action: 'lireFichier',
      projetId: this.state.projetActifId,
      fileId,
      ...this.porteCles(),
    });
    if (!rep.fichier || !rep.fichier.contenu) {
      throw new Error("le script n'a pas renvoyé le contenu du fichier");
    }

    // base64 → octets → Blob : le navigateur affiche ensuite le PDF ou l'image
    // depuis sa propre mémoire, sans requête vers Google.
    const binaire = atob(rep.fichier.contenu);
    const octets = new Uint8Array(binaire.length);
    for (let i = 0; i < binaire.length; i += 1) octets[i] = binaire.charCodeAt(i);

    const blob = new Blob([octets], { type: rep.fichier.mimeType });
    const resultat = {
      nom: rep.fichier.nom,
      mimeType: rep.fichier.mimeType,
      taille: rep.fichier.taille,
      url: URL.createObjectURL(blob),
    };

    this._cacheFichiers.set(fileId, resultat);
    return resultat;
  },

  /**
   * Vide le cache des fichiers et libère les adresses `blob:` associées.
   * Appelé à chaque ouverture ou fermeture de session : les octets d'un dossier
   * ne doivent pas survivre au départ de celui qui y avait droit.
   */
  oublierFichiers() {
    this._cacheFichiers.forEach((f) => URL.revokeObjectURL(f.url));
    this._cacheFichiers.clear();
  },

  /* ---- Équipe ElodiaTech ---- */

  /** Nom de tous les experts déclarés, pour les listes de choix. */
  nomsExperts() {
    return (this.state.experts || []).map((e) => e.nom).filter(Boolean);
  },

  expertParNom(nom) {
    return (this.state.experts || []).find((e) => e.nom === nom) || null;
  },

  ajouterExpert(donnees) {
    const item = {
      id: idUnique('exp'),
      nom: donnees.nom || '',
      fonction: donnees.fonction || '',
      email: donnees.email || '',
      tel: donnees.tel || '',
      principal: donnees.principal === 'OUI' ? 'OUI' : 'NON',
    };
    this.commit((s) => { s.experts.push(item); });
    this.pousser('experts', item.id, item);
    return item;
  },

  majExpert(id, champs) {
    this.commit((s) => {
      const e = s.experts.find((x) => x.id === id);
      if (e) Object.assign(e, champs);
    });
    const e = this.state.experts.find((x) => x.id === id);
    if (e) this.pousser('experts', e.id, e);
  },

  supprimerExpert(id) {
    // Un projet ne doit pas se retrouver sans référent identifiable.
    const expert = this.state.experts.find((x) => x.id === id);
    if (!expert) return { ok: false, raison: 'introuvable' };
    if (this.state.experts.length <= 1) {
      return { ok: false, raison: 'dernier' };
    }
    const rattaches = this.state.projets.filter((p) => p.consultant?.nom === expert.nom);
    if (rattaches.length) {
      return { ok: false, raison: 'rattache', projets: rattaches.map((p) => p.nom) };
    }

    this.commit((s) => { s.experts = s.experts.filter((x) => x.id !== id); });
    this.pousser('experts', id, null, 'delete');
    return { ok: true };
  },

  /* ---- Société émettrice ---- */

  /** Fiche complète : valeurs par défaut complétées par la feuille. */
  emetteur() {
    return { ...EMETTEUR_DEFAUT, ...(this.state.emetteur || {}) };
  },

  /** Libellés des mentions obligatoires encore vides. */
  emetteurManquants() {
    const e = this.emetteur();
    return CHAMPS_EMETTEUR.flatMap((g) => g.champs)
      .filter((c) => c.requis && !String(e[c.id] || '').trim())
      .map((c) => c.label);
  },

  majEmetteur(champs) {
    const propres = {};
    CHAMPS_EMETTEUR.flatMap((g) => g.champs).forEach((c) => {
      if (champs[c.id] !== undefined) propres[c.id] = String(champs[c.id]).trim();
    });
    this.commit((s) => { s.emetteur = { ...EMETTEUR_DEFAUT, ...(s.emetteur || {}), ...propres }; });
    // Une seule ligne dans la feuille : on pousse toujours la fiche entière.
    this.pousser('emetteur', 'emetteur', this.emetteur());
  },

  /* ---- Annuaire des prestataires ---- */

  ajouterPrestataire(donnees) {
    const item = {
      id: idUnique('v'),
      nom: donnees.nom || '',
      metier: donnees.metier || '',
      specialite: donnees.specialite || '',
      contact: donnees.contact || '',
      tel: donnees.tel || '',
      lot: donnees.lot || 'LE',
    };
    this.commit((s) => { s.prestataires.push(item); });
    this.pousser('prestataires', item.id, item);
    return item;
  },

  majPrestataire(id, champs) {
    this.commit((s) => {
      const v = s.prestataires.find((x) => x.id === id);
      if (v) Object.assign(v, champs);
    });
    const v = this.state.prestataires.find((x) => x.id === id);
    if (v) this.pousser('prestataires', v.id, v);
  },

  supprimerPrestataire(id) {
    this.commit((s) => { s.prestataires = s.prestataires.filter((x) => x.id !== id); });
    this.pousser('prestataires', id, null, 'delete');
  },

  /** Porte-clés à joindre à chaque requête : code expert ou jeton client. */
  porteCles() {
    const s = this.state.session || {};
    return s.cle ? { cle: s.cle } : (s.jeton ? { jeton: s.jeton } : {});
  },

  pousser(entite, id, payload, mode) {
    if (!this.ecritureActive()) return;
    SheetsAdapter.envoyer(this.state.reglages.webAppUrl, {
      action: mode || 'upsert', entite, id, payload, ...this.porteCles(),
    }).catch((err) => this._alerteEcriture(err));
  },

  /** Regroupe plusieurs écritures en une seule requête. */
  pousserLot(operations) {
    if (!this.ecritureActive() || !operations.length) return;
    SheetsAdapter.envoyer(this.state.reglages.webAppUrl,
      { action: 'batch', operations, ...this.porteCles() })
      .catch((err) => this._alerteEcriture(err));
  },

  _alerteEcriture(err) {
    if (typeof toast === 'function') {
      toast(`Écriture Google Sheets impossible (${err.message}). La modification est conservée localement.`, 'warn');
    }
  },

  /**
   * Représentation d'un projet sous forme de colonnes de la feuille.
   * On pousse toujours la ligne complète : plus sûr qu'un envoi partiel,
   * et idempotent si une écriture précédente s'est perdue.
   */
  _ligneProjet(projet) {
    return {
      nom: projet.nom,
      type: projet.type,
      ville: projet.ville,
      departement: projet.departement,
      adresse: projet.adresse,
      lat: projet.coords?.[0],
      lng: projet.coords?.[1],
      reference: projet.reference,
      formule: projet.formule,
      optionImmobilier: projet.options?.immobilier ? 'OUI' : 'NON',
      modeleJuridique: projet.modeleJuridique,
      dateDebut: projet.dateDebut,
      clientNom: projet.client?.nom,
      clientFonction: projet.client?.fonction,
      clientEmail: projet.client?.email,
      clientTel: projet.client?.tel,
      clientIndicatif: projet.client?.indicatif,
      consultantNom: projet.consultant?.nom,
      consultantEmail: projet.consultant?.email,
      equipe: projet.equipe,
      surface: projet.surface,
      gdocProjetSante: projet.gdocProjetSante,
      driveUrl: projet.driveUrl,
      siteUrl: projet.siteUrl,
      notes: projet.notes,
      inviteLe: projet.inviteLe,
      inviteCanal: projet.inviteCanal,
    };
  },

  /* ---- Rédaction du projet de santé avec Claude (expert) ---- */

  /** État des chapitres du projet actif : { [chapitre]: { statut, docUrl, … } }. */
  redactionProjet(projetId) {
    return (this.state.redaction || {})[projetId || this.state.projetActifId] || {};
  },

  _majRedaction(chapitre, etat, projetId) {
    const id = projetId || this.state.projetActifId;
    this.commit((s) => {
      if (!s.redaction) s.redaction = {};
      if (!s.redaction[id]) s.redaction[id] = {};
      s.redaction[id][chapitre] = { ...(s.redaction[id][chapitre] || {}), ...etat };
    });
  },

  /**
   * Soumet la rédaction d'un chapitre. Le script assemble le dossier — fiche,
   * informations du client, fichiers du dossier « 01 — Projet de santé »,
   * chapitres déjà rédigés — et le confie à Claude.
   */
  async redigerChapitre(chapitre, consignes) {
    if (!this.ecritureActive()) throw new Error('la source Google Sheets doit être connectée');
    const projetId = this.state.projetActifId;
    const rep = await SheetsAdapter.envoyer(this.state.reglages.webAppUrl, {
      action: 'redigerChapitre', projetId, chapitre, consignes: consignes || '', ...this.porteCles(),
    });
    const r = rep.redaction || {};
    this._majRedaction(chapitre, {
      statut: 'en_cours', enCours: true, consignes: consignes || '', majLe: new Date().toISOString(),
      message: `Rédaction demandée. Sources jointes : ${(r.sources || []).join(', ') || 'aucune'}`
        + `${(r.ignores || []).length ? `. Non lues : ${r.ignores.join(', ')}` : ''}.`,
    }, projetId);
    return r;
  },

  /* ---- Documents du dossier et signature interne (expert) ---- */

  async _appelExpert(action, champs = {}) {
    if (!this.ecritureActive()) throw new Error('la source Google Sheets doit être connectée');
    return SheetsAdapter.envoyer(this.state.reglages.webAppUrl, {
      action, projetId: this.state.projetActifId, ...champs, ...this.porteCles(),
    });
  },

  /** Une lettre préremplie par professionnel nommé ; chacune est rangée dans Documents. */
  async genererLettresEngagement() {
    const rep = await this._appelExpert('genererLettresEngagement');
    (rep.lettres || []).forEach((l) => this.ajouterDocument({
      nom: `Lettre d'engagement — ${l.nom}`, cat: 'Équipe', url: l.url, type: 'gdoc', piece: 'D12',
      signataire: l.nom, email: l.email,
    }));
    return rep.lettres || [];
  },

  /** Copie un modèle type ElodiaTech dans le dossier du client (prérempli). */
  async copierModele(modele) {
    const p = this.projet();
    const id = modele === 'devis' ? `devis_${p?.formule || 'F1'}` : modele;
    const rep = await this._appelExpert('copierModele', { modele: id });
    if (rep.document) this.ajouterDocument({ nom: rep.document.nom, cat: rep.document.categorie, url: rep.document.url, type: 'gdoc' });
    return rep.document;
  },

  /** Relève les fichiers déposés dans les dossiers de sources du projet (expert). */
  async inventaireSources() {
    if (!this.ecritureActive() || !this.estExpert()) return null;
    const id = this.state.projetActifId;
    try {
      const rep = await this._appelExpert('inventaireSources');
      this.commit((s) => { s.inventaires[id] = rep.inventaire || {}; });
      return rep.inventaire;
    } catch (e) { return null; }
  },

  /**
   * Éléments primordiaux manquants pour rédiger un chapitre :
   * { bloquants: [{ texte, route }], conseilles: [{ texte, route }] }.
   */
  manquantsChapitre(idChapitre, projetId) {
    const e = ESSENTIELS_CHAPITRES[idChapitre] || {};
    const etats = this.redactionProjet(projetId);
    const inventaire = this.state.inventaires?.[projetId || this.state.projetActifId];
    const bloquants = [], conseilles = [];
    (e.rubriques || []).forEach((id) => {
      const r = QUESTIONNAIRE.find((x) => x.id === id);
      if (!r) return;
      const c = this.completudeRubrique(r, projetId);
      if (c.faits === 0) bloquants.push({ texte: `${r.titre} : non renseigné`, route: 'questionnaire', rub: id });
      else if (c.pct < 100) conseilles.push({ texte: `${r.titre} : ${c.faits} / ${c.total} renseignés`, route: 'questionnaire', rub: id });
    });
    (e.chapitres || []).forEach((id) => {
      if (etats[id]?.statut === 'valide') return;
      const c = CHAPITRES_REDACTION.find((x) => x.id === id);
      bloquants.push({ texte: `${c.titre} : pas encore validé (le fil conducteur en dépend)`, route: 'atelier-redaction' });
    });
    const dossiers = (sources, liste) => Object.entries(sources || {}).forEach(([dossier, quoi]) => {
      if (inventaire && !inventaire[dossier]) liste.push({ texte: `Aucun fichier dans « Sources — ${dossier} » : ${quoi}`, route: 'atelier-collecte' });
    });
    dossiers(e.sources, bloquants);
    dossiers(e.conseilles?.sources, conseilles);
    return { bloquants, conseilles };
  },

  signataires(projetId) {
    return this.state.signataires?.[projetId || this.state.projetActifId] || [];
  },

  /** Liens de signature personnels pour un document ; suivi dans Validation & signatures. */
  async preparerSignature({ titre, docUrl, signataires, piece = '', categorie = '' }) {
    const signatureId = idUnique('s');
    const rep = await this._appelExpert('preparerSignature', { titre, docUrl, signataires, signatureId, piece, categorie });
    this.commit((s) => {
      const id = s.projetActifId;
      if (!s.signatures[id]) s.signatures[id] = [];
      s.signatures[id].unshift({ id: signatureId, titre, desc: `Signature interne — ${signataires.length} signataire(s)`, statut: 'a_signer', date: Dates.today(), url: docUrl,
        circuit: 'interne', piece, certificat: '', envoye: '', relance: '' });
      s.signataires[id] = rep.signataires || [];
    });
    this._pousserItem('signatures', this.liste('signatures').find((x) => x.id === signatureId));
    return rep.signataires || [];
  },

  async annulerSignataire(id) {
    const rep = await this._appelExpert('annulerSignature', { id });
    this.commit((s) => { s.signataires[s.projetActifId] = rep.signataires || []; });
  },

  /** Circuit d'une demande : « interne » (liens personnels) ou « parapheur » (DocuSeal, WM Goodflag). Les demandes anciennes n'ont pas de champ. */
  circuitSignature(s) {
    return s.circuit || (/^Signature interne/.test(s.desc || '') ? 'interne' : 'parapheur');
  },

  /** Trace d'un courriel envoyé à un signataire : premier envoi, puis relances. */
  async suiviSignataire(id) {
    const rep = await this._appelExpert('suiviSignature', { id });
    this.commit((s) => { s.signataires[s.projetActifId] = rep.signataires || []; });
  },

  /** Même trace pour une demande sur parapheur externe (suivie sur l'acte lui-même). */
  suiviParapheur(sigId) {
    const sig = this.liste('signatures').find((x) => x.id === sigId);
    if (!sig) return;
    this.majSignature(sigId, sig.envoye ? { relance: Dates.today() } : { envoye: Dates.today() });
  },

  /** Jours écoulés depuis le dernier contact (envoi ou relance), ou null si rien n'a été envoyé. */
  _joursSansSignature(dernierContact) {
    return dernierContact ? -Dates.daysUntil(dernierContact) : null;
  },

  signataireARelancer(x) {
    if (!x || x.statut !== 'en_attente') return false;
    const j = this._joursSansSignature(x.relanceLe || x.envoyeLe);
    return j !== null && j >= DELAI_RELANCE_SIGNATURE_JOURS;
  },

  parapheurARelancer(s) {
    if (!s || this.circuitSignature(s) !== 'parapheur' || s.statut !== 'a_signer') return false;
    const j = this._joursSansSignature(s.relance || s.envoye);
    return j !== null && j >= DELAI_RELANCE_SIGNATURE_JOURS;
  },

  signaturesARelancer(projetId) {
    return {
      signataires: this.signataires(projetId).filter((x) => this.signataireARelancer(x)),
      parapheurs: this.liste('signatures', projetId).filter((s) => this.parapheurARelancer(s)),
    };
  },

  /** Acte signé sur un parapheur externe : lien de l'exemplaire signé et pièce du dépôt qu'il vient compléter. */
  validerSignature(sigId, { url = '', piece } = {}) {
    const sig = this.liste('signatures').find((x) => x.id === sigId);
    if (!sig) return;
    const pieceFinale = piece === undefined ? (sig.piece || '') : piece;
    this.majSignature(sigId, { statut: 'signe', date: Dates.today(), piece: pieceFinale, ...(url ? { url } : {}) });
    if (url && pieceFinale) this.rattacherExemplaireSigne({ nom: `${sig.titre} — signé`, url, piece: pieceFinale });
  },

  /** L'exemplaire signé prend la place de la version non signée dans la pièce du dépôt. */
  rattacherExemplaireSigne({ nom, url, piece }) {
    // Seule la version non signée du même acte lui cède la place ; les autres documents de la pièce restent.
    const base = nom.replace(/ — signé$/, '').toLowerCase();
    this.liste('documents').filter((d) => d.piece === piece && String(d.nom || '').toLowerCase().replace(/\.[a-z0-9]{2,4}$/, '') === base)
      .forEach((d) => this.majDocument(d.id, { piece: '' }));
    const cat = this.pieces().find((p) => p.id === piece)?.cat || 'Juridique';
    this.ajouterDocument({ nom, url, cat, type: 'pdf', auteur: 'ElodiaTech', piece });
  },

  /* ---- Facturation (expert) ---- */

  facturation(projetId) {
    return this.state.facturation?.[projetId || this.state.projetActifId] || [];
  },

  /** Devis en cours ou accepté du client (le plus récent ni refusé ni expiré). */
  devisActif(projetId) {
    return this.facturation(projetId).filter((d) => d.type === 'devis' && !['refuse', 'expire'].includes(d.statut) && !this.devisExpire(d)).slice(-1)[0] || null;
  },

  /** Devis non accepté dont la validité est passée : l'offre est caduque. */
  devisExpire(d) {
    return !!d && d.type === 'devis' && ['brouillon', 'envoye'].includes(d.statut) && !!d.echeance && Dates.daysUntil(d.echeance) < 0;
  },

  /** Rang de la relance à faire sur un devis envoyé (1 ou 2), 0 sinon. */
  relanceDevisAFaire(d) {
    if (!d || d.type !== 'devis' || d.statut !== 'envoye' || this.devisExpire(d) || !d.dateDoc) return 0;
    const ecoules = -Dates.daysUntil(d.dateDoc);
    const faites = (d.relances || []).length;
    const rang = RELANCES_DEVIS_JOURS.filter((j) => ecoules >= j).length;
    return rang > faites ? faites + 1 : 0;
  },

  /** Date d'exigibilité du solde : validation ARS ou date butoir, la première des deux ; '' si rien ne la déclenche. */
  soldeExigibleLe(devis) {
    if (!devis) return '';
    let butoir = '';
    if (devis.remisLe) {
      const d = new Date(`${devis.remisLe}T00:00:00Z`);
      const jour = d.getUTCDate();
      d.setUTCDate(1);
      d.setUTCMonth(d.getUTCMonth() + DELAI_SOLDE_MOIS);
      d.setUTCDate(Math.min(jour, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
      butoir = d.toISOString().slice(0, 10);
    }
    if (devis.arsValideLe && (!butoir || devis.arsValideLe <= butoir)) return devis.arsValideLe;
    return butoir;
  },

  /** Demande de règlement de l'acompte (non annulée) d'un devis. */
  appelAcompte(devis) {
    return devis ? this.facturation().find((f) => f.type === 'appel' && f.devisId === devis.id && f.statut !== 'annule') || null : null;
  },

  /** Où en est la mission : étapes franchies du parcours contractuel. */
  phaseMission(projetId) {
    const p = this.projet(projetId);
    const devis = this.devisActif(projetId);
    const factures = devis ? this.facturation(projetId).filter((f) => f.type === 'facture' && f.devisId === devis.id && f.statut !== 'annulee') : [];
    const faits = {
      devis: !!devis && devis.statut !== 'brouillon',
      contrat: !!devis?.contratSigneLe,
      acompte: factures.some((f) => f.tranche === ECHEANCIER[0].tranche && f.statut === 'payee'),
      solde: factures.some((f) => f.tranche === ECHEANCIER[1].tranche && f.statut === 'payee'),
      terminee: p?.statutMission === 'terminee',
    };
    faits.active = faits.contrat && faits.acompte;
    if (faits.terminee) Object.keys(faits).forEach((k) => { if (k !== 'solde') faits[k] = true; });
    const courante = PHASES_MISSION.find((ph) => !faits[ph.id]) || null;
    return { faits, courante, etapes: PHASES_MISSION.map((ph) => ({ ...ph, fait: !!faits[ph.id] })) };
  },

  /** Une facture émise et non payée dont l'échéance est passée. */
  factureEnRetard(f) {
    return !!f && f.type === 'facture' && f.statut === 'emise' && !!f.echeance && Dates.daysUntil(f.echeance) < 0;
  },

  facturesEnRetard(projetId) {
    return this.facturation(projetId).filter((f) => this.factureEnRetard(f));
  },

  /** Niveau de relance conseillé selon le retard et les relances déjà consignées (0 = pas encore échue). */
  niveauRelanceConseille(f) {
    if (!this.factureEnRetard(f)) return 0;
    const retard = -Dates.daysUntil(f.echeance);
    const faites = (f.relances || []).length;
    const voulu = retard >= NIVEAUX_RELANCE[3].apresJours ? 3 : (retard >= NIVEAUX_RELANCE[2].apresJours ? 2 : 1);
    return Math.min(3, Math.max(voulu, faites + 1));
  },

  /** Tranches de l'échéancier : état de chacune pour le devis donné. */
  echeancier(devis) {
    if (!devis) return [];
    const factures = this.facturation().filter((f) => f.type === 'facture' && f.devisId === devis.id && f.statut !== 'annulee');
    const acompte = Math.round(devis.montantHt * ECHEANCIER[0].part) / 100;
    return ECHEANCIER.map((t, i) => {
      const f = factures.find((x) => x.tranche === t.tranche) || null;
      const ht = i === 0 ? acompte : Math.round((devis.montantHt - acompte) * 100) / 100;
      const appel = i === 0 ? this.appelAcompte(devis) : null;
      const exigible = i === 0 ? '' : this.soldeExigibleLe(devis);
      const prete = devis.statut === 'accepte' && (i === 0 ? !appel : (!!exigible && exigible <= Dates.today()));
      return { ...t, montantHt: ht, montantTtc: Math.round(ht * (100 + devis.tauxTva)) / 100, facture: f, appel, exigible, aEmettre: !f && prete,
               enAttente: !f && !prete };
    });
  },

  /** Actions de facturation à mener : relance ou expiration du devis, demande d'acompte, solde exigible. */
  facturesAEmettre(projetId) {
    const sorties = [];
    const expires = this.facturation(projetId).filter((d) => this.devisExpire(d));
    const devis = this.devisActif(projetId);
    if (expires.length && !devis) {
      sorties.push({ titre: 'Devis expiré', texte: `Devis ${expires.slice(-1)[0].numero} non signé dans les ${VALIDITE_DEVIS_JOURS} jours : émettez un nouveau devis si le client le souhaite` });
    }
    if (!devis) return sorties;
    const rang = this.relanceDevisAFaire(devis);
    if (rang) sorties.push({ titre: `Devis à relancer (${rang === 1 ? 'premier rappel' : 'second rappel'})`, texte: `Devis ${devis.numero} valable jusqu'au ${Dates.format(devis.echeance)}` });
    if (devis.statut !== 'accepte') return sorties;
    const factures = this.facturation(projetId).filter((f) => f.type === 'facture' && f.devisId === devis.id && f.statut !== 'annulee');
    if (!factures.some((f) => f.tranche === 'commande') && !this.facturation(projetId).some((f) => f.type === 'appel' && f.devisId === devis.id && f.statut !== 'annule')) {
      sorties.push({ titre: "Demande d'acompte à émettre", texte: `Dossier contractuel signé : ${ECHEANCIER[0].part} % avant le démarrage de la mission` });
    }
    const exigible = this.soldeExigibleLe(devis);
    if (exigible && exigible <= Dates.today() && !factures.some((f) => f.tranche === 'validation_ars')) {
      sorties.push({ titre: 'Facture de solde à émettre', texte: `Solde de ${ECHEANCIER[1].part} % exigible depuis le ${Dates.format(exigible)}` });
    }
    return sorties;
  },

  /* ---- Invitation du client ---- */

  /**
   * Où en est l'accès du client à son espace.
   * `etat` : 'ferme' (mission clôturée), 'a_inviter', 'invite' (jamais ouvert),
   * 'a_relancer' (invité, pas ouvert depuis le délai), 'actif' (déjà ouvert).
   */
  etatInvitation(projetId) {
    const p = this.projet(projetId);
    if (!p) return null;
    const pret = this.phaseMission(projetId).faits.active;
    if (p.statutMission === 'terminee') return { etat: 'ferme', pret, label: 'Accès fermé', ton: 'neutre' };
    if (p.premiereConnexion || p.derniereConnexion) {
      return { etat: 'actif', pret, label: `Espace ouvert, dernière visite le ${Dates.format(p.derniereConnexion || p.premiereConnexion)}`, ton: 'ok' };
    }
    if (!p.inviteLe) {
      return { etat: 'a_inviter', pret, label: pret ? 'À inviter' : 'Pas encore invité', ton: pret ? 'warn' : 'neutre' };
    }
    const jours = -Dates.daysUntil(p.inviteLe);
    return jours >= DELAI_RELANCE_INVITATION_JOURS
      ? { etat: 'a_relancer', pret, label: `Invité le ${Dates.format(p.inviteLe)}, espace jamais ouvert`, ton: 'warn', jours }
      : { etat: 'invite', pret, label: `Invité le ${Dates.format(p.inviteLe)}`, ton: 'brand', jours };
  },

  /** Consigne l'invitation (date et moyen) sur la fiche du projet. */
  noterInvitation(projetId, canal) {
    this.majProjet({ inviteLe: Dates.today(), inviteCanal: canal }, projetId);
  },

  /** Facture d'acompte acquittée du devis actif, à joindre au courriel de bienvenue. */
  factureAcompte(projetId) {
    const devis = this.devisActif(projetId);
    if (!devis) return null;
    return this.facturation(projetId).find((f) => f.type === 'facture' && f.devisId === devis.id
      && f.tranche === ECHEANCIER[0].tranche && f.statut !== 'annulee') || null;
  },

  /* ---- Console d'accueil : tout le portefeuille ---- */

  /**
   * Ce qui demande attention, client par client : retards, attentes du client,
   * factures impayées ou à émettre, accès à l'espace. Chaque entrée porte la
   * page où la traiter.
   */
  portefeuille() {
    const euros = (n) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
    return this.state.projets.map((p) => {
      const id = p.id;
      const close = p.statutMission === 'terminee';
      const retards = [];
      const attentes = [];
      const factures = [];

      if (!close) {
        this.enRetard(id).forEach((x) => retards.push({
          titre: x.titre, texte: `Échéance dépassée depuis ${-Dates.daysUntil(x.etat.echeance)} j (${Dates.format(x.etat.echeance)})`,
          route: 'feuille-route', date: x.etat.echeance,
        }));
        this.envoisARelancer(id).forEach((e) => retards.push({
          titre: `Relancer ${e.destinataire}`, texte: e.objet, route: 'envois', date: e.relanceLe || e.envoyeLe,
        }));
        const rel = this.signaturesARelancer(id);
        rel.signataires.forEach((x) => retards.push({
          titre: `Signature à relancer : ${x.nom}`, texte: x.docTitre, route: 'signatures', date: x.relanceLe || x.envoyeLe,
        }));
        rel.parapheurs.forEach((x) => retards.push({
          titre: 'Signature à relancer', texte: x.titre, route: 'signatures', date: x.relance || x.envoye,
        }));

        const a = this.attentesClient(id);
        a.validations.forEach((x) => attentes.push({ titre: `À valider : ${x.titre}`, texte: 'Livrable soumis au client', route: 'feuille-route' }));
        a.signatures.forEach((x) => attentes.push({ titre: `À signer : ${x.titre}`, texte: x.desc || 'Signature attendue', route: 'signatures' }));
        if (a.pieces.length) {
          attentes.push({
            titre: `${a.pieces.length} pièce${a.pieces.length > 1 ? 's' : ''} à fournir`,
            texte: a.pieces.map((x) => x.nom).slice(0, 3).join(' · '), route: 'depot',
          });
        }
        const q = this.completudeQuestionnaire(id);
        if (q.pct < 100 && this.phaseMission(id).faits.active) {
          attentes.push({ titre: `Informations du projet : ${q.pct} %`, texte: `${q.total - q.faits} élément(s) à renseigner par le client`, route: 'questionnaire' });
        }
      }

      this.facturesEnRetard(id).forEach((f) => factures.push({
        ton: 'danger', titre: `${f.numero} impayée`, texte: `${euros(f.montantTtc)} · échue depuis ${-Dates.daysUntil(f.echeance)} j`,
        route: 'facturation', montant: f.montantTtc,
      }));
      this.facturation(id).filter((f) => f.type === 'facture' && f.statut === 'emise' && !this.factureEnRetard(f)).forEach((f) => factures.push({
        ton: 'warn', titre: `${f.numero} en attente de paiement`, texte: `${euros(f.montantTtc)}${f.echeance ? ` · échéance ${Dates.format(f.echeance)}` : ''}`,
        route: 'facturation', montant: f.montantTtc,
      }));
      this.facturation(id).filter((f) => f.type === 'appel' && f.statut === 'emis').forEach((f) => factures.push({
        ton: 'warn', titre: `Acompte ${f.numero} non réglé`, texte: `${euros(f.montantTtc || 0)} · demande du ${Dates.format(f.dateDoc)}`,
        route: 'facturation', montant: 0,
      }));
      this.facturesAEmettre(id).forEach((x) => factures.push({ ton: 'info', titre: x.titre, texte: x.texte, route: 'facturation', montant: 0 }));

      const acces = this.etatInvitation(id);
      if (acces && !close && acces.pret && acces.etat === 'a_inviter') {
        attentes.unshift({ titre: 'Inviter le client', texte: 'Dossier contractuel signé et acompte encaissé : son espace peut être ouvert', action: 'inviter-client', bouton: 'Inviter' });
      }
      if (acces?.etat === 'a_relancer') {
        retards.push({ titre: 'Invitation sans suite', texte: `${acces.label} : relancez le client`, action: 'inviter-client', bouton: 'Relancer', date: p.inviteLe });
      }

      retards.sort((x, y) => String(x.date || '').localeCompare(String(y.date || '')));
      const impaye = Math.round(factures.reduce((t, f) => t + (f.montant || 0), 0) * 100) / 100;
      return {
        projet: p, close, phase: this.phaseMission(id), avancement: this.avancement(id), acces,
        retards, attentes, factures, impaye,
        enRetardMontant: Math.round(this.facturesEnRetard(id).reduce((t, f) => t + f.montantTtc, 0) * 100) / 100,
        poids: retards.length * 3 + factures.filter((f) => f.ton === 'danger').length * 3 + attentes.length + factures.length,
      };
    });
  },

  /** Totaux du dossier : facturé, encaissé, reste dû, en retard (TTC, hors factures annulées). */
  totauxFacturation(projetId) {
    const factures = this.facturation(projetId).filter((f) => f.type === 'facture' && f.statut !== 'annulee');
    const somme = (l) => Math.round(l.reduce((t, f) => t + f.montantTtc, 0) * 100) / 100;
    return {
      facture: somme(factures), encaisse: somme(factures.filter((f) => f.statut === 'payee')),
      reste: somme(factures.filter((f) => f.statut === 'emise')), enRetard: somme(factures.filter((f) => this.factureEnRetard(f))),
    };
  },

  async _majFacturation(action, champs) {
    const rep = await this._appelExpert(action, champs);
    this.commit((s) => { s.facturation[s.projetActifId] = rep.facturation || []; });
    return rep.facturation || [];
  },
  creerDevis(montantHt) { return this._majFacturation('creerDevis', montantHt ? { montantHt } : {}); },
  creerFacture(devisId, tranche) { return this._majFacturation('creerFacture', { devisId, tranche }); },
  creerAppelAcompte(devisId) { return this._majFacturation('creerAppelAcompte', { devisId }); },

  /** Dossier contractuel unique, puis liens de signature pour le client et ElodiaTech. */
  async genererDossierContractuel(devisId, signataires) {
    const rep = await this._appelExpert('genererDossierContractuel', { devisId });
    this.commit((s) => {
      const id = s.projetActifId;
      s.facturation[id] = rep.facturation || [];
      if (rep.document) {
        if (!s.documents[id]) s.documents[id] = [];
        s.documents[id].unshift(rep.document);
      }
    });
    if (rep.document && signataires?.length) {
      await this.preparerSignature({ titre: rep.document.nom, docUrl: rep.document.url, signataires, piece: '', categorie: 'Juridique' });
    }
    return rep.document;
  },

  /** Clôture : procès-verbal de fin de mission, accès client fermé. */
  async cloturerMission(force) {
    const rep = await this._appelExpert('cloturerMission', { force: !!force });
    this.commit((s) => {
      const p = s.projets.find((x) => x.id === s.projetActifId);
      if (p) { p.statutMission = 'terminee'; p.closLe = rep.closLe; p.jeton = ''; }
      if (rep.pv) {
        if (!s.documents[s.projetActifId]) s.documents[s.projetActifId] = [];
        s.documents[s.projetActifId].unshift({ ...rep.pv, cat: 'Juridique', type: 'gdoc', auteur: 'ElodiaTech', piece: '' });
      }
    });
    return rep;
  },

  async rouvrirMission() {
    await this._appelExpert('rouvrirMission', {});
    this.commit((s) => {
      const p = s.projets.find((x) => x.id === s.projetActifId);
      if (p) { p.statutMission = ''; p.closLe = ''; }
    });
  },
  majFacturation(doc) { return this._majFacturation('enregistrerFacturation', { doc }); },
  supprimerFacturation(id) { return this._majFacturation('supprimerFacturation', { id }); },

  /* ---- Envois et démarches (expert) ---- */

  envois(projetId) {
    return this.state.envois?.[projetId || this.state.projetActifId] || [];
  },

  /** Un envoi est à relancer s'il attend une réponse et que la date de relance (ou le délai usuel) est passée. */
  envoiARelancer(e) {
    if (!e || !['envoye', 'accuse'].includes(e.statut) || !e.envoyeLe) return false;
    if (e.relanceLe) return Dates.daysUntil(e.relanceLe) <= 0;
    return Dates.daysUntil(e.envoyeLe) <= -DELAI_RELANCE_JOURS;
  },

  envoisARelancer(projetId) {
    return this.envois(projetId).filter((e) => this.envoiARelancer(e));
  },

  /** Documents proposés d'office pour un envoi : pièces du dépôt du dossier visé, puis documents dont le nom correspond. */
  documentsSuggeres(destId) {
    const dest = DESTINATAIRES_ENVOIS.find((d) => d.id === destId);
    if (!dest) return [];
    const docs = this.liste('documents');
    const ids = new Set();
    this.pieces().forEach((pi) => {
      if (pi.document && (pi.pour || []).some((d) => dest.dossiers.includes(d))) ids.add(pi.document.id);
    });
    if (dest.motif) docs.forEach((d) => { if (dest.motif.test(`${d.nom} ${d.cat || ''}`)) ids.add(d.id); });
    return [...ids];
  },

  async enregistrerEnvoi(envoi) {
    const id = envoi.id || idUnique('env');
    const rep = await this._appelExpert('enregistrerEnvoi', { envoi: { ...envoi, id } });
    this.commit((s) => { s.envois[s.projetActifId] = rep.envois || []; });
    const e = (rep.envois || []).find((x) => x.id === id);
    // Dépôt du projet de santé accusé par l'ARS (formules F2, F3) : la date de dépôt fait courir le délai du solde.
    if (e && e.destinataire === 'ars' && ['accuse', 'reponse', 'clos'].includes(e.statut) && /projet de sant/i.test(e.objet || '')
        && this.projet()?.formule !== 'F1') this._noterRemise(e.envoyeLe || e.arLe);
    return e;
  },

  async supprimerEnvoi(id) {
    const rep = await this._appelExpert('supprimerEnvoi', { id });
    this.commit((s) => { s.envois[s.projetActifId] = rep.envois || []; });
  },

  /** Dossier daté dans le Drive : copies des pièces, lettre d'accompagnement, bordereau. */
  async preparerEnvoi(id) {
    const rep = await this._appelExpert('preparerEnvoi', { id });
    this.commit((s) => { s.envois[s.projetActifId] = rep.envois || []; });
    return { copiees: rep.copiees || 0, nonCopiees: rep.nonCopiees || [] };
  },

  /** Rattache un Google Docs existant au chapitre (rédigé hors application). */
  async importerChapitre(chapitre, url) {
    if (!this.ecritureActive()) throw new Error('la source Google Sheets doit être connectée');
    const projetId = this.state.projetActifId;
    const rep = await SheetsAdapter.envoyer(this.state.reglages.webAppUrl, {
      action: 'importerChapitre', projetId, chapitre, url, ...this.porteCles(),
    });
    if (rep.redaction) this._majRedaction(chapitre, rep.redaction, projetId);
    return rep.redaction;
  },

  /** Crée les sous-dossiers « Sources — … » du dossier 01 ; renvoie { crees, url }. */
  async preparerSources() {
    if (!this.ecritureActive()) throw new Error('la source Google Sheets doit être connectée');
    return SheetsAdapter.envoyer(this.state.reglages.webAppUrl, {
      action: 'preparerSources', projetId: this.state.projetActifId, ...this.porteCles(),
    });
  },

  /**
   * Réunit les chapitres validés en un seul Google Docs (page de garde,
   * sommaire, pied de page). Synchrone : quelques secondes.
   */
  async assemblerProjet() {
    if (!this.ecritureActive()) throw new Error('la source Google Sheets doit être connectée');
    const projetId = this.state.projetActifId;
    const rep = await SheetsAdapter.envoyer(this.state.reglages.webAppUrl, {
      action: 'assemblerProjet', projetId, ...this.porteCles(),
    });
    if (rep.redaction) this._majRedaction(DOCUMENT_FINAL.id, rep.redaction, projetId);
    return rep.redaction;
  },

  /* ---- Actes et documents générés (expert) ---- */

  /** Actes applicables au projet, selon son type et sa forme juridique. */
  actesApplicables(projetId) {
    const p = this.projet(projetId);
    if (!p) return [];
    return ACTES_GENERES.filter((a) => prestationApplicable(a, p.type, p.modeleJuridique));
  },

  actesProjet(projetId) {
    return (this.state.actes || {})[projetId || this.state.projetActifId] || {};
  },

  _majActe(acte, etat, projetId) {
    const id = projetId || this.state.projetActifId;
    this.commit((s) => {
      if (!s.actes) s.actes = {};
      if (!s.actes[id]) s.actes[id] = {};
      s.actes[id][acte] = { ...(s.actes[id][acte] || {}), ...etat };
    });
  },

  async redigerActe(acte, consignes) {
    if (!this.ecritureActive()) throw new Error('la source Google Sheets doit être connectée');
    const projetId = this.state.projetActifId;
    const rep = await SheetsAdapter.envoyer(this.state.reglages.webAppUrl, {
      action: 'redigerActe', projetId, acte, consignes: consignes || '', ...this.porteCles(),
    });
    const r = rep.acte || {};
    this._majActe(acte, {
      statut: 'en_cours', enCours: true, consignes: consignes || '', majLe: new Date().toISOString(),
      message: `Rédaction demandée. Sources jointes : ${(r.sources || []).join(', ') || 'aucune'}`
        + `${(r.ignores || []).length ? `. Non lues : ${r.ignores.join(', ')}` : ''}.`,
    }, projetId);
    return r;
  },

  async suivreActe(acte, projetId) {
    const id = projetId || this.state.projetActifId;
    const rep = await SheetsAdapter.envoyer(this.state.reglages.webAppUrl, {
      action: 'suivreActe', projetId: id, acte, ...this.porteCles(),
    });
    if (rep.acte) this._majActe(acte, rep.acte, id);
    return rep.acte;
  },

  /**
   * Valide un acte : il rejoint les documents du client ; s'il se signe, il
   * entre dans ses actes à signer, en attente du lien de signature ; l'étape
   * correspondante de la feuille de route lui est soumise.
   */
  validerActe(acteId) {
    const etat = this.actesProjet()[acteId];
    const def = ACTES_GENERES.find((a) => a.id === acteId);
    if (!etat?.docUrl || !def) return;

    this._majActe(acteId, { statut: 'valide' });
    this.pousser('actes', `${this.state.projetActifId}:${acteId}`, { statut: 'valide' });

    const existant = this.liste('documents').find((d) => d.piece === `ACTE-${acteId}`);
    if (existant) this.majDocument(existant.id, { nom: def.titre, url: etat.docUrl, date: Dates.today() });
    else this.ajouterDocument({ nom: def.titre, url: etat.docUrl, cat: def.categorie, type: 'doc', auteur: 'ElodiaTech', piece: `ACTE-${acteId}` });

    if (def.signature !== 'aucune') {
      const mode = SIGNATURES_ACTE[def.signature];
      const desc = `${mode.label}${mode.detail ? ` (${mode.detail})` : ''} — version ${etat.version || 1}.`;
      const sig = this.liste('signatures').find((x) => x.titre === def.titre && x.statut === 'a_signer');
      if (sig) this.majSignature(sig.id, { desc, date: Dates.today() });
      else this.ajouterSignature({ titre: def.titre, desc, circuit: 'parapheur', piece: PIECE_DEPOT_ACTE[acteId] || '' });
    }

    // L'acte produit : l'étape est en cours ; elle se termine à la signature (ou par l'expert).
    const presta = def.prestation ? this.prestations().find((p) => p.id === def.prestation) : null;
    if (presta && presta.etat.statut === 'a_faire') this.majPrestation(def.prestation, { statut: 'en_cours' });
  },

  /** Ajoute un acte à signer ; le lien de signature se colle ensuite. */
  ajouterSignature(champs) {
    const item = { id: idUnique('s'), titre: '', desc: '', statut: 'a_signer', date: Dates.today(), url: '', ...champs };
    this.commit((s) => {
      const id = s.projetActifId;
      if (!s.signatures[id]) s.signatures[id] = [];
      s.signatures[id].unshift(item);
    });
    this._pousserItem('signatures', item);
  },

  /** Demande où en est la rédaction ; le script crée le Google Docs à la fin. */
  async suivreRedaction(chapitre, projetId) {
    const id = projetId || this.state.projetActifId;
    const rep = await SheetsAdapter.envoyer(this.state.reglages.webAppUrl, {
      action: 'suivreRedaction', projetId: id, chapitre, ...this.porteCles(),
    });
    if (rep.redaction) this._majRedaction(chapitre, rep.redaction, id);
    return rep.redaction;
  },

  /**
   * Valide un chapitre rédigé : il rejoint les documents du client, et les
   * étapes correspondantes de la feuille de route lui sont soumises.
   */
  validerChapitre(chapitre) {
    const etat = this.redactionProjet()[chapitre];
    const def = chapitreOuFinal(chapitre);
    if (!etat?.docUrl || !def) return;

    this._majRedaction(chapitre, { statut: 'valide' });
    this.pousser('redaction', `${this.state.projetActifId}:${chapitre}`, { statut: 'valide' });

    // Le document final devient le projet de santé de référence du client.
    if (chapitre === DOCUMENT_FINAL.id) this.majProjet({ gdocProjetSante: etat.docUrl });

    const nom = chapitre === DOCUMENT_FINAL.id ? `Projet de santé — version ${etat.version || 1}` : `Projet de santé — ${def.titre}`;
    const existant = this.liste('documents').find((d) => d.piece === `RED-${chapitre}`);
    if (existant) this.majDocument(existant.id, { nom, url: etat.docUrl, date: Dates.today() });
    else this.ajouterDocument({ nom, url: etat.docUrl, cat: 'Projet', type: 'doc', auteur: 'ElodiaTech', piece: `RED-${chapitre}` });

    // Chapitre validé par l'expert : ses volets sont terminés. Le document final,
    // lui, est soumis au porteur de projet, qui valide le projet de santé.
    this.prestations().filter((p) => def.prestations.includes(p.id)).forEach((p) => {
      if (['valide', 'bloque'].includes(p.etat.statut)) return;
      this.majPrestation(p.id, { statut: p.cloture === 'client' ? 'a_valider' : 'valide' });
    });
    // Formule F1 : la remise du projet de santé finalisé fait courir le délai du solde.
    if (chapitre === DOCUMENT_FINAL.id && this.projet()?.formule === 'F1') this._noterRemise(Dates.today());
  },

  /** Date de remise du projet ou de dépôt du dossier, sur le devis accepté, si elle manque encore. */
  _noterRemise(date) {
    const devis = this.devisActif();
    if (!date || !devis || devis.statut !== 'accepte' || devis.remisLe || !this.estExpert()) return;
    this.majFacturation({ id: devis.id, remisLe: date }).catch(() => {});
  },

  async synchroniser() {
    const { webAppUrl } = this.state.reglages;
    if (!webAppUrl) throw new Error("Aucune URL d'application web Google renseignée.");
    const data = await SheetsAdapter.chargerTout(webAppUrl, this.porteCles());
    this.commit((s) => {
      Object.keys(data).forEach((cle) => { if (cle in s) s[cle] = data[cle]; });
      // Feuille « Emetteur » encore vide : la fiche par défaut reste en place.
      s.emetteur = { ...EMETTEUR_DEFAUT, ...(data.emetteur || {}) };
      s.reglages.derniereSync = new Date().toISOString();
      s.reglages.source = 'sheets';
      if (!s.projets.some((p) => p.id === s.projetActifId)) s.projetActifId = s.projets[0].id;
    });
    return data;
  },
};

/** Statuts spécifiques aux documents à signer. */
const STATUTS_SIGNATURE = {
  a_signer: { id: 'a_signer', label: 'À signer', couleur: 'warn', icone: 'fa-solid fa-pen-nib' },
  signe:    { id: 'signe',    label: 'Signé & archivé', couleur: 'ok', icone: 'fa-solid fa-circle-check' },
  refuse:   { id: 'refuse',   label: 'Refusé', couleur: 'danger', icone: 'fa-solid fa-ban' },
};

/** Statuts des demandes de financement. */
const STATUTS_FINANCEMENT = {
  etude:       { label: "À l'étude",     couleur: 'neutre' },
  depose:      { label: 'Déposé',        couleur: 'info' },
  instruction: { label: 'En instruction',couleur: 'warn' },
  accorde:     { label: 'Accordé',       couleur: 'ok' },
  refuse:      { label: 'Refusé',        couleur: 'danger' },
};

/** Statuts des conventions de partenariat. */
const STATUTS_PARTENAIRE = {
  a_faire:  { label: 'À faire',     couleur: 'neutre' },
  en_cours: { label: 'En cours',    couleur: 'info' },
  a_signer: { label: 'À signer',    couleur: 'warn' },
  signe:    { label: 'Signée',      couleur: 'ok' },
  valide:   { label: 'Validé',      couleur: 'ok' },
};
