/**
 * ElodiaTech — Passerelle Google Sheets & Drive
 * Plateforme de pilotage des projets de santé (MSP & centres de santé)
 *
 * Ce script remplit trois rôles :
 *   1. Construire la base (menu « ElodiaTech » > « Initialiser la base »)
 *   2. Servir les données à l'application web (doGet / doPost)
 *   3. Créer l'arborescence Drive de chaque projet
 *
 * Fichier généré — voir docs/connexion-google-sheets.md du dépôt.
 */

/* ==========================================================================
   CONFIGURATION — identifiants des dossiers Drive
   ========================================================================== */
/** Adresse publique de l'application, vers laquelle renvoyer les visiteurs égarés. */
var URL_APPLICATION = 'https://elodiatech-spec.github.io/PROJET-DE-SANTE/';

var DOSSIER_RACINE = '1MOmLg078g_VyPUFS614WkGrh30W4LAAP';   // ElodiaTech — Projets de Santé
var DOSSIER_PROJETS = '1aLdlM3QJwdpm6XfqvhtUXLK9FJfxTY9v';  // 03 — Projets
var DOSSIER_MODELE = '1yxmCRenKoK-WR7EgZSmIMuIxECnoi4xu';   // _MODELE — Nouveau projet

/* ==========================================================================
   STRUCTURE DES ONGLETS
   ========================================================================== */
var ONGLETS = {
  "Lisez-moi": [
    "Consigne"
  ],
  "Projets": [
    "id",
    "nom",
    "type",
    "ville",
    "departement",
    "adresse",
    "lat",
    "lng",
    "reference",
    "formule",
    "option_immobilier",
    "modele_juridique",
    "date_debut",
    "client_nom",
    "client_fonction",
    "client_email",
    "client_tel",
    "client_indicatif",
    "consultant_nom",
    "consultant_email",
    "equipe",
    "surface",
    "gdoc_projet_sante",
    "drive_url",
    "site_url",
    "notes",
    "jeton",
    "statut_mission",
    "clos_le",
    "invite_le",
    "invite_canal",
    "premiere_connexion",
    "derniere_connexion"
  ],
  "Prestations": [
    "projet_id",
    "prestation_id",
    "statut",
    "echeance",
    "date_realisation",
    "note",
    "livrable_url"
  ],
  "Catalogue": [
    "prestation_id",
    "lot",
    "lot_nom",
    "titre",
    "description",
    "livrable",
    "acteur",
    "jours",
    "F1",
    "F2",
    "F3"
  ],
  "Documents": [
    "projet_id",
    "id",
    "nom",
    "cat",
    "type",
    "taille",
    "date",
    "auteur",
    "url",
    "piece"
  ],
  "Signatures": [
    "projet_id",
    "id",
    "titre",
    "desc",
    "statut",
    "date",
    "url",
    "circuit",
    "piece",
    "certificat",
    "envoye",
    "relance"
  ],
  "Messages": [
    "projet_id",
    "id",
    "auteur",
    "role",
    "texte",
    "date"
  ],
  "Evenements": [
    "projet_id",
    "id",
    "titre",
    "type",
    "date",
    "heure",
    "lieu",
    "lien",
    "canal"
  ],
  "ComptesRendus": [
    "projet_id",
    "id",
    "date",
    "objet",
    "type",
    "participants",
    "decisions",
    "statut",
    "lien_meet",
    "lien_doc"
  ],
  "Financements": [
    "projet_id",
    "id",
    "source",
    "montant",
    "statut",
    "echeance"
  ],
  "Partenaires": [
    "projet_id",
    "id",
    "nom",
    "type",
    "statut"
  ],
  "Pieces": [
    "projet_id",
    "id",
    "nom",
    "cat",
    "par",
    "aide",
    "pour"
  ],
  "Experts": [
    "id",
    "nom",
    "fonction",
    "email",
    "tel",
    "principal"
  ],
  "Questionnaire": [
    "projet_id",
    "rubrique",
    "donnees",
    "maj_le",
    "maj_par"
  ],
  "Redaction": [
    "projet_id", "chapitre", "statut", "lot_id", "doc_id", "doc_url", "version",
    "maj_le", "message", "fil", "consignes", "a_completer"
  ],
  "Actes": [
    "projet_id", "acte", "statut", "lot_id", "doc_id", "doc_url", "version",
    "maj_le", "message", "consignes", "a_completer"
  ],
  "Prestataires": [
    "id",
    "nom",
    "metier",
    "specialite",
    "contact",
    "tel",
    "lot"
  ],
  // Signature électronique simple (interne) : un jeton par signataire et par document.
  "Signataires": [
    "projet_id", "id", "signature_id", "doc_id", "doc_titre", "nom", "email", "qualite",
    "jeton", "statut", "signe_le", "nom_saisi", "empreinte", "cree_le",
    "envoye_le", "relance_le", "nb_relances", "refus_le", "motif_refus", "piece", "categorie"
  ],
  // Envois aux administrations et organismes : suivi, pièces, accusés, relances (expert seul).
  "Envois": [
    "projet_id", "id", "destinataire", "objet", "canal", "statut", "courriel_dest", "reference", "pieces",
    "dossier_url", "lettre_url", "envoye_le", "ar_le", "relance_le", "reponse", "notes", "cree_le", "maj_le"
  ],
  // Devis, factures, paiements et relances (expert seul).
  "Facturation": [
    "projet_id", "id", "type", "numero", "statut", "libelle", "tranche", "montant_ht", "taux_tva", "devis_id", "date_doc",
    "echeance", "accepte_le", "ars_valide_le", "paye_le", "mode_paiement", "relances", "doc_url", "notes", "cree_le", "maj_le",
    "remis_le", "contrat_url", "contrat_signe_le"
  ],
  // Société émettrice des devis, factures et contrats : une seule ligne.
  // Lue par l'expert seul (coordonnées bancaires).
  "Emetteur": [
    "id", "denomination", "nom_commercial", "forme", "capital", "adresse", "code_postal",
    "ville", "siret", "ape", "rcs", "tva_intracom", "representant", "qualite", "telephone",
    "courriel", "site", "taux_tva", "titulaire_compte", "iban", "bic", "banque", "courriel_representant"
  ]
};

/** Correspondance des colonnes de « Emetteur » avec la fiche de l'application. */
var CHAMPS_EMETTEUR = {
  denomination: 'denomination', nomCommercial: 'nom_commercial', forme: 'forme', capital: 'capital',
  adresse: 'adresse', codePostal: 'code_postal', ville: 'ville', siret: 'siret', ape: 'ape',
  rcs: 'rcs', tvaIntracom: 'tva_intracom', representant: 'representant', qualite: 'qualite', courrielRepresentant: 'courriel_representant',
  telephone: 'telephone', courriel: 'courriel', site: 'site', tauxTva: 'taux_tva',
  titulaireCompte: 'titulaire_compte', iban: 'iban', bic: 'bic', banque: 'banque'
};

/**
 * Fiche de la société émettrice telle qu'enregistrée, ou null si la feuille
 * n'a pas encore été renseignée (l'application garde alors ses valeurs par
 * défaut). Servira aux devis, factures et contrats générés.
 */
function emetteur_() {
  var ligne = lireOnglet('Emetteur').filter(function (r) { return String(r.id) === 'emetteur'; })[0];
  if (!ligne) return null;
  var fiche = {};
  Object.keys(CHAMPS_EMETTEUR).forEach(function (k) {
    var v = ligne[CHAMPS_EMETTEUR[k]];
    if (v !== undefined && v !== null && String(v) !== '') fiche[k] = String(v);
  });
  return fiche;
}

var ENTITES_PAR_PROJET = {
  documents:     { onglet: 'Documents',     champs: ['id', 'nom', 'cat', 'type', 'taille', 'date', 'auteur', 'url', 'piece'] },
  signatures:    { onglet: 'Signatures',    champs: ['id', 'titre', 'desc', 'statut', 'date', 'url', 'circuit', 'piece', 'certificat', 'envoye', 'relance'] },
  messages:      { onglet: 'Messages',      champs: ['id', 'auteur', 'role', 'texte', 'date'] },
  evenements:    { onglet: 'Evenements',    champs: ['id', 'titre', 'type', 'canal', 'date', 'heure', 'lieu', 'lien'] },
  comptesRendus: { onglet: 'ComptesRendus', champs: ['id', 'date', 'objet', 'type', 'participants', 'decisions', 'statut', 'lien_meet', 'lien_doc'] },
  financements:  { onglet: 'Financements',  champs: ['id', 'source', 'montant', 'statut', 'echeance'] },
  partenaires:   { onglet: 'Partenaires',   champs: ['id', 'nom', 'type', 'statut'] },
  // Demandes de pièces ajoutées par l'expert, en plus du socle du catalogue.
  pieces:        { onglet: 'Pieces',        champs: ['id', 'nom', 'cat', 'par', 'aide', 'pour'] }
};

/**
 * QUESTIONNAIRE — informations fournies par le client pour la rédaction du
 * projet de santé. Une ligne par projet et par rubrique ; la colonne
 * « donnees » contient les réponses au format JSON.
 * Seuls les champs listés ici sont acceptés : tout autre champ envoyé par
 * le navigateur est ignoré, quel que soit le rôle.
 */
var QUESTIONNAIRE_CHAMPS = {
  structure:  ['type', 'nom', 'forme', 'porteur', 'coordinateur', 'coord_contact', 'commune', 'activites_agrement'],
  equipe:     ['pros', 'secretariat'],
  assistants: ['presence', 'liste'],
  locaux:     ['sites', 'occupation', 'surface', 'pieces', 'pmr', 'projet_immo'],
  horaires:   ['horaires', 'precisions'],
  axes:       ['choix', 'axes', 'valeurs'],
  moyens:     ['plan_fin', 'aci', 'france_sante', 'apports', 'equipements', 'materiel_note'],
  logiciel:   ['logiciel', 'rdv', 'telemed', 'outils']
};
var QUESTIONNAIRE_TAILLE_MAX = 45000;   // caractères par rubrique (limite d'une cellule : 50 000)

/** Colonnes de la feuille exposées à l'application sous un autre nom. */
var ALIAS_LECTURE = {
  comptesRendus: { lien_meet: 'lienMeet', lien_doc: 'lienDoc' }
};

/* ==========================================================================
   DONNÉES D'AMORÇAGE (jeu de démonstration)
   ========================================================================== */
var AMORCE = {
 "Lisez-moi": [
  [
   "Base de données de la plateforme ElodiaTech — Projets de Santé."
  ],
  [
   ""
  ],
  [
   "Ne renommez pas les onglets ni la première ligne de chaque onglet : le script Apps Script s'appuie dessus."
  ],
  [
   "Onglet Projets     — un projet par ligne. La colonne « formule » vaut F1, F2 ou F3."
  ],
  [
   "Onglet Prestations — une ligne par prestation et par projet. Statuts : a_faire, en_cours, a_valider, valide, bloque."
  ],
  [
   "Onglet Catalogue   — référence en lecture seule des 43 prestations et de leur rattachement aux formules."
  ],
  [
   "Autres onglets     — documents, signatures, messages, événements, comptes rendus, financements, partenaires."
  ],
  [
   ""
  ],
  [
   "Les dates s'écrivent au format AAAA-MM-JJ. Formatez ces colonnes en « Texte brut » pour éviter tout décalage."
  ],
  [
   ""
  ],
  [
   "Mise en service : Extensions > Apps Script, puis suivre docs/connexion-google-sheets.md du dépôt GitHub."
  ],
  [
   "Le dossier Drive « ElodiaTech — Projets de Santé » accueille les pièces déposées par le client et l'expert."
  ]
 ],
 "Projets": [
  [
   "msp-fort-de-france",
   "MSP Santé Caraïbes",
   "MSP",
   "Fort-de-France",
   "Martinique (972)",
   "124 avenue de la Liberté, 97232 Le Lamentin",
   14.615,
   -61.002,
   "MSP-972-0048",
   "F3",
   "OUI",
   "sisa",
   "2025-11-01",
   "Dr Marc Dubois",
   "Médecin généraliste · porteur du projet",
   "m.dubois@msp-caraibes.fr",
   "0596 00 00 00",
   "Jean-Philippe B.",
   "jp.b@elodiatech.com",
   9,
   280,
   "https://docs.google.com/document/d/EXEMPLE_MSP_CARAIBES/edit",
   "https://drive.google.com/drive/folders/EXEMPLE_MSP_CARAIBES",
   "",
   ""
  ],
  [
   "msp-pointe-a-pitre",
   "MSP Archipel",
   "MSP",
   "Pointe-à-Pitre",
   "Guadeloupe (971)",
   "8 rue Frébault, 97110 Pointe-à-Pitre",
   16.2412,
   -61.5344,
   "MSP-971-0112",
   "F2",
   "OUI",
   "sisa",
   "2026-03-01",
   "Dr Aline Mercier",
   "Médecin généraliste · coordinatrice",
   "a.mercier@msp-archipel.fr",
   "0590 00 00 00",
   "Jean-Philippe B.",
   "jp.b@elodiatech.com",
   6,
   195,
   "https://docs.google.com/document/d/EXEMPLE_MSP_ARCHIPEL/edit",
   "https://drive.google.com/drive/folders/EXEMPLE_MSP_ARCHIPEL",
   "",
   ""
  ],
  [
   "cds-gros-morne",
   "Centre de Santé Nord",
   "CDS",
   "Gros-Morne",
   "Martinique (972)",
   "15 rue Schoelcher, 97213 Gros-Morne",
   14.7333,
   -61.0167,
   "CDS-972-0031",
   "F1",
   "NON",
   "assoc",
   "2026-06-01",
   "Mme Sophie Rivière",
   "Directrice · structure gestionnaire",
   "s.riviere@cds-nord.fr",
   "0596 00 00 00",
   "Camille R.",
   "c.r@elodiatech.com",
   12,
   240,
   "https://docs.google.com/document/d/EXEMPLE_CDS_NORD/edit",
   "https://drive.google.com/drive/folders/EXEMPLE_CDS_NORD",
   "",
   ""
  ],
  [
   "cds-cayenne",
   "Centre de Santé Amazonie",
   "CDS",
   "Cayenne",
   "Guyane (973)",
   "42 avenue du Général de Gaulle, 97300 Cayenne",
   4.9224,
   -52.3135,
   "CDS-973-0007",
   "F2",
   "NON",
   "assoc",
   "2026-07-01",
   "Dr Paul Anselme",
   "Médecin coordonnateur",
   "p.anselme@cds-amazonie.fr",
   "0594 00 00 00",
   "Camille R.",
   "c.r@elodiatech.com",
   8,
   310,
   "",
   "",
   "",
   ""
  ]
 ],
 "Prestations": [
  [
   "msp-fort-de-france",
   "P04",
   "valide",
   "2025-11-11",
   "",
   ""
  ],
  [
   "msp-fort-de-france",
   "P06",
   "valide",
   "2025-11-22",
   "",
   ""
  ],
  [
   "msp-fort-de-france",
   "P07",
   "valide",
   "2025-11-30",
   "",
   ""
  ],
  [
   "msp-fort-de-france",
   "P08",
   "valide",
   "2025-12-15",
   "",
   ""
  ],
  [
   "msp-fort-de-france",
   "P09",
   "valide",
   "2025-12-21",
   "",
   ""
  ],
  [
   "msp-fort-de-france",
   "P10",
   "valide",
   "2025-12-26",
   "",
   ""
  ],
  [
   "msp-fort-de-france",
   "P11",
   "valide",
   "2025-12-30",
   "",
   ""
  ],
  [
   "msp-fort-de-france",
   "P12",
   "valide",
   "2026-01-03",
   "",
   ""
  ],
  [
   "msp-fort-de-france",
   "P13",
   "valide",
   "2026-01-07",
   "",
   ""
  ],
  [
   "msp-fort-de-france",
   "P14",
   "valide",
   "2026-01-11",
   "",
   ""
  ],
  [
   "msp-fort-de-france",
   "P15",
   "valide",
   "2026-01-16",
   "",
   ""
  ],
  [
   "msp-fort-de-france",
   "P16",
   "valide",
   "2026-01-21",
   "",
   ""
  ],
  [
   "msp-fort-de-france",
   "P17",
   "valide",
   "2026-01-31",
   "",
   ""
  ],
  [
   "msp-fort-de-france",
   "P18",
   "valide",
   "2026-02-08",
   "",
   ""
  ],
  [
   "msp-fort-de-france",
   "P19",
   "valide",
   "2026-02-12",
   "",
   ""
  ],
  [
   "msp-fort-de-france",
   "P20",
   "valide",
   "2026-02-18",
   "",
   ""
  ],
  [
   "msp-fort-de-france",
   "P21",
   "valide",
   "2026-02-23",
   "",
   ""
  ],
  [
   "msp-fort-de-france",
   "P22",
   "valide",
   "2026-03-03",
   "",
   ""
  ],
  [
   "msp-fort-de-france",
   "P23",
   "valide",
   "2026-03-07",
   "",
   ""
  ],
  [
   "msp-fort-de-france",
   "P24",
   "valide",
   "2026-03-12",
   "",
   ""
  ],
  [
   "msp-fort-de-france",
   "P25",
   "a_valider",
   "2026-08-05",
   "",
   ""
  ],
  [
   "msp-fort-de-france",
   "P26",
   "en_cours",
   "2026-08-07",
   "",
   ""
  ],
  [
   "msp-fort-de-france",
   "P27",
   "bloque",
   "2026-07-27",
   "",
   ""
  ],
  [
   "msp-fort-de-france",
   "P28",
   "a_faire",
   "2026-08-10",
   "",
   ""
  ],
  [
   "msp-fort-de-france",
   "P29",
   "a_faire",
   "2026-08-16",
   "",
   ""
  ],
  [
   "msp-fort-de-france",
   "P30",
   "a_faire",
   "2026-08-21",
   "",
   ""
  ],
  [
   "msp-fort-de-france",
   "P31",
   "a_faire",
   "2026-08-26",
   "",
   ""
  ],
  [
   "msp-fort-de-france",
   "P32",
   "en_cours",
   "2026-09-10",
   "",
   ""
  ],
  [
   "msp-fort-de-france",
   "P33",
   "a_faire",
   "2026-09-22",
   "",
   ""
  ],
  [
   "msp-fort-de-france",
   "P34",
   "a_faire",
   "2026-10-12",
   "",
   ""
  ],
  [
   "msp-pointe-a-pitre",
   "P04",
   "valide",
   "2026-03-11",
   "",
   ""
  ],
  [
   "msp-pointe-a-pitre",
   "P06",
   "valide",
   "2026-03-22",
   "",
   ""
  ],
  [
   "msp-pointe-a-pitre",
   "P07",
   "valide",
   "2026-03-30",
   "",
   ""
  ],
  [
   "msp-pointe-a-pitre",
   "P08",
   "valide",
   "2026-04-14",
   "",
   ""
  ],
  [
   "msp-pointe-a-pitre",
   "P09",
   "valide",
   "2026-04-20",
   "",
   ""
  ],
  [
   "msp-pointe-a-pitre",
   "P10",
   "valide",
   "2026-04-25",
   "",
   ""
  ],
  [
   "msp-pointe-a-pitre",
   "P11",
   "valide",
   "2026-04-29",
   "",
   ""
  ],
  [
   "msp-pointe-a-pitre",
   "P12",
   "valide",
   "2026-05-03",
   "",
   ""
  ],
  [
   "msp-pointe-a-pitre",
   "P13",
   "valide",
   "2026-05-07",
   "",
   ""
  ],
  [
   "msp-pointe-a-pitre",
   "P14",
   "valide",
   "2026-05-11",
   "",
   ""
  ],
  [
   "msp-pointe-a-pitre",
   "P15",
   "valide",
   "2026-05-16",
   "",
   ""
  ],
  [
   "msp-pointe-a-pitre",
   "P16",
   "a_valider",
   "2026-08-06",
   "",
   ""
  ],
  [
   "msp-pointe-a-pitre",
   "P17",
   "en_cours",
   "2026-08-16",
   "",
   ""
  ],
  [
   "msp-pointe-a-pitre",
   "P18",
   "en_cours",
   "2026-08-24",
   "",
   ""
  ],
  [
   "msp-pointe-a-pitre",
   "P19",
   "a_faire",
   "2026-08-28",
   "",
   ""
  ],
  [
   "msp-pointe-a-pitre",
   "P20",
   "a_faire",
   "2026-09-03",
   "",
   ""
  ],
  [
   "msp-pointe-a-pitre",
   "P21",
   "a_faire",
   "2026-07-27",
   "",
   ""
  ],
  [
   "msp-pointe-a-pitre",
   "P22",
   "a_faire",
   "2026-09-11",
   "",
   ""
  ],
  [
   "msp-pointe-a-pitre",
   "P23",
   "a_faire",
   "2026-09-15",
   "",
   ""
  ],
  [
   "msp-pointe-a-pitre",
   "P24",
   "a_faire",
   "2026-09-20",
   "",
   ""
  ],
  [
   "msp-pointe-a-pitre",
   "P25",
   "a_faire",
   "2026-09-24",
   "",
   ""
  ],
  [
   "msp-pointe-a-pitre",
   "P26",
   "a_faire",
   "2026-09-26",
   "",
   ""
  ],
  [
   "msp-pointe-a-pitre",
   "P27",
   "a_faire",
   "2026-09-30",
   "",
   ""
  ],
  [
   "msp-pointe-a-pitre",
   "P28",
   "a_faire",
   "2026-10-03",
   "",
   ""
  ],
  [
   "cds-gros-morne",
   "P04",
   "valide",
   "2026-06-11",
   "",
   ""
  ],
  [
   "cds-gros-morne",
   "P06",
   "valide",
   "2026-06-22",
   "",
   ""
  ],
  [
   "cds-gros-morne",
   "P07",
   "valide",
   "2026-06-30",
   "",
   ""
  ],
  [
   "cds-gros-morne",
   "P08",
   "a_valider",
   "2026-08-16",
   "",
   ""
  ],
  [
   "cds-gros-morne",
   "P09",
   "en_cours",
   "2026-08-22",
   "",
   ""
  ],
  [
   "cds-gros-morne",
   "P10",
   "en_cours",
   "2026-08-27",
   "",
   ""
  ],
  [
   "cds-gros-morne",
   "P11",
   "a_faire",
   "2026-08-31",
   "",
   ""
  ],
  [
   "cds-gros-morne",
   "P12",
   "a_faire",
   "2026-09-04",
   "",
   ""
  ],
  [
   "cds-gros-morne",
   "P13",
   "a_faire",
   "2026-09-08",
   "",
   ""
  ],
  [
   "cds-gros-morne",
   "P14",
   "a_faire",
   "2026-09-12",
   "",
   ""
  ],
  [
   "cds-gros-morne",
   "P15",
   "a_faire",
   "2026-09-17",
   "",
   ""
  ],
  [
   "cds-gros-morne",
   "P16",
   "a_faire",
   "2026-09-22",
   "",
   ""
  ],
  [
   "cds-cayenne",
   "P04",
   "valide",
   "2026-07-11",
   "",
   ""
  ],
  [
   "cds-cayenne",
   "P06",
   "en_cours",
   "2026-08-12",
   "",
   ""
  ],
  [
   "cds-cayenne",
   "P07",
   "en_cours",
   "2026-08-20",
   "",
   ""
  ],
  [
   "cds-cayenne",
   "P08",
   "a_faire",
   "2026-09-04",
   "",
   ""
  ],
  [
   "cds-cayenne",
   "P09",
   "a_faire",
   "2026-09-10",
   "",
   ""
  ],
  [
   "cds-cayenne",
   "P10",
   "a_faire",
   "2026-09-15",
   "",
   ""
  ],
  [
   "cds-cayenne",
   "P11",
   "a_faire",
   "2026-09-19",
   "",
   ""
  ],
  [
   "cds-cayenne",
   "P12",
   "a_faire",
   "2026-09-23",
   "",
   ""
  ],
  [
   "cds-cayenne",
   "P13",
   "a_faire",
   "2026-09-27",
   "",
   ""
  ],
  [
   "cds-cayenne",
   "P14",
   "a_faire",
   "2026-10-01",
   "",
   ""
  ],
  [
   "cds-cayenne",
   "P15",
   "a_faire",
   "2026-10-06",
   "",
   ""
  ],
  [
   "cds-cayenne",
   "P16",
   "a_faire",
   "2026-10-11",
   "",
   ""
  ],
  [
   "cds-cayenne",
   "P17",
   "a_faire",
   "2026-10-21",
   "",
   ""
  ],
  [
   "cds-cayenne",
   "P18",
   "a_faire",
   "2026-10-29",
   "",
   ""
  ],
  [
   "cds-cayenne",
   "P19",
   "a_faire",
   "2026-11-02",
   "",
   ""
  ],
  [
   "cds-cayenne",
   "P20",
   "a_faire",
   "2026-11-08",
   "",
   ""
  ],
  [
   "cds-cayenne",
   "P21",
   "a_faire",
   "2026-11-13",
   "",
   ""
  ],
  [
   "cds-cayenne",
   "P22",
   "a_faire",
   "2026-11-21",
   "",
   ""
  ],
  [
   "cds-cayenne",
   "P23",
   "a_faire",
   "2026-11-25",
   "",
   ""
  ],
  [
   "cds-cayenne",
   "P24",
   "a_faire",
   "2026-11-30",
   "",
   ""
  ],
  [
   "cds-cayenne",
   "P25",
   "a_faire",
   "2026-12-04",
   "",
   ""
  ],
  [
   "cds-cayenne",
   "P26",
   "a_faire",
   "2026-12-06",
   "",
   ""
  ],
  [
   "cds-cayenne",
   "P27",
   "a_faire",
   "2026-12-10",
   "",
   ""
  ],
  [
   "cds-cayenne",
   "P28",
   "a_faire",
   "2026-12-13",
   "",
   ""
  ]
 ],
 "Catalogue": [
  [
   "P04",
   "L0",
   "Cadrage & démarrage",
   "Signature du dossier contractuel",
   "Signature électronique unique du dossier contractuel : conditions particulières, devis, mandat d'accompagnement, accord de confidentialité et mandat administratif.",
   "Dossier contractuel signé (eIDAS)",
   "client",
   3,
   "OUI",
   "OUI",
   "OUI"
  ],
  [
   "P06",
   "LA",
   "Projet de santé",
   "Diagnostic territorial",
   "Démographie médicale, zonage ARS (ZIP/ZAC), QPV, offre de soins existante, données INSEE et CartoSanté.",
   "Rapport de diagnostic territorial",
   "expert",
   10,
   "OUI",
   "OUI",
   "OUI"
  ],
  [
   "P07",
   "LA",
   "Projet de santé",
   "Analyse des besoins de santé",
   "Prévalence des pathologies, populations cibles, besoins non couverts, priorités de santé publique du territoire.",
   "Note d'analyse des besoins",
   "expert",
   8,
   "OUI",
   "OUI",
   "OUI"
  ],
  [
   "P08",
   "LA",
   "Projet de santé",
   "Construction du projet de santé",
   "Rédaction structurée du projet de santé conforme aux attendus HAS et au cahier des charges ARS.",
   "Projet de santé (version de travail)",
   "mixte",
   15,
   "OUI",
   "OUI",
   "OUI"
  ],
  [
   "P09",
   "LA",
   "Projet de santé",
   "Axes stratégiques & plan d'actions",
   "Définition des axes prioritaires, des actions opérationnelles, des porteurs et des indicateurs de suivi.",
   "Plan d'actions pluriannuel",
   "mixte",
   6,
   "OUI",
   "OUI",
   "OUI"
  ],
  [
   "P10",
   "LA",
   "Projet de santé",
   "Organisation de l'exercice coordonné",
   "Réunions de concertation pluriprofessionnelle (RCP), protocoles pluriprofessionnels, parcours patients complexes.",
   "Protocoles & modalités RCP",
   "mixte",
   5,
   "OUI",
   "OUI",
   "OUI"
  ],
  [
   "P11",
   "LA",
   "Projet de santé",
   "Accès aux soins",
   "Amplitude horaire, soins non programmés, articulation avec le SAS et la régulation, réponse aux demandes urgentes.",
   "Volet accès aux soins",
   "mixte",
   4,
   "OUI",
   "OUI",
   "OUI"
  ],
  [
   "P12",
   "LA",
   "Projet de santé",
   "Prévention",
   "Actions de prévention et de dépistage, éducation thérapeutique du patient (ETP), promotion de la santé.",
   "Programme de prévention",
   "mixte",
   4,
   "OUI",
   "OUI",
   "OUI"
  ],
  [
   "P13",
   "LA",
   "Projet de santé",
   "Travail en équipe",
   "Composition de l'équipe, gouvernance, réunions d'équipe, accueil des stagiaires et des nouveaux professionnels.",
   "Volet organisation d'équipe",
   "mixte",
   4,
   "OUI",
   "OUI",
   "OUI"
  ],
  [
   "P14",
   "LA",
   "Projet de santé",
   "Partage d'informations",
   "Système d'information partagé labellisé Ségur, messagerie sécurisée MSSanté, Mon espace santé, conformité RGPD.",
   "Volet système d'information",
   "mixte",
   4,
   "OUI",
   "OUI",
   "OUI"
  ],
  [
   "P15",
   "LA",
   "Projet de santé",
   "Qualité & évaluation",
   "Démarche qualité, indicateurs de suivi, modalités d'évaluation annuelle et d'amélioration continue.",
   "Dispositif qualité & indicateurs",
   "expert",
   5,
   "OUI",
   "OUI",
   "OUI"
  ],
  [
   "P16",
   "LA",
   "Projet de santé",
   "Document finalisé",
   "Mise en forme, relecture, validation par l'équipe et production du document définitif transmissible à l'ARS.",
   "Projet de santé finalisé (PDF)",
   "expert",
   5,
   "OUI",
   "OUI",
   "OUI"
  ],
  [
   "P17",
   "LB",
   "Structuration juridique & dossier ARS",
   "Structuration SISA ou association 1901",
   "Choix du véhicule juridique, rédaction des statuts et du règlement intérieur, préparation du dossier d'immatriculation.",
   "Statuts & règlement intérieur",
   "expert",
   10,
   "",
   "OUI",
   "OUI"
  ],
  [
   "P39",
   "LB",
   "Structuration juridique & dossier ARS",
   "Immatriculation de la SISA",
   "Télédéclaration de la SISA sur le guichet unique des formalités d'entreprises (INPI), suivi de l'immatriculation au registre du commerce et des sociétés.",
   "Extrait Kbis de la SISA",
   "expert",
   5,
   "",
   "OUI",
   "OUI"
  ],
  [
   "P40",
   "LB",
   "Structuration juridique & dossier ARS",
   "Déclaration de l'association",
   "Déclaration de création de l'association par le téléservice e-création, publication au Journal officiel des associations (JOAFE) et obtention du récépissé portant le numéro RNA.",
   "Récépissé de déclaration (n° RNA)",
   "expert",
   5,
   "",
   "OUI",
   "OUI"
  ],
  [
   "P35",
   "LB",
   "Structuration juridique & dossier ARS",
   "Règlement de fonctionnement",
   "Rédaction du règlement de fonctionnement : organisation interne, droits et obligations des usagers, fonctionnement des instances, modalités d'accueil et de prise en charge.",
   "Règlement de fonctionnement",
   "expert",
   5,
   "",
   "OUI",
   "OUI"
  ],
  [
   "P36",
   "LB",
   "Structuration juridique & dossier ARS",
   "Engagement de conformité d'un centre de santé",
   "Constitution et dépôt de l'engagement de conformité au référentiel national, préalable obligatoire à l'ouverture d'un centre de santé, accompagné du projet de santé et du règlement de fonctionnement.",
   "Engagement de conformité déposé",
   "expert",
   6,
   "",
   "OUI",
   "OUI"
  ],
  [
   "P43",
   "LB",
   "Structuration juridique & dossier ARS",
   "Agrément des activités dentaire, ophtalmologique ou orthoptique",
   "Obligatoire pour un centre de santé exerçant l'une de ces activités : demande d'agrément provisoire avant l'ouverture (projet de santé, règlement de fonctionnement, déclarations de liens d'intérêts des dirigeants, contrats avec des sociétés tierces). L'agrément devient définitif un an après l'ouverture.",
   "Agrément provisoire de l'ARS",
   "expert",
   8,
   "",
   "OUI",
   "OUI"
  ],
  [
   "P44",
   "LB",
   "Structuration juridique & dossier ARS",
   "Équipe médicale minimale réunie",
   "Professionnels de santé recrutés ou engagés, au premier rang desquels le ou les médecins : l'équipe doit être constituée avant la signature du projet de santé et les démarches auprès de l'ARS et de l'Assurance Maladie.",
   "Liste des professionnels engagés (RPPS)",
   "client",
   1,
   "",
   "OUI",
   "OUI"
  ],
  [
   "P38",
   "LB",
   "Structuration juridique & dossier ARS",
   "Signatures du projet de santé en ligne",
   "Mise en signature électronique du projet de santé par l'ensemble des professionnels de l'équipe, puis archivage de l'exemplaire signé.",
   "Projet de santé signé par l'équipe",
   "mixte",
   3,
   "",
   "OUI",
   "OUI"
  ],
  [
   "P19",
   "LB",
   "Structuration juridique & dossier ARS",
   "Dépôt du projet de santé",
   "Transmission du projet de santé signé à l'ARS, suivi de l'instruction et réponses aux demandes de compléments.",
   "Accusé de dépôt ARS",
   "expert",
   4,
   "",
   "OUI",
   "OUI"
  ],
  [
   "P37",
   "LB",
   "Structuration juridique & dossier ARS",
   "Immatriculation FINESS",
   "Demande d'inscription au répertoire FINESS (labellisation établissement médico-social) auprès de l'ARS et du pôle établissement de l'Assurance Maladie, puis suivi de l'attribution du numéro.",
   "Numéro FINESS attribué",
   "expert",
   5,
   "",
   "OUI",
   "OUI"
  ],
  [
   "P20",
   "LC",
   "Financements & subventions",
   "Démarches ACI applicables",
   "Vérification de l'éligibilité à l'ACI, montage du contrat tripartite et dépôt auprès de la caisse d'assurance maladie (CGSS dans les départements d'outre-mer).",
   "Contrat ACI signé",
   "expert",
   6,
   "",
   "OUI",
   "OUI"
  ],
  [
   "P41",
   "LC",
   "Financements & subventions",
   "Adhésion à l'accord national des centres de santé",
   "Adhésion du centre de santé à l'accord national (ANCS) qui régit ses relations avec l'Assurance Maladie et ouvre droit à la rémunération forfaitaire : constitution et dépôt du dossier auprès de la caisse (CGSS dans les départements d'outre-mer), suivi de l'instruction.",
   "Adhésion à l'accord national signée",
   "expert",
   6,
   "",
   "OUI",
   "OUI"
  ],
  [
   "P42",
   "LC",
   "Financements & subventions",
   "Déclaration d'intention France Santé",
   "Vérification des critères du label (médecin traitant, offre infirmière, ouverture cinq jours sur sept, tarifs opposables, participation aux soins non programmés), dépôt de la déclaration d'intention en ligne, suivi de l'instruction par l'ARS jusqu'au courrier de labellisation.",
   "Courrier de labellisation France Santé",
   "expert",
   3,
   "",
   "OUI",
   "OUI"
  ],
  [
   "P21",
   "LC",
   "Financements & subventions",
   "Identification des aides ARS",
   "Recensement des aides mobilisables (FIR, aides à l'installation, crédits d'amorçage) et montage des demandes.",
   "Dossier de demande FIR",
   "expert",
   5,
   "",
   "OUI",
   "OUI"
  ],
  [
   "P22",
   "LC",
   "Financements & subventions",
   "Opportunités FEDER si mobilisables",
   "Analyse d'éligibilité aux fonds européens, montage du dossier et dépôt sur le portail e-Synergie.",
   "Dossier FEDER déposé",
   "expert",
   8,
   "",
   "OUI",
   "OUI"
  ],
  [
   "P23",
   "LD",
   "Conventions & partenariats",
   "Conventions CCAS",
   "Conventionnement avec le centre communal d'action sociale et les collectivités du territoire.",
   "Convention CCAS signée",
   "expert",
   4,
   "",
   "OUI",
   "OUI"
  ],
  [
   "P24",
   "LD",
   "Conventions & partenariats",
   "Conventions partenaires médicaux",
   "Conventions avec les établissements hospitaliers, HAD, SSIAD, laboratoires et pharmacies partenaires.",
   "Conventions partenaires",
   "expert",
   5,
   "",
   "OUI",
   "OUI"
  ],
  [
   "P25",
   "LD",
   "Conventions & partenariats",
   "Partenariats prévention",
   "Partenariats avec les acteurs de la prévention, associations de patients et réseaux de santé publique.",
   "Conventions prévention",
   "expert",
   4,
   "",
   "OUI",
   "OUI"
  ],
  [
   "P26",
   "LE",
   "Prestataires & outils métier",
   "Mise en relation expert-comptable",
   "Sélection d'un cabinet spécialisé SISA / structure de santé, cadrage de la mission comptable et sociale.",
   "Devis expert-comptable",
   "expert",
   2,
   "",
   "OUI",
   "OUI"
  ],
  [
   "P27",
   "LE",
   "Prestataires & outils métier",
   "Prestataires logiciels médicaux",
   "Analyse des solutions labellisées Ségur, comparatif fonctionnel et financier adapté à la structure.",
   "Comparatif logiciels",
   "expert",
   4,
   "",
   "OUI",
   "OUI"
  ],
  [
   "P28",
   "LE",
   "Prestataires & outils métier",
   "Organisation des démonstrations",
   "Planification et animation des démonstrations éditeurs avec l'équipe, aide à la décision finale.",
   "Grille de décision éditeur",
   "expert",
   3,
   "",
   "OUI",
   "OUI"
  ],
  [
   "P29",
   "LF",
   "Identité visuelle & digital",
   "Création du logo",
   "Conception du logo de la structure, propositions, itérations et livraison des fichiers sources.",
   "Logo (SVG, PNG, sources)",
   "expert",
   6,
   "",
   "",
   "OUI"
  ],
  [
   "P30",
   "LF",
   "Identité visuelle & digital",
   "Charte graphique",
   "Palette, typographies, règles d'usage et gabarits documentaires de la structure.",
   "Charte graphique (PDF)",
   "expert",
   5,
   "",
   "",
   "OUI"
  ],
  [
   "P31",
   "LF",
   "Identité visuelle & digital",
   "Identité visuelle & déclinaisons",
   "Signalétique, papeterie, plaquette patients, supports d'affichage et déclinaisons réseaux.",
   "Kit de déclinaisons",
   "expert",
   5,
   "",
   "",
   "OUI"
  ],
  [
   "P32",
   "LF",
   "Identité visuelle & digital",
   "Site internet professionnel",
   "Conception, rédaction, mise en ligne du site de la structure, mentions légales et conformité RGPD.",
   "Site internet en ligne",
   "expert",
   15,
   "",
   "",
   "OUI"
  ],
  [
   "P33",
   "LG",
   "Déploiement & coordination",
   "Accompagnement au déploiement",
   "Installation des outils, formation de l'équipe, procédures d'accueil et accompagnement à l'ouverture.",
   "Plan de déploiement & formations",
   "expert",
   12,
   "",
   "",
   "OUI"
  ],
  [
   "P34",
   "LG",
   "Déploiement & coordination",
   "Coordination globale du projet",
   "Pilotage transverse, comités de suivi, interface avec l'ensemble des intervenants jusqu'à l'ouverture.",
   "Comptes rendus de comités",
   "expert",
   20,
   "",
   "",
   "OUI"
  ]
 ],
 "Documents": [
  [
   "msp-fort-de-france",
   "doc1",
   "Projet_de_sante_MSP_Caraibes_V4.pdf",
   "Projet",
   "pdf",
   "4,2 Mo",
   "2026-07-06",
   "Jean-Philippe B.",
   ""
  ],
  [
   "msp-fort-de-france",
   "doc2",
   "Statuts_SISA_signes.pdf",
   "Juridique",
   "pdf",
   "1,1 Mo",
   "2026-06-01",
   "Jean-Philippe B.",
   ""
  ],
  [
   "msp-fort-de-france",
   "doc3",
   "Dossier_ARS_depot.zip",
   "ARS",
   "zip",
   "18,4 Mo",
   "2026-06-22",
   "Jean-Philippe B.",
   ""
  ],
  [
   "msp-fort-de-france",
   "doc4",
   "Plan_financement_triennal.xlsx",
   "Finances",
   "xls",
   "286 Ko",
   "2026-07-14",
   "Jean-Philippe B.",
   ""
  ],
  [
   "msp-fort-de-france",
   "doc5",
   "Plans_execution_BPE.pdf",
   "Immobilier",
   "pdf",
   "12,7 Mo",
   "2026-06-29",
   "ArchiSanté Caraïbes",
   ""
  ],
  [
   "msp-fort-de-france",
   "doc6",
   "Charte_graphique_MSP.pdf",
   "Identité",
   "pdf",
   "6,8 Mo",
   "2026-07-23",
   "Studio ElodiaTech",
   ""
  ],
  [
   "msp-pointe-a-pitre",
   "doc7",
   "Diagnostic_territorial_971.pdf",
   "Projet",
   "pdf",
   "3,4 Mo",
   "2026-06-10",
   "Jean-Philippe B.",
   ""
  ],
  [
   "msp-pointe-a-pitre",
   "doc8",
   "Projet_de_sante_V2_travail.docx",
   "Projet",
   "doc",
   "780 Ko",
   "2026-07-26",
   "Jean-Philippe B.",
   ""
  ],
  [
   "cds-gros-morne",
   "doc9",
   "Questionnaire_faisabilite.pdf",
   "Projet",
   "pdf",
   "520 Ko",
   "2026-06-14",
   "Sophie Rivière",
   ""
  ],
  [
   "cds-gros-morne",
   "doc10",
   "Analyse_besoins_sante_Nord.pdf",
   "Projet",
   "pdf",
   "2,9 Mo",
   "2026-07-21",
   "Camille R.",
   ""
  ],
  [
   "cds-cayenne",
   "doc11",
   "Compte_rendu_cadrage.pdf",
   "Projet",
   "pdf",
   "410 Ko",
   "2026-07-18",
   "Camille R.",
   ""
  ]
 ],
 "Signatures": [
  [
   "msp-fort-de-france",
   "sig1",
   "Mandat d'accompagnement ElodiaTech",
   "Devis et mandat d'accompagnement Formule 3.",
   "signe",
   "2025-11-19",
   ""
  ],
  [
   "msp-fort-de-france",
   "sig2",
   "Statuts constitutifs SISA",
   "Acte constitutif à déposer au greffe du tribunal de commerce.",
   "signe",
   "2026-01-23",
   ""
  ],
  [
   "msp-fort-de-france",
   "sig3",
   "Projet de santé — validation équipe",
   "Validation collégiale du projet de santé avant transmission à l'ARS.",
   "signe",
   "2026-07-02",
   ""
  ],
  [
   "msp-fort-de-france",
   "sig4",
   "Contrat ACI (CPAM)",
   "Contrat tripartite d'engagement interprofessionnel.",
   "a_signer",
   "",
   ""
  ],
  [
   "msp-fort-de-france",
   "sig5",
   "Convention CCAS Le Lamentin",
   "Convention de partenariat avec le centre communal d'action sociale.",
   "a_signer",
   "",
   ""
  ],
  [
   "msp-pointe-a-pitre",
   "sig6",
   "Mandat d'accompagnement ElodiaTech",
   "Devis et mandat Formule 2.",
   "signe",
   "2026-03-04",
   ""
  ],
  [
   "msp-pointe-a-pitre",
   "sig7",
   "Statuts constitutifs SISA",
   "Statuts en attente de signature des associés.",
   "a_signer",
   "",
   ""
  ],
  [
   "cds-gros-morne",
   "sig8",
   "Mandat d'accompagnement ElodiaTech",
   "Devis et mandat Formule 1.",
   "signe",
   "2026-06-02",
   ""
  ],
  [
   "cds-cayenne",
   "sig9",
   "Mandat d'accompagnement ElodiaTech",
   "Devis et mandat Formule 2.",
   "signe",
   "2026-07-04",
   ""
  ]
 ],
 "Messages": [
  [
   "msp-fort-de-france",
   "m1",
   "Jean-Philippe B.",
   "expert",
   "Bonjour Docteur, le dossier ARS a bien été déposé. Nous sommes en attente de l'accusé de réception.",
   "2026-07-20"
  ],
  [
   "msp-fort-de-france",
   "m2",
   "Dr Marc Dubois",
   "client",
   "Parfait, merci. Où en est le contrat ACI ?",
   "2026-07-21"
  ],
  [
   "msp-fort-de-france",
   "m3",
   "Jean-Philippe B.",
   "expert",
   "Le contrat ACI est prêt et déposé sur le parapheur électronique. Il attend votre signature.",
   "2026-07-22"
  ],
  [
   "msp-pointe-a-pitre",
   "m4",
   "Jean-Philippe B.",
   "expert",
   "Le diagnostic territorial est finalisé, vous pouvez le consulter dans le coffre-fort documentaire.",
   "2026-07-24"
  ],
  [
   "cds-gros-morne",
   "m5",
   "Camille R.",
   "expert",
   "Bonjour, l'analyse des besoins de santé est terminée. Je vous propose une visio la semaine prochaine.",
   "2026-07-27"
  ],
  [
   "cds-cayenne",
   "m6",
   "Camille R.",
   "expert",
   "Bienvenue sur votre espace de suivi. Le questionnaire de faisabilité est disponible.",
   "2026-07-18"
  ]
 ],
 "Evenements": [
  [
   "msp-fort-de-france",
   "e1",
   "Comité de pilotage mensuel",
   "reunion",
   "2026-08-05",
   "14:30",
   "Visioconférence",
   "https://meet.google.com/exemple-copil"
  ],
  [
   "msp-fort-de-france",
   "e2",
   "Commission ARS — instruction du dossier",
   "jalon",
   "2026-08-22",
   "09:00",
   "ARS Martinique",
   ""
  ],
  [
   "msp-fort-de-france",
   "e3",
   "Livraison de la maquette du site internet",
   "livrable",
   "2026-08-13",
   "",
   "",
   ""
  ],
  [
   "msp-fort-de-france",
   "e4",
   "Formation équipe — logiciel métier",
   "formation",
   "2026-09-05",
   "09:00",
   "Sur site",
   ""
  ],
  [
   "msp-pointe-a-pitre",
   "e5",
   "Atelier rédaction — exercice coordonné",
   "reunion",
   "2026-08-07",
   "18:00",
   "Visioconférence",
   "https://meet.google.com/exemple-atelier"
  ],
  [
   "msp-pointe-a-pitre",
   "e6",
   "Clôture du dépôt FEDER",
   "jalon",
   "2026-08-19",
   "23:59",
   "Portail e-Synergie",
   ""
  ],
  [
   "cds-gros-morne",
   "e7",
   "Restitution du diagnostic territorial",
   "reunion",
   "2026-08-10",
   "10:00",
   "Sur site",
   ""
  ],
  [
   "cds-cayenne",
   "e8",
   "Rendez-vous découverte",
   "reunion",
   "2026-08-04",
   "15:00",
   "Visioconférence",
   "https://meet.google.com/exemple-decouverte"
  ]
 ],
 "ComptesRendus": [
  [
   "msp-fort-de-france",
   "cr1",
   "2026-07-20",
   "Comité de pilotage — juillet",
   "visio",
   "Dr Dubois, Jean-Philippe B., ArchiSanté",
   "Validation des plans d'exécution. Lancement de la charte graphique.",
   "valide",
   "https://meet.google.com/exemple-copil",
   "https://docs.google.com/document/d/EXEMPLE_CR_JUILLET/edit"
  ],
  [
   "msp-fort-de-france",
   "cr2",
   "2026-06-22",
   "Cadrage des statuts SISA",
   "presentiel",
   "Associés, Jean-Philippe B., cabinet comptable",
   "Modèle SISA approuvé à l'unanimité des associés.",
   "valide",
   "",
   ""
  ],
  [
   "msp-pointe-a-pitre",
   "cr3",
   "2026-07-12",
   "Restitution du diagnostic territorial",
   "visio",
   "Dr Mercier, équipe, Jean-Philippe B.",
   "Priorisation de trois axes : diabète, santé mentale, prévention.",
   "valide",
   "",
   ""
  ],
  [
   "cds-cayenne",
   "cr4",
   "2026-07-18",
   "Point téléphonique de lancement",
   "telephone",
   "Dr Anselme, Camille R.",
   "Calendrier validé, démarrage du diagnostic territorial.",
   "valide",
   "",
   ""
  ]
 ],
 "Financements": [
  [
   "msp-fort-de-france",
   "f1",
   "FIR — ARS Martinique",
   120000,
   "accorde",
   "2026-06-02"
  ],
  [
   "msp-fort-de-france",
   "f2",
   "FEDER — programme régional",
   240000,
   "instruction",
   "2026-09-15"
  ],
  [
   "msp-fort-de-france",
   "f3",
   "ACI — CPAM",
   68000,
   "depose",
   "2026-08-31"
  ],
  [
   "msp-fort-de-france",
   "f4",
   "Collectivité territoriale",
   45000,
   "instruction",
   "2026-09-30"
  ],
  [
   "msp-pointe-a-pitre",
   "f5",
   "FIR — ARS Guadeloupe",
   85000,
   "depose",
   "2026-08-26"
  ],
  [
   "msp-pointe-a-pitre",
   "f6",
   "FEDER — programme régional",
   150000,
   "etude",
   "2026-10-30"
  ],
  [
   "cds-cayenne",
   "f7",
   "FIR — ARS Guyane",
   95000,
   "etude",
   "2026-10-15"
  ]
 ],
 "Partenaires": [
  [
   "msp-fort-de-france",
   "pa1",
   "CCAS du Lamentin",
   "Collectivité",
   "a_signer"
  ],
  [
   "msp-fort-de-france",
   "pa2",
   "CHU de Martinique",
   "Établissement hospitalier",
   "signe"
  ],
  [
   "msp-fort-de-france",
   "pa3",
   "HAD Martinique",
   "Hospitalisation à domicile",
   "signe"
  ],
  [
   "msp-fort-de-france",
   "pa4",
   "Réseau prévention diabète 972",
   "Prévention",
   "en_cours"
  ],
  [
   "msp-pointe-a-pitre",
   "pa5",
   "CHU de Guadeloupe",
   "Établissement hospitalier",
   "en_cours"
  ]
 ],
 "Experts": [
  [
   "exp1",
   "ARNOBE Frédéric",
   "Expert projets de santé · fondateur",
   "elodiatech@gmail.com",
   "",
   "OUI"
  ]
 ],
 "Prestataires": [
  [
   "v1",
   "ComptaSanté Antilles",
   "Expert-comptable",
   "SISA, paie et fiscalité des structures de santé",
   "contact@comptasante.fr",
   "LE"
  ],
  [
   "v2",
   "WEDA",
   "Logiciel médical",
   "Solution labellisée Ségur, lecteurs CPx",
   "commercial@weda.fr",
   "LE"
  ],
  [
   "v3",
   "Maiia / Cegedim",
   "Logiciel médical",
   "Agenda partagé, téléconsultation, Ségur",
   "contact@maiia.com",
   "LE"
  ],
  [
   "v4",
   "ArchiSanté Caraïbes",
   "Architecte",
   "ERP catégorie 5, accessibilité PMR",
   "agence@archisante.fr",
   "LE"
  ],
  [
   "v5",
   "BET Tropic Ingénierie",
   "Bureau d'études",
   "Fluides, thermique, acoustique en milieu tropical",
   "etudes@tropic-ing.fr",
   "LE"
  ],
  [
   "v6",
   "Studio ElodiaTech",
   "Identité visuelle",
   "Logo, charte graphique, site internet",
   "studio@elodiatech.com",
   "LF"
  ]
 ]
};

/* ==========================================================================
   MENU
   ========================================================================== */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('ElodiaTech')
    .addItem('Initialiser la base (onglets + données de démonstration)', 'initialiserBase')
    .addItem('Créer les onglets vides seulement', 'initialiserBaseVide')
    .addItem('Vérifier la base', 'verifierBase')
    .addItem('Mettre à jour la structure (sans perte de données)', 'mettreAJourStructure')
    .addSeparator()
    .addItem('Définir mon code expert', 'definirCodeExpert')
    .addItem('Générer les liens clients', 'genererJetonsClients')
    .addSeparator()
    .addItem('Créer les dossiers Drive manquants', 'creerTousLesDossiers')
    .addSeparator()
    .addItem('Définir ma clé Claude (rédaction du projet de santé)', 'definirCleClaude')
    .addItem('Créer les dossiers des sources officielles des actes', 'creerDossiersSourcesActes')
    .addToUi();
}

/* ==========================================================================
   CONSTRUCTION DE LA BASE
   ========================================================================== */
function initialiserBase() { construire(true); }
function initialiserBaseVide() { construire(false); }

function construire(avecDonnees) {
  var classeur = SpreadsheetApp.getActive();
  var ui = SpreadsheetApp.getUi();

  var reponse = ui.alert(
    'Initialiser la base',
    avecDonnees
      ? 'Les onglets vont être créés et remplis avec le jeu de démonstration. Les onglets existants du même nom seront écrasés. Continuer ?'
      : 'Les onglets vont être créés vides (en-têtes seuls). Les onglets existants du même nom seront écrasés. Continuer ?',
    ui.ButtonSet.OK_CANCEL);
  if (reponse !== ui.Button.OK) return;

  var noms = Object.keys(ONGLETS);

  noms.forEach(function (nom) {
    var entetes = ONGLETS[nom];
    var feuille = classeur.getSheetByName(nom);
    if (feuille) { feuille.clear(); } else { feuille = classeur.insertSheet(nom); }

    // Le format texte doit être posé AVANT l'écriture : sans cela Sheets
    // convertit « 2026-03-15 » en date sérielle et l'affiche en nombre.
    entetes.forEach(function (titre, i) {
      if (titre === 'date' || titre === 'echeance' || titre === 'date_debut' || titre === 'date_realisation') {
        feuille.getRange(1, i + 1, feuille.getMaxRows()).setNumberFormat('@');
      }
    });

    feuille.getRange(1, 1, 1, entetes.length).setValues([entetes])
      .setFontWeight('bold').setFontColor('#ffffff').setBackground('#1e95cb');
    feuille.setFrozenRows(1);

    if (avecDonnees && AMORCE[nom] && AMORCE[nom].length) {
      var lignes = AMORCE[nom].map(function (l) {
        var copie = l.slice();
        while (copie.length < entetes.length) copie.push('');
        return copie;
      });
      feuille.getRange(2, 1, lignes.length, entetes.length).setValues(lignes);
    }

    feuille.autoResizeColumns(1, Math.min(entetes.length, 8));
  });

  // Onglet par défaut laissé par Google (« Feuille 1 », « Feuille1 », « Sheet1 »…).
  // On ne se fie pas à son nom, qui varie selon la langue : on supprime toute
  // feuille étrangère à la structure ET restée vide, ce qui préserve les
  // onglets que vous auriez ajoutés vous-même.
  classeur.getSheets().forEach(function (f) {
    if (noms.indexOf(f.getName()) !== -1) return;
    if (f.getLastRow() > 0 || f.getLastColumn() > 0) return;
    if (classeur.getSheets().length > 1) classeur.deleteSheet(f);
  });

  classeur.setActiveSheet(classeur.getSheetByName('Lisez-moi'));
  ui.alert('Base initialisée',
    'Les ' + noms.length + ' onglets sont prêts : ' + noms.join(', ') + '.',
    ui.ButtonSet.OK);
}

/**
 * Ajoute les colonnes et les onglets apparus depuis l'installation, sans
 * toucher aux données existantes. À lancer après toute mise à jour du script.
 */
function mettreAJourStructure() {
  var classeur = SpreadsheetApp.getActive();
  var ui = SpreadsheetApp.getUi();
  var ajouts = [];

  Object.keys(ONGLETS).forEach(function (nom) {
    var attendues = ONGLETS[nom];
    var feuille = classeur.getSheetByName(nom);

    if (!feuille) {
      feuille = classeur.insertSheet(nom);
      feuille.getRange(1, 1, 1, attendues.length).setValues([attendues])
        .setFontWeight('bold').setFontColor('#ffffff').setBackground('#1e95cb');
      feuille.setFrozenRows(1);
      ajouts.push('onglet « ' + nom +' » créé');
      return;
    }

    var existantes = feuille.getRange(1, 1, 1, Math.max(1, feuille.getLastColumn()))
      .getValues()[0].map(function (h) { return String(h).trim(); });

    attendues.forEach(function (colonne) {
      if (existantes.indexOf(colonne) !== -1) return;
      var position = feuille.getLastColumn() + 1;
      feuille.getRange(1, position).setValue(colonne)
        .setFontWeight('bold').setFontColor('#ffffff').setBackground('#1e95cb');
      if (colonne === 'date' || colonne === 'echeance' || colonne === 'date_debut' || colonne === 'date_realisation') {
        feuille.getRange(1, position, feuille.getMaxRows()).setNumberFormat('@');
      }
      existantes.push(colonne);
      ajouts.push(nom + ' : colonne « ' + colonne + ' » ajoutée');
    });
  });

  ui.alert('Mise à jour de la structure',
    ajouts.length ? ajouts.join('\n') : 'La structure était déjà à jour, rien à faire.',
    ui.ButtonSet.OK);
}

/**
 * Contrôle de l'installation — menu « Vérifier la base ».
 * Affiche le nombre de lignes par onglet pour confirmer que tout est en place.
 */
function verifierBase() {
  var classeur = SpreadsheetApp.getActive();
  var lignes = [];
  var manquants = [];

  Object.keys(ONGLETS).forEach(function (nom) {
    var f = classeur.getSheetByName(nom);
    if (!f) { manquants.push(nom); return; }
    lignes.push(nom + ' : ' + Math.max(0, f.getLastRow() - 1) + ' ligne(s)');
  });

  var message = lignes.join('\n');
  if (manquants.length) {
    message += '\n\nOnglets MANQUANTS : ' + manquants.join(', ')
             + "\nRelancez « Initialiser la base ».";
  } else {
    message += '\n\nStructure complète.';
  }

  SpreadsheetApp.getUi().alert('État de la base', message, SpreadsheetApp.getUi().ButtonSet.OK);
}

/* ==========================================================================
   CONTRÔLE D'ACCÈS

   Deux porte-clés, vérifiés ici et nulle part ailleurs :

   — le CODE EXPERT, rangé dans les propriétés du script. Il n'apparaît donc
     ni dans le dépôt GitHub, ni dans le navigateur. Il ouvre l'ensemble du
     portefeuille et autorise toutes les écritures.
   — un JETON par client, inscrit dans la colonne « jeton » de l'onglet
     Projets. Il ne donne accès qu'à ce projet, et à trois écritures.

   Sans l'un des deux, le script ne renvoie aucune donnée. Le cloisonnement
   est réel : le navigateur d'un client ne reçoit jamais le dossier d'un autre.
   ========================================================================== */

var PROPRIETE_CODE_EXPERT = 'CODE_EXPERT';

/** Définit ou remplace le code expert — menu « Définir mon code expert ». */
function definirCodeExpert() {
  var ui = SpreadsheetApp.getUi();
  var reponse = ui.prompt('Code expert',
    "Choisissez le code qui vous donnera accès à l'ensemble du portefeuille.\n"
    + "Douze caractères au minimum.\n\n"
    + "Il est conservé dans ce script uniquement : ni dans la page publique, ni dans le dépôt.",
    ui.ButtonSet.OK_CANCEL);

  if (reponse.getSelectedButton() !== ui.Button.OK) return;

  var code = reponse.getResponseText().trim();
  if (code.length < 12) {
    ui.alert('Code trop court', 'Il faut au moins 12 caractères. Rien n\'a été enregistré.', ui.ButtonSet.OK);
    return;
  }

  PropertiesService.getScriptProperties().setProperty(PROPRIETE_CODE_EXPERT, code);
  ui.alert('Code enregistré',
    "Saisissez-le sur la page de connexion de l'application, avec votre adresse électronique.\n\n"
    + "Oublié ? Revenez ici pour en définir un nouveau — les liens clients, eux, ne changent pas.",
    ui.ButtonSet.OK);
}

function codeExpertDefini() {
  return !!PropertiesService.getScriptProperties().getProperty(PROPRIETE_CODE_EXPERT);
}

/**
 * Reconnaît l'auteur d'une requête.
 * @returns {{role:string, projetId?:string, ouvert?:boolean}|null}
 */
function autoriser(requete) {
  var attendu = PropertiesService.getScriptProperties().getProperty(PROPRIETE_CODE_EXPERT);

  // Tant qu'aucun code n'est défini, le script reste ouvert : sans cela
  // l'application serait inutilisable avant la première configuration.
  if (!attendu) return { role: 'expert', ouvert: true };

  if (requete.cle && String(requete.cle) === String(attendu)) return { role: 'expert' };

  if (requete.jeton) {
    var projetId = projetDuJeton(String(requete.jeton));
    if (projetId) return { role: 'client', projetId: projetId };
  }

  return null;
}

function projetDuJeton(jeton) {
  if (!jeton || jeton.length < 12) return null;
  var trouve = null;
  lireOnglet('Projets').forEach(function (r) {
    if (r.jeton && String(r.jeton) === jeton && String(r.statut_mission || '') !== 'terminee') trouve = r.id;
  });
  return trouve;
}

/**
 * Trace l'ouverture de l'espace par le client (première et dernière visite,
 * au jour près) : l'expert sait si son invitation a été suivie. Une seule
 * écriture par jour ; une erreur ici n'empêche jamais la lecture.
 */
function noterConnexionClient_(projetId) {
  try {
    var p = projetLigne_(projetId);
    var jour = aujourdhui_();
    if (iso(p.derniere_connexion) === jour) return;
    var champs = { derniere_connexion: jour };
    if (!p.premiere_connexion) champs.premiere_connexion = jour;
    ecrireProjet_(projetId, champs);
  } catch (err) {
    console.warn('Connexion client non tracée : ' + err);
  }
}

/** Attribue un jeton aux projets qui n'en ont pas encore. */
function genererJetonsClients() {
  var ui = SpreadsheetApp.getUi();
  var feuille = SpreadsheetApp.getActive().getSheetByName('Projets');
  if (!feuille) throw new Error("Onglet 'Projets' introuvable");

  var valeurs = feuille.getDataRange().getValues();
  var entetes = valeurs[0].map(String);
  var iId = entetes.indexOf('id');
  var iJeton = entetes.indexOf('jeton');

  if (iJeton < 0) {
    ui.alert('Colonne manquante',
      "La colonne « jeton » est absente.\nLancez d'abord « Mettre à jour la structure ».",
      ui.ButtonSet.OK);
    return;
  }

  var crees = 0;
  for (var l = 1; l < valeurs.length; l++) {
    if (!valeurs[l][iId]) continue;
    if (String(valeurs[l][iJeton] || '').length >= 12) continue;
    feuille.getRange(l + 1, iJeton + 1).setValue(nouveauJeton());
    crees++;
  }

  ui.alert('Liens clients',
    crees
      ? crees + " jeton(s) créé(s).\n\nRécupérez le lien de chaque client depuis la console "
        + "expert de l'application : bouton « Lien » sur son étiquette."
      : 'Tous les projets disposent déjà de leur jeton.',
    ui.ButtonSet.OK);
}

/**
 * Jeton d'un projet : le crée s'il n'en a pas encore, le renvoie sinon.
 * Un projet conserve donc le même lien tant qu'on ne vide pas sa cellule.
 */
function jetonDuProjet(projetId) {
  var feuille = SpreadsheetApp.getActive().getSheetByName('Projets');
  if (!feuille) throw new Error("Onglet 'Projets' introuvable");

  var valeurs = feuille.getDataRange().getValues();
  var entetes = valeurs[0].map(String);
  var iId = entetes.indexOf('id');
  var iJeton = entetes.indexOf('jeton');

  if (iJeton < 0) {
    throw new Error("colonne « jeton » absente — lancez « Mettre à jour la structure »");
  }

  for (var l = 1; l < valeurs.length; l++) {
    if (String(valeurs[l][iId]) !== projetId) continue;
    var existant = String(valeurs[l][iJeton] || '');
    if (existant.length >= 12) return existant;
    var jeton = nouveauJeton();
    feuille.getRange(l + 1, iJeton + 1).setValue(jeton);
    return jeton;
  }

  throw new Error('projet introuvable : ' + projetId);
}

/** Jeton imprévisible de 24 caractères, sans caractères ambigus. */
function nouveauJeton() {
  var alphabet = 'abcdefghijkmnpqrstuvwxyz23456789';
  var source = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  var jeton = '';
  for (var i = 0; i < 24; i++) {
    jeton += alphabet.charAt(parseInt(source.charAt(i), 16) * 2 % alphabet.length);
  }
  return jeton;
}

/* ==========================================================================
   API — LECTURE
   Tout passe par doPost : les secrets ne circulent pas dans l'URL, qui
   finirait dans l'historique du navigateur et dans les journaux serveur.
   ========================================================================== */
/**
 * Cette adresse est la passerelle de données, pas l'application.
 * Quelqu'un qui l'ouvre dans son navigateur — vous, ou un client à qui elle
 * aurait été transmise par erreur — doit comprendre où aller, plutôt que de
 * tomber sur du JSON. Aucune donnée n'est livrée ici, dans les deux cas.
 */
function doGet(e) {
  if (e && e.parameter && e.parameter.signer) return pageSignature_(String(e.parameter.signer));
  if (e && e.parameter && e.parameter.diag === '1') {
    return json({
      ok: true,
      service: 'ElodiaTech — passerelle Projets de Santé',
      protege: codeExpertDefini(),
    });
  }

  var page =
    '<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8">'
    + '<meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<title>ElodiaTech — Projets de Santé</title>'
    + '<style>'
    + 'body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;'
    + 'background:#06192a;color:#f1f5f9;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;padding:24px}'
    + '.c{max-width:520px;text-align:center}'
    + 'h1{font-size:1.35rem;margin:0 0 12px}'
    + 'p{color:#93a4bb;line-height:1.6;margin:0 0 22px}'
    + 'a{display:inline-block;background:#1e95cb;color:#fff;text-decoration:none;'
    + 'padding:13px 26px;border-radius:10px;font-weight:700}'
    + 'a:hover{background:#157aa8}'
    + 'small{display:block;margin-top:26px;color:#647d94;font-size:.78rem}'
    + '</style></head><body><div class="c">'
    + '<h1>Vous êtes sur la passerelle de données</h1>'
    + '<p>Cette adresse relie l\'application à sa base Google Sheets. '
    + 'Elle ne contient aucune information et n\'affiche aucun dossier.<br><br>'
    + 'L\'espace de suivi se trouve ici :</p>'
    + '<a href="' + URL_APPLICATION + '">Ouvrir la plateforme</a>'
    + '<small>ElodiaTech — Ingénierie médicale</small>'
    + '</div></body></html>';

  return HtmlService.createHtmlOutput(page)
    .setTitle('ElodiaTech — Projets de Santé')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

/**
 * @param {string} [projetIdUnique] restreint la réponse à un seul projet.
 */
function construireDonnees(projetIdUnique) {
  var projets = lireOnglet('Projets')
    .filter(function (r) { return !projetIdUnique || r.id === projetIdUnique; })
    .map(function (r) {
    return {
      id: r.id,
      nom: r.nom,
      type: r.type || 'MSP',
      ville: r.ville || '',
      departement: r.departement || '',
      adresse: r.adresse || '',
      coords: [Number(r.lat) || 14.64, Number(r.lng) || -61.02],
      reference: r.reference || '',
      formule: r.formule || 'F1',
      options: { immobilier: String(r.option_immobilier).toUpperCase() === 'OUI' },
      modeleJuridique: r.modele_juridique || 'sisa',
      dateDebut: iso(r.date_debut),
      client: {
        nom: r.client_nom || '', fonction: r.client_fonction || '',
        email: r.client_email || '', tel: String(r.client_tel || ''),
        indicatif: String(r.client_indicatif || '596')
      },
      consultant: { nom: r.consultant_nom || '', email: r.consultant_email || '' },
      equipe: Number(r.equipe) || 0,
      surface: Number(r.surface) || 0,
      gdocProjetSante: r.gdoc_projet_sante || '',
      driveUrl: r.drive_url || '',
      siteUrl: r.site_url || '',
      // Notes internes et jeton d'accès : réservés à l'expert. Un client
      // ne reçoit ni les remarques prises sur son dossier, ni sa propre clé.
      notes: projetIdUnique ? '' : (r.notes || ''),
      jeton: projetIdUnique ? '' : (r.jeton || ''),
      statutMission: String(r.statut_mission || ''),
      closLe: iso(r.clos_le),
      // Suivi de l'invitation : utile à l'expert seulement.
      inviteLe: projetIdUnique ? '' : iso(r.invite_le),
      inviteCanal: projetIdUnique ? '' : String(r.invite_canal || ''),
      premiereConnexion: projetIdUnique ? '' : iso(r.premiere_connexion),
      derniereConnexion: projetIdUnique ? '' : iso(r.derniere_connexion),
      prestations: {}
    };
  });

  var parId = {};
  projets.forEach(function (p) { parId[p.id] = p; });

  lireOnglet('Prestations').forEach(function (r) {
    var p = parId[r.projet_id];
    if (!p || !r.prestation_id) return;
    p.prestations[r.prestation_id] = {
      statut: r.statut || 'a_faire',
      echeance: iso(r.echeance),
      dateRealisation: iso(r.date_realisation),
      note: r.note || '',
      livrableUrl: r.livrable_url || '',
      majLe: iso(new Date())
    };
  });

  var donnees = { projets: projets };

  // Questionnaire : réponses par projet et par rubrique.
  donnees.questionnaire = {};
  projets.forEach(function (p) { donnees.questionnaire[p.id] = {}; });
  lireOnglet('Questionnaire').forEach(function (r) {
    var groupe = donnees.questionnaire[r.projet_id];
    if (!groupe || !QUESTIONNAIRE_CHAMPS[r.rubrique]) return;
    var contenu = {};
    try { contenu = JSON.parse(String(r.donnees || '{}')) || {}; } catch (e) { contenu = {}; }
    groupe[r.rubrique] = { donnees: contenu, majLe: String(r.maj_le || ''), majPar: String(r.maj_par || '') };
  });

  // Annuaire des prestataires : commun à tous, visible aussi par le client.
  donnees.prestataires = lireOnglet('Prestataires').map(function (r) {
    return {
      id: r.id, nom: r.nom || '', metier: r.metier || '',
      specialite: r.specialite || '', contact: r.contact || '',
      tel: r.tel ? String(r.tel) : '', lot: r.lot || 'LE'
    };
  });

  // L'équipe ElodiaTech ne concerne que l'expert : le client connaît déjà
  // son référent par la fiche de son projet.
  if (!projetIdUnique) {
    // Rédaction avec Claude : brouillons et consignes restent chez l'expert.
    // Le client ne lit un chapitre qu'une fois validé, par ses documents.
    donnees.redaction = donneesRedaction_(projets);
    donnees.actes = donneesActes_(projets);
    donnees.emetteur = emetteur_();
    donnees.signataires = donneesSignataires_(projets);
    donnees.envois = donneesEnvois_(projets);
    donnees.facturation = donneesFacturation_(projets);
    donnees.experts = lireOnglet('Experts').map(function (r) {
      return {
        id: r.id, nom: r.nom || '', fonction: r.fonction || '',
        email: r.email || '', tel: String(r.tel || ''),
        principal: String(r.principal || '').toUpperCase() === 'OUI' ? 'OUI' : 'NON'
      };
    });
  }

  Object.keys(ENTITES_PAR_PROJET).forEach(function (cle) {
    var conf = ENTITES_PAR_PROJET[cle];
    var alias = ALIAS_LECTURE[cle] || {};
    var groupe = {};
    projets.forEach(function (p) { groupe[p.id] = []; });

    lireOnglet(conf.onglet).forEach(function (r) {
      if (!groupe[r.projet_id]) return;
      var item = {};
      conf.champs.forEach(function (colonne) {
        var clef = alias[colonne] || colonne;
        var valeur = r[colonne];
        item[clef] = (colonne === 'date' || colonne === 'echeance') ? iso(valeur)
                   : (valeur === undefined || valeur === null) ? '' : valeur;
      });
      if (conf.champs.indexOf('montant') >= 0) item.montant = Number(r.montant) || 0;
      groupe[r.projet_id].push(item);
    });

    donnees[cle] = groupe;
  });

  return donnees;
}

/* ==========================================================================
   API — ÉCRITURE

   L'application envoie l'une de ces requêtes :
     { action:'upsert', entite, id, payload }   crée ou met à jour une ligne
     { action:'delete', entite, id }            supprime une ligne
     { action:'batch',  operations:[ … ] }      plusieurs opérations d'un coup

   Le champ « id » reprend les colonnes identifiantes de l'entité, séparées
   par le caractère deux-points.
   Exemples : 'msp-fort-de-france' pour un projet,
              'msp-fort-de-france:P17' pour une prestation.
   ========================================================================== */

/** Correspondance entre les champs envoyés par l'application et les colonnes. */
var ECRITURE = {
  projets: {
    onglet: 'Projets', cles: ['id'], cascade: true,
    champs: {
      nom: 'nom', type: 'type', ville: 'ville', departement: 'departement',
      adresse: 'adresse', lat: 'lat', lng: 'lng', reference: 'reference',
      formule: 'formule', optionImmobilier: 'option_immobilier',
      modeleJuridique: 'modele_juridique', dateDebut: 'date_debut',
      clientNom: 'client_nom', clientFonction: 'client_fonction',
      clientEmail: 'client_email', clientTel: 'client_tel',
      clientIndicatif: 'client_indicatif',
      consultantNom: 'consultant_nom', consultantEmail: 'consultant_email',
      equipe: 'equipe', surface: 'surface',
      gdocProjetSante: 'gdoc_projet_sante', driveUrl: 'drive_url', siteUrl: 'site_url',
      notes: 'notes', inviteLe: 'invite_le', inviteCanal: 'invite_canal'
    }
  },
  prestations: {
    onglet: 'Prestations', cles: ['projet_id', 'prestation_id'],
    champs: { statut: 'statut', echeance: 'echeance', dateRealisation: 'date_realisation',
              note: 'note', livrableUrl: 'livrable_url' }
  },
  // Seul le statut se modifie par cette voie (validation d'un chapitre) ;
  // le reste de la ligne est écrit par le script au fil de la rédaction.
  redaction: {
    onglet: 'Redaction', cles: ['projet_id', 'chapitre'],
    champs: { statut: 'statut' }
  },
  actes: {
    onglet: 'Actes', cles: ['projet_id', 'acte'],
    champs: { statut: 'statut' }
  },
  documents: {
    onglet: 'Documents', cles: ['projet_id', 'id'],
    champs: { nom: 'nom', cat: 'cat', type: 'type', taille: 'taille', date: 'date', auteur: 'auteur', url: 'url', piece: 'piece' }
  },
  signatures: {
    onglet: 'Signatures', cles: ['projet_id', 'id'],
    champs: { titre: 'titre', desc: 'desc', statut: 'statut', date: 'date', url: 'url', circuit: 'circuit', piece: 'piece', certificat: 'certificat', envoye: 'envoye', relance: 'relance' }
  },
  messages: {
    onglet: 'Messages', cles: ['projet_id', 'id'],
    champs: { auteur: 'auteur', role: 'role', texte: 'texte', date: 'date' }
  },
  evenements: {
    onglet: 'Evenements', cles: ['projet_id', 'id'],
    champs: { titre: 'titre', type: 'type', canal: 'canal', date: 'date', heure: 'heure', lieu: 'lieu', lien: 'lien' }
  },
  comptesRendus: {
    onglet: 'ComptesRendus', cles: ['projet_id', 'id'],
    champs: {
      date: 'date', objet: 'objet', type: 'type', participants: 'participants',
      decisions: 'decisions', statut: 'statut', lienMeet: 'lien_meet', lienDoc: 'lien_doc'
    }
  },
  financements: {
    onglet: 'Financements', cles: ['projet_id', 'id'],
    champs: { source: 'source', montant: 'montant', statut: 'statut', echeance: 'echeance' }
  },
  partenaires: {
    onglet: 'Partenaires', cles: ['projet_id', 'id'],
    champs: { nom: 'nom', type: 'type', statut: 'statut' }
  },
  questionnaire: {
    onglet: 'Questionnaire', cles: ['projet_id', 'rubrique'],
    champs: { donnees: 'donnees', majLe: 'maj_le', majPar: 'maj_par' }
  },
  pieces: {
    onglet: 'Pieces', cles: ['projet_id', 'id'],
    champs: { nom: 'nom', cat: 'cat', par: 'par', aide: 'aide', pour: 'pour' }
  },

  // Référentiels communs : pas de colonne projet_id, la clé est l'identifiant.
  experts: {
    onglet: 'Experts', cles: ['id'],
    champs: { nom: 'nom', fonction: 'fonction', email: 'email', tel: 'tel', principal: 'principal' }
  },
  emetteur: {
    onglet: 'Emetteur', cles: ['id'], creerSiAbsent: true,
    champs: CHAMPS_EMETTEUR
  },
  prestataires: {
    onglet: 'Prestataires', cles: ['id'],
    champs: { nom: 'nom', metier: 'metier', specialite: 'specialite', contact: 'contact', tel: 'tel', lot: 'lot' }
  }
};

/**
 * Écritures permises à un client, sur son seul projet.
 * Tout le reste — formule, fiche, suppression, financements… — est refusé
 * par le serveur, quoi que prétende le navigateur qui envoie la requête.
 */
var ECRITURES_CLIENT = {
  prestations: ['statut'],   // valider un livrable qui lui est soumis
  messages: null,            // null = tous les champs de l'entité
  documents: null,           // référencer une pièce qu'il a déposée
  questionnaire: ['donnees'],// renseigner les informations de son projet
};

function doPost(e) {
  var verrou = LockService.getScriptLock();
  try {
    var requete = JSON.parse(e.postData.contents);

    // --- Contrôle d'accès, avant toute chose ---
    var acces = autoriser(requete);
    if (!acces) {
      return json({ erreur: "Accès refusé : code ou lien invalide." });
    }

    // --- Lecture ---
    if (requete.action === 'getAll') {
      if (acces.role === 'client') noterConnexionClient_(acces.projetId);
      return json(acces.role === 'expert'
        ? construireDonnees()
        : construireDonnees(acces.projetId));
    }

    // --- Création du lien d'accès d'un client, à la demande de l'expert ---
    if (requete.action === 'genererJeton') {
      if (acces.role !== 'expert') throw new Error('Réservé à l\'expert.');
      verrou.waitLock(25000);
      if (String(projetLigne_(String(requete.projetId)).statut_mission || '') === 'terminee') throw new Error('Mission clôturée : rouvrez-la avant de créer un lien client.');
      return json({ ok: true, jeton: jetonDuProjet(String(requete.projetId)) });
    }

    // --- Création de l'arborescence Drive ---
    if (requete.action === 'creerDossiers') {
      if (acces.role !== 'expert') throw new Error('Réservé à l\'expert.');
      verrou.waitLock(120000);   // création de dossiers : plus lent qu'une écriture
      return json({ ok: true, dossiers: creerDossiers(String(requete.projetId || '')) });
    }

    // --- Dépôt d'un fichier dans le Drive du projet ---
    // Aucun verrou : rien n'est écrit dans la feuille, et un téléversement
    // ne doit pas retarder les écritures des autres.
    if (requete.action === 'televerser') {
      return json({ ok: true, fichier: televerserFichier(requete, acces) });
    }

    // --- Lecture du contenu d'un fichier du dossier du projet ---
    // Aucun verrou : lecture seule, rien n'est écrit.
    if (requete.action === 'lireFichier') {
      return json({ ok: true, fichier: lireFichierDuProjet(requete, acces) });
    }

    // --- Rédaction d'un chapitre avec Claude : réservée à l'expert ---
    // Aucun verrou pendant l'envoi : l'assemblage du dossier prend plusieurs
    // secondes et ne doit pas bloquer les écritures. Le suivi prend le sien.
    if (requete.action === 'redigerChapitre' || requete.action === 'suivreRedaction') {
      if (acces.role !== 'expert') throw new Error('Réservé à l\'expert.');
      return json({ ok: true, redaction: requete.action === 'redigerChapitre'
        ? redigerChapitre(requete) : suivreRedaction(requete) });
    }
    // Documents du dossier et signatures internes : réservés à l'expert.
    if (['genererLettresEngagement', 'copierModele', 'preparerSignature', 'annulerSignature', 'suiviSignature'].indexOf(requete.action) !== -1) {
      if (acces.role !== 'expert') throw new Error('Réservé à l\'expert.');
      verrou.waitLock(25000);
      if (requete.action === 'genererLettresEngagement') return json({ ok: true, lettres: genererLettresEngagement(requete) });
      if (requete.action === 'copierModele') return json({ ok: true, document: copierModele(requete) });
      if (requete.action === 'preparerSignature') return json({ ok: true, signataires: preparerSignature(requete) });
      if (requete.action === 'suiviSignature') return json({ ok: true, signataires: suiviSignature(requete) });
      return json({ ok: true, signataires: annulerSignature(requete) });
    }

    // Facturation : réservée à l'expert.
    if (['genererDossierContractuel', 'cloturerMission', 'rouvrirMission'].indexOf(requete.action) !== -1) {
      if (acces.role !== 'expert') throw new Error('Réservé à l\'expert.');
      verrou.waitLock(25000);
      var fnP = { genererDossierContractuel: genererDossierContractuel, cloturerMission: cloturerMission, rouvrirMission: rouvrirMission }[requete.action];
      return json(Object.assign({ ok: true }, fnP(requete)));
    }
    if (['creerDevis', 'creerFacture', 'creerAppelAcompte', 'enregistrerFacturation', 'supprimerFacturation'].indexOf(requete.action) !== -1) {
      if (acces.role !== 'expert') throw new Error('Réservé à l\'expert.');
      verrou.waitLock(25000);
      var fn = { creerDevis: creerDevis, creerFacture: creerFacture, creerAppelAcompte: creerAppelAcompte, enregistrerFacturation: enregistrerFacturation, supprimerFacturation: supprimerFacturation }[requete.action];
      return json({ ok: true, facturation: fn(requete) });
    }
    // Envois et démarches : réservés à l'expert.
    if (['enregistrerEnvoi', 'supprimerEnvoi', 'preparerEnvoi'].indexOf(requete.action) !== -1) {
      if (acces.role !== 'expert') throw new Error('Réservé à l\'expert.');
      verrou.waitLock(25000);
      if (requete.action === 'enregistrerEnvoi') return json({ ok: true, envois: enregistrerEnvoi(requete) });
      if (requete.action === 'supprimerEnvoi') return json({ ok: true, envois: supprimerEnvoi(requete) });
      return json(Object.assign({ ok: true }, preparerEnvoi(requete)));
    }

    // Sous-dossiers de sources par chapitre, pour un projet déjà créé.
    if (requete.action === 'preparerSources') {
      if (acces.role !== 'expert') throw new Error('Réservé à l\'expert.');
      var d01 = sousDossierCategorie(dossierDuProjet(String(requete.projetId || '')), 'Projet');
      return json({ ok: true, crees: assurerDossiersSources_(d01), url: d01.getUrl() });
    }
    // Nombre de fichiers par dossier de sources, pour signaler ce qui manque avant la rédaction.
    if (requete.action === 'inventaireSources') {
      if (acces.role !== 'expert') throw new Error('Réservé à l\'expert.');
      return json({ ok: true, inventaire: inventaireSources_(String(requete.projetId || '')) });
    }
    // Import d'un chapitre rédigé hors de l'application (Google Docs existant).
    if (requete.action === 'importerChapitre') {
      if (acces.role !== 'expert') throw new Error('Réservé à l\'expert.');
      verrou.waitLock(25000);
      return json({ ok: true, redaction: importerChapitre(requete) });
    }
    // Assemblage du document final : quelques secondes, pas de lot Claude.
    if (requete.action === 'assemblerProjet') {
      if (acces.role !== 'expert') throw new Error('Réservé à l\'expert.');
      verrou.waitLock(25000);
      return json({ ok: true, redaction: assemblerProjet(requete) });
    }
    if (requete.action === 'redigerActe' || requete.action === 'suivreActe') {
      if (acces.role !== 'expert') throw new Error('Réservé à l\'expert.');
      return json({ ok: true, acte: requete.action === 'redigerActe' ? redigerActe(requete) : suivreActe(requete) });
    }

    // --- Écriture ---
    verrou.waitLock(25000);   // deux écritures simultanées décaleraient les lignes

    var resultat;
    if (requete.action === 'batch') {
      resultat = (requete.operations || []).map(function (op) {
        var r = executerEcriture(op, acces);
        SpreadsheetApp.flush();
        return r;
      });
    } else {
      resultat = executerEcriture(requete, acces);
    }
    return json({ ok: true, resultat: resultat });

  } catch (err) {
    // `code` distingue un refus attendu, sur lequel l'application peut se
    // rabattre, d'une véritable panne à signaler à l'utilisateur.
    return json({
      erreur: String(err && err.message ? err.message : err),
      code: (err && err.code) ? String(err.code) : ''
    });
  } finally {
    try { verrou.releaseLock(); } catch (ignore) { /* verrou jamais pris */ }
  }
}

function executerEcriture(op, acces) {
  var conf = ECRITURE[op.entite];
  if (!conf) throw new Error('Entité inconnue : ' + op.entite);

  var cles = String(op.id).split(':');
  if (cles.length !== conf.cles.length) {
    throw new Error('Identifiant invalide pour ' + op.entite + ' : ' + op.id);
  }

  var payload = op.payload || {};

  // --- Restrictions applicables au client ---
  if (acces && acces.role === 'client') {
    if (!(op.entite in ECRITURES_CLIENT)) {
      throw new Error('Écriture non autorisée sur ' + op.entite + '.');
    }
    if (op.action === 'delete') {
      throw new Error('Suppression non autorisée.');
    }
    // La première clé est toujours le projet : il doit être le sien.
    if (cles[0] !== acces.projetId) {
      throw new Error('Écriture refusée : ce projet ne vous appartient pas.');
    }
    var champsPermis = ECRITURES_CLIENT[op.entite];
    if (champsPermis) {
      var filtre = {};
      champsPermis.forEach(function (c) {
        if (payload[c] !== undefined) filtre[c] = payload[c];
      });
      payload = filtre;
    }
  }

  if (op.entite === 'questionnaire') {
    if (op.action === 'delete' && acces && acces.role === 'expert') return supprimerLigne(conf, cles);
    payload = questionnaireValide(cles[1], payload, acces);
  }

  if (op.entite === 'redaction' || op.entite === 'actes') {
    // Valider un chapitre ou un document rédigé, ou revenir sur cette validation : rien d'autre.
    if (op.action === 'delete') throw new Error('Suppression non autorisée.');
    var ligneR = op.entite === 'redaction' ? ligneRedaction_(cles[0], cles[1]) : ligneActe_(cles[0], cles[1]);
    if (!ligneR || ['pret', 'valide'].indexOf(String(ligneR.statut)) === -1) {
      throw new Error('Ce document n\'a pas de version rédigée à valider.');
    }
    if (['pret', 'valide'].indexOf(String(payload.statut)) === -1) throw new Error('Statut non permis.');
    payload = { statut: payload.statut };
  }

  if (op.entite === 'emetteur') {
    // Une seule fiche, jamais supprimée : on la corrige.
    if (op.action === 'delete' || cles[0] !== 'emetteur') throw new Error('Opération non permise sur la fiche émetteur.');
  }
  if (conf.creerSiAbsent) assurerOnglet_(conf.onglet);

  if (op.action === 'delete') return supprimerLigne(conf, cles);
  var resultat = ecrireLigne(conf, cles, payload);   // 'upsert' et 'update'

  // Nouveau client : son dossier Drive (et ses dossiers de sources) est créé
  // aussitôt, sans manipulation de l'expert.
  if (op.entite === 'projets' && /ajoutée/.test(resultat)) {
    try { creerDossiers(cles[0]); } catch (e) { /* Drive indisponible : créé à la première rédaction */ }
  }
  return resultat;
}

/**
 * Contrôle une rubrique du questionnaire avant écriture : rubrique connue,
 * champs autorisés uniquement, taille bornée. L'horodatage et l'auteur sont
 * fixés ici, jamais repris du navigateur.
 */
function questionnaireValide(rubrique, payload, acces) {
  var permis = QUESTIONNAIRE_CHAMPS[rubrique];
  if (!permis) throw new Error('Rubrique inconnue : ' + rubrique);

  var brut = payload.donnees;
  var objet;
  try { objet = typeof brut === 'string' ? JSON.parse(brut || '{}') : (brut || {}); }
  catch (e) { throw new Error('Réponses illisibles pour la rubrique ' + rubrique + '.'); }
  if (!objet || typeof objet !== 'object' || Array.isArray(objet)) {
    throw new Error('Réponses illisibles pour la rubrique ' + rubrique + '.');
  }

  var propre = {};
  permis.forEach(function (champ) {
    if (objet[champ] === undefined) return;
    var v = objet[champ];
    if (Array.isArray(v)) {
      propre[champ] = v.slice(0, 80).map(function (ligne) {
        var l = {};
        Object.keys(ligne || {}).slice(0, 20).forEach(function (k) {
          l[String(k).slice(0, 40)] = String(ligne[k] == null ? '' : ligne[k]).slice(0, 3000);
        });
        return l;
      });
    } else {
      propre[champ] = String(v == null ? '' : v).slice(0, 5000);
    }
  });

  var texte = JSON.stringify(propre);
  if (texte.length > QUESTIONNAIRE_TAILLE_MAX) {
    throw new Error('Rubrique trop longue : raccourcissez les textes ou déposez un document.');
  }
  return {
    donnees: texte,
    majLe: new Date().toISOString(),
    majPar: acces && acces.role === 'client' ? 'client' : 'expert'
  };
}

function ecrireLigne(conf, cles, payload) {
  var feuille = SpreadsheetApp.getActive().getSheetByName(conf.onglet);
  if (!feuille) throw new Error('Onglet introuvable : ' + conf.onglet);

  var valeurs = feuille.getDataRange().getValues();
  var entetes = valeurs[0].map(String);
  // Colonnes ajoutées depuis la création de l'onglet : elles sont créées au premier besoin.
  var voulues = Object.keys(conf.champs).map(function (k) { return conf.champs[k]; });
  if (voulues.some(function (h) { return entetes.indexOf(h) < 0; })) {
    entetes = completerEntetes_(feuille, entetes, voulues);
    valeurs = feuille.getDataRange().getValues();
  }

  var idxCles = conf.cles.map(function (c) {
    var i = entetes.indexOf(c);
    if (i < 0) throw new Error('Colonne « ' + c + ' » absente de ' + conf.onglet);
    return i;
  });

  var ligne = trouverLigne(valeurs, idxCles, cles);

  if (ligne > 0) {
    Object.keys(conf.champs).forEach(function (cleJs) {
      if (payload[cleJs] === undefined) return;
      var col = entetes.indexOf(conf.champs[cleJs]);
      if (col >= 0) feuille.getRange(ligne + 1, col + 1).setValue(payload[cleJs]);
    });
    return conf.onglet + ' : ligne mise à jour';
  }

  var inverse = {};
  Object.keys(conf.champs).forEach(function (k) { inverse[conf.champs[k]] = k; });

  feuille.appendRow(entetes.map(function (h) {
    var iCle = conf.cles.indexOf(h);
    if (iCle >= 0) return cles[iCle];
    var cleJs = inverse[h];
    return (cleJs && payload[cleJs] !== undefined) ? payload[cleJs] : '';
  }));
  return conf.onglet + ' : ligne ajoutée';
}

function supprimerLigne(conf, cles) {
  var classeur = SpreadsheetApp.getActive();
  var feuille = classeur.getSheetByName(conf.onglet);
  if (!feuille) throw new Error('Onglet introuvable : ' + conf.onglet);

  var valeurs = feuille.getDataRange().getValues();
  var entetes = valeurs[0].map(String);
  var idxCles = conf.cles.map(function (c) { return entetes.indexOf(c); });

  var ligne = trouverLigne(valeurs, idxCles, cles);
  if (ligne > 0) feuille.deleteRow(ligne + 1);

  // Suppression d'un projet : ses lignes filles disparaissent avec lui.
  if (conf.cascade) {
    var projetId = cles[0];
    Object.keys(ECRITURE).forEach(function (nom) {
      var c = ECRITURE[nom];
      if (c.cascade) return;
      var f = classeur.getSheetByName(c.onglet);
      if (!f) return;
      var v = f.getDataRange().getValues();
      var iP = v[0].map(String).indexOf('projet_id');
      if (iP < 0) return;
      for (var l = v.length - 1; l >= 1; l--) {
        if (String(v[l][iP]) === projetId) f.deleteRow(l + 1);
      }
    });
  }
  return conf.onglet + ' : ligne supprimée';
}

function trouverLigne(valeurs, idxCles, cles) {
  for (var l = 1; l < valeurs.length; l++) {
    var correspond = true;
    for (var k = 0; k < idxCles.length; k++) {
      if (String(valeurs[l][idxCles[k]]) !== String(cles[k])) { correspond = false; break; }
    }
    if (correspond) return l;
  }
  return -1;
}

/* ==========================================================================
   ARBORESCENCE DRIVE
   Crée, pour chaque projet dépourvu de drive_url, un dossier calqué sur
   « _MODELE — Nouveau projet » et inscrit son URL dans l'onglet Projets.
   ========================================================================== */
/**
 * Crée l'arborescence Drive des projets qui n'en ont pas.
 * @param {string} [projetId] limite le traitement à un seul projet.
 * @returns {Array} [{ id, nom, url }] des dossiers créés.
 */
function creerDossiers(projetId) {
  var feuille = SpreadsheetApp.getActive().getSheetByName('Projets');
  if (!feuille) throw new Error("Onglet 'Projets' introuvable");

  var valeurs = feuille.getDataRange().getValues();
  var entetes = valeurs[0].map(String);
  var iId = entetes.indexOf('id');
  var iNom = entetes.indexOf('nom');
  var iVille = entetes.indexOf('ville');
  var iUrl = entetes.indexOf('drive_url');

  if (iUrl < 0) throw new Error("colonne « drive_url » absente de l'onglet Projets");

  var parent = DriveApp.getFolderById(DOSSIER_PROJETS);

  // Les sous-dossiers reprennent ceux du gabarit : le modifier suffit à
  // changer la structure des projets créés ensuite.
  var sousDossiers = [];
  var it = DriveApp.getFolderById(DOSSIER_MODELE).getFolders();
  while (it.hasNext()) sousDossiers.push(it.next().getName());
  sousDossiers.sort();

  var crees = [];
  for (var l = 1; l < valeurs.length; l++) {
    var id = String(valeurs[l][iId] || '');
    if (!id) continue;
    if (projetId && id !== projetId) continue;

    // Le jeu de démonstration contient des adresses factices (…/EXEMPLE_…).
    // Elles ne doivent pas empêcher la création du vrai dossier.
    var url = String(valeurs[l][iUrl] || '');
    if (url.indexOf('http') === 0 && url.indexOf('EXEMPLE') === -1) continue;

    var titre = valeurs[l][iNom] + (valeurs[l][iVille] ? ' — ' + valeurs[l][iVille] : '');
    var dossier = parent.createFolder(titre);
    sousDossiers.forEach(function (n) { dossier.createFolder(n); });
    try { assurerDossiersSources_(sousDossierCategorie(dossier, 'Projet')); } catch (e) { /* gabarit sans dossier 01 */ }

    feuille.getRange(l + 1, iUrl + 1).setValue(dossier.getUrl());
    crees.push({ id: id, nom: titre, url: dossier.getUrl() });
  }

  return crees;
}

/** Même traitement, déclenché depuis le menu de la feuille. */
function creerTousLesDossiers() {
  var crees = creerDossiers('');
  SpreadsheetApp.getUi().alert('Dossiers Drive',
    crees.length
      ? crees.length + ' dossier(s) de projet créé(s) avec leurs sous-dossiers.'
      : 'Tous les projets disposent déjà de leur dossier.',
    SpreadsheetApp.getUi().ButtonSet.OK);
}

/* ==========================================================================
   TÉLÉVERSEMENT DE FICHIERS
   Le navigateur envoie le contenu encodé et la catégorie ; le script décide
   du sous-dossier. L'arborescence Drive reste ainsi connue du serveur seul.

   Le déploiement s'exécutant « en tant que moi », c'est le compte
   propriétaire qui crée le fichier : un client dépose ses pièces sans qu'on
   ait à lui partager quoi que ce soit dans le Drive.
   ========================================================================== */

/**
 * Sous-dossier de destination pour chaque catégorie du coffre-fort.
 * Le repérage se fait sur le numéro d'ordre et non sur le libellé complet :
 * renommer « 03 — Dossier ARS » en « 03 — ARS » reste donc sans effet.
 */
var DOSSIERS_CATEGORIE = {
  'Projet': '01', 'Juridique': '02', 'ARS': '03', 'Finances': '04',
  'Immobilier': '05', 'Équipe': '06', 'Partenariats': '07', 'Identité': '08'
};

/** Au-delà, le dépôt direct dans le Drive reste la bonne voie. */
var TAILLE_MAX_OCTETS = 10 * 1024 * 1024;

/**
 * Crée un fichier dans le Drive du projet et renvoie sa référence.
 * @returns {{id:string, nom:string, url:string, taille:string, dossier:string}}
 */
function televerserFichier(requete, acces) {
  var projetId = String(requete.projetId || '');
  if (!projetId) throw new Error('Projet non précisé.');

  // Un jeton client ne dépose que dans son propre dossier.
  if (acces.role === 'client' && projetId !== acces.projetId) {
    throw new Error('Dépôt refusé : ce projet ne vous appartient pas.');
  }

  // Une barre oblique dans le nom ferait croire à Drive à un chemin.
  var nom = String(requete.nom || '').replace(/[\/\\]/g, '-').trim();
  if (!nom) throw new Error('Nom de fichier manquant.');

  var contenu = String(requete.contenu || '');
  if (!contenu) throw new Error('Fichier vide.');

  var octets = Utilities.base64Decode(contenu);
  if (octets.length > TAILLE_MAX_OCTETS) {
    throw new Error('« ' + nom + ' » pèse ' + formaterOctets(octets.length)
      + '. Au-delà de ' + formaterOctets(TAILLE_MAX_OCTETS)
      + ', déposez le fichier directement dans le Drive puis référencez son lien.');
  }

  var cible;
  var sousDossier = String(requete.sousDossier || '');
  if (sousDossier) {
    // Dépôt direct dans « Sources — … » ou « Visuels — … » du dossier 01 : réservé à l'expert.
    if (acces.role !== 'expert') throw new Error('Dépôt réservé à l\'expert.');
    if (!/^(Sources|Visuels) — [\wÀ-ÿ' ]{1,40}$/.test(sousDossier)) throw new Error('Dossier de dépôt non reconnu.');
    cible = sousDossierNomme_(sousDossierCategorie(dossierDuProjet(projetId), 'Projet'), sousDossier);
  } else {
    cible = sousDossierCategorie(dossierDuProjet(projetId), String(requete.categorie || ''));
  }
  var fichier = cible.createFile(
    Utilities.newBlob(octets, String(requete.mimeType || 'application/octet-stream'), nom));

  return {
    id: fichier.getId(),
    nom: fichier.getName(),
    url: fichier.getUrl(),
    taille: formaterOctets(octets.length),
    dossier: cible.getName()
  };
}

/**
 * Renvoie le contenu d'un fichier du dossier d'un projet, encodé en base64.
 *
 * Pourquoi passer par le script plutôt que par l'adresse Drive : un fichier
 * déposé par l'application vit dans le Drive du compte propriétaire, sans
 * partage. Le client n'y a donc aucun accès, et même l'expert échoue dans un
 * cadre intégré — le navigateur y bloque les cookies de session Google, d'où le
 * message « Impossible d'accéder à votre compte Google ». Servir les octets
 * par ici règle les deux cas sans rendre aucun document public.
 *
 * @returns {{nom:string, mimeType:string, taille:string, contenu:string}}
 */
function lireFichierDuProjet(requete, acces) {
  var projetId = String(requete.projetId || '');
  if (!projetId) throw new Error('Projet non précisé.');

  // Un jeton client ne lit que dans son propre dossier.
  if (acces.role === 'client' && projetId !== acces.projetId) {
    throw new Error('Lecture refusée : ce projet ne vous appartient pas.');
  }

  var fileId = String(requete.fileId || '');
  if (!fileId) throw new Error('Fichier non précisé.');

  var fichier;
  try {
    fichier = DriveApp.getFileById(fileId);
  } catch (e) {
    throw new Error('Fichier introuvable ou hors de portée du script.');
  }

  // Contrôle décisif : le script agit avec les droits du propriétaire, donc il
  // pourrait lire n'importe quel fichier de son Drive. On exige que celui
  // demandé descende bien du dossier du projet, sans quoi un jeton client
  // deviendrait une clé de lecture sur tout le Drive.
  if (!fichierDansDossier(fichier, dossierDuProjet(projetId).getId())) {
    // Cas légitime et fréquent : un lien collé vers un fichier qui vit ailleurs
    // dans le Drive. Le code permet à l'application de basculer sur l'affichage
    // par adresse, qui fonctionne si le fichier est partagé — au lieu de
    // présenter un échec à l'utilisateur.
    var refus = new Error('Ce fichier ne relève pas du dossier de ce projet.');
    refus.code = 'hors-projet';
    throw refus;
  }

  // Un Google Docs, Sheets ou Slides n'a pas de contenu binaire propre : il
  // s'exporte. En PDF, il s'affiche dans n'importe quel navigateur, sans
  // dépendre du moteur de rendu de Google — qui exige une session et reste
  // muet dans un cadre intégré, d'où les pages blanches constatées.
  var natif = String(fichier.getMimeType() || '');
  var blob = (natif.indexOf('application/vnd.google-apps.') === 0)
    ? fichier.getAs('application/pdf')
    : fichier.getBlob();

  var octets = blob.getBytes();
  if (octets.length > TAILLE_MAX_OCTETS) {
    throw new Error('« ' + fichier.getName() + ' » pèse ' + formaterOctets(octets.length)
      + ', au-delà de la limite d\'affichage de ' + formaterOctets(TAILLE_MAX_OCTETS)
      + '. Ouvrez-le directement dans le Drive.');
  }

  // Un document exporté prend l'extension de son export : sans elle, le
  // téléchargement produirait un fichier que le système ne saurait pas ouvrir.
  var nomRendu = fichier.getName();
  if (natif.indexOf('application/vnd.google-apps.') === 0 && !/\.pdf$/i.test(nomRendu)) {
    nomRendu += '.pdf';
  }

  return {
    nom: nomRendu,
    mimeType: blob.getContentType() || 'application/octet-stream',
    taille: formaterOctets(octets.length),
    contenu: Utilities.base64Encode(octets)
  };
}

/**
 * Vrai si le fichier descend du dossier donné, en remontant ses parents.
 * Trois niveaux suffisent : projet → sous-dossier de catégorie → fichier.
 */
function fichierDansDossier(fichier, idDossierAttendu) {
  var aExplorer = [];
  var it = fichier.getParents();
  while (it.hasNext()) aExplorer.push({ dossier: it.next(), profondeur: 0 });

  while (aExplorer.length) {
    var courant = aExplorer.shift();
    if (courant.dossier.getId() === idDossierAttendu) return true;
    if (courant.profondeur >= 3) continue;
    var parents = courant.dossier.getParents();
    while (parents.hasNext()) {
      aExplorer.push({ dossier: parents.next(), profondeur: courant.profondeur + 1 });
    }
  }
  return false;
}

/** Dossier Drive d'un projet, d'après la colonne « drive_url » de l'onglet Projets. */
function dossierDuProjet(projetId) {
  var feuille = SpreadsheetApp.getActive().getSheetByName('Projets');
  if (!feuille) throw new Error("Onglet 'Projets' introuvable");

  var valeurs = feuille.getDataRange().getValues();
  var entetes = valeurs[0].map(String);
  var iId = entetes.indexOf('id');
  var iUrl = entetes.indexOf('drive_url');
  if (iUrl < 0) throw new Error("colonne « drive_url » absente de l'onglet Projets");

  for (var l = 1; l < valeurs.length; l++) {
    if (String(valeurs[l][iId] || '') !== projetId) continue;
    // Dans « …/drive/folders/<ID>?usp=sharing », l'identifiant est la seule
    // longue suite de caractères d'adresse : aucun segment fixe ne l'égale.
    var trouve = String(valeurs[l][iUrl] || '').match(/[-\w]{25,}/);
    if (trouve) return DriveApp.getFolderById(trouve[0]);
    break;
  }

  // Pas encore de dossier : on le crée sur-le-champ plutôt que d'arrêter
  // l'expert (rédaction, dépôt, assemblage).
  var crees = creerDossiers(projetId);
  if (crees.length) {
    var id = String(crees[0].url).match(/[-\w]{25,}/);
    if (id) return DriveApp.getFolderById(id[0]);
  }
  throw new Error('Projet introuvable : impossible de créer son dossier Drive.');
}

/** Sous-dossier correspondant à la catégorie ; à défaut, la racine du projet. */
function sousDossierCategorie(dossierProjet, categorie) {
  var prefixe = DOSSIERS_CATEGORIE[categorie];
  if (!prefixe) return dossierProjet;

  var it = dossierProjet.getFolders();
  while (it.hasNext()) {
    var d = it.next();
    if (d.getName().indexOf(prefixe) === 0) return d;
  }
  return dossierProjet;   // arborescence remaniée : le dossier du projet fait l'affaire
}

function formaterOctets(octets) {
  if (octets < 1024) return octets + ' o';
  if (octets < 1048576) return Math.round(octets / 1024) + ' Ko';
  return (octets / 1048576).toFixed(1).replace('.', ',') + ' Mo';
}

/* ==========================================================================
   RÉDACTION DU PROJET DE SANTÉ AVEC CLAUDE — réservée à l'expert

   Chaque chapitre est rédigé par Claude à partir de tout ce que le dossier
   contient : fiche du projet, informations fournies par le client, partenaires,
   financements, fichiers déposés dans « 01 — Projet de santé » (données
   CartoSanté, INSEE, ODISSÉ… téléchargées par l'expert) et faits retenus par
   les chapitres déjà rédigés, pour que l'ensemble reste cohérent.

   La demande part en lot (API Message Batches) : la rédaction d'un chapitre
   long dépasse la durée qu'Apps Script accorde à un appel direct, et le lot
   coûte moitié moins. L'application vient ensuite demander où en est le lot ;
   une fois terminé, le chapitre devient un Google Docs dans le dossier
   « 01 — Projet de santé ».

   La clé de l'API reste dans les propriétés du script : elle n'apparaît ni
   dans le dépôt, ni dans le navigateur, ni dans la feuille.
   ========================================================================== */

var PROPRIETE_CLE_CLAUDE = 'CLAUDE_API_KEY';
var PROPRIETE_MODELE_CLAUDE = 'CLAUDE_MODELE';
// Sonnet rédige la plupart des chapitres et des actes ; Opus, plus coûteux,
// est réservé aux chapitres d'analyse (diagnostic, exercice coordonné).
// La propriété CLAUDE_MODELE, si elle est définie, remplace le modèle par défaut.
var MODELE_CLAUDE_DEFAUT = 'claude-sonnet-5-5';
var MODELE_CLAUDE_ANALYSE = 'claude-opus-5-5';
var URL_LOTS_CLAUDE = 'https://api.anthropic.com/v1/messages/batches';
var VERSION_API_CLAUDE = '2026-10-21';
var JETONS_SORTIE_MAX = 64000;

/** Bornes de ce qui est joint à une demande. */
var SOURCES_MAX_FICHIERS = 12;
var SOURCES_MAX_OCTETS_FICHIER = 8 * 1024 * 1024;
var SOURCES_MAX_OCTETS_TOTAL = 24 * 1024 * 1024;
var SOURCES_MAX_CARACTERES_TEXTE = 120000;   // par document Google ou fichier texte
var MODELE_MAX_CARACTERES = 60000;

/** Plan général imposé, rappelé à chaque demande pour situer le chapitre. */
var PLAN_GENERAL_PDS = [
  'PAGE DE GARDE', 'PRÉAMBULE', 'SOMMAIRE',
  '1. Diagnostic territorial et contexte sanitaire (1.1 Territoire ; 1.2 Population ; 1.3 ZIP / QPV si présence ; 1.4 Offre de soins ; 1.5 Besoins du territoire)',
  "2. Organisation de l'exercice coordonné (2.1 Professionnels impliqués ; 2.2 Pilotage et fonctionnement ; 2.3 Projet de santé : objectifs et valeurs, axes, actions, moyens matériels et financiers ; 2.4 Projet immobilier)",
  "3. Organisation de l'accès aux soins (3.1 Prise en charge des patients : accès et continuité, plan de gestion des crises, permanence des soins ; 3.2 Soins spécialisés et paramédicaux hors les murs ; 3.3 Missions de santé publique ; 3.4 Qualité de la prise en charge)",
  '4. Organisation du travail en équipe (4.1 Coordination ; 4.2 Coopérations formalisées ; 4.3 DPC ; 4.4 Suivi, évaluation, amélioration continue ; 4.5 Accueil d\'étudiants, recherche)',
  "5. Partage d'informations (5.1 Entre professionnels ; 5.2 Vers les professionnels extérieurs ; 5.3 Accès du patient à ses informations ; 5.4 Communication externe)",
  '6. Signature du projet de santé', 'CONCLUSION'
].join('\n');

/**
 * Chapitres rédigeables. `modele` : Google Docs d'un projet déjà livré, lu
 * pour sa structure et son ton — jamais pour ses chiffres. `methode` choisit
 * la grille d'analyse imposée. `prestations` : étapes de la feuille de route
 * soumises au client quand le chapitre est validé.
 */
var CHAPITRES_REDACTION = [
  { id: 'intro', titre: 'Préambule', methode: 'cadre', sources: 'Introduction', numero: '',
    modele: '1a7lFAhAj0uSqbsgB9e0x2ZS0vB9zdDXnbUCaHSaaz-E', prestations: [],
    plan: "PRÉAMBULE seulement (pas d'introduction : la page de garde est produite à l'assemblage) : titre-accroche sur le territoire, "
        + "la structure comme réponse coordonnée, les vulnérabilités du territoire, l'organisation pluriprofessionnelle, les axes du projet, l'ambition pour la population." },
  { id: 'ch1', numero: '1', titre: '1. Diagnostic territorial et contexte sanitaire', methode: 'diagnostic', sources: 'Chapitre 1', analyse: true,
    modele: '13BuJJLZJ4HG37An03KpQahucpkNMJC88L1UvNgLuwAs', prestations: ['P06', 'P07'],
    plan: "1.1. Territoire\n1.2. Population\n1.3. Z.I.P / QPV (uniquement si le territoire compte une zone d'intervention prioritaire ou un quartier prioritaire de la politique de la ville)\n1.4. Offre de soins\n1.5. Besoins du territoire" },
  { id: 'ch2', numero: '2', titre: "2. Organisation de l'exercice coordonné", methode: 'diagnostic', sources: 'Chapitre 2', analyse: true, pieces: true,
    modele: '1HEtv2V5NTL3sVqlDpLto5wkH2uSSmuOKhaiAZQ_dnbo', prestations: ['P08', 'P09', 'P10'],
    plan: "2.1. Professionnels impliqués dans la démarche (en interne ; en externe : partenaires médicaux, partenaires sociaux — hub, CCAS —, partenaires de prévention)\n2.2. Pilotage et fonctionnement\n2.3. Projet de santé\n2.3.1. Objectifs et valeurs\n2.3.2. Axes du projet de santé\n2.3.3. Actions du projet de santé\n2.3.4. Moyens matériels et financiers\n2.4. Projet immobilier" },
  { id: 'ch3', numero: '3', titre: "3. Organisation de l'accès aux soins", methode: 'organisation', sources: 'Chapitre 3', pieces: true,
    modele: '1tzEgbmxwHPNyo1UTPeM8ILqVqWooNrY3-DHqcb5W61A', prestations: ['P11', 'P12'],
    plan: "3.1. Organisation de la prise en charge des patients\n3.1.1. Accès aux soins et continuité des soins\n3.1.2. Plan de gestion des crises et des événements majeurs\n3.1.3. Permanence des soins\n3.2. Organisation d'une diversité de services de soins médicaux spécialisés et paramédicaux hors les murs\n3.3. Missions de santé publique\n3.4. La qualité de la prise en charge" },
  { id: 'ch4', numero: '4', titre: '4. Organisation du travail en équipe', methode: 'organisation', sources: 'Chapitre 4',
    modele: '1sLh8rVofOsz9k6xFhisRwiNcLHl-W6_kBcSjPY1k1sc', prestations: ['P13', 'P15'],
    plan: "4.1. Coordination de l'exercice pluriprofessionnel\n4.2. Formalisation de coopérations pluriprofessionnelles (conventions, protocoles, partenariats)\n4.3. Développement professionnel continu\n4.4. Suivi, évaluation et amélioration continue\n4.5. Accueil d'étudiants — Recherche" },
  { id: 'ch5', numero: '5', titre: "5. Partage d'informations", methode: 'cadre', sources: 'Chapitre 5',
    modele: '1fkLrAIIbdAlKt5dHYYU2P2kz2VifdZnnS8d_bhYBA94', prestations: ['P14'],
    plan: "5.1. Entre les professionnels impliqués dans la démarche\n5.2. En direction des professionnels extérieurs (en interne ; en externe : partenaires médicaux, partenaires sociaux — hub, CCAS —, partenaires de prévention)\n5.3. Accès du patient aux informations médicales le concernant\n5.4. Communication externe et visibilité" },
  { id: 'ch6', numero: '6', titre: '6. Signature du projet de santé et conclusion', methode: 'cadre', sources: 'Chapitre 6',
    modele: '1I2NxLzcLKdmxDmf4i-yMHW7qY0k_7G1cbsjKaIyBOfA', prestations: [],
    plan: "6. SIGNATURE DU PROJET DE SANTÉ : tableau des signataires (nom, profession, qualité, date, signature) reprenant les professionnels impliqués, engagement collectif.\nCONCLUSION : synthèse des axes, des engagements et de la trajectoire du projet." }
];

var REDACTION_COLONNES = ONGLETS['Redaction'];

/**
 * Gabarit de chaque chapitre : longueur, structure et proportion texte /
 * tableaux / schémas, tirés des projets de santé livrés par ElodiaTech.
 */
var GABARITS_CHAPITRES = {
  intro: "Une page et demie au plus, AUCUN tableau, AUCUNE introduction séparée : seulement le PRÉAMBULE (la page de garde est produite à l'assemblage). "
    + "Structure, calquée sur le préambule modèle : <h1>PRÉAMBULE</h1> ; un titre-accroche sur le territoire en <h2> (exemple de ton : « Le Marigot, un petit territoire aux grandes vulnérabilités ») ; "
    + "un paragraphe d'ouverture (la structure, sa forme juridique, l'équipe de premier recours, comme réponse coordonnée aux enjeux du territoire) ; "
    + "<h3>Un territoire … aux besoins de santé renforcés</h3> : une phrase (classement ZIP ou QPV avec sa référence) puis 4 puces « <strong>Thème :</strong> constat chiffré et sourcé » tirées du chapitre 1 ; "
    + "<h3>Une organisation pluriprofessionnelle …</h3> en deux ou trois paragraphes (sites et distance, équipe socle, assistants, réseau de partenaires, partenaire social) ; "
    + "<h3>Les axes stratégiques du projet de santé</h3> : une phrase puis une puce par axe « <strong>Axe :</strong> ce que l'équipe fait » ; "
    + "une phrase de conclusion qui exprime l'ambition du projet pour la population.",
  ch1: "12 à 18 pages. Ouvre par un encadré « Méthodologie et sources » (sources publiques utilisées, échelles de comparaison). "
    + "Chaque sous-partie : 2 à 4 paragraphes d'analyse, au plus un tableau et un graphique, puis l'encadré Observations / Analyse / Conséquences. "
    + "Termine par une synthèse : forces, faiblesses et besoins prioritaires qui fondent les axes.",
  ch2: "10 à 16 pages. Présente les professionnels par niveaux d'organisation (niveau 1 : équipe interne ; niveau 2 : professionnels libéraux et établissements conventionnés ; niveau 3 : partenaires sociaux, médico-sociaux et de prévention), "
    + "avec un schéma des niveaux. Gouvernance : instances (assemblée des associés, comité de pilotage, coordination), avec un schéma. "
    + "Axes : objectifs opérationnels, indicateurs et valeur de départ, en reprenant exactement les axes du dossier. Moyens matériels et financiers ; projet immobilier.",
  ch3: "10 à 16 pages. Parcours et protocoles : pour chaque axe, un protocole pluriprofessionnel rédigé et un logigramme du parcours patient. "
    + "Accès et continuité (horaires, soins non programmés, absences), plan de gestion des crises (dont risques propres au territoire), permanence des soins, soins hors les murs, missions de santé publique, qualité.",
  ch4: "8 à 12 pages. Coordination (fonction de coordinateur, réunions de concertation pluriprofessionnelle avec leur fréquence), coopérations formalisées (conventions, protocoles, partenariats), "
    + "développement professionnel continu, tableau de bord de suivi et d'évaluation (indicateurs par axe), accueil d'étudiants et recherche. Un schéma du circuit de la concertation.",
  ch5: "6 à 10 pages. Système d'information partagé (logiciel, labellisation, messagerie sécurisée de santé, DMP), partage avec les professionnels extérieurs, "
    + "accès du patient à ses données et RGPD, communication externe (site internet, prise de rendez-vous en ligne, réseaux sociaux, signalétique). Un schéma des flux d'information.",
  ch6: "5 à 8 pages, lexique compris. Ouverture courte (portée du chapitre, plan). "
    + "6.1 Portée de la signature : article L.6323-3 du CSP (ou L.6323-1-10 pour un centre de santé), trois effets de la signature (adhésion, contractualisation ACI ou accord national, engagement envers les habitants), signature des futurs arrivants. "
    + "6.2 Engagements des signataires : huit engagements rédigés, chacun renvoyant au chapitre qui l'organise (patients, protocoles, système d'information, instances, qualité, formation, évaluation, territoire). "
    + "6.3 Tableau des signatures de l'équipe (professionnel, profession et qualité, site d'exercice, date, signature) ; n'inventer aucun prénom. "
    + "6.4 Tableau des partenaires associés dont la participation est prévue aux protocoles (partenaire, rôle et protocoles, représentant, date, signature). "
    + "6.5 Validation, transmission et révision : approbation par l'instance de gouvernance, transmission ARS, communication à la caisse (CGSS ou CPAM), révision annuelle ; tableau Étape / Date / Observations. "
    + "Conclusion en prose, sous-titrée : le territoire et ses fragilités chiffrées ; la réponse d'équipe ; les axes et leurs cibles (un seul tableau récapitulatif autorisé) ; ce que le projet change pour les habitants, illustré par 4 ou 5 situations concrètes de patients du territoire ; les conditions de la réussite (humaine, contractuelle, méthodologique) ; l'engagement final. "
    + "Terminer par un LEXIQUE : tableau à quatre colonnes (Sigle, Signification, Sigle, Signification) recensant par ordre alphabétique tous les sigles employés dans les chapitres déjà rédigés."
};

/**
 * Sources par chapitre, dans « 01 — Projet de santé » : chaque chapitre ne
 * reçoit que « Sources — Commun » et son propre sous-dossier (plus les
 * fichiers posés à la racine et les autres sous-dossiers, pour les dossiers
 * organisés avant cette règle). Moins de pages envoyées, moins de coût.
 */
var PREFIXE_SOURCES = 'Sources — ';
var DOSSIER_SOURCES_COMMUN_PDS = PREFIXE_SOURCES + 'Commun';
/** Pièces opérationnelles du projet (devis, factures, prévisionnel, plans, sécurité) : lues par les chapitres marqués `pieces`. */
var DOSSIER_PIECES_PROJET = PREFIXE_SOURCES + 'Pièces du projet';

function nomDossierSources_(chapitre) { return PREFIXE_SOURCES + chapitre.sources; }

var PREFIXE_VISUELS = 'Visuels — ';

function sousDossierNomme_(parent, nom) {
  var it = parent.getFoldersByName(nom);
  return it.hasNext() ? it.next() : parent.createFolder(nom);
}

function nomDossierVisuels_(chapitre) { return PREFIXE_VISUELS + chapitre.sources; }

/** Images déposées pour un chapitre (schémas, photos, visuels à insérer). */
function visuelsDuChapitre_(dossier01, chapitre) {
  var visuels = [];
  var it = dossier01.getFoldersByName ? dossier01.getFoldersByName(nomDossierVisuels_(chapitre)) : null;
  if (!it || !it.hasNext()) return visuels;
  var fi = it.next().getFiles();
  while (fi.hasNext() && visuels.length < 8) {
    var f = fi.next();
    var type = String(f.getMimeType() || '');
    if (!/^image\/(png|jpeg|gif|webp)$/.test(type)) continue;
    var octets = f.getBlob().getBytes();
    if (octets.length > 4 * 1024 * 1024) continue;
    visuels.push({ nom: f.getName(), type: type, base64: Utilities.base64Encode(octets) });
  }
  return visuels;
}

/** { 'Commun': n, 'Pièces du projet': n, 'Chapitre 1': n, … } : fichiers déposés par dossier de sources. */
function inventaireSources_(projetId) {
  var d01 = sousDossierCategorie(dossierDuProjet(projetId), 'Projet');
  var res = {};
  var it = d01.getFolders();
  while (it.hasNext()) {
    var d = it.next(), nom = d.getName();
    if (nom.indexOf(PREFIXE_SOURCES) !== 0) continue;
    var n = 0, f = d.getFiles();
    while (f.hasNext() && n < 99) { f.next(); n++; }
    res[nom.slice(PREFIXE_SOURCES.length)] = n;
  }
  return res;
}

/** Crée les sous-dossiers de sources manquants ; renvoie leur nombre. */
function assurerDossiersSources_(dossier01) {
  var existants = {};
  var it = dossier01.getFolders();
  while (it.hasNext()) existants[it.next().getName()] = true;
  var noms = [DOSSIER_SOURCES_COMMUN_PDS, DOSSIER_PIECES_PROJET].concat(CHAPITRES_REDACTION.map(nomDossierSources_));
  var crees = 0;
  noms.forEach(function (n) { if (!existants[n]) { dossier01.createFolder(n); crees++; } });
  return crees;
}

/** Opus pour les chapitres d'analyse, sinon le modèle par défaut (Sonnet). */
function modeleDuChapitre_(chapitre) {
  if (chapitre && chapitre.analyse) return MODELE_CLAUDE_ANALYSE;
  return PropertiesService.getScriptProperties().getProperty(PROPRIETE_MODELE_CLAUDE) || MODELE_CLAUDE_DEFAUT;
}

/* ---------------------------------------------------- Menu de la clé ---- */

/** Menu « Définir ma clé Claude ». Son premier lancement fait aussi accorder
 *  au script le droit d'appeler un service extérieur. */
function definirCleClaude() {
  var ui = SpreadsheetApp.getUi();
  var reponse = ui.prompt('Clé de l\'API Claude',
    "Collez la clé créée sur console.anthropic.com (elle commence par « sk-ant- »).\n\n"
    + "Elle est conservée dans les propriétés de ce script uniquement : ni dans la feuille, "
    + "ni dans l'application, ni dans le dépôt GitHub.",
    ui.ButtonSet.OK_CANCEL);
  if (reponse.getSelectedButton() !== ui.Button.OK) return;

  var cle = reponse.getResponseText().trim();
  if (cle.indexOf('sk-ant-') !== 0) {
    ui.alert('Clé non reconnue', 'Une clé de l\'API Claude commence par « sk-ant- ». Rien n\'a été enregistré.', ui.ButtonSet.OK);
    return;
  }
  PropertiesService.getScriptProperties().setProperty(PROPRIETE_CLE_CLAUDE, cle);

  var essai = testerCleClaude_(cle);
  ui.alert(essai.ok ? 'Clé enregistrée et vérifiée' : 'Clé enregistrée, mais l\'essai a échoué',
    essai.ok
      ? 'La rédaction avec Claude est disponible dans l\'application, page « Projet de santé ».'
      : essai.message + '\n\nVérifiez la clé et le crédit disponible sur console.anthropic.com, puis recommencez.',
    ui.ButtonSet.OK);
}

/**
 * À lancer une fois depuis l'éditeur (▷ Exécuter) : Google n'accorde
 * certaines autorisations qu'au moment où une fonction les utilise. Celle-ci
 * touche l'appel à Claude et Google Docs, sans rien modifier, pour que la
 * fenêtre d'autorisation les propose toutes en une seule fois.
 */
function autoriserServices() {
  UrlFetchApp.fetch(URL_LOTS_CLAUDE + '?limit=1', { muteHttpExceptions: true });
  try { DocumentApp.openById('verification-des-autorisations'); } catch (e) { /* identifiant fictif : seule l'autorisation compte */ }
  DriveApp.getRootFolder();
  console.log('Autorisations accordées : appel à Claude, Google Docs et Drive.');
}

/** Interroge la liste des lots : un appel sans coût qui valide la clé. */
function testerCleClaude_(cle) {
  try {
    var rep = UrlFetchApp.fetch(URL_LOTS_CLAUDE + '?limit=1', {
      method: 'get', headers: entetesClaude_(cle), muteHttpExceptions: true
    });
    var code = rep.getResponseCode();
    if (code === 200) return { ok: true };
    return { ok: false, message: 'Réponse ' + code + ' : ' + messageErreurClaude_(rep.getContentText()) };
  } catch (e) {
    return { ok: false, message: String(e && e.message ? e.message : e) };
  }
}

function cleClaude_() {
  var cle = PropertiesService.getScriptProperties().getProperty(PROPRIETE_CLE_CLAUDE);
  if (!cle) {
    throw new Error("La clé de l'API Claude n'est pas encore définie. Dans la feuille de base, "
      + 'menu ElodiaTech → « Définir ma clé Claude ».');
  }
  return cle;
}

function entetesClaude_(cle) {
  return { 'x-api-key': cle, 'anthropic-version': VERSION_API_CLAUDE };
}

function messageErreurClaude_(texte) {
  try {
    var j = JSON.parse(texte);
    if (j && j.error && j.error.message) return j.error.message;
  } catch (e) { /* texte brut */ }
  return String(texte || '').slice(0, 300);
}

/* ------------------------------------------------- Onglet Redaction ---- */

function feuilleRedaction_() { return assurerOnglet_('Redaction'); }

/** Onglet créé à la première demande : aucune manipulation préalable de la feuille. */
/** Ajoute, à la fin de la ligne d'en-têtes, les colonnes définies depuis la création de l'onglet. */
function completerEntetes_(feuille, entetes, voulues) {
  var manquantes = voulues.filter(function (h) { return entetes.indexOf(h) < 0; });
  manquantes.forEach(function (h, i) {
    feuille.getRange(1, entetes.length + i + 1).setValue(h);
  });
  return entetes.concat(manquantes);
}

function assurerOnglet_(nom) {
  var classeur = SpreadsheetApp.getActive();
  var feuille = classeur.getSheetByName(nom);
  if (feuille) {
    if (ONGLETS[nom] && feuille.getLastColumn() < ONGLETS[nom].length) {
      completerEntetes_(feuille, feuille.getRange(1, 1, 1, feuille.getLastColumn()).getValues()[0].map(String), ONGLETS[nom]);
    }
    return feuille;
  }
  feuille = classeur.insertSheet(nom);
  feuille.getRange(1, 1, 1, ONGLETS[nom].length).setValues([ONGLETS[nom]])
    .setFontWeight('bold').setFontColor('#ffffff').setBackground('#1e95cb');
  feuille.setFrozenRows(1);
  return feuille;
}

function ligneRedaction_(projetId, chapitre) {
  return lireOnglet('Redaction').filter(function (r) {
    return String(r.projet_id) === projetId && String(r.chapitre) === chapitre;
  })[0] || null;
}

function ecrireRedaction_(projetId, chapitre, champs) {
  feuilleRedaction_();
  var conf = { onglet: 'Redaction', cles: ['projet_id', 'chapitre'], champs: {} };
  REDACTION_COLONNES.slice(2).forEach(function (c) { conf.champs[c] = c; });
  champs.maj_le = new Date().toISOString();
  ecrireLigne(conf, [projetId, chapitre], champs);
}

/** Lignes de rédaction, pour la vue de l'expert. */
function donneesRedaction_(projets) {
  var parProjet = {};
  projets.forEach(function (p) { parProjet[p.id] = {}; });
  lireOnglet('Redaction').forEach(function (r) {
    var groupe = parProjet[r.projet_id];
    if (!groupe || (!chapitreRedaction_(String(r.chapitre)) && String(r.chapitre) !== CHAPITRE_FINAL)) return;
    groupe[r.chapitre] = {
      statut: String(r.statut || ''),
      docId: String(r.doc_id || ''),
      docUrl: String(r.doc_url || ''),
      version: Number(r.version) || 0,
      majLe: String(r.maj_le || ''),
      message: String(r.message || ''),
      consignes: String(r.consignes || ''),
      aCompleter: String(r.a_completer || ''),
      enCours: String(r.statut) === 'en_cours'
    };
  });
  return parProjet;
}

function chapitreRedaction_(id) {
  for (var i = 0; i < CHAPITRES_REDACTION.length; i++) {
    if (CHAPITRES_REDACTION[i].id === id) return CHAPITRES_REDACTION[i];
  }
  return null;
}

/* ------------------------------------------------- Envoi de la demande -- */

/**
 * Action « redigerChapitre » : assemble le dossier et soumet la rédaction.
 * @returns {{statut:string, lotId:string, sources:Array, ignores:Array}}
 */
function redigerChapitre(requete) {
  var projetId = String(requete.projetId || '');
  var chapitre = chapitreRedaction_(String(requete.chapitre || ''));
  if (!projetId) throw new Error('Projet non précisé.');
  if (!chapitre) throw new Error('Chapitre inconnu.');

  var projet = construireDonnees(projetId);
  if (!projet.projets.length) throw new Error('Projet introuvable.');

  var cle = cleClaude_();
  var consignes = String(requete.consignes || '').slice(0, 8000);

  var existant = ligneRedaction_(projetId, chapitre.id);
  if (existant && String(existant.statut) === 'en_cours') {
    throw new Error('Une rédaction de ce chapitre est déjà en cours.');
  }

  var dossier = sousDossierCategorie(dossierDuProjet(projetId), 'Projet');
  var dejaRediges = lireOnglet('Redaction')
    .filter(function (r) { return String(r.projet_id) === projetId && r.doc_id; })
    .map(function (r) { return String(r.doc_id); });
  try { assurerDossiersSources_(dossier); } catch (e) { /* dossier en lecture seule : on lit ce qui existe */ }
  var sources = sourcesDuDossier_(dossier, dejaRediges, nomDossierSources_(chapitre), !!chapitre.pieces);

  var modele = modeleDuChapitre_(chapitre);
  var contenu = contenuDemande_(projetId, projet, chapitre, consignes, sources);
  var visuels = [];
  try { visuels = visuelsDuChapitre_(dossier, chapitre); } catch (e) { visuels = []; }
  if (visuels.length) {
    var consigne = contenu.pop();
    contenu.push(texteBloc_('<visuels_fournis>\nVisuels déposés par l\'expert pour ce chapitre. Insère CHACUN à l\'endroit pertinent avec '
      + '<figure data-visuel="NOM EXACT"></figure>, précédé d\'une phrase qui l\'introduit et suivi de son analyse. '
      + 'Ne crée pas de schéma qui ferait double emploi avec un visuel fourni.\n'
      + visuels.map(function (v) { return '- ' + v.nom; }).join('\n') + '\n</visuels_fournis>'));
    visuels.forEach(function (v) {
      contenu.push(texteBloc_('Visuel « ' + v.nom + ' » :'));
      contenu.push({ type: 'image', source: { type: 'base64', media_type: v.type, data: v.base64 } });
    });
    contenu.push(consigne);
  }
  var lot = envoyerLotClaude_(cle, projetId + '-' + chapitre.id, consigneSysteme_(), contenu, modele);

  var noms = sources.lus.map(function (s) { return s.nom; })
    .concat(visuels.map(function (v) { return v.nom + ' (visuel)'; }));
  ecrireRedaction_(projetId, chapitre.id, {
    statut: 'en_cours', lot_id: lot.id, consignes: consignes,
    message: 'Rédaction demandée (' + (modele.indexOf('opus') >= 0 ? 'Opus' : 'Sonnet') + '). Sources jointes : ' + (noms.length ? noms.join(', ') : 'aucune')
      + (sources.ignores.length ? '. Non lues : ' + sources.ignores.join(', ') : '') + '.'
  });

  return { statut: 'en_cours', lotId: lot.id, sources: noms, ignores: sources.ignores, modele: modele };
}

/** Règles de rédaction, communes à tous les chapitres. */
function consigneSysteme_() {
  return [
    "Tu es consultant expert en centres de santé, maisons de santé pluriprofessionnelles (MSP), CPTS, exercice coordonné, santé publique, diagnostic territorial et ingénierie de projet de santé, au sein du cabinet ElodiaTech.",
    "Tu rédiges un chapitre du projet de santé d'une structure d'exercice coordonné. Le document est destiné à l'ARS, à l'Assurance Maladie, aux collectivités, aux fédérations et aux professionnels de la structure. Il doit pouvoir être déposé sans réécriture majeure.",
    "",
    "RÈGLES ABSOLUES SUR LES DONNÉES",
    "- N'invente jamais une donnée statistique, un effectif, un nom, une date, un montant ou un engagement. Tout chiffre vient des pièces fournies (sources jointes, informations du client, fiche du projet) et porte sa source et son année entre parenthèses, par exemple (INSEE, RP 2021).",
    "- Si une donnée nécessaire manque, écris à sa place : [donnée à compléter : <indicateur précis> — source à mobiliser : <INSEE, CartoSanté, ODISSÉ, Observatoire des territoires, POSS, IEDOM, DREES, ARS, Assurance Maladie, Santé publique France>].",
    "- Une information du client qui demande vérification, ou une référence réglementaire dont tu n'es pas certain, est suivie de [à confirmer].",
    "- Les références réglementaires citées doivent exister : Code de la santé publique (articles L.1411-11-1, L.6323-1 et suivants pour les centres de santé, L.6323-3 pour les MSP), accord conventionnel interprofessionnel du 20 avril 2017 (ACI), accord national des centres de santé, référentiels HAS, FNCS et AVECsanté. En cas de doute sur un numéro d'article, cite le texte sans le numéro.",
    "- Le chapitre modèle éventuellement fourni sert pour la structure, le niveau de détail et le ton. Ne reprends jamais ses chiffres, ses noms ni ses constats : ils concernent un autre territoire.",
    "",
    "STYLE",
    "- Style institutionnel, professionnel, technique, compatible ARS. Aucun langage commercial, aucune formule vague, aucune généralité non démontrée : chaque affirmation s'appuie sur une donnée, une analyse ou une référence réglementaire.",
    "- Du texte rédigé, personnalisé au territoire et à l'équipe, et pas seulement des tableaux : chaque tableau ou graphique est précédé d'une phrase qui l'introduit et suivi d'une analyse. Au plus un tableau par sous-partie. Le document ne doit jamais ressembler à un inventaire généré.",
    "- Ne recopie pas le contenu des autres chapitres : résume-le en une phrase et renvoie au chapitre concerné (« voir chapitre 1, section 1.4 »).",
    "- Respecte la longueur et la structure imposées par le GABARIT DU CHAPITRE.",
    "- MISE EN PAGE INFOGRAPHIÉE, comme le chapitre modèle : en moyenne un élément visuel par page (graphique, tableau, encadré de lecture, chiffres clés, schéma), jamais deux pages de texte continu. Les sous-parties sont numérotées (1.1, 1.1.1…). Le chiffre important d'un paragraphe est en <strong>.",
    "- Écris en français, avec les noms réels de la structure, de la commune et des professionnels tels qu'ils figurent dans les pièces.",
    "",
    "FORMAT DE SORTIE — respecte-le exactement",
    "1. Le chapitre en HTML simple, entre <chapitre> et </chapitre>. Balises permises : h1 (titre du chapitre, une seule fois), h2, h3, h4, p, ul, ol, li, strong, em, table, thead, tbody, tr, th, td, blockquote, br. Aucun attribut de style, aucune classe.",
    "   - Encadré de synthèse : <blockquote> contenant un <p><strong>Observations</strong> …</p>, etc.",
    "   - Encadré de lecture : <aside data-encadre=\"TYPE\" data-titre=\"Titre court\"><p>…</p></aside>, TYPE parmi : consequence (« Conséquence directe pour le projet de santé », après un constat marquant), lecture (une précaution de lecture d'un indicateur), risque (un risque ou point de vigilance), enjeu (un levier ou une opportunité), methode (méthodologie et sources). 2 à 3 phrases, chiffrées.",
    "   - Chiffres clés : <figure data-chiffres>{\"titre\":\"…\",\"elements\":[{\"valeur\":\"28,3 %\",\"libelle\":\"de 65 ans et plus\",\"source\":\"INSEE, RP2023\"}]}</figure> (2 à 4 éléments), en ouverture d'une sous-partie riche en données.",
    "   - Graphique : <figure data-graphique='{JSON}'></figure> où JSON vaut {\"type\":\"barres|lignes|secteurs|anneau|pyramide\",\"titre\":\"Sujet — Territoire, année\",\"message\":\"le constat en une ligne, chiffré (ex. : 40,8 % des ménages sont des personnes seules)\",\"source\":\"…\",\"categories\":[\"…\"],\"series\":[{\"nom\":\"…\",\"valeurs\":[nombres]}]}. Pour une pyramide des âges : categories = tranches d'âge, deux séries « Hommes » et « Femmes ». Pour des secteurs : une seule série. N'emploie un graphique que si toutes ses valeurs figurent dans les pièces ; sinon écris <p>[Figure à insérer : <type> — <ce qu'elle montre> — source : <…>]</p>.",
    "   - Logigramme, parcours ou schéma d'organisation : <figure data-schema>{JSON}</figure> (le JSON entre les balises, pas dans un attribut) où JSON vaut {\"titre\":\"…\",\"etapes\":[{\"titre\":\"…\",\"detail\":\"…\",\"acteur\":\"…\"}]} (3 à 8 étapes, dans l'ordre). Il est rendu en schéma graphique. Construis-le toi-même à partir des informations du dossier : n'écris jamais [Schéma à insérer].",
    "   - Protocole pluriprofessionnel : quand le plan en demande et qu'aucun n'est fourni, rédige-le toi-même (objet, patients concernés, professionnels et rôle de chacun, déroulé, outils, indicateur de suivi), à partir des axes et de l'équipe du dossier, et signale-le [protocole à valider par l'équipe].",
    "2. Entre <fil> et </fil>, un objet JSON {\"faits\":[\"…\"]} : 10 à 25 faits établis dans ce chapitre que les chapitres suivants devront reprendre à l'identique (axes retenus, chiffres clés avec leur source, partenaires, horaires, organisation décidée).",
    "3. Entre <a_completer> et </a_completer>, la liste en texte simple, une ligne par élément, des données et validations qui restent à obtenir.",
    "4. Pour le préambule seulement : entre <accroche> et </accroche>, une phrase d'accroche de moins de 12 mots pour la page de garde (exemple de ton : « La santé de proximité au cœur du territoire »).",
    "Rien d'autre en dehors de ces blocs."
  ].join('\n');
}

/** Grille d'analyse imposée selon la nature du chapitre. */
function methodeChapitre_(methode) {
  if (methode === 'diagnostic') {
    return "Pour chaque indicateur : donnée du territoire, comparaison au département, à la région et à la France, analyse des écarts, enjeux, risques. "
      + "Chaque sous-partie se termine par un encadré <blockquote> en trois paragraphes : Observations, Analyse, Conséquences pour le projet de santé. "
      + "Illustre par des graphiques (histogrammes, courbes d'évolution, secteurs, pyramide des âges) quand les données le permettent ; chaque graphique est suivi de son analyse.";
  }
  if (methode === 'organisation') {
    return "Mets chaque organisation décrite en corrélation logique avec les axes du projet de santé (cite l'axe concerné). "
      + "Chaque sous-partie se termine par un encadré <blockquote> en quatre paragraphes : Observations, Analyse, Conséquences pour le projet de santé et l'organisation, Impact pour les populations cibles du territoire. "
      + "Ajoute des tableaux d'organisation (qui fait quoi, quand, avec quel outil) et des logigrammes décrits.";
  }
  return "Rédige un texte structuré et argumenté, relié aux axes du projet de santé et aux constats du diagnostic. Ajoute des tableaux lorsque l'information s'y prête.";
}

/** Contenu du message : pièces du dossier, puis la demande elle-même. */
function contenuDemande_(projetId, donnees, chapitre, consignes, sources) {
  var p = donnees.projets[0];
  var blocs = blocsDossier_(projetId, donnees, chapitre.id);

  if (chapitre.modele && !modeleDuMemeProjet_(chapitre.modele, p.nom)) {
    var modele = '';
    try { modele = exporterTexteGoogle_(chapitre.modele, 'text/plain').slice(0, MODELE_MAX_CARACTERES); }
    catch (e) { modele = ''; }
    if (modele) {
      blocs.push(texteBloc_('<chapitre_modele>\nExemple d\'un projet livré pour un AUTRE territoire. '
        + 'Structure et ton uniquement ; aucun chiffre ni constat à reprendre.\n\n' + modele + '\n</chapitre_modele>'));
    }
  }

  var pieces = sources.lus.filter(function (s) { return s.piece; });
  if (pieces.length) {
    blocs.push(texteBloc_('<pieces_du_projet>\nPièces opérationnelles déposées par l\'expert (devis, factures, prévisionnel financier, plan des locaux, '
      + 'vidéoprotection, extincteurs et sécurité incendie, accessibilité, bail…). Exploite-les dans ton raisonnement : '
      + 'moyens matériels et financiers (montants, équipements, financeurs, échéancier du prévisionnel), projet immobilier (surfaces, pièces, '
      + 'circulation, accessibilité PMR, conformité ERP), gestion des crises et sécurité des personnes et des biens (vidéoprotection, '
      + 'extincteurs et moyens de secours, plans d\'évacuation). Cite chaque pièce comme source, par exemple (devis X, date). '
      + 'N\'en tire que ce qu\'elle contient ; pas de montant ni d\'équipement supposé.\n'
      + pieces.map(function (s) { return '- ' + s.nom; }).join('\n') + '\n</pieces_du_projet>'));
  }
  sources.lus.forEach(function (s) {
    blocs.push(texteBloc_('<' + (s.piece ? 'piece_du_projet' : 'source') + ' nom="' + s.nom.replace(/"/g, "'") + '">'));
    blocs.push(s.bloc);
  });
  if (!sources.lus.length) {
    blocs.push(texteBloc_('<sources>Aucun fichier source dans le dossier « 01 — Projet de santé ». '
      + 'Toute donnée statistique doit donc être signalée à compléter.</sources>'));
  }

  blocs.push(texteBloc_([
    'Rédige maintenant le chapitre suivant du projet de santé de « ' + p.nom + ' ».',
    '', 'CHAPITRE : ' + chapitre.titre, '', 'SOUS-PARTIES ATTENDUES :', chapitre.plan,
    '', 'MÉTHODE : ' + methodeChapitre_(chapitre.methode),
    '', 'GABARIT DU CHAPITRE : ' + (GABARITS_CHAPITRES[chapitre.id] || ''),
    '', 'PLAN GÉNÉRAL DU DOCUMENT (pour situer le chapitre) :', PLAN_GENERAL_PDS,
    '', 'Reste cohérent avec le fil conducteur des chapitres déjà rédigés.',
    consignes ? '\nCONSIGNES PARTICULIÈRES DE L\'EXPERT :\n' + consignes : ''
  ].join('\n')));

  return blocs;
}

function texteBloc_(t) { return { type: 'text', text: t }; }

function normaliser_(t) {
  return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Le chapitre modèle appartient-il au projet rédigé ? Il ne doit alors pas lui servir de modèle. */
function modeleDuMemeProjet_(modeleId, nomProjet) {
  var generiques = ['msp', 'maison', 'centre', 'sante', 'sisa', 'pole', 'cds', 'des', 'les', 'association'];
  var mots = normaliser_(nomProjet).split(' ').filter(function (m) { return m.length > 2 && generiques.indexOf(m) === -1; });
  if (!mots.length) return false;
  try {
    var titre = ' ' + normaliser_(DriveApp.getFileById(modeleId).getName()) + ' ';
    return mots.every(function (m) { return titre.indexOf(' ' + m + ' ') !== -1; });
  } catch (e) { return false; }
}

/** Soumet une demande unique en lot ; renvoie le lot créé ({id, …}). */
function envoyerLotClaude_(cle, identifiant, systeme, contenu, modele) {
  var corps = {
    requests: [{
      custom_id: String(identifiant).replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 64),
      params: {
        model: modele || modeleDuChapitre_(null),
        max_tokens: JETONS_SORTIE_MAX,
        output_config: { effort: 'high' },
        system: systeme,
        messages: [{ role: 'user', content: contenu }]
      }
    }]
  };
  var rep = UrlFetchApp.fetch(URL_LOTS_CLAUDE, {
    method: 'post', contentType: 'application/json', headers: entetesClaude_(cle),
    payload: JSON.stringify(corps), muteHttpExceptions: true
  });
  if (rep.getResponseCode() !== 200) {
    throw new Error('Claude a refusé la demande (' + rep.getResponseCode() + ') : '
      + messageErreurClaude_(rep.getContentText()));
  }
  return JSON.parse(rep.getContentText());
}

/**
 * État d'un lot : { etat: 'en_cours' } tant qu'il tourne, puis
 * { etat: 'erreur', motif } ou { etat: 'ok', texte, tronque }.
 */
function resultatLotClaude_(cle, lotId) {
  var rep = UrlFetchApp.fetch(URL_LOTS_CLAUDE + '/' + encodeURIComponent(String(lotId)), {
    headers: entetesClaude_(cle), muteHttpExceptions: true
  });
  if (rep.getResponseCode() !== 200) {
    throw new Error('Suivi impossible (' + rep.getResponseCode() + ') : ' + messageErreurClaude_(rep.getContentText()));
  }
  var lot = JSON.parse(rep.getContentText());
  if (lot.processing_status !== 'ended') return { etat: 'en_cours' };

  var resultats = UrlFetchApp.fetch(lot.results_url, { headers: entetesClaude_(cle), muteHttpExceptions: true });
  var resultat = null;
  String(resultats.getContentText('UTF-8')).split('\n').forEach(function (l) {
    if (!l.trim()) return;
    try { resultat = JSON.parse(l).result; } catch (e) { /* ligne illisible */ }
  });
  if (!resultat || resultat.type !== 'succeeded') {
    return { etat: 'erreur', motif: !resultat ? 'aucun résultat renvoyé'
      : resultat.type === 'errored' ? ('erreur : ' + ((resultat.error && resultat.error.error && resultat.error.error.message)
          || (resultat.error && resultat.error.message) || 'inconnue'))
      : resultat.type === 'expired' ? 'délai dépassé' : 'demande annulée' };
  }
  return {
    etat: 'ok',
    texte: (resultat.message.content || []).filter(function (b) { return b.type === 'text'; })
      .map(function (b) { return b.text; }).join('\n'),
    tronque: resultat.message.stop_reason === 'max_tokens'
  };
}

/** Fiche, informations du client, partenaires, financements, fil conducteur. */
function blocsDossier_(projetId, donnees, chapitreExclu) {
  var blocs = [];
  var p = donnees.projets[0];
  var fiche = {
    nom: p.nom, type: p.type, commune: p.ville, departement: p.departement, adresse: p.adresse,
    modele_juridique: p.modeleJuridique, nombre_professionnels: p.equipe, surface_m2: p.surface,
    date_de_debut_accompagnement: p.dateDebut, referent_client: p.client && p.client.nom,
    fonction_referent: p.client && p.client.fonction
  };
  blocs.push(texteBloc_('<fiche_projet>\n' + JSON.stringify(fiche, null, 1) + '\n</fiche_projet>'));

  var q = (donnees.questionnaire || {})[projetId] || {};
  var reponses = {};
  Object.keys(q).forEach(function (rub) { reponses[rub] = q[rub].donnees; });
  blocs.push(texteBloc_('<informations_client>\n'
    + (Object.keys(reponses).length ? JSON.stringify(reponses, null, 1) : 'Aucune information renseignée par le client.')
    + '\n</informations_client>'));

  var partenaires = (donnees.partenaires || {})[projetId] || [];
  var financements = (donnees.financements || {})[projetId] || [];
  blocs.push(texteBloc_('<partenaires>\n' + JSON.stringify(partenaires) + '\n</partenaires>\n'
    + '<financements>\n' + JSON.stringify(financements) + '\n</financements>'));

  var fil = lireOnglet('Redaction')
    .filter(function (r) { return String(r.projet_id) === projetId && r.chapitre !== chapitreExclu && r.fil; })
    .map(function (r) { return '[' + r.chapitre + '] ' + r.fil; });

  // Chapitres importés (rédigés hors de l'application) : pas de fil, on joint leur texte.
  lireOnglet('Redaction')
    .filter(function (r) { return String(r.projet_id) === projetId && r.chapitre !== chapitreExclu
      && String(r.lot_id) === LOT_IMPORT && r.doc_id && chapitreRedaction_(String(r.chapitre)); })
    .forEach(function (r) {
      var texte = '';
      try { texte = exporterTexteGoogle_(String(r.doc_id), 'text/plain').slice(0, CHAPITRES_MAX_CARACTERES); } catch (e) { texte = ''; }
      if (texte) blocs.push(texteBloc_('<chapitre_deja_redige id="' + r.chapitre + '">\nChapitre déjà rédigé et relu pour CE projet : '
        + 'reprends à l\'identique ses chiffres, axes, partenaires et organisation.\n\n' + texte + '\n</chapitre_deja_redige>'));
    });
  blocs.push(texteBloc_('<fil_conducteur>\n'
    + (fil.length ? fil.join('\n') : 'Aucun chapitre rédigé auparavant.') + '\n</fil_conducteur>'));
  return blocs;
}

/**
 * Fichiers du dossier « 01 — Projet de santé » et de ses sous-dossiers
 * directs, convertis en blocs lisibles par Claude.
 * @param {Array<string>} exclus chapitres déjà rédigés, qui passent par le fil conducteur.
 */
function sourcesDuDossier_(dossier, exclus, dossierDuChapitre, avecPieces) {
  var fichiers = [];
  var collecter = function (d, piece) {
    var it = d.getFiles();
    while (it.hasNext()) fichiers.push({ f: it.next(), piece: !!piece });
  };
  collecter(dossier);
  // Les sous-dossiers « Sources — … » des autres chapitres sont écartés ; le
  // commun et celui du chapitre passent en premier (bornes de nombre et de poids),
  // puis les pièces du projet pour les chapitres qui les exploitent.
  var retenus = [], pieces = [], autres = [];
  var sous = dossier.getFolders();
  while (sous.hasNext()) {
    var d = sous.next(), nom = d.getName();
    if (nom === DOSSIER_SOURCES_COMMUN_PDS || nom === dossierDuChapitre) retenus.push(d);
    else if (nom === DOSSIER_PIECES_PROJET) { if (avecPieces) pieces.push(d); }
    else if (nom.indexOf(PREFIXE_SOURCES) !== 0 && nom.indexOf(PREFIXE_VISUELS) !== 0) autres.push(d);
  }
  retenus.forEach(function (d) { collecter(d); });
  pieces.forEach(function (d) { collecter(d, true); });
  autres.forEach(function (d) { collecter(d); });

  var lus = [], ignores = [], total = 0;
  fichiers.forEach(function (x) {
    var f = x.f;
    var nom = f.getName();
    if (exclus.indexOf(f.getId()) !== -1) return;
    if (lus.length >= SOURCES_MAX_FICHIERS) { ignores.push(nom + ' (nombre maximal atteint)'); return; }

    var type = String(f.getMimeType() || '');
    try {
      var bloc = null, poids = 0;
      if (type === 'application/vnd.google-apps.document') {
        var t = exporterTexteGoogle_(f.getId(), 'text/plain').slice(0, SOURCES_MAX_CARACTERES_TEXTE);
        bloc = texteBloc_(t); poids = t.length;
      } else if (type === 'application/vnd.google-apps.spreadsheet') {
        var csv = exporterTexteGoogle_(f.getId(), 'text/csv').slice(0, SOURCES_MAX_CARACTERES_TEXTE);
        bloc = texteBloc_('Premier onglet, au format CSV :\n' + csv); poids = csv.length;
      } else if (type === 'application/pdf' || /^image\/(png|jpeg|gif|webp)$/.test(type)
                 || /^text\//.test(type) || type === 'application/json') {
        var octets = f.getBlob().getBytes();
        poids = octets.length;
        if (poids > SOURCES_MAX_OCTETS_FICHIER) { ignores.push(nom + ' (' + formaterOctets(poids) + ', trop volumineux : limite de ' + formaterOctets(SOURCES_MAX_OCTETS_FICHIER) + ' ; compressez le PDF ou convertissez-le en Google Docs)'); return; }
        if (type === 'application/pdf') {
          bloc = { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: Utilities.base64Encode(octets) } };
        } else if (type.indexOf('image/') === 0) {
          bloc = { type: 'image', source: { type: 'base64', media_type: type, data: Utilities.base64Encode(octets) } };
        } else {
          bloc = texteBloc_(f.getBlob().getDataAsString('UTF-8').slice(0, SOURCES_MAX_CARACTERES_TEXTE));
        }
      } else {
        ignores.push(nom + ' (format non lu : convertissez-le en Google Docs, Google Sheets ou PDF)');
        return;
      }
      if (total + poids > SOURCES_MAX_OCTETS_TOTAL) { ignores.push(nom + ' (volume total atteint)'); return; }
      total += poids;
      lus.push({ nom: nom, bloc: bloc, piece: x.piece });
    } catch (e) {
      ignores.push(nom + ' (lecture impossible : fichier protégé, trop lourd ou corrompu ; déposez une version allégée ou un Google Docs)');
    }
  });
  return { lus: lus, ignores: ignores };
}

/** Texte d'un fichier Google, par l'export de l'API Drive. */
function exporterTexteGoogle_(fileId, mimeType) {
  var rep = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(fileId)
    + '/export?mimeType=' + encodeURIComponent(mimeType), {
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true
  });
  if (rep.getResponseCode() !== 200) throw new Error('export impossible (' + rep.getResponseCode() + ')');
  return rep.getContentText('UTF-8');
}

/* ------------------------------------------------- Suivi et réception -- */

/**
 * Action « suivreRedaction » : interroge le lot ; s'il est terminé, crée le
 * Google Docs du chapitre et enregistre le fil conducteur.
 */
function suivreRedaction(requete) {
  var projetId = String(requete.projetId || '');
  var chapitre = chapitreRedaction_(String(requete.chapitre || ''));
  if (!projetId || !chapitre) throw new Error('Projet ou chapitre non précisé.');

  // Deux onglets ouverts interrogeraient le même lot : un seul doit créer le document.
  var verrou = LockService.getScriptLock();
  verrou.waitLock(60000);
  try {
    var ligne = ligneRedaction_(projetId, chapitre.id);
    if (!ligne) throw new Error('Aucune rédaction demandée pour ce chapitre.');
    if (String(ligne.statut) !== 'en_cours') return etatRedaction_(projetId, chapitre.id);

    var res = resultatLotClaude_(cleClaude_(), ligne.lot_id);
    if (res.etat === 'en_cours') return etatRedaction_(projetId, chapitre.id);
    if (res.etat === 'erreur') {
      ecrireRedaction_(projetId, chapitre.id, { statut: 'erreur', message: 'Rédaction non aboutie : ' + res.motif + '.' });
      return etatRedaction_(projetId, chapitre.id);
    }

    var texte = res.texte;
    var html = extraireBloc_(texte, 'chapitre');
    if (!html) {
      ecrireRedaction_(projetId, chapitre.id, { statut: 'erreur',
        message: 'Réponse inattendue : le chapitre est absent' + (res.tronque ? ' (longueur maximale atteinte)' : '') + '.' });
      return etatRedaction_(projetId, chapitre.id);
    }

    var projet = lireOnglet('Projets').filter(function (r) { return r.id === projetId; })[0] || {};
    var version = (Number(ligne.version) || 0) + 1;
    var titreDoc = 'PDS — ' + (projet.nom || projetId) + ' — ' + chapitre.titre + ' — v' + version;
    var dossier = sousDossierCategorie(dossierDuProjet(projetId), 'Projet');
    var visuelsDoc = {};
    try { visuelsDuChapitre_(dossier, chapitre).forEach(function (v) { visuelsDoc[v.nom] = v; }); } catch (e) { visuelsDoc = {}; }
    var doc = creerGoogleDoc_(titreDoc, mettreEnForme_(html, chapitre, projet, visuelsDoc), dossier.getId());
    try { enteteDocument_(doc.id, projet); } catch (e) { /* en-tête facultatif */ }

    var fil = extraireBloc_(texte, 'fil');
    try { fil = JSON.stringify((JSON.parse(fil).faits || []).slice(0, 40)); } catch (e) { fil = String(fil || '').slice(0, 8000); }
    var accroche = String(texte).indexOf('<accroche>') >= 0 ? extraireBloc_(texte, 'accroche').replace(/<[^>]+>/g, '').trim().slice(0, 140) : '';
    if (accroche) fil = 'ACCROCHE: ' + accroche + '\n' + fil;

    ecrireRedaction_(projetId, chapitre.id, {
      statut: 'pret', doc_id: doc.id, doc_url: doc.url, version: version,
      fil: String(fil).slice(0, 20000),
      a_completer: extraireBloc_(texte, 'a_completer').trim().slice(0, 20000),
      message: 'Version ' + version + ' rédigée'
        + (res.tronque ? ' — attention : longueur maximale atteinte, fin du chapitre à vérifier' : '') + '.'
    });
    return etatRedaction_(projetId, chapitre.id);
  } finally {
    try { verrou.releaseLock(); } catch (ignore) { /* rien */ }
  }
}

function etatRedaction_(projetId, chapitreId) {
  var projets = [{ id: projetId }];
  return donneesRedaction_(projets)[projetId][chapitreId] || null;
}

function extraireBloc_(texte, balise) {
  var m = String(texte || '').match(new RegExp('<' + balise + '>([\\s\\S]*?)</' + balise + '>'));
  if (m) return m[1].trim();
  // Réponse tronquée : on garde ce qui suit la balise ouvrante.
  var debut = String(texte || '').indexOf('<' + balise + '>');
  return debut >= 0 ? String(texte).slice(debut + balise.length + 2).trim() : '';
}

/* ------------------------------------------------ Mise en forme du Doc -- */

var COULEURS_PDS = { titre: '#0b3c5d', accent: '#1e95cb', entete: '#e6f3fa', bordure: '#b9d7e8', encadre: '#f3f8fb' };

/** Encadrés de lecture : fond, filet et titre par défaut (charte des projets livrés). */
var ENCADRES_PDS = {
  consequence: { fond: '#fdecea', filet: '#c0392b', titre: 'Conséquence directe pour le projet de santé' },
  lecture:     { fond: '#eaf4fb', filet: '#1e7fc0', titre: 'Clé de lecture' },
  risque:      { fond: '#fff4e5', filet: '#e67e22', titre: 'Point de vigilance' },
  enjeu:       { fond: '#eaf7ef', filet: '#2e9d5b', titre: 'Levier pour le projet' },
  methode:     { fond: '#eef2f6', filet: '#0b3c5d', titre: 'Méthodologie et sources' }
};
var PALETTE_GRAPHIQUES = ['#1e95cb', '#0b3c5d', '#f2a541', '#5bb381', '#c75c5c', '#8a6fb3'];

/** HTML final : balises nettoyées, styles en ligne, graphiques rendus en images. */
function mettreEnForme_(html, chapitre, projet, visuels) {
  var propre = String(html)
    .replace(/<(script|style|iframe|object|embed|svg|form)[\s\S]*?<\/\1>/gi, '')
    .replace(/<(img|link|meta|input)\b[^>]*>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*')/gi, '');

  // Graphiques : rendus par le service Charts, insérés en image.
  propre = propre.replace(/<figure\s+data-graphique\s*=\s*'([^']*)'\s*>\s*<\/figure>/gi, function (tout, json) {
    return figureGraphique_(json);
  }).replace(/<figure\s+data-graphique\s*=\s*"([^"]*)"\s*>\s*<\/figure>/gi, function (tout, json) {
    return figureGraphique_(json.replace(/&quot;/g, '"'));
  });


  // Visuels déposés par l'expert, insérés à l'endroit choisi par la rédaction.
  propre = propre.replace(/<figure\s+data-visuel\s*=\s*"([^"]*)"\s*>\s*<\/figure>/gi, function (tout, nom) {
    var v = (visuels || {})[nom.replace(/&amp;/g, '&')];
    if (!v) return '<p>[Visuel introuvable : ' + echapperHtml_(nom) + ']</p>';
    return '<p style="text-align:center;"><img width="600" src="data:' + v.type + ';base64,' + v.base64 + '"></p>';
  });

  // Schémas et logigrammes : mis de côté ici, rendus après le nettoyage des
  // attributs (qui effacerait leurs couleurs).
  var schemas = [];
  propre = propre.replace(/<figure\s+data-schema\s*>([\s\S]*?)<\/figure>/gi, function (tout, json) {
    schemas.push(json.replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&').trim());
    return '<p>@@SCHEMA' + (schemas.length - 1) + '@@</p>';
  }).replace(/<figure\s+data-schema\s*=\s*'([^']*)'\s*>\s*<\/figure>/gi, function (tout, json) {
    schemas.push(json);
    return '<p>@@SCHEMA' + (schemas.length - 1) + '@@</p>';
  });

  // Encadrés de lecture et chiffres clés : mis de côté comme les schémas.
  var encadres = [], chiffres = [];
  propre = propre.replace(/<aside\b([^>]*)>([\s\S]*?)<\/aside>/gi, function (tout, attrs, contenu) {
    var type = (attrs.match(/data-encadre\s*=\s*["']?([a-z]+)/i) || [])[1] || 'lecture';
    var titre = (attrs.match(/data-titre\s*=\s*"([^"]*)"/i) || attrs.match(/data-titre\s*=\s*'([^']*)'/i) || [])[1] || '';
    encadres.push({ type: String(type).toLowerCase(), titre: titre, contenu: contenu.replace(/<(p|ul|ol|li|strong|em)\s[^>]*>/gi, '<$1>') });
    return '<p>@@ENCADRE' + (encadres.length - 1) + '@@</p>';
  });
  propre = propre.replace(/<figure\s+data-chiffres\s*>([\s\S]*?)<\/figure>/gi, function (tout, json) {
    chiffres.push(json.replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&').trim());
    return '<p>@@CHIFFRES' + (chiffres.length - 1) + '@@</p>';
  });

  // Attributs retirés (sauf fusion de cellules), puis styles imposés.
  propre = propre.replace(/<(h[1-4]|p|ul|ol|li|table|thead|tbody|tr|blockquote|strong|em)\s[^>]*>/gi, '<$1>');
  propre = propre.replace(/<(th|td)\s([^>]*)>/gi, function (tout, balise, attrs) {
    var garde = (attrs.match(/(colspan|rowspan)\s*=\s*"?\d+"?/gi) || []).join(' ');
    return '<' + balise + (garde ? ' ' + garde : '') + '>';
  });

  // Google Docs ignore le fond d'un bloc de citation à l'import : l'encadré
  // devient un tableau d'une cellule, dont le fond, lui, est conservé.
  propre = propre.replace(/<blockquote>/gi, '<table><tr><td data-encadre="1">')
                 .replace(/<\/blockquote>/gi, '</td></tr></table>');

  var police = "font-family:Arial,sans-serif;";
  var styles = {
    h1: police + 'font-size:20pt;color:' + COULEURS_PDS.titre + ';border-bottom:2pt solid ' + COULEURS_PDS.accent + ';padding-bottom:4pt;',
    h2: police + 'font-size:15pt;color:' + COULEURS_PDS.titre + ';margin-top:18pt;',
    h3: police + 'font-size:12.5pt;color:' + COULEURS_PDS.titre + ';margin-top:12pt;',
    h4: police + 'font-size:11pt;color:' + COULEURS_PDS.titre + ';',
    p: police + 'font-size:10.5pt;line-height:1.35;text-align:justify;',
    li: police + 'font-size:10.5pt;line-height:1.3;',
    table: 'border-collapse:collapse;width:100%;margin:6pt 0;',
    th: police + 'font-size:9.5pt;font-weight:bold;background-color:' + COULEURS_PDS.accent + ';color:#ffffff;border:1pt solid ' + COULEURS_PDS.accent + ';padding:5pt;text-align:left;',
    td: police + 'font-size:9.5pt;border:1pt solid ' + COULEURS_PDS.bordure + ';padding:4pt;vertical-align:top;',
    encadre: police + 'background-color:' + COULEURS_PDS.encadre + ';border:1pt solid ' + COULEURS_PDS.bordure
      + ';border-left:4pt solid ' + COULEURS_PDS.accent + ';padding:6pt 10pt;vertical-align:top;'
  };
  propre = propre.replace(/<td data-encadre="1">/g, '<td style="' + styles.encadre + '">');
  // Première colonne des tableaux de données : libellés en gras, couleur de la charte.
  propre = propre.replace(/<tr>(\s*)<td>/gi, '<tr>$1<td style="' + police + 'font-size:9.5pt;font-weight:bold;color:' + COULEURS_PDS.accent
    + ';border:1pt solid ' + COULEURS_PDS.bordure + ';padding:4pt;vertical-align:top;">');
  delete styles.encadre;
  Object.keys(styles).forEach(function (b) {
    propre = propre.replace(new RegExp('<' + b + '(\\s[^>]*)?>', 'gi'), function (tout, attrs) {
      if (/style=/.test(attrs || '')) return tout;
      return '<' + b + (attrs || '') + ' style="' + styles[b] + '">';
    });
  });

  // Titres de niveau 1 et 2 en bandeaux de couleur (charte ElodiaTech). Google Docs
  // ignore le fond d'un titre : le titre est posé dans une cellule colorée,
  // et reste un vrai titre (sommaire, plan du document).
  // Mini-sommaire du chapitre : ses sous-parties de niveau 2, sous le bandeau du titre.
  var sousParties = [];
  propre.replace(/<h2 style="[^"]*">([\s\S]*?)<\/h2>/gi, function (t, txt) { sousParties.push(txt.replace(/<[^>]+>/g, '').trim()); return t; });
  var miniSommaire = sousParties.length >= 3
    ? '<table style="border-collapse:collapse;width:100%;margin:0 0 12pt 0;"><tr><td style="' + police + 'background-color:' + COULEURS_PDS.entete
      + ';border:1pt solid ' + COULEURS_PDS.bordure + ';border-left:4pt solid ' + COULEURS_PDS.accent + ';padding:6pt 10pt;">'
      + '<p style="' + police + 'font-size:9.5pt;font-weight:bold;color:' + COULEURS_PDS.titre + ';margin:0 0 3pt 0;">DANS CE CHAPITRE</p>'
      + sousParties.slice(0, 12).map(function (x) { return '<p style="' + police + 'font-size:9.5pt;margin:0;">' + x + '</p>'; }).join('')
      + '</td></tr></table>'
    : '';
  propre = propre.replace(/<h1 style="[^"]*">([\s\S]*?)<\/h1>/gi, function (t, txt) {
    var etiquette = chapitre.numero ? 'CHAPITRE ' + chapitre.numero : '';
    return '<table style="border-collapse:collapse;width:100%;margin:0 0 10pt 0;"><tr><td style="background-color:' + COULEURS_PDS.titre
      + ';border:1pt solid ' + COULEURS_PDS.titre + ';padding:14pt 14pt;">'
      + (etiquette ? '<p style="' + police + 'font-size:11pt;font-weight:bold;color:#9fd3ec;margin:0;letter-spacing:2pt;">' + etiquette + '</p>' : '')
      + '<h1 style="' + police + 'font-size:20pt;color:#ffffff;margin:0;">' + txt + '</h1></td></tr></table>' + miniSommaire;
  }).replace(/<h2 style="[^"]*">([\s\S]*?)<\/h2>/gi, function (t, txt) {
    return '<p style="' + police + 'font-size:4pt;margin:0;">&nbsp;</p><table style="border-collapse:collapse;width:100%;margin:12pt 0 6pt 0;"><tr><td style="background-color:' + COULEURS_PDS.accent
      + ';border:1pt solid ' + COULEURS_PDS.accent + ';padding:5pt 10pt;"><h2 style="' + police + 'font-size:13pt;color:#ffffff;margin:0;">'
      + txt + '</h2></td></tr></table>';
  });

  propre = propre.replace(/<p[^>]*>@@SCHEMA(\d+)@@<\/p>/g, function (t, i) { return figureSchema_(schemas[Number(i)]); });
  propre = propre.replace(/<p[^>]*>@@ENCADRE(\d+)@@<\/p>/g, function (t, i) { return figureEncadre_(encadres[Number(i)]); });
  propre = propre.replace(/<p[^>]*>@@CHIFFRES(\d+)@@<\/p>/g, function (t, i) { return figureChiffres_(chiffres[Number(i)]); });

  var bandeau = '<p style="' + police + 'font-size:9pt;color:#5b6b7b;">' + (chapitre.bandeau || 'Projet de santé') + ' — '
    + echapperHtml_(projet.nom || '') + (projet.ville ? ' (' + echapperHtml_(projet.ville) + ')' : '')
    + ' · ElodiaTech — Ingénierie médicale · document de travail rédigé le '
    + Utilities.formatDate(new Date(), 'America/Martinique', 'dd/MM/yyyy') + '</p>';

  return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + echapperHtml_(chapitre.titre)
    + '</title></head><body>' + bandeau + propre + '</body></html>';
}

/** En-tête « PROJET DE SANTÉ · structure » sur chaque page, comme les projets livrés. */
function enteteDocument_(docId, projet) {
  var d = DocumentApp.openById(docId);
  var entete = d.getHeader() || d.addHeader();
  if (entete.getText().trim()) { d.saveAndClose(); return; }
  var par = entete.getParagraphs()[0] || entete.appendParagraph('');
  par.setText('PROJET DE SANTÉ  ·  ' + String(projet.nom || '').toUpperCase())
    .setAlignment(DocumentApp.HorizontalAlignment.RIGHT);
  par.editAsText().setFontFamily('Arial').setFontSize(8).setBold(true).setForegroundColor(COULEURS_PDS.accent);
  d.saveAndClose();
}

/** Schéma ou logigramme : étapes numérotées dans des encadrés reliés par des flèches. */
function figureSchema_(json) {
  var g;
  try { g = JSON.parse(json); } catch (e) { return '<p>[Schéma : description illisible]</p>'; }
  var etapes = (g.etapes || []).slice(0, 10);
  if (!etapes.length) return '';
  var police = 'font-family:Arial,sans-serif;';
  var lignes = [];
  etapes.forEach(function (e, i) {
    if (i) lignes.push('<tr><td colspan="2" style="border:none;text-align:center;padding:1pt;"><span style="' + police
      + 'font-size:14pt;color:' + COULEURS_PDS.accent + ';">▼</span></td></tr>');
    lignes.push('<tr><td style="width:12%;background-color:' + COULEURS_PDS.titre + ';border:1pt solid ' + COULEURS_PDS.titre
      + ';text-align:center;vertical-align:middle;padding:6pt;"><span style="' + police + 'font-size:15pt;font-weight:bold;color:#ffffff;">' + (i + 1)
      + '</span></td><td style="width:88%;background-color:' + COULEURS_PDS.entete + ';border:1pt solid ' + COULEURS_PDS.bordure + ';padding:6pt 10pt;">'
      + '<p style="' + police + 'font-size:10.5pt;font-weight:bold;color:' + COULEURS_PDS.titre + ';margin:0;">' + echapperHtml_(String(e.titre || '')) + '</p>'
      + (e.detail ? '<p style="' + police + 'font-size:9.5pt;margin:2pt 0 0 0;">' + echapperHtml_(String(e.detail)) + '</p>' : '')
      + (e.acteur ? '<p style="' + police + 'font-size:9pt;color:#5b6b7b;margin:2pt 0 0 0;"><em>' + echapperHtml_(String(e.acteur)) + '</em></p>' : '')
      + '</td></tr>');
  });
  return '<p style="' + police + 'font-size:10.5pt;font-weight:bold;color:' + COULEURS_PDS.titre + ';text-align:center;margin-top:8pt;">'
    + echapperHtml_(String(g.titre || 'Schéma')) + '</p>'
    + '<table style="border-collapse:collapse;width:100%;margin:4pt 0 10pt 0;">' + lignes.join('') + '</table>';
}

/** Encadré de lecture coloré (conséquence, clé de lecture, vigilance, levier, méthode). */
function figureEncadre_(e) {
  var t = ENCADRES_PDS[e && e.type] || ENCADRES_PDS.lecture;
  var police = 'font-family:Arial,sans-serif;';
  var corps = String(e.contenu || '').trim();
  if (!/^<(p|ul|ol)>/i.test(corps)) corps = '<p>' + corps + '</p>';
  corps = corps.replace(/<p>/gi, '<p style="' + police + 'font-size:10pt;line-height:1.35;text-align:justify;margin:2pt 0;">')
               .replace(/<li>/gi, '<li style="' + police + 'font-size:10pt;">');
  return '<table style="border-collapse:collapse;width:100%;margin:8pt 0 10pt 0;"><tr><td style="' + police + 'background-color:' + t.fond
    + ';border:none;border-left:4pt solid ' + t.filet + ';padding:7pt 11pt;">'
    + '<p style="' + police + 'font-size:10.5pt;font-weight:bold;color:' + t.filet + ';margin:0 0 3pt 0;">' + echapperHtml_(e.titre || t.titre) + '</p>'
    + corps + '</td></tr></table>';
}

/** Chiffres clés : 2 à 4 cartes, la valeur en grand, son libellé et sa source. */
function figureChiffres_(json) {
  var g;
  try { g = JSON.parse(json); } catch (e) { return ''; }
  var el = (g.elements || []).filter(function (x) { return x && x.valeur; }).slice(0, 4);
  if (!el.length) return '';
  var police = 'font-family:Arial,sans-serif;';
  var couleurs = [COULEURS_PDS.titre, COULEURS_PDS.accent, '#2e9d5b', '#e67e22'];
  var largeur = Math.floor(100 / el.length);
  return (g.titre ? '<p style="' + police + 'font-size:10.5pt;font-weight:bold;color:' + COULEURS_PDS.titre + ';margin:8pt 0 3pt 0;">' + echapperHtml_(String(g.titre)) + '</p>' : '')
    + '<table style="border-collapse:separate;width:100%;margin:2pt 0 10pt 0;"><tr>'
    + el.map(function (x, i) {
      return '<td style="' + police + 'width:' + largeur + '%;background-color:' + couleurs[i] + ';border:2pt solid #ffffff;padding:8pt;text-align:center;vertical-align:top;">'
        + '<p style="' + police + 'font-size:20pt;font-weight:bold;color:#ffffff;margin:0;text-align:center;">' + echapperHtml_(String(x.valeur)) + '</p>'
        + '<p style="' + police + 'font-size:9pt;color:#ffffff;margin:2pt 0 0 0;text-align:center;">' + echapperHtml_(String(x.libelle || '')) + '</p>'
        + (x.source ? '<p style="' + police + 'font-size:7.5pt;color:#dfeef7;margin:2pt 0 0 0;text-align:center;"><em>' + echapperHtml_(String(x.source)) + '</em></p>' : '')
        + '</td>';
    }).join('') + '</tr></table>';
}

/** Rend un graphique décrit en JSON ; à défaut, laisse un emplacement signalé. */
function figureGraphique_(json) {
  var g;
  try { g = JSON.parse(json); } catch (e) { return '<p>[Figure à insérer : description illisible]</p>'; }
  var titre = String(g.titre || 'Graphique');
  var police = 'font-family:Arial,sans-serif;';
  // Titre et message clé au-dessus, source en dessous, comme dans les projets livrés.
  var entete = '<p style="' + police + 'font-size:10.5pt;font-weight:bold;color:#1f2d3a;text-align:center;margin:10pt 0 0 0;">' + echapperHtml_(titre) + '</p>'
    + (g.message ? '<p style="' + police + 'font-size:10pt;font-weight:bold;color:' + COULEURS_PDS.accent + ';text-align:center;margin:0;">' + echapperHtml_(String(g.message)) + '</p>' : '');
  var legende = '<p style="' + police + 'font-size:8.5pt;color:#5b6b7b;text-align:center;margin:0 0 10pt 0;"><em>'
    + (g.source ? 'Source : ' + echapperHtml_(String(g.source)) : '') + '</em></p>';
  try {
    var categories = (g.categories || []).map(String);
    var series = (g.series || []).filter(function (s) { return s && (s.valeurs || []).length === categories.length; });
    if (!categories.length || !series.length) throw new Error('données incomplètes');
    var circulaire = g.type === 'secteurs' || g.type === 'anneau';
    if (circulaire) series = series.slice(0, 1);

    var table = Charts.newDataTable().addColumn(Charts.ColumnType.STRING, 'Catégorie');
    series.forEach(function (s) { table.addColumn(Charts.ColumnType.NUMBER, String(s.nom || '')); });
    categories.forEach(function (c, i) {
      table.addRow([c].concat(series.map(function (s) { return Number(s.valeurs[i]) || 0; })));
    });

    var constructeur = g.type === 'lignes' ? Charts.newLineChart()
      : circulaire ? Charts.newPieChart()
      : g.type === 'pyramide' ? Charts.newBarChart()
      : Charts.newColumnChart();
    constructeur.setDataTable(table.build())
      .setDimensions(900, g.type === 'pyramide' ? 560 : 460)
      .setColors(PALETTE_GRAPHIQUES.slice(0, Math.max(series.length, circulaire ? categories.length : 1)))
      .setLegendPosition(circulaire ? Charts.Position.RIGHT : Charts.Position.BOTTOM);
    if (g.type === 'anneau') constructeur.setOption('pieHole', 0.5);
    var png = constructeur.build().getAs('image/png').getBytes();
    return entete + '<p style="text-align:center;margin:0;"><img width="600" src="data:image/png;base64,'
      + Utilities.base64Encode(png) + '"></p>' + legende;
  } catch (e) {
    return entete + '<p>[Figure à insérer : ' + echapperHtml_(titre) + ']</p>' + legende;
  }
}

function echapperHtml_(t) {
  return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Crée un Google Docs à partir de HTML, par l'envoi multipartite de l'API Drive. */
function creerGoogleDoc_(nom, html, dossierId) {
  var frontiere = 'elodiatech' + Utilities.getUuid().replace(/-/g, '');
  var meta = JSON.stringify({ name: nom, mimeType: 'application/vnd.google-apps.document', parents: [dossierId] });
  var corps = '--' + frontiere + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + meta
    + '\r\n--' + frontiere + '\r\nContent-Type: text/html; charset=UTF-8\r\n\r\n' + html
    + '\r\n--' + frontiere + '--';
  var rep = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink', {
    method: 'post', contentType: 'multipart/related; boundary=' + frontiere,
    payload: Utilities.newBlob(corps, 'text/plain').getBytes(),
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true
  });
  if (rep.getResponseCode() !== 200) {
    throw new Error('Création du Google Docs impossible (' + rep.getResponseCode() + ').');
  }
  var f = JSON.parse(rep.getContentText());
  return { id: f.id, url: f.webViewLink || ('https://docs.google.com/document/d/' + f.id + '/edit') };
}

/* ==========================================================================
   DOCUMENTS DU DOSSIER ET SIGNATURE INTERNE

   Lettres d'engagement générées pour chaque professionnel ; modèles types
   ElodiaTech copiés dans le dossier du client ; signature électronique
   simple : chaque signataire reçoit un lien personnel, lit le document en
   PDF, tape son nom et approuve. L'heure, le nom saisi et l'empreinte
   SHA-256 du PDF signé sont consignés ; quand tous ont signé, un
   certificat de signature est créé à côté du document. Réservée aux
   documents qui n'exigent pas de signature qualifiée (lettres, chartes,
   projet de santé) : les statuts et actes juridiques passent par DocuSeal
   ou WM Goodflag.
   ========================================================================== */

/** Modèles types (Drive) que l'expert peut copier dans le dossier d'un client. */
var MODELES_TYPES = {
  mandat_accompagnement: { titre: "Mandat d'accompagnement", id: '1yVXC3KscXV3DT2IRMI_qdM7qB3xvpzz80A37Fh09ilo', categorie: 'Juridique' },
  mandat_administratif: { titre: 'Mandat administratif', id: '1Z7QjJ-tHBsRykJjw0Ah9dQFRvl-Nwt-b6D9USew-8YQ', categorie: 'Juridique' },
  accord_confidentialite: { titre: 'Accord de confidentialité', id: '19kU7-IMMhjc28NvmKtETTL8HVG0axT189DGcHAzJqyU', categorie: 'Juridique' },
  devis_F1: { titre: 'Devis — Formule F1', id: '1fpYIeMmmoi6Dw0UCOcaN9xhzCGLzAAGJjU_HX62Xcx4', categorie: 'Finances' },
  devis_F2: { titre: 'Devis — Formule F2', id: '1d6JzxzISJIbk5rLT841Hvu1m4Q02eEAbuaP1gFJQHO0', categorie: 'Finances' },
  devis_F3: { titre: 'Devis — Formule F3', id: '15Lz6P_OIKDnXKp33TrZEVuz5H-5u16bnjqQ_7iCLCPE', categorie: 'Finances' }
};

function projetLigne_(projetId) {
  var p = lireOnglet('Projets').filter(function (r) { return String(r.id) === projetId; })[0];
  if (!p) throw new Error('Projet introuvable.');
  return p;
}

/** Copie un modèle type dans le dossier du client et préremplit ce qui est connu. */
function copierModele(requete) {
  var projetId = String(requete.projetId || '');
  var m = MODELES_TYPES[String(requete.modele || '')];
  if (!m) throw new Error('Modèle inconnu.');
  var p = projetLigne_(projetId);
  var dossier = sousDossierCategorie(dossierDuProjet(projetId), m.categorie);
  var copie = DriveApp.getFileById(m.id).makeCopy(m.titre + ' — ' + (p.nom || projetId), dossier);
  var corps = DocumentApp.openById(copie.getId()).getBody();
  var remplacements = remplacementsClient_(p);
  remplacements.forEach(function (r) { if (r[1]) corps.replaceText(r[0], r[1]); });
  DocumentApp.openById(copie.getId()).saveAndClose();
  return { id: copie.getId(), url: copie.getUrl(), nom: copie.getName(), categorie: m.categorie };
}

/** Lettre d'engagement préremplie pour chaque professionnel du questionnaire. */
function genererLettresEngagement(requete) {
  var projetId = String(requete.projetId || '');
  var p = projetLigne_(projetId);
  var ligne = lireOnglet('Questionnaire').filter(function (r) { return String(r.projet_id) === projetId && r.rubrique === 'equipe'; })[0];
  var pros = [];
  try { pros = (JSON.parse(String(ligne && ligne.donnees || '{}')).pros || []); } catch (e) { pros = []; }
  pros = pros.filter(function (x) { return x.nom && !/^\[/.test(String(x.nom)); });
  if (!pros.length) throw new Error('Aucun professionnel nommé dans « Informations du projet ».');
  var dossier = sousDossierCategorie(dossierDuProjet(projetId), 'Équipe');
  return pros.map(function (x) {
    var nom = [x.prenom && !/^\[/.test(x.prenom) ? x.prenom : '', x.nom].filter(Boolean).join(' ');
    var doc = creerGoogleDoc_("Lettre d'engagement — " + nom + ' — ' + (p.nom || ''), htmlLettreEngagement_(p, x, nom), dossier.getId());
    return { nom: nom, email: String(x.email || ''), qualite: String(x.profession || ''), docId: doc.id, url: doc.url };
  });
}

function htmlLettreEngagement_(p, x, nom) {
  var police = 'font-family:Arial,sans-serif;';
  var e = echapperHtml_;
  var cel = function (l, v) {
    return '<tr><td style="' + police + 'font-size:9.5pt;width:35%;background-color:' + COULEURS_PDS.entete + ';border:1pt solid ' + COULEURS_PDS.bordure
      + ';padding:5pt;"><strong>' + l + '</strong></td><td style="' + police + 'font-size:9.5pt;width:65%;border:1pt solid ' + COULEURS_PDS.bordure + ';padding:5pt;">' + v + '</td></tr>';
  };
  var titre = function (t) {
    return '<table style="border-collapse:collapse;width:100%;margin:10pt 0 4pt 0;"><tr><td style="background-color:' + COULEURS_PDS.accent
      + ';padding:4pt 8pt;"><span style="' + police + 'font-size:11.5pt;font-weight:bold;color:#ffffff;">' + t + '</span></td></tr></table>';
  };
  var par = function (t) { return '<p style="' + police + 'font-size:10pt;line-height:1.35;text-align:justify;">' + t + '</p>'; };
  var type = p.type === 'CDS' ? 'Centre de santé' : 'Maison de santé pluriprofessionnelle';
  var article = p.type === 'CDS' ? "l'article L6323-1-10 du Code de la santé publique" : "l'article L6323-3 du Code de la santé publique";
  return '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>'
    + '<p style="' + police + 'font-size:20pt;font-weight:bold;color:' + COULEURS_PDS.titre + ';">LETTRE D\'ENGAGEMENT</p>'
    + '<p style="' + police + 'font-size:10pt;color:' + COULEURS_PDS.accent + ';">Engagement dans le projet de santé — ' + e(p.nom || '') + '</p>'
    + titre('Structure concernée') + '<table style="border-collapse:collapse;width:100%;">'
    + cel('Structure', e(p.nom || '')) + cel('Type', type) + cel('Commune', e(p.ville || '')) + cel('Porteur du projet', e(p.client_nom || '')) + '</table>'
    + titre('Le professionnel signataire') + '<table style="border-collapse:collapse;width:100%;">'
    + cel('Nom, prénom', e(nom)) + cel('Profession', e(x.profession || '')) + cel('N° RPPS / ADELI', e(String(x.rpps || '').trim() || '[à compléter]'))
    + cel('Site d\'exercice', e(x.site || '')) + cel('Statut dans la structure', e(x.statut || '')) + cel('Rôle dans le projet', e(x.role || ''))
    + cel('Courriel', e(x.email || '[à compléter]')) + '</table>'
    + titre('Engagement')
    + par('Je soussigné(e), ' + e(nom) + ', déclare avoir pris connaissance du projet de santé de la structure ' + e(p.nom || '')
      + ' et m\'engager à y participer, dans le respect de mon indépendance professionnelle et de la déontologie propre à ma profession, '
      + 'conformément à ' + article + '.')
    + par('Je m\'engage notamment à participer à l\'élaboration et à la mise en œuvre du projet de santé ; à contribuer à l\'exercice coordonné '
      + '(réunions de concertation pluriprofessionnelle, protocoles, partage d\'informations dans le respect du secret professionnel) ; '
      + 'à participer, selon ma profession, aux actions de prévention et de santé publique prévues ; à contribuer à l\'accès et à la continuité des soins ; '
      + 'à respecter les règles de fonctionnement de la structure ; et à informer la structure de toute modification de ma situation d\'exercice.')
    + titre('Portée de l\'engagement')
    + par('La présente lettre exprime une intention ferme de participer au projet. Elle ne vaut ni contrat d\'exercice, ni contrat de travail, '
      + 'ni cession de parts. Elle peut être jointe au dossier déposé auprès de l\'Agence régionale de santé.')
    + titre('Signature')
    + par('Fait à ……………………, le …/…/……') + par('Signature :<br><br><br>')
    + '<p style="' + police + 'font-size:8.5pt;color:#5b6b7b;text-align:center;">Document préparé par ElodiaTech pour le compte de la structure.</p>'
    + '</body></html>';
}

/* ------------------------------------------------- Signature interne -- */

function urlService_() {
  try { return ScriptApp.getService().getUrl(); } catch (e) { return ''; }
}

function donneesSignataires_(projets) {
  var base = urlService_();
  var parProjet = {};
  projets.forEach(function (p) { parProjet[p.id] = []; });
  lireOnglet('Signataires').forEach(function (r) {
    if (!parProjet[r.projet_id]) return;
    parProjet[r.projet_id].push({
      id: String(r.id), signatureId: String(r.signature_id || ''), docId: String(r.doc_id || ''), docTitre: String(r.doc_titre || ''),
      nom: String(r.nom || ''), email: String(r.email || ''), qualite: String(r.qualite || ''), statut: String(r.statut || ''),
      signeLe: String(r.signe_le || ''), lien: base + '?signer=' + r.jeton,
      envoyeLe: String(r.envoye_le || ''), relanceLe: String(r.relance_le || ''), nbRelances: Number(r.nb_relances) || 0,
      refusLe: String(r.refus_le || ''), motifRefus: String(r.motif_refus || ''), piece: String(r.piece || '')
    });
  });
  return parProjet;
}

/** Crée un lien de signature par signataire pour un Google Docs du dossier. */
function preparerSignature(requete) {
  var projetId = String(requete.projetId || '');
  projetLigne_(projetId);
  var docId = String(requete.docUrl || '').match(/[-\w]{25,}/);
  if (!docId) throw new Error('Lien du document non reconnu.');
  try { DriveApp.getFileById(docId[0]).getName(); } catch (e) { throw new Error('Document introuvable.'); }
  var signataires = (requete.signataires || []).filter(function (x) { return x && String(x.nom || '').trim(); });
  if (!signataires.length) throw new Error('Aucun signataire.');
  var feuille = assurerOnglet_('Signataires');
  var entetes = ONGLETS['Signataires'];
  var maintenant = new Date().toISOString();
  signataires.forEach(function (x) {
    var ligne = {
      projet_id: projetId, id: 'sg' + nouveauJeton().slice(0, 8), signature_id: String(requete.signatureId || ''),
      doc_id: docId[0], doc_titre: String(requete.titre || '').slice(0, 200), nom: String(x.nom).slice(0, 120),
      email: String(x.email || '').slice(0, 120), qualite: String(x.qualite || '').slice(0, 120),
      jeton: nouveauJeton(), statut: 'en_attente', signe_le: '', nom_saisi: '', empreinte: '', cree_le: maintenant,
      envoye_le: '', relance_le: '', nb_relances: 0, refus_le: '', motif_refus: '',
      piece: String(requete.piece || '').slice(0, 40), categorie: String(requete.categorie || '').slice(0, 40)
    };
    feuille.appendRow(entetes.map(function (h) { return ligne[h] === undefined ? '' : ligne[h]; }));
  });
  return donneesSignataires_([{ id: projetId }])[projetId];
}

function annulerSignature(requete) {
  var projetId = String(requete.projetId || '');
  var feuille = assurerOnglet_('Signataires');
  var v = feuille.getDataRange().getValues();
  var iP = v[0].indexOf('projet_id'), iId = v[0].indexOf('id'), iS = v[0].indexOf('statut');
  for (var l = v.length - 1; l >= 1; l--) {
    if (String(v[l][iP]) === projetId && String(v[l][iId]) === String(requete.id) && String(v[l][iS]) !== 'signe') feuille.deleteRow(l + 1);
  }
  return donneesSignataires_([{ id: projetId }])[projetId];
}

/**
 * Enregistre qu'un courriel a été envoyé au signataire : premier envoi, puis relances.
 * L'expert envoie lui-même le courriel ; l'application n'en conserve que la trace.
 */
function suiviSignature(requete) {
  var projetId = String(requete.projetId || '');
  var feuille = assurerOnglet_('Signataires');
  var v = feuille.getDataRange().getValues();
  var h = v[0].map(String);
  var col = function (n) { return h.indexOf(n) + 1; };
  var aujourdhui = new Date().toISOString().slice(0, 10);
  var fait = false;
  for (var l = 1; l < v.length; l++) {
    if (String(v[l][h.indexOf('projet_id')]) !== projetId || String(v[l][h.indexOf('id')]) !== String(requete.id)) continue;
    if (String(v[l][h.indexOf('statut')]) === 'signe') throw new Error('Ce signataire a déjà signé.');
    if (!String(v[l][h.indexOf('envoye_le')] || '')) {
      feuille.getRange(l + 1, col('envoye_le')).setValue(aujourdhui);
    } else {
      feuille.getRange(l + 1, col('relance_le')).setValue(aujourdhui);
      feuille.getRange(l + 1, col('nb_relances')).setValue((Number(v[l][h.indexOf('nb_relances')]) || 0) + 1);
    }
    fait = true;
  }
  if (!fait) throw new Error('Signataire introuvable.');
  return donneesSignataires_([{ id: projetId }])[projetId];
}

function ligneSignataire_(jeton) {
  if (!/^[a-z0-9]{12,}$/i.test(jeton)) return null;
  return lireOnglet('Signataires').filter(function (r) { return String(r.jeton) === jeton; })[0] || null;
}

/** Page publique de signature, atteinte par le lien personnel du signataire. */
function pageSignature_(jeton) {
  var r = ligneSignataire_(jeton);
  var e = echapperHtml_;
  var css = '<style>body{margin:0;background:#f4f7fa;font-family:Arial,sans-serif;color:#0b3c5d}.c{max-width:680px;margin:30px auto;background:#fff;'
    + 'border-radius:12px;padding:28px;box-shadow:0 2px 12px rgba(0,0,0,.08)}h1{font-size:20px;margin:0 0 6px}p{line-height:1.55;color:#33475b}'
    + '.b{display:inline-block;background:#1e95cb;color:#fff;border:0;border-radius:8px;padding:12px 22px;font-weight:700;text-decoration:none;cursor:pointer;font-size:15px}'
    + '.s{background:#0b3c5d}input[type=text]{width:100%;padding:10px;border:1px solid #c9dfeb;border-radius:8px;font-size:15px;box-sizing:border-box}'
    + 'label{display:block;margin:14px 0 6px;font-weight:700}.ok{background:#f2f8e3;border-left:4px solid #a5c836;padding:12px}.m{font-size:12px;color:#5b6b7b}</style>';
  var corps;
  if (!r) {
    corps = '<h1>Lien de signature invalide</h1><p>Ce lien n\'existe pas ou a été annulé. Contactez ElodiaTech.</p>';
  } else if (String(r.statut) === 'signe') {
    corps = '<h1>' + e(r.doc_titre) + '</h1><div class="ok">Document signé par ' + e(r.nom_saisi) + ' le ' + e(String(r.signe_le).replace('T', ' à ').slice(0, 19)) + ' (UTC).</div>';
  } else if (String(r.statut) === 'refuse') {
    corps = '<h1>' + e(r.doc_titre) + '</h1><p>Vous avez refusé de signer ce document. Contactez ElodiaTech si vous souhaitez le rouvrir.</p>';
  } else {
    var pdf = '';
    try { pdf = Utilities.base64Encode(DriveApp.getFileById(String(r.doc_id)).getAs('application/pdf').getBytes()); } catch (err) { pdf = ''; }
    corps = '<h1>' + e(r.doc_titre) + '</h1><p>Document à signer par <strong>' + e(r.nom) + '</strong>' + (r.qualite ? ' (' + e(r.qualite) + ')' : '') + '.</p>'
      + (pdf ? '<p><a class="b s" download="' + e(r.doc_titre) + '.pdf" href="data:application/pdf;base64,' + pdf + '">Lire le document (PDF)</a></p>' : '<p>Document momentanément indisponible.</p>')
      + '<label for="n">Votre nom et prénom</label><input id="n" type="text" autocomplete="name">'
      + '<label><input id="a" type="checkbox"> J\'ai lu le document et je l\'approuve.</label>'
      + '<p><button class="b" id="go">Signer le document</button></p>'
      + '<label for="m">Refuser de signer : indiquez le motif</label><input id="m" type="text">'
      + '<p><button class="b s" id="no">Refuser de signer</button></p><p id="r"></p>'
      + '<p class="m">Signature électronique simple : votre nom, l\'heure de signature et l\'empreinte du document sont enregistrés. '
      + 'ElodiaTech — Ingénierie médicale.</p>'
      + '<script>document.getElementById("go").onclick=function(){var n=document.getElementById("n").value.trim(),a=document.getElementById("a").checked,r=document.getElementById("r");'
      + 'if(!n||!a){r.textContent="Indiquez votre nom et cochez la case.";return;}this.disabled=true;r.textContent="Enregistrement…";'
      + 'google.script.run.withSuccessHandler(function(m){r.innerHTML="<div class=ok>"+m+"</div>";document.getElementById("go").remove();document.getElementById("no").remove();})'
      + '.withFailureHandler(function(x){r.textContent=x.message;document.getElementById("go").disabled=false;}).signerDocument("' + e(jeton) + '",n);};'
      + 'document.getElementById("no").onclick=function(){var m=document.getElementById("m").value.trim(),r=document.getElementById("r");'
      + 'if(!m){r.textContent="Indiquez le motif du refus.";return;}this.disabled=true;r.textContent="Enregistrement…";'
      + 'google.script.run.withSuccessHandler(function(t){r.innerHTML="<div class=ok>"+t+"</div>";document.getElementById("go").remove();document.getElementById("no").remove();})'
      + '.withFailureHandler(function(x){r.textContent=x.message;document.getElementById("no").disabled=false;}).refuserDocument("' + e(jeton) + '",m);};</script>';
  }
  return HtmlService.createHtmlOutput('<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    + css + '</head><body><div class="c">' + corps + '</div></body></html>').setTitle('Signature — ElodiaTech');
}

/** Empreinte SHA-256 d'un octet-flux, en hexadécimal. */
function empreinteHex_(octets) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, octets)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

/** Appelée par la page de signature. */
function signerDocument(jeton, nomSaisi) {
  var verrou = LockService.getScriptLock();
  verrou.waitLock(20000);
  try {
    jeton = String(jeton || '');
    nomSaisi = String(nomSaisi || '').trim().slice(0, 120);
    if (!nomSaisi) throw new Error('Nom manquant.');
    var feuille = assurerOnglet_('Signataires');
    var v = feuille.getDataRange().getValues();
    var h = v[0].map(String);
    var col = function (n) { return h.indexOf(n); };
    for (var l = 1; l < v.length; l++) {
      if (String(v[l][col('jeton')]) !== jeton) continue;
      if (String(v[l][col('statut')]) === 'signe') return 'Ce document était déjà signé.';
      if (String(v[l][col('statut')]) === 'refuse') return 'Vous avez refusé ce document. Contactez ElodiaTech pour le rouvrir.';
      var empreinte = '';
      try { empreinte = empreinteHex_(DriveApp.getFileById(String(v[l][col('doc_id')])).getAs('application/pdf').getBytes()); } catch (e) { empreinte = ''; }
      // Le document ne doit pas changer entre la première et la dernière signature.
      for (var k = 1; k < v.length; k++) {
        if (k !== l && String(v[k][col('projet_id')]) === String(v[l][col('projet_id')]) && String(v[k][col('doc_id')]) === String(v[l][col('doc_id')])
            && String(v[k][col('statut')]) === 'signe' && v[k][col('empreinte')] && empreinte && String(v[k][col('empreinte')]) !== empreinte) {
          throw new Error('Le document a été modifié depuis la première signature. ElodiaTech doit relancer le circuit de signature.');
        }
      }
      var quand = new Date().toISOString();
      feuille.getRange(l + 1, col('statut') + 1).setValue('signe');
      feuille.getRange(l + 1, col('signe_le') + 1).setValue(quand);
      feuille.getRange(l + 1, col('nom_saisi') + 1).setValue(nomSaisi);
      feuille.getRange(l + 1, col('empreinte') + 1).setValue(empreinte);
      finaliserSiComplet_(String(v[l][col('projet_id')]), String(v[l][col('doc_id')]));
      return 'Merci, ' + echapperHtml_(nomSaisi) + ' : votre signature est enregistrée.';
    }
    throw new Error('Lien de signature invalide.');
  } finally {
    verrou.releaseLock();
  }
}

/** Le signataire refuse : le motif est consigné et l'acte passe à « refusé » dans le suivi. */
function refuserDocument(jeton, motif) {
  var verrou = LockService.getScriptLock();
  verrou.waitLock(20000);
  try {
    jeton = String(jeton || '');
    motif = String(motif || '').trim().slice(0, 300);
    if (!motif) throw new Error('Indiquez le motif du refus.');
    var feuille = assurerOnglet_('Signataires');
    var v = feuille.getDataRange().getValues();
    var h = v[0].map(String);
    var col = function (n) { return h.indexOf(n); };
    for (var l = 1; l < v.length; l++) {
      if (String(v[l][col('jeton')]) !== jeton) continue;
      if (String(v[l][col('statut')]) === 'signe') return 'Ce document est déjà signé : le refus n\'est plus possible.';
      feuille.getRange(l + 1, col('statut') + 1).setValue('refuse');
      feuille.getRange(l + 1, col('refus_le') + 1).setValue(new Date().toISOString().slice(0, 10));
      feuille.getRange(l + 1, col('motif_refus') + 1).setValue(motif);
      var sigId = String(v[l][col('signature_id')] || '');
      if (sigId) {
        try { ecrireLigne(ECRITURE.signatures, [String(v[l][col('projet_id')]), sigId], { statut: 'refuse', date: new Date().toISOString().slice(0, 10) }); }
        catch (e) { /* l'acte a pu être supprimé entre-temps */ }
      }
      return 'Votre refus est enregistré. ElodiaTech en a été informé.';
    }
    throw new Error('Lien de signature invalide.');
  } finally {
    verrou.releaseLock();
  }
}

/**
 * Tous les signataires d'un document ont signé : certificat, PDF signé archivé
 * dans le dossier du client et, si l'acte correspond à une pièce du dépôt,
 * rattachement du PDF signé à cette pièce.
 */
function finaliserSiComplet_(projetId, docId) {
  var lignes = lireOnglet('Signataires').filter(function (r) { return String(r.projet_id) === projetId && String(r.doc_id) === docId; });
  if (!lignes.length || lignes.some(function (r) { return String(r.statut) !== 'signe'; })) return null;
  var police = 'font-family:Arial,sans-serif;';
  var titre = String(lignes[0].doc_titre || 'Document');
  var parent = DriveApp.getFileById(docId).getParents();
  var dossier = parent.hasNext() ? parent.next() : sousDossierCategorie(dossierDuProjet(projetId), 'Juridique');
  var aujourdhui = new Date().toISOString().slice(0, 10);

  // PDF signé : l'exemplaire à déposer ou à envoyer.
  var pdf = null, empreintePdf = '';
  try {
    var octets = DriveApp.getFileById(docId).getAs('application/pdf').getBytes();
    var fichier = dossier.createFile(Utilities.newBlob(octets, 'application/pdf', titre + ' — signé.pdf'));
    pdf = { id: fichier.getId(), url: fichier.getUrl(), taille: Math.max(1, Math.round(octets.length / 1024)) + ' Ko' };
    empreintePdf = empreinteHex_(octets);
  } catch (e) { pdf = null; }

  var html = '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>'
    + '<p style="' + police + 'font-size:18pt;font-weight:bold;color:' + COULEURS_PDS.titre + ';">CERTIFICAT DE SIGNATURE</p>'
    + '<p style="' + police + 'font-size:10.5pt;">Document : <strong>' + echapperHtml_(titre) + '</strong> (Google Docs ' + echapperHtml_(docId) + ')</p>'
    + '<table style="border-collapse:collapse;width:100%;"><tr>'
    + ['Signataire', 'Qualité', 'Nom saisi', 'Signé le (UTC)', 'Empreinte SHA-256 du PDF signé'].map(function (t) {
      return '<th style="' + police + 'font-size:9pt;background-color:' + COULEURS_PDS.titre + ';color:#ffffff;padding:4pt;border:1pt solid ' + COULEURS_PDS.titre + ';">' + t + '</th>';
    }).join('') + '</tr>'
    + lignes.map(function (r) {
      return '<tr>' + [r.nom, r.qualite, r.nom_saisi, String(r.signe_le).replace('T', ' ').slice(0, 19), String(r.empreinte).slice(0, 64)].map(function (t) {
        return '<td style="' + police + 'font-size:8.5pt;padding:4pt;border:1pt solid ' + COULEURS_PDS.bordure + ';">' + echapperHtml_(String(t || '')) + '</td>';
      }).join('') + '</tr>';
    }).join('') + '</table>'
    + (empreintePdf ? '<p style="' + police + 'font-size:8.5pt;">PDF signé archivé : « ' + echapperHtml_(titre) + ' — signé.pdf » — empreinte SHA-256 : ' + empreintePdf + '</p>' : '')
    + '<p style="' + police + 'font-size:8.5pt;color:#5b6b7b;">Signature électronique simple au sens du règlement (UE) n° 910/2014 (eIDAS) : '
    + 'chaque signataire a reçu un lien personnel, consulté le document en PDF, saisi son nom et approuvé le document. '
    + 'L\'empreinte permet de vérifier que le document n\'a pas été modifié depuis la signature. Certificat établi par ElodiaTech.</p></body></html>';
  var cert = creerGoogleDoc_('Certificat de signature — ' + titre, html, dossier.getId());

  // Pièce du dépôt : le PDF signé prend la place du document source (non signé) dans la pièce.
  // Les autres documents de la même pièce (une lettre par professionnel, par exemple) restent en place.
  var piece = String(lignes[0].piece || '');
  if (pdf && piece) {
    try {
      lireOnglet('Documents').forEach(function (d) {
        if (String(d.projet_id) === projetId && String(d.piece) === piece && String(d.url || '').indexOf(docId) >= 0) {
          ecrireLigne(ECRITURE.documents, [projetId, String(d.id)], { piece: '' });
        }
      });
      ecrireLigne(ECRITURE.documents, [projetId, 'doc' + nouveauJeton().slice(0, 8)], {
        nom: titre + ' — signé.pdf', cat: String(lignes[0].categorie || 'Juridique'), type: 'pdf', taille: pdf.taille,
        date: aujourdhui, auteur: 'ElodiaTech', url: pdf.url, piece: piece
      });
    } catch (e) { /* le rattachement se fait alors à la main dans le dépôt */ }
  }

  try { contratSigne_(projetId, docId); } catch (e) { /* le devis se met alors à jour à la main */ }

  var sigId = String(lignes[0].signature_id || '');
  if (sigId) {
    try { ecrireLigne(ECRITURE.signatures, [projetId, sigId], { statut: 'signe', date: aujourdhui, url: pdf ? pdf.url : cert.url, certificat: cert.url }); }
    catch (e) { /* l'acte a pu être supprimé entre-temps */ }
  }
  return cert;
}

/* ==========================================================================
   DOCUMENT FINAL — assemblage des chapitres validés

   Un seul Google Docs, prêt pour le dépôt : page de garde (logo de la
   structure s'il est dans son dossier Drive), sommaire, chapitres validés
   dans l'ordre du plan ARS, pied de page. Les chapitres non validés sont
   listés en page de garde : un document incomplet ne peut pas passer
   inaperçu. Rangé dans « 01 — Projet de santé », versionné, enregistré
   dans l'onglet Redaction sous le chapitre « final ».
   ========================================================================== */

var CHAPITRE_FINAL = 'final';
var LOT_IMPORT = 'import';

/**
 * Rattache un Google Docs existant à un chapitre : il est classé « brouillon
 * prêt » (à valider), entre dans l'assemblage et sert de référence aux
 * chapitres rédigés ensuite. Le document reste où il est.
 */
function importerChapitre(requete) {
  var projetId = String(requete.projetId || '');
  var chapitre = chapitreRedaction_(String(requete.chapitre || ''));
  if (!projetId || !chapitre) throw new Error('Projet ou chapitre non précisé.');
  var id = String(requete.url || '').match(/[-\w]{25,}/);
  if (!id) throw new Error('Lien Google Docs non reconnu.');
  var f;
  try { f = DriveApp.getFileById(id[0]); } catch (e) { throw new Error('Document introuvable ou inaccessible.'); }
  if (f.getMimeType() !== 'application/vnd.google-apps.document') {
    throw new Error('Ce lien n\'est pas un Google Docs : convertissez d\'abord le fichier.');
  }
  var existant = ligneRedaction_(projetId, chapitre.id);
  if (existant && String(existant.statut) === 'en_cours') throw new Error('Une rédaction de ce chapitre est en cours.');
  ecrireRedaction_(projetId, chapitre.id, {
    statut: 'pret', lot_id: LOT_IMPORT, doc_id: f.getId(), doc_url: f.getUrl(),
    version: (Number(existant && existant.version) || 0) + 1, fil: '', a_completer: '',
    message: 'Chapitre importé : « ' + f.getName() + ' ».'
  });
  return etatRedaction_(projetId, chapitre.id);
}

/** ARS compétente, d'après le département ; vide si inconnu (rien d'inventé). */
var ARS_PAR_DEPARTEMENT = {
  '971': 'ARS Guadeloupe, Saint-Martin et Saint-Barthélemy', '972': 'ARS Martinique',
  '973': 'ARS Guyane', '974': 'ARS La Réunion', '976': 'ARS Mayotte'
};

/** Repères laissés par la rédaction, comptés dans le document assemblé. */
var MARQUES_A_COMPLETER = /\[(donnée à compléter|à compléter|à confirmer|Figure à insérer|Schéma à insérer)/gi;

function assemblerProjet(requete) {
  var projetId = String(requete.projetId || '');
  if (!projetId) throw new Error('Projet non précisé.');
  var projet = lireOnglet('Projets').filter(function (r) { return String(r.id) === projetId; })[0];
  if (!projet) throw new Error('Projet introuvable.');

  var lignes = {};
  lireOnglet('Redaction').forEach(function (r) {
    if (String(r.projet_id) === projetId) lignes[String(r.chapitre)] = r;
  });

  var inclus = [], manquants = [];
  CHAPITRES_REDACTION.forEach(function (c) {
    var l = lignes[c.id];
    if (l && String(l.statut) === 'valide' && l.doc_id) inclus.push({ chapitre: c, docId: String(l.doc_id) });
    else manquants.push(c.titre + (l && String(l.statut) === 'pret' ? ' — rédigé, non validé' : ' — non rédigé'));
  });
  if (!inclus.length) throw new Error('Aucun chapitre validé : validez au moins un chapitre avant d\'assembler.');

  var version = (Number(lignes[CHAPITRE_FINAL] && lignes[CHAPITRE_FINAL].version) || 0) + 1;
  var dossier = sousDossierCategorie(dossierDuProjet(projetId), 'Projet');

  // Un préambule importé peut porter sa propre page de garde (et un début de
  // sommaire) : on la reprend telle quelle au lieu d'en produire une seconde.
  var sources = inclus.map(function (x) { return DocumentApp.openById(x.docId).getBody(); });
  var preambule = inclus[0] && inclus[0].chapitre.id === 'intro' ? sources[0] : null;
  var couvertureFournie = !!(preambule && aSaPageDeGarde_(preambule));

  var doc = creerGoogleDoc_('PDS — ' + (projet.nom || projetId) + ' — Document final — v' + version,
    couvertureFournie ? '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><p></p></body></html>'
      : pageDeGarde_(projet, version, manquants, accrocheDuProjet_(lignes.intro)), dossier.getId());

  var document = DocumentApp.openById(doc.id);
  var corps = document.getBody();
  if (couvertureFournie) {
    copierCorps_(preambule, corps, 'SOMMAIRE');
    if (manquants.length) {
      corps.appendParagraph('Document incomplet — à ne pas déposer en l\'état. Chapitres manquants : ' + manquants.join(' ; ') + '.')
        .editAsText().setFontSize(9).setForegroundColor('#b26a00');
    }
  } else {
    insererLogoStructure_(projetId, corps);
  }

  // Sommaire : titres de niveau 1 et 2 des chapitres assemblés.
  corps.appendPageBreak();
  corps.appendParagraph('SOMMAIRE').setHeading(DocumentApp.ParagraphHeading.HEADING1);
  sources.forEach(function (src) {
    titresDuCorps_(src).forEach(function (t) {
      var par = corps.appendParagraph(t.texte);
      par.setHeading(DocumentApp.ParagraphHeading.NORMAL)
        .setIndentStart(t.niveau === 1 ? 0 : 18).setIndentFirstLine(t.niveau === 1 ? 0 : 18)
        .setSpacingBefore(t.niveau === 1 ? 6 : 0);
      par.editAsText().setBold(t.niveau === 1).setFontSize(t.niveau === 1 ? 11 : 10);
    });
  });
  corps.appendParagraph('Pour un sommaire paginé : menu Insertion › Table des matières, à placer ici.')
    .editAsText().setItalic(true).setFontSize(8).setForegroundColor('#5b6b7b');

  sources.forEach(function (src) {
    if (couvertureFournie && src === preambule) return;
    corps.appendPageBreak();
    copierCorps_(src, corps);
  });

  var entete = document.getHeader() || document.addHeader();
  if (!entete.getText().trim()) {
    entete.appendParagraph('PROJET DE SANTÉ  ·  ' + String(projet.nom || '').toUpperCase())
      .setAlignment(DocumentApp.HorizontalAlignment.RIGHT).editAsText().setFontSize(8).setBold(true).setForegroundColor(COULEURS_PDS.accent);
  }
  var pied = document.getFooter() || document.addFooter();
  pied.appendParagraph('Projet de santé — ' + (projet.nom || '') + (projet.ville ? ' (' + projet.ville + ')' : '')
    + ' — version ' + version + ' du ' + Utilities.formatDate(new Date(), 'America/Martinique', 'dd/MM/yyyy'))
    .setAlignment(DocumentApp.HorizontalAlignment.CENTER).editAsText().setFontSize(8).setForegroundColor('#5b6b7b');

  var reperes = (corps.getText().match(MARQUES_A_COMPLETER) || []).length;
  document.saveAndClose();

  ecrireRedaction_(projetId, CHAPITRE_FINAL, {
    statut: 'pret', lot_id: '', doc_id: doc.id, doc_url: doc.url, version: version, fil: '',
    a_completer: manquants.join('\n'),
    message: 'Version ' + version + ' assemblée : ' + inclus.length + ' chapitre' + (inclus.length > 1 ? 's' : '')
      + ' sur ' + CHAPITRES_REDACTION.length
      + (reperes ? ' — ' + reperes + ' mention' + (reperes > 1 ? 's' : '') + ' [à compléter] encore dans le texte' : ' — aucune mention [à compléter]')
      + '.'
  });
  return etatRedaction_(projetId, CHAPITRE_FINAL);
}

/** Phrase d'accroche proposée par l'introduction, si elle a été rédigée par Claude. */
function accrocheDuProjet_(ligneIntro) {
  var m = String((ligneIntro && ligneIntro.fil) || '').match(/^ACCROCHE: (.+)$/m);
  return m ? m[1].trim() : '';
}

/** Page de garde en HTML (importée comme les chapitres). */
function pageDeGarde_(projet, version, manquants, accroche) {
  var police = 'font-family:Arial,sans-serif;';
  var type = projet.type === 'CDS' ? 'Centre de santé' : 'Maison de santé pluriprofessionnelle';
  var ars = ARS_PAR_DEPARTEMENT[String(projet.departement || '').trim()] || '';
  var lieu = [projet.adresse, projet.ville].filter(Boolean).map(echapperHtml_).join(' — ');
  var avertissement = manquants.length
    ? '<table style="border-collapse:collapse;width:100%;margin-top:24pt;"><tr><td style="' + police
      + 'background-color:#fdf1e1;border:1pt solid #f0a93b;padding:8pt;font-size:9.5pt;">'
      + '<strong>Document incomplet — à ne pas déposer en l\'état.</strong> Chapitres manquants : '
      + manquants.map(echapperHtml_).join(' ; ') + '.</td></tr></table>'
    : '';
  return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Projet de santé</title></head><body>'
    + '<p style="' + police + 'font-size:11pt;">&nbsp;</p>'
    + '<p style="' + police + 'font-size:30pt;font-weight:bold;color:' + COULEURS_PDS.titre + ';text-align:center;margin-top:60pt;">PROJET DE SANTÉ</p>'
    + (accroche ? '<p style="' + police + 'font-size:14pt;font-style:italic;color:#5b6b7b;text-align:center;">« ' + echapperHtml_(accroche) + ' »</p>' : '')
    + '<p style="' + police + 'font-size:20pt;color:' + COULEURS_PDS.accent + ';text-align:center;">' + echapperHtml_(projet.nom || '') + '</p>'
    + '<p style="' + police + 'font-size:13pt;color:' + COULEURS_PDS.titre + ';text-align:center;">' + type + '</p>'
    + (lieu ? '<p style="' + police + 'font-size:11pt;text-align:center;">' + lieu + '</p>' : '')
    + '<p style="' + police + 'font-size:6pt;border-bottom:3pt solid ' + COULEURS_PDS.accent + ';margin:24pt 120pt;">&nbsp;</p>'
    + (ars ? '<p style="' + police + 'font-size:11pt;text-align:center;">Document présenté à l\'' + echapperHtml_(ars) + '</p>' : '')
    + '<p style="' + police + 'font-size:11pt;text-align:center;">Version ' + version + ' — '
    + Utilities.formatDate(new Date(), 'America/Martinique', 'dd/MM/yyyy') + '</p>'
    + avertissement
    + '<p style="' + police + 'font-size:9pt;color:#5b6b7b;text-align:center;margin-top:80pt;">'
    + 'Document élaboré par les professionnels de la structure, avec l\'accompagnement d\'ElodiaTech — Ingénierie médicale</p>'
    + '</body></html>';
}

/** Premier fichier image dont le nom contient « logo », dans le dossier du projet ou ses sous-dossiers. */
function insererLogoStructure_(projetId, corps) {
  try {
    var racine = dossierDuProjet(projetId);
    var dossiers = [racine], sous = racine.getFolders();
    while (sous.hasNext()) dossiers.push(sous.next());
    for (var i = 0; i < dossiers.length; i++) {
      var it = dossiers[i].searchFiles("title contains 'logo' and mimeType contains 'image/' and trashed = false");
      if (!it.hasNext()) continue;
      var image = corps.insertImage(0, it.next().getBlob());
      var largeur = image.getWidth(), hauteur = image.getHeight();
      if (largeur > 200) { image.setHeight(Math.round(hauteur * 200 / largeur)).setWidth(200); }
      image.getParent().asParagraph().setAlignment(DocumentApp.HorizontalAlignment.CENTER);
      return true;
    }
  } catch (e) { /* pas de logo : page de garde sans image */ }
  return false;
}

/** Titres de niveau 1 et 2 d'un chapitre, pour le sommaire. */
function titresDuCorps_(src) {
  var titres = [];
  var E = DocumentApp.ElementType;
  var parcourir = function (conteneur) {
    for (var i = 0; i < conteneur.getNumChildren(); i++) {
      var el = conteneur.getChild(i);
      var type = el.getType();
      if (type === E.TABLE || type === E.TABLE_ROW || type === E.TABLE_CELL) { parcourir(el); continue; }
      if (type !== E.PARAGRAPH) continue;
      var h = el.asParagraph().getHeading();
      var texte = el.asParagraph().getText().trim();
      if (!texte) continue;
      if (h === DocumentApp.ParagraphHeading.HEADING1) titres.push({ niveau: 1, texte: texte });
      else if (h === DocumentApp.ParagraphHeading.HEADING2) titres.push({ niveau: 2, texte: texte });
    }
  };
  parcourir(src);
  return titres;
}

/** Recopie le contenu d'un chapitre, sans son bandeau de document de travail. */
/** La première page du chapitre est-elle une page de garde (titre « PROJET DE SANTÉ ») ? */
function aSaPageDeGarde_(src) {
  var n = Math.min(src.getNumChildren(), 25);
  for (var i = 0; i < n; i++) {
    var el = src.getChild(i);
    if (el.getType() === DocumentApp.ElementType.PARAGRAPH && /^\s*PROJET DE SANT[ÉE]\s*$/i.test(el.asParagraph().getText())) return true;
  }
  return false;
}

/** Copie le corps d'un document ; `arret` : texte d'un paragraphe où s'arrêter (exclu). */
function copierCorps_(src, cible, arret) {
  var E = DocumentApp.ElementType;
  for (var i = 0; i < src.getNumChildren(); i++) {
    var el = src.getChild(i);
    var type = el.getType();
    if (arret && type === E.PARAGRAPH && el.asParagraph().getText().trim().toUpperCase() === arret) break;
    if (type === E.PARAGRAPH) {
      if (/document de travail rédigé le/.test(el.asParagraph().getText())) continue;
      cible.appendParagraph(el.copy().asParagraph());
    } else if (type === E.LIST_ITEM) {
      cible.appendListItem(el.copy().asListItem());
    } else if (type === E.TABLE) {
      cible.appendTable(el.copy().asTable());
    } else if (type === E.HORIZONTAL_RULE) {
      cible.appendHorizontalRule();
    }
  }
}

/* ==========================================================================
   ACTES ET DOCUMENTS GÉNÉRÉS — réservés à l'expert

   Les documents qu'un modèle type ne suffit pas à produire — statuts,
   charte, règlement de fonctionnement, conventions, contrats — sont rédigés
   par Claude sur le même circuit que les chapitres : le dossier du projet,
   les chapitres déjà rédigés et les sources officielles déposées dans
   « Sources officielles des actes / <document> » partent en lot ; le
   résultat devient un Google Docs dans le dossier de sa catégorie.
   Validé, il rejoint les documents du client et, s'il se signe, ses
   actes à signer.
   ========================================================================== */

var DOSSIER_SOURCES_ACTES = 'Sources officielles des actes';
var DOSSIER_SOURCES_COMMUN = '00 — Commun à tous les actes';
var CHAPITRES_MAX_CARACTERES = 40000;   // par chapitre joint
var CHAPITRES_TOTAL_CARACTERES = 160000;

/**
 * Documents générés. `types` / `modeles` : à quelles structures ils
 * s'appliquent (même règle que les prestations). `categorie` : dossier Drive.
 * `signature` : 'renforcee' (DocuSeal, WM Goodflag en secours), 'interne'
 * ou 'aucune'. `prestation` : étape soumise au client à la validation.
 * `plan` : ce que le document doit contenir, sans chiffre ni nom inventé.
 */
var ACTES_GENERES = [
  { id: 'statuts_sisa', titre: 'Statuts de la SISA', types: ['MSP'], modeles: ['sisa'], categorie: 'Juridique',
    signature: 'renforcee', prestation: 'P17', nature: 'acte juridique',
    plan: "Statuts d'une société interprofessionnelle de soins ambulatoires (articles L.4041-1 et suivants du Code de la santé publique) : "
        + "forme, dénomination, objet (mise en commun de moyens, exercice en commun des activités de coordination thérapeutique, d'éducation "
        + "thérapeutique et de coopération entre professionnels), siège, durée, apports et capital, associés (au moins deux médecins et un "
        + "auxiliaire médical), parts sociales, gérance, décisions collectives, activités exercées en commun et rémunérations perçues à ce "
        + "titre, répartition des résultats, cession de parts, retrait et exclusion, dissolution. Prendre pour base le modèle de statuts de "
        + "SISA de l'Ordre des médecins s'il est joint." },
  { id: 'ri_sisa', titre: 'Règlement intérieur de la SISA', types: ['MSP'], modeles: ['sisa'], categorie: 'Juridique',
    signature: 'interne', prestation: 'P17', nature: 'acte juridique',
    plan: "Règlement intérieur complétant les statuts : organisation de la gérance et des réunions, répartition des rémunérations perçues "
        + "en commun entre associés, engagements de chacun dans les missions du projet de santé, utilisation des moyens communs, "
        + "procédure d'entrée et de sortie, règlement des différends." },
  { id: 'statuts_assoc', titre: "Statuts de l'association gestionnaire", types: ['CDS'], modeles: ['assoc'], categorie: 'Juridique',
    signature: 'renforcee', prestation: 'P17', nature: 'acte juridique',
    plan: "Statuts d'une association déclarée (loi du 1er juillet 1901) gestionnaire d'un centre de santé (article L.6323-1 du Code de la "
        + "santé publique) : dénomination, objet (création et gestion du centre de santé, missions du projet de santé), siège, durée, "
        + "membres et cotisations, assemblée générale, conseil d'administration, bureau, ressources, gestion désintéressée, "
        + "absence de partage des excédents, dissolution." },
  { id: 'pacte_associes', titre: "Pacte d'associés", types: ['MSP'], categorie: 'Juridique',
    signature: 'renforcee', prestation: '', nature: 'acte juridique',
    plan: "Pacte entre les associés de la SISA : engagements de présence et de participation aux missions coordonnées, préemption et "
        + "agrément des cessions, sortie d'un associé, non-concurrence dans le respect de la déontologie, résolution des conflits." },
  { id: 'charte_interne', titre: 'Charte interne de la maison de santé', types: ['MSP'], categorie: 'Juridique',
    signature: 'interne', prestation: 'P35', nature: 'document de fonctionnement',
    plan: "Charte interne : valeurs et engagements de l'équipe, organisation du travail pluriprofessionnel (réunions, protocoles, "
        + "système d'information partagé), accueil des patients et continuité des soins, instances et prise de décision, accueil des "
        + "nouveaux professionnels et des étudiants, en cohérence avec les axes du projet de santé." },
  { id: 'reglement_fonctionnement', titre: 'Règlement de fonctionnement du centre de santé', types: ['CDS'], categorie: 'Juridique',
    signature: 'interne', prestation: 'P35', nature: 'document de fonctionnement',
    plan: "Règlement de fonctionnement suivant les rubriques du modèle annexé à l'arrêté du 27 février 2018 relatif aux centres de santé "
        + "(s'il est joint, en reprendre exactement l'ordre et les intitulés) : organisation du centre, horaires et accueil, droits et "
        + "obligations des usagers, hygiène et sécurité, gestion des dossiers et des informations, organisation des urgences et de la "
        + "continuité des soins." },
  { id: 'organigramme', titre: 'Organigramme et gouvernance', categorie: 'Projet',
    signature: 'aucune', prestation: '', nature: 'document de pilotage',
    plan: "Organigramme fonctionnel : instances de gouvernance, coordination, professionnels par pôle, fonctions support, "
        + "référents des axes du projet de santé. Présenter un tableau des rôles et une liste hiérarchisée, à partir du chapitre 2." },
  { id: 'adhesion_ancs', titre: "Demande d'adhésion à l'accord national des centres de santé", types: ['CDS'], categorie: 'Finances',
    signature: 'renforcee', prestation: 'P41', nature: 'courrier',
    plan: "Courrier du représentant légal à la caisse d'assurance maladie (CGSS dans les départements d'outre-mer) demandant l'adhésion "
        + "du centre de santé à l'accord national du 28 août 2025 (article 8 : demande par tout moyen donnant date certaine à sa "
        + "réception), avec la liste des pièces jointes (récépissé de l'engagement de conformité, numéro FINESS, projet de santé, "
        + "règlement de fonctionnement)." },
  { id: 'budget', titre: 'Budget prévisionnel et plan de financement', categorie: 'Finances',
    signature: 'aucune', prestation: '', nature: 'document financier',
    plan: "Budget prévisionnel sur trois ans (charges, produits, résultat) et plan de financement de l'investissement (emplois, "
        + "ressources), en tableaux. Seuls les montants figurant dans les pièces sont repris ; chaque autre montant est [à compléter]. "
        + "Ajouter les hypothèses retenues." },
  { id: 'convention_ccas', titre: 'Convention avec le CCAS ou la collectivité', categorie: 'Partenariats',
    signature: 'interne', prestation: 'P23', nature: 'convention',
    plan: "Convention de partenariat : parties, objet, engagements réciproques (repérage et orientation des publics, accès aux droits, "
        + "actions communes du projet de santé), coordination et référents, échanges d'informations dans le respect du secret "
        + "professionnel, durée, évaluation, résiliation." },
  { id: 'convention_hopital', titre: "Convention avec l'établissement de santé", categorie: 'Partenariats',
    signature: 'renforcee', prestation: 'P24', nature: 'convention',
    plan: "Convention de partenariat avec l'établissement hospitalier ou le groupement hospitalier de territoire : parcours entrée et "
        + "sortie d'hospitalisation, avis spécialisés et télé-expertise, consultations avancées, échanges d'informations, durée, évaluation." },
  { id: 'convention_domicile', titre: 'Convention avec un service à domicile (HAD, SSIAD)', categorie: 'Partenariats',
    signature: 'interne', prestation: 'P24', nature: 'convention',
    plan: "Convention de coordination avec l'HAD, le SSIAD ou le service à domicile : critères d'orientation, coordination des "
        + "interventions, transmissions, gestion des situations complexes, durée, évaluation." },
  { id: 'convention_plateau', titre: 'Convention avec un laboratoire, une pharmacie ou un cabinet de radiologie', categorie: 'Partenariats',
    signature: 'interne', prestation: 'P24', nature: 'convention',
    plan: "Convention de coopération : délais de rendu et circuits des résultats, protocoles partagés, sécurité des échanges, "
        + "respect du libre choix du patient, durée, évaluation." },
  { id: 'convention_cpts', titre: 'Convention avec la CPTS', categorie: 'Partenariats',
    signature: 'interne', prestation: 'P24', nature: 'convention',
    plan: "Convention avec la communauté professionnelle territoriale de santé : contribution de la structure aux missions de la CPTS "
        + "(accès aux soins, parcours, prévention, crises sanitaires), réciprocité, référents, durée, évaluation." },
  { id: 'convention_prevention', titre: 'Convention de partenariat de prévention', categorie: 'Partenariats',
    signature: 'interne', prestation: 'P25', nature: 'convention',
    plan: "Convention avec un acteur de prévention ou une association de patients : actions communes rattachées aux axes du projet "
        + "de santé, publics visés, moyens, indicateurs, durée, évaluation." },
  { id: 'contrat_medecin', titre: 'Contrat de travail du médecin salarié', types: ['CDS'], categorie: 'Équipe',
    signature: 'renforcee', prestation: '', nature: 'contrat de travail',
    plan: "Contrat de travail d'un médecin salarié du centre de santé : fonctions, indépendance professionnelle et respect de la "
        + "déontologie, participation aux missions du projet de santé, durée et temps de travail, rémunération [à compléter], "
        + "permanence et continuité des soins, formation continue, communication du contrat au conseil départemental de l'Ordre "
        + "(article L.4113-9 du Code de la santé publique)." },
  { id: 'contrats_salaries', titre: 'Contrat de travail d\'un professionnel de santé salarié', types: ['CDS'], categorie: 'Équipe',
    signature: 'renforcee', prestation: '', nature: 'contrat de travail',
    plan: "Contrat de travail d'un professionnel de santé non médecin (profession à préciser dans les consignes) : fonctions, "
        + "autonomie professionnelle, participation au projet de santé, durée, temps de travail, rémunération [à compléter], formation." },
  { id: 'mise_a_disposition', titre: 'Convention de mise à disposition des locaux', categorie: 'Immobilier',
    signature: 'renforcee', prestation: '', nature: 'convention',
    plan: "Convention de mise à disposition des locaux par la collectivité ou le propriétaire : désignation des locaux, destination, "
        + "durée, contrepartie [à compléter], charges, entretien, assurances, accessibilité et sécurité ERP, résiliation." },
  { id: 'cahier_locaux', titre: 'Cahier des charges des locaux', categorie: 'Immobilier',
    signature: 'aucune', prestation: '', nature: 'document technique',
    plan: "Cahier des charges des locaux à partir des informations du client : surfaces et pièces par fonction, flux patients, "
        + "accessibilité, normes ERP, confidentialité, salles de soins et de télémédecine, stockage, déchets d'activités de soins, "
        + "sécurité, réseau informatique, évolutivité." },
  { id: 'rapport_annuel', titre: "Rapport annuel d'activité", categorie: 'Projet',
    signature: 'interne', prestation: '', nature: 'document de pilotage',
    plan: "Rapport annuel : activité, réalisation des actions par axe du projet de santé, indicateurs (uniquement ceux des pièces), "
        + "fonctionnement de l'équipe, partenariats, difficultés et perspectives." },
  { id: 'avenant_pds', titre: 'Avenant au projet de santé', categorie: 'Projet',
    signature: 'interne', prestation: '', nature: 'avenant',
    plan: "Avenant d'actualisation du projet de santé : objet, éléments modifiés (équipe, organisation, axes, actions), justification, "
        + "date d'effet, signatures de l'équipe. Préciser les modifications dans les consignes." }
];

function acteGenere_(id) {
  for (var i = 0; i < ACTES_GENERES.length; i++) if (ACTES_GENERES[i].id === id) return ACTES_GENERES[i];
  return null;
}

function ligneActe_(projetId, acte) {
  return lireOnglet('Actes').filter(function (r) {
    return String(r.projet_id) === projetId && String(r.acte) === acte;
  })[0] || null;
}

function ecrireActe_(projetId, acte, champs) {
  assurerOnglet_('Actes');
  var conf = { onglet: 'Actes', cles: ['projet_id', 'acte'], champs: {} };
  ONGLETS['Actes'].slice(2).forEach(function (c) { conf.champs[c] = c; });
  champs.maj_le = new Date().toISOString();
  ecrireLigne(conf, [projetId, acte], champs);
}

function donneesActes_(projets) {
  var parProjet = {};
  projets.forEach(function (p) { parProjet[p.id] = {}; });
  lireOnglet('Actes').forEach(function (r) {
    var groupe = parProjet[r.projet_id];
    if (!groupe || !acteGenere_(String(r.acte))) return;
    groupe[r.acte] = {
      statut: String(r.statut || ''), docId: String(r.doc_id || ''), docUrl: String(r.doc_url || ''),
      version: Number(r.version) || 0, majLe: String(r.maj_le || ''), message: String(r.message || ''),
      consignes: String(r.consignes || ''), aCompleter: String(r.a_completer || ''),
      enCours: String(r.statut) === 'en_cours'
    };
  });
  return parProjet;
}

function etatActe_(projetId, acteId) {
  return donneesActes_([{ id: projetId }])[projetId][acteId] || null;
}

/** Dossier des sources officielles d'un acte (créé au besoin, vide). */
function dossierSourcesActe_(titre) {
  var racine = DriveApp.getFolderById(DOSSIER_RACINE);
  var trouver = function (parent, nom) {
    var it = parent.getFoldersByName(nom);
    return it.hasNext() ? it.next() : parent.createFolder(nom);
  };
  return trouver(trouver(racine, DOSSIER_SOURCES_ACTES), titre);
}

/** Menu : crée les dossiers où déposer les sources officielles de chaque acte. */
function creerDossiersSourcesActes() {
  dossierSourcesActe_(DOSSIER_SOURCES_COMMUN);
  ACTES_GENERES.forEach(function (a) { dossierSourcesActe_(a.titre); });
  SpreadsheetApp.getUi().alert('Dossiers prêts',
    'Dossier « ' + DOSSIER_SOURCES_ACTES + ' » : un sous-dossier par document. Déposez-y les modèles officiels '
    + '(PDF, Google Docs) que Claude doit suivre.', SpreadsheetApp.getUi().ButtonSet.OK);
}

/** Texte des chapitres rédigés, validés d'abord : les actes en reprennent les choix. */
function blocChapitres_(projetId) {
  var lignes = lireOnglet('Redaction').filter(function (r) {
    return String(r.projet_id) === projetId && r.doc_id && ['pret', 'valide'].indexOf(String(r.statut)) !== -1;
  }).sort(function (a, b) { return (String(b.statut) === 'valide') - (String(a.statut) === 'valide'); });
  var total = 0, parties = [];
  lignes.forEach(function (r) {
    if (total >= CHAPITRES_TOTAL_CARACTERES) return;
    var texte = '';
    try { texte = exporterTexteGoogle_(String(r.doc_id), 'text/plain'); } catch (e) { return; }
    texte = texte.slice(0, Math.min(CHAPITRES_MAX_CARACTERES, CHAPITRES_TOTAL_CARACTERES - total));
    total += texte.length;
    parties.push('[' + r.chapitre + (String(r.statut) === 'valide' ? ', validé' : ', brouillon') + ']\n' + texte);
  });
  return texteBloc_('<projet_de_sante>\n' + (parties.length ? parties.join('\n\n')
    : 'Aucun chapitre du projet de santé n\'est encore rédigé : signaler [à compléter] tout choix qui en dépend.')
    + '\n</projet_de_sante>');
}

function consigneSystemeActe_() {
  return [
    "Tu es juriste et consultant expert de l'exercice coordonné (maisons de santé pluriprofessionnelles, centres de santé), au sein du cabinet ElodiaTech.",
    "Tu rédiges un PROJET de document pour la structure décrite dans les pièces. Il sera relu par l'expert et, pour un acte juridique, par un professionnel du droit, avant toute signature.",
    "",
    "RÈGLES ABSOLUES",
    "- N'invente jamais un nom, une date, un montant, un capital, une adresse, un numéro (SIRET, FINESS, RPPS) ou un engagement : reprends-les des pièces, sinon écris [à compléter : <élément précis>].",
    "- Les choix d'organisation, les axes et les missions viennent du projet de santé et du fil conducteur fournis ; ne les modifie pas.",
    "- Une source officielle jointe (modèle de l'Ordre, arrêté, accord conventionnel) fait référence : suis sa structure et ses intitulés.",
    "- Ne cite que des références légales dont tu es certain ; sinon décris la règle sans numéro d'article, ou ajoute [à confirmer].",
    "- Style juridique et administratif précis, sans formule commerciale. Articles numérotés pour un acte ; clauses numérotées pour une convention ou un contrat.",
    "",
    "FORMAT DE SORTIE — respecte-le exactement",
    "1. Le document en HTML simple entre <document> et </document>. Balises permises : h1 (titre, une seule fois), h2, h3, h4, p, ul, ol, li, strong, em, table, thead, tbody, tr, th, td, blockquote, br. Aucun attribut de style.",
    "   Termine par un bloc de signatures en tableau (nom, qualité, date, signature) quand le document se signe.",
    "2. Entre <a_completer> et </a_completer>, la liste en texte simple, une ligne par élément, des informations à obtenir et des points à faire vérifier.",
    "Rien d'autre en dehors de ces deux blocs."
  ].join('\n');
}

/** Action « redigerActe » (expert). */
function redigerActe(requete) {
  var projetId = String(requete.projetId || '');
  var acte = acteGenere_(String(requete.acte || ''));
  if (!projetId) throw new Error('Projet non précisé.');
  if (!acte) throw new Error('Document inconnu.');

  var donnees = construireDonnees(projetId);
  if (!donnees.projets.length) throw new Error('Projet introuvable.');
  var p = donnees.projets[0];
  var cle = cleClaude_();
  var consignes = String(requete.consignes || '').slice(0, 8000);

  var existant = ligneActe_(projetId, acte.id);
  if (existant && String(existant.statut) === 'en_cours') throw new Error('Une rédaction de ce document est déjà en cours.');

  // Sources : modèles officiels de cet acte, sources communes, pièces du
  // dossier du client dans la catégorie (hors documents déjà générés).
  var generes = lireOnglet('Actes').filter(function (r) { return r.doc_id; }).map(function (r) { return String(r.doc_id); });
  var officielles = sourcesDuDossier_(dossierSourcesActe_(acte.titre), generes);
  var communes = sourcesDuDossier_(dossierSourcesActe_(DOSSIER_SOURCES_COMMUN), generes);
  var client = sourcesDuDossier_(sousDossierCategorie(dossierDuProjet(projetId), acte.categorie), generes);

  var blocs = blocsDossier_(projetId, donnees, '');
  blocs.push(blocChapitres_(projetId));
  var joindre = function (liste, etiquette) {
    liste.lus.forEach(function (s) {
      blocs.push(texteBloc_('<' + etiquette + ' nom="' + s.nom.replace(/"/g, "'") + '">'));
      blocs.push(s.bloc);
    });
  };
  joindre(officielles, 'source_officielle');
  joindre(communes, 'source_officielle');
  joindre(client, 'piece_du_dossier');
  if (!officielles.lus.length && !communes.lus.length) {
    blocs.push(texteBloc_('<sources_officielles>Aucune source officielle déposée pour ce document.</sources_officielles>'));
  }
  blocs.push(texteBloc_([
    'Rédige maintenant le projet de document suivant pour « ' + p.nom + ' » (' + (p.type === 'CDS' ? 'centre de santé' : 'maison de santé pluriprofessionnelle') + ').',
    '', 'DOCUMENT : ' + acte.titre + ' (' + acte.nature + ')', '', 'CONTENU ATTENDU :', acte.plan,
    consignes ? '\nCONSIGNES PARTICULIÈRES DE L\'EXPERT :\n' + consignes : ''
  ].join('\n')));

  var lot = envoyerLotClaude_(cle, projetId + '-' + acte.id, consigneSystemeActe_(), blocs);
  var noms = officielles.lus.concat(communes.lus, client.lus).map(function (s) { return s.nom; });
  var ignores = officielles.ignores.concat(communes.ignores, client.ignores);
  ecrireActe_(projetId, acte.id, {
    statut: 'en_cours', lot_id: lot.id, consignes: consignes,
    message: 'Rédaction demandée. Sources jointes : ' + (noms.length ? noms.join(', ') : 'aucune')
      + (ignores.length ? '. Non lues : ' + ignores.join(', ') : '') + '.'
  });
  return { statut: 'en_cours', lotId: lot.id, sources: noms, ignores: ignores };
}

/** Action « suivreActe » (expert) : crée le Google Docs quand le lot est terminé. */
function suivreActe(requete) {
  var projetId = String(requete.projetId || '');
  var acte = acteGenere_(String(requete.acte || ''));
  if (!projetId || !acte) throw new Error('Projet ou document non précisé.');

  var verrou = LockService.getScriptLock();
  verrou.waitLock(60000);
  try {
    var ligne = ligneActe_(projetId, acte.id);
    if (!ligne) throw new Error('Aucune rédaction demandée pour ce document.');
    if (String(ligne.statut) !== 'en_cours') return etatActe_(projetId, acte.id);

    var res = resultatLotClaude_(cleClaude_(), ligne.lot_id);
    if (res.etat === 'en_cours') return etatActe_(projetId, acte.id);
    if (res.etat === 'erreur') {
      ecrireActe_(projetId, acte.id, { statut: 'erreur', message: 'Rédaction non aboutie : ' + res.motif + '.' });
      return etatActe_(projetId, acte.id);
    }
    var html = extraireBloc_(res.texte, 'document');
    if (!html) {
      ecrireActe_(projetId, acte.id, { statut: 'erreur',
        message: 'Réponse inattendue : le document est absent' + (res.tronque ? ' (longueur maximale atteinte)' : '') + '.' });
      return etatActe_(projetId, acte.id);
    }

    var projet = lireOnglet('Projets').filter(function (r) { return r.id === projetId; })[0] || {};
    var version = (Number(ligne.version) || 0) + 1;
    var dossier = sousDossierCategorie(dossierDuProjet(projetId), acte.categorie);
    var doc = creerGoogleDoc_(acte.titre + ' — ' + (projet.nom || projetId) + ' — projet v' + version,
      mettreEnForme_(html, { titre: acte.titre, bandeau: 'Projet de document' }, projet), dossier.getId());

    ecrireActe_(projetId, acte.id, {
      statut: 'pret', doc_id: doc.id, doc_url: doc.url, version: version,
      a_completer: extraireBloc_(res.texte, 'a_completer').trim().slice(0, 20000),
      message: 'Version ' + version + ' rédigée' + (res.tronque ? ' — attention : longueur maximale atteinte, fin à vérifier' : '') + '.'
    });
    return etatActe_(projetId, acte.id);
  } finally {
    try { verrou.releaseLock(); } catch (ignore) { /* rien */ }
  }
}

/* ==========================================================================
   ENVOIS ET DÉMARCHES — réservés à l'expert

   Suivi de ce qui est transmis aux administrations et organismes (ARS,
   Assurance Maladie, ordres professionnels, greffe, financeurs) : pièces
   retenues, canal, état, accusé de réception, compléments, réponse, relance.
   « Préparer l'envoi » range des copies des pièces dans un dossier daté du
   Drive du client et y crée la lettre d'accompagnement avec son bordereau.
   Rien n'est envoyé par le script : l'expert envoie lui-même, puis consigne
   l'envoi dans l'application.
   ========================================================================== */

var STATUTS_ENVOI_ = ['a_preparer', 'pret', 'envoye', 'accuse', 'complements', 'reponse', 'clos'];
var CANAUX_ENVOI_ = ['courriel', 'teleservice', 'recommande', 'depot'];
var DOSSIER_ENVOIS = '09 — Envois et démarches';
var CHAMPS_ENVOI = {
  destinataire: 'destinataire', objet: 'objet', canal: 'canal', statut: 'statut', courrielDest: 'courriel_dest',
  reference: 'reference', pieces: 'pieces', dossierUrl: 'dossier_url', lettreUrl: 'lettre_url',
  envoyeLe: 'envoye_le', arLe: 'ar_le', relanceLe: 'relance_le', reponse: 'reponse', notes: 'notes', majLe: 'maj_le'
};

function envoiDepuisLigne_(r) {
  var pieces = [];
  try { pieces = JSON.parse(String(r.pieces || '[]')) || []; } catch (e) { pieces = []; }
  var date = function (v) { return v ? iso(v) : ''; };
  return {
    id: String(r.id), destinataire: String(r.destinataire || ''), objet: String(r.objet || ''),
    canal: String(r.canal || 'courriel'), statut: String(r.statut || 'a_preparer'),
    courrielDest: String(r.courriel_dest || ''), reference: String(r.reference || ''), pieces: pieces,
    dossierUrl: String(r.dossier_url || ''), lettreUrl: String(r.lettre_url || ''),
    envoyeLe: date(r.envoye_le), arLe: date(r.ar_le), relanceLe: date(r.relance_le),
    reponse: String(r.reponse || ''), notes: String(r.notes || ''), creeLe: String(r.cree_le || ''), majLe: String(r.maj_le || '')
  };
}

function donneesEnvois_(projets) {
  var parProjet = {};
  projets.forEach(function (p) { parProjet[p.id] = []; });
  lireOnglet('Envois').forEach(function (r) {
    if (parProjet[r.projet_id]) parProjet[r.projet_id].push(envoiDepuisLigne_(r));
  });
  return parProjet;
}

function dateEnvoi_(v) {
  var s = String(v || '').trim();
  if (!s) return '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error('Date non reconnue : ' + s + '.');
  return s;
}

/** Crée ou met à jour un envoi ; renvoie la liste des envois du projet. */
function enregistrerEnvoi(requete) {
  var projetId = String(requete.projetId || '');
  projetLigne_(projetId);
  var e = requete.envoi || {};
  var objet = String(e.objet || '').trim().slice(0, 200);
  var destinataire = String(e.destinataire || '').trim().slice(0, 80);
  if (!objet) throw new Error("L'objet de l'envoi est obligatoire.");
  if (!destinataire) throw new Error('Le destinataire est obligatoire.');
  var canal = String(e.canal || 'courriel');
  if (CANAUX_ENVOI_.indexOf(canal) === -1) throw new Error('Canal inconnu.');
  var statut = String(e.statut || 'a_preparer');
  if (STATUTS_ENVOI_.indexOf(statut) === -1) throw new Error('Statut inconnu.');
  var pieces = (Array.isArray(e.pieces) ? e.pieces : []).slice(0, 40).map(function (x) {
    var url = String(x && x.url || '').trim();
    return { nom: String(x && x.nom || '').trim().slice(0, 200), url: /^https:\/\//.test(url) ? url.slice(0, 500) : '' };
  }).filter(function (x) { return x.nom; });

  var id = String(e.id || '');
  if (id && !/^env[a-z0-9]{6,}$/.test(id)) throw new Error('Identifiant d\'envoi invalide.');
  var existant = id ? lireOnglet('Envois').filter(function (r) { return String(r.projet_id) === projetId && String(r.id) === id; })[0] : null;
  // Un identifiant inconnu est celui d'un nouvel envoi, choisi par l'application.
  if (!id) id = 'env' + nouveauJeton().slice(0, 8);

  var envoyeLe = dateEnvoi_(e.envoyeLe);
  if (statut !== 'a_preparer' && statut !== 'pret' && !envoyeLe) envoyeLe = Utilities.formatDate(new Date(), 'GMT', 'yyyy-MM-dd');
  var maintenant = new Date().toISOString();
  assurerOnglet_('Envois');
  var conf = { onglet: 'Envois', cles: ['projet_id', 'id'], champs: {} };
  Object.keys(CHAMPS_ENVOI).forEach(function (k) { conf.champs[k] = CHAMPS_ENVOI[k]; });
  conf.champs.creeLe = 'cree_le';
  var champs = {
    destinataire: destinataire, objet: objet, canal: canal, statut: statut,
    courrielDest: String(e.courrielDest || '').trim().slice(0, 160), reference: String(e.reference || '').trim().slice(0, 120),
    pieces: JSON.stringify(pieces), envoyeLe: envoyeLe, arLe: dateEnvoi_(e.arLe), relanceLe: dateEnvoi_(e.relanceLe),
    reponse: String(e.reponse || '').trim().slice(0, 2000), notes: String(e.notes || '').trim().slice(0, 2000), majLe: maintenant
  };
  if (!existant) champs.creeLe = maintenant;
  ecrireLigne(conf, [projetId, id], champs);
  return donneesEnvois_([{ id: projetId }])[projetId];
}

function supprimerEnvoi(requete) {
  var projetId = String(requete.projetId || '');
  var feuille = assurerOnglet_('Envois');
  var v = feuille.getDataRange().getValues();
  var iP = v[0].indexOf('projet_id'), iId = v[0].indexOf('id');
  for (var l = v.length - 1; l >= 1; l--) {
    if (String(v[l][iP]) === projetId && String(v[l][iId]) === String(requete.id)) feuille.deleteRow(l + 1);
  }
  return donneesEnvois_([{ id: projetId }])[projetId];
}

/** Nom de fichier libre dans le dossier : ajoute « (2) », « (3) »… si besoin. */
function nomLibre_(dossier, nom) {
  var pris = {};
  var it = dossier.getFiles();
  while (it.hasNext()) pris[it.next().getName()] = true;
  if (!pris[nom]) return nom;
  var base = nom.replace(/(\.[A-Za-z0-9]{1,5})?$/, ''), ext = (nom.match(/(\.[A-Za-z0-9]{1,5})$/) || [''])[0];
  for (var n = 2; n < 100; n++) { if (!pris[base + ' (' + n + ')' + ext]) return base + ' (' + n + ')' + ext; }
  return nom;
}

/**
 * Prépare l'envoi : dossier daté, copies des pièces (photographie de ce qui
 * est transmis), lettre d'accompagnement avec bordereau. L'état passe à
 * « prêt ». Les pièces dont le lien n'est pas un fichier Drive de
 * l'expert ne sont pas copiées et sont signalées.
 */
function preparerEnvoi(requete) {
  var projetId = String(requete.projetId || '');
  var p = projetLigne_(projetId);
  var ligne = lireOnglet('Envois').filter(function (r) { return String(r.projet_id) === projetId && String(r.id) === String(requete.id); })[0];
  if (!ligne) throw new Error('Envoi introuvable.');
  var envoi = envoiDepuisLigne_(ligne);
  var racine = dossierDuProjet(projetId);
  var dossier = null;
  var idDossier = envoi.dossierUrl.match(/[-\w]{25,}/);
  if (idDossier) { try { dossier = DriveApp.getFolderById(idDossier[0]); } catch (x) { dossier = null; } }
  if (!dossier) {
    var parent = null, it = racine.getFolders();
    while (it.hasNext()) { var d = it.next(); if (d.getName() === DOSSIER_ENVOIS) { parent = d; break; } }
    if (!parent) parent = racine.createFolder(DOSSIER_ENVOIS);
    var jour = Utilities.formatDate(new Date(), 'GMT', 'yyyy-MM-dd');
    dossier = parent.createFolder(jour + ' — ' + envoi.destinataire + ' — ' + envoi.objet.slice(0, 60));
  }

  var copiees = [], nonCopiees = [];
  envoi.pieces.forEach(function (x, i) {
    var id = String(x.url || '').match(/[-\w]{25,}/);
    if (!id) { nonCopiees.push(x.nom + ' (aucun fichier du Drive : à joindre vous-même)'); return; }
    try {
      var f = DriveApp.getFileById(id[0]);
      f.makeCopy(nomLibre_(dossier, String(i + 1).replace(/^(\d)$/, '0$1') + ' — ' + x.nom.slice(0, 120)), dossier);
      copiees.push(x.nom);
    } catch (err) { nonCopiees.push(x.nom + ' (fichier inaccessible)'); }
  });

  var titre = nomLibre_(dossier, "Lettre d'accompagnement — " + envoi.objet.slice(0, 80));
  var doc = creerGoogleDoc_(titre, htmlLettreEnvoi_(p, envoi), dossier.getId());

  var champs = { dossierUrl: dossier.getUrl(), lettreUrl: doc.url, majLe: new Date().toISOString() };
  if (envoi.statut === 'a_preparer') champs.statut = 'pret';
  var conf = { onglet: 'Envois', cles: ['projet_id', 'id'], champs: {} };
  Object.keys(CHAMPS_ENVOI).forEach(function (k) { conf.champs[k] = CHAMPS_ENVOI[k]; });
  ecrireLigne(conf, [projetId, envoi.id], champs);
  return { envois: donneesEnvois_([{ id: projetId }])[projetId], copiees: copiees.length, nonCopiees: nonCopiees };
}

function htmlLettreEnvoi_(p, envoi) {
  var e = echapperHtml_;
  var police = 'font-family:Arial,sans-serif;';
  var par = function (t) { return '<p style="' + police + 'font-size:10.5pt;line-height:1.4;text-align:justify;">' + t + '</p>'; };
  var cel = function (t, largeur, tete) {
    return '<td style="' + police + 'font-size:9.5pt;width:' + largeur + ';border:1pt solid ' + COULEURS_PDS.bordure + ';padding:5pt;'
      + (tete ? 'background-color:' + COULEURS_PDS.entete + ';font-weight:bold;' : '') + '">' + t + '</td>';
  };
  var representant = [p.client_nom, p.client_fonction].filter(Boolean).join(', ');
  var lignes = envoi.pieces.map(function (x, i) {
    return '<tr>' + cel(String(i + 1), '8%') + cel(e(x.nom), '92%') + '</tr>';
  }).join('');
  return '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>'
    + '<p style="' + police + 'font-size:10.5pt;"><strong>' + e(p.nom || '') + '</strong><br>' + e(p.ville || '')
    + (representant ? '<br>Représentée par ' + e(representant) : '')
    + (p.client_email ? '<br>' + e(p.client_email) : '') + '</p>'
    + '<p style="' + police + 'font-size:10.5pt;text-align:right;">' + e(envoi.destinataire) + '<br>'
    + (envoi.courrielDest ? e(envoi.courrielDest) : '[adresse à compléter]') + '</p>'
    + '<p style="' + police + 'font-size:10.5pt;text-align:right;">' + e(p.ville || '[lieu]') + ', le [date]</p>'
    + '<p style="' + police + 'font-size:10.5pt;"><strong>Objet : ' + e(envoi.objet) + '</strong>'
    + (envoi.reference ? '<br>Référence : ' + e(envoi.reference) : '') + '<br>Pièces jointes : '
    + envoi.pieces.length + '</p>'
    + par('Madame, Monsieur,')
    + par('Nous avons l\'honneur de vous transmettre, au titre de l\'objet ci-dessus, les pièces énumérées dans le bordereau joint à la présente.')
    + par('Nous restons à votre disposition pour tout complément d\'information et vous remercions de bien vouloir nous accuser réception de ce dossier.')
    + par('Nous vous prions d\'agréer, Madame, Monsieur, l\'expression de nos salutations distinguées.')
    + par('[Nom, prénom et qualité du signataire]<br><br><br>Signature')
    + '<p style="' + police + 'font-size:11.5pt;font-weight:bold;color:' + COULEURS_PDS.titre + ';margin-top:18pt;">BORDEREAU DES PIÈCES TRANSMISES</p>'
    + '<table style="border-collapse:collapse;width:100%;"><tr>' + cel('N°', '8%', true) + cel('Pièce', '92%', true) + '</tr>'
    + (lignes || '<tr>' + cel('', '8%') + cel('[aucune pièce renseignée]', '92%') + '</tr>') + '</table>'
    + '</body></html>';
}

/* ==========================================================================
   FACTURATION — réservée à l'expert

   Devis (copie du devis type de la formule, préremplie), factures d'acompte
   et de solde, paiements, relances. Règlement de toutes les formules :
   60 % à la commande (acceptation du devis), 40 % à la validation du projet
   de santé par l'ARS. Une facture ne se supprime jamais : numérotation
   continue ; elle s'annule. Rien n'est envoyé par le script : l'expert
   envoie les documents lui-même.
   ========================================================================== */

var ECHEANCIER_ = [
  { tranche: 'commande', part: 60, libelle: 'À la commande (acceptation du devis)' },
  { tranche: 'validation_ars', part: 40, libelle: "À la validation du projet de santé par l'ARS" }
];
var PRIX_FORMULES_ = { F1: 5900, F2: 8900, F3: 12500 };
var VALIDITE_DEVIS_JOURS = 30;
var STATUTS_DEVIS_ = ['brouillon', 'envoye', 'accepte', 'refuse', 'expire'];
var STATUTS_FACTURE_ = ['emise', 'payee', 'annulee'];
var EMETTEUR_SERVEUR_DEFAUT = {
  denomination: 'SARL 17 OCTOBRE', nomCommercial: 'ElodiaTech', forme: 'Société à responsabilité limitée', capital: '1 000 €',
  adresse: 'Espace Cartesia, Belle Étoile Nord', codePostal: '97212', ville: 'Saint-Joseph', siret: '921 549 531 00017', ape: '82.11Z',
  rcs: '', tvaIntracom: '', representant: 'Frédéric ARNOBE', qualite: 'Gérant', telephone: '+596 696 41 22 55',
  courriel: 'contact@elodiatech.fr', site: 'www.elodiatech.com', tauxTva: '8,5 %', titulaireCompte: '', iban: '', bic: '', banque: ''
};
var CHAMPS_FACT = {
  type: 'type', numero: 'numero', statut: 'statut', libelle: 'libelle', tranche: 'tranche', montantHt: 'montant_ht', tauxTva: 'taux_tva',
  devisId: 'devis_id', dateDoc: 'date_doc', echeance: 'echeance', accepteLe: 'accepte_le', arsValideLe: 'ars_valide_le', payeLe: 'paye_le',
  modePaiement: 'mode_paiement', relances: 'relances', docUrl: 'doc_url', notes: 'notes', creeLe: 'cree_le', majLe: 'maj_le',
  remisLe: 'remis_le', contratUrl: 'contrat_url', contratSigneLe: 'contrat_signe_le'
};

function arrondi_(n) { return Math.round((Number(n) || 0) * 100) / 100; }

function emetteurFacture_() {
  var e = {};
  Object.keys(EMETTEUR_SERVEUR_DEFAUT).forEach(function (k) { e[k] = EMETTEUR_SERVEUR_DEFAUT[k]; });
  var s = emetteur_() || {};
  Object.keys(s).forEach(function (k) { if (s[k]) e[k] = s[k]; });
  return e;
}

function tauxTva_() {
  var m = String(emetteurFacture_().tauxTva || '').replace(',', '.').match(/\d+(\.\d+)?/);
  return m ? Number(m[0]) : 8.5;
}

function eurosFr_(n) {
  var t = (Math.round(Number(n) * 100) / 100).toFixed(2).split('.');
  return t[0].replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + ',' + t[1] + '\u00a0€';
}

function dateFr_(isoDate) {
  var m = String(isoDate || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? m[3] + '/' + m[2] + '/' + m[1] : '';
}

function aujourdhui_() { return Utilities.formatDate(new Date(), 'GMT', 'yyyy-MM-dd'); }

function ajouterJours_(isoDate, n) {
  var d = new Date(isoDate + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return Utilities.formatDate(d, 'GMT', 'yyyy-MM-dd');
}

function factDepuisLigne_(r) {
  var ht = arrondi_(r.montant_ht), taux = Number(r.taux_tva);
  if (!isFinite(taux) || String(r.taux_tva) === '') taux = 8.5;
  var tva = arrondi_(ht * taux / 100);
  var relances = [];
  try { relances = JSON.parse(String(r.relances || '[]')) || []; } catch (e) { relances = []; }
  var date = function (v) { return v ? iso(v) : ''; };
  return {
    id: String(r.id), type: String(r.type || ''), numero: String(r.numero || ''), statut: String(r.statut || ''), libelle: String(r.libelle || ''),
    tranche: String(r.tranche || ''), montantHt: ht, tauxTva: taux, montantTva: tva, montantTtc: arrondi_(ht + tva), devisId: String(r.devis_id || ''),
    dateDoc: date(r.date_doc), echeance: date(r.echeance), accepteLe: date(r.accepte_le), arsValideLe: date(r.ars_valide_le), payeLe: date(r.paye_le),
    modePaiement: String(r.mode_paiement || ''), relances: relances, docUrl: String(r.doc_url || ''), notes: String(r.notes || ''),
    creeLe: String(r.cree_le || ''), majLe: String(r.maj_le || ''),
    remisLe: date(r.remis_le), contratUrl: String(r.contrat_url || ''), contratSigneLe: date(r.contrat_signe_le)
  };
}

function donneesFacturation_(projets) {
  var parProjet = {};
  projets.forEach(function (p) { parProjet[p.id] = []; });
  lireOnglet('Facturation').forEach(function (r) {
    if (parProjet[r.projet_id]) parProjet[r.projet_id].push(factDepuisLigne_(r));
  });
  return parProjet;
}

function ecrireFact_(projetId, id, champs) {
  assurerOnglet_('Facturation');
  var conf = { onglet: 'Facturation', cles: ['projet_id', 'id'], champs: CHAMPS_FACT };
  champs.majLe = new Date().toISOString();
  ecrireLigne(conf, [projetId, id], champs);
}

function ligneFact_(projetId, id) {
  return lireOnglet('Facturation').filter(function (r) { return String(r.projet_id) === projetId && String(r.id) === String(id); })[0] || null;
}

/** Numéro suivant dans la série (D26-00001 pour les devis, F26-00001 pour les factures), tous clients confondus. */
function numeroSuivant_(type) {
  var an = aujourdhui_().slice(2, 4);
  var prefixe = ({ devis: 'D', appel: 'R' }[type] || 'F') + an;
  var max = 0;
  lireOnglet('Facturation').forEach(function (r) {
    var m = String(r.numero || '').match(new RegExp('^' + prefixe + '-?(\\d+)$'));
    if (m) max = Math.max(max, Number(m[1]));
  });
  return prefixe + '-' + ('00000' + (max + 1)).slice(-5);
}

function remplacementsClient_(p) {
  var nomClient = String(p.nom || '');
  var representant = [p.client_nom, p.client_fonction].filter(Boolean).join(', ');
  return [
    ['\\[Nom de la structure ou du client\\]', nomClient],
    ['\\[nom du projet\\]', nomClient],
    ['\\[commune\\]', String(p.ville || '')],
    ['\\[dénomination ou nom, prénom\\]', nomClient],
    ['\\[nom, prénom ou dénomination\\]', nomClient],
    ['\\[cabinet, société d\'exercice libéral, entreprise individuelle ou société\\]', nomClient],
    ['\\[courriel du client\\]', String(p.client_email || '')],
    ['Représentée par : \\[nom, prénom, qualité\\]', 'Représentée par : ' + representant]
  ];
}

function motifMontant_(n) {
  // « 12 500,00 € » : l'espace des milliers peut être insécable dans le modèle.
  var t = (Math.round(n * 100) / 100).toFixed(2).split('.');
  return t[0].replace(/\B(?=(\d{3})+(?!\d))/g, '[ \\x{00A0}\\x{202F}]') + ',' + t[1];
}

/** Crée le devis : copie du devis type de la formule, préremplie, avec l'échéancier. */
function creerDevis(requete) {
  var projetId = String(requete.projetId || '');
  var p = projetLigne_(projetId);
  var formule = String(p.formule || '');
  if (!PRIX_FORMULES_[formule]) throw new Error('Formule du projet non reconnue.');
  // Un devis non accepté dont la validité est passée est caduc : il est classé « expiré » et ne bloque plus.
  lireOnglet('Facturation').forEach(function (r) {
    if (String(r.projet_id) === projetId && devisExpire_(factDepuisLigne_(r))) ecrireFact_(projetId, String(r.id), { statut: 'expire' });
  });
  var enCours = lireOnglet('Facturation').filter(function (r) {
    return String(r.projet_id) === projetId && r.type === 'devis' && ['brouillon', 'envoye', 'accepte'].indexOf(String(r.statut)) !== -1;
  })[0];
  if (enCours) throw new Error('Un devis est déjà en cours pour ce client (' + enCours.numero + ').');
  var ht = requete.montantHt !== undefined && requete.montantHt !== '' ? arrondi_(requete.montantHt) : PRIX_FORMULES_[formule];
  if (!(ht > 0) || ht > 1000000) throw new Error('Montant HT invalide.');
  var taux = tauxTva_();
  var numero = numeroSuivant_('devis');
  var m = MODELES_TYPES['devis_' + formule];
  var dossier = sousDossierCategorie(dossierDuProjet(projetId), 'Finances');
  var copie = DriveApp.getFileById(m.id).makeCopy('Devis ' + numero + ' — ' + (p.nom || projetId), dossier);
  var doc = DocumentApp.openById(copie.getId());
  var corps = doc.getBody();
  var jour = aujourdhui_();
  var reglement = ECHEANCIER_[0].part + ' % à la signature du dossier contractuel, avant le démarrage de la mission ; ' + ECHEANCIER_[1].part
    + ' % à la validation du projet de santé par l\'ARS ou, au plus tard, ' + DELAI_SOLDE_MOIS + ' mois après la remise du projet de santé finalisé ou le dépôt du dossier (conditions particulières). '
    + 'Factures payables à réception. Offre valable ' + VALIDITE_DEVIS_JOURS + ' jours.';
  var remplacements = remplacementsClient_(p).concat([
    ['D26\\[•••••\\]', numero],
    ['\\[jj/mm/aaaa\\]', dateFr_(jour)],
    ['\\[30\\]', String(VALIDITE_DEVIS_JOURS)],
    ['\\[À réception / selon l.échéancier : à préciser\\]', reglement]
  ]);
  var standard = PRIX_FORMULES_[formule];
  if (ht !== standard) {
    var tvaStd = arrondi_(standard * taux / 100), tvaNew = arrondi_(ht * taux / 100);
    remplacements.push([motifMontant_(standard + tvaStd), (eurosFr_(ht + tvaNew)).replace('\u00a0€', '')]);
    remplacements.push([motifMontant_(tvaStd), eurosFr_(tvaNew).replace('\u00a0€', '')]);
    remplacements.push([motifMontant_(standard), eurosFr_(ht).replace('\u00a0€', '')]);
  }
  remplacements.forEach(function (r) { if (r[1]) corps.replaceText(r[0], r[1]); });
  doc.saveAndClose();

  var id = 'fac' + nouveauJeton().slice(0, 8);
  ecrireFact_(projetId, id, {
    type: 'devis', numero: numero, statut: 'brouillon', libelle: 'Formule ' + formule, tranche: '', montantHt: ht, tauxTva: taux,
    devisId: '', dateDoc: jour, echeance: ajouterJours_(jour, VALIDITE_DEVIS_JOURS), docUrl: copie.getUrl(), creeLe: new Date().toISOString()
  });
  return donneesFacturation_([{ id: projetId }])[projetId];
}

/** Facture de solde : à la validation par l'ARS ou à la date butoir. L'acompte passe par une demande de règlement. */
function creerFacture(requete) {
  var projetId = String(requete.projetId || '');
  var p = projetLigne_(projetId);
  var ligneDevis = ligneFact_(projetId, requete.devisId);
  if (!ligneDevis || ligneDevis.type !== 'devis') throw new Error('Devis introuvable.');
  var devis = factDepuisLigne_(ligneDevis);
  if (devis.statut !== 'accepte') throw new Error('Le devis doit être accepté avant de facturer.');
  var tranche = ECHEANCIER_.filter(function (t) { return t.tranche === String(requete.tranche); })[0];
  if (!tranche) throw new Error('Tranche inconnue.');
  if (tranche.tranche === ECHEANCIER_[0].tranche) {
    throw new Error("L'acompte se demande par une demande de règlement ; la facture d'acompte est émise à l'encaissement.");
  }
  var deja = lireOnglet('Facturation').some(function (r) {
    return String(r.projet_id) === projetId && r.type === 'facture' && String(r.devis_id) === devis.id && String(r.statut) !== 'annulee' && r.tranche === tranche.tranche;
  });
  if (deja) throw new Error('Cette tranche est déjà facturée.');
  var exigible = dateSoldeExigible_(devis);
  if (!exigible) throw new Error("Indiquez la date de validation par l'ARS, ou la date de remise du projet de santé (ou de dépôt du dossier).");
  if (exigible > aujourdhui_()) throw new Error('Le solde sera exigible le ' + dateFr_(exigible) + '.');
  var motif = devis.arsValideLe && devis.arsValideLe <= exigible
    ? "Projet de santé validé par l'ARS le " + dateFr_(devis.arsValideLe)
    : 'Échéance contractuelle : ' + DELAI_SOLDE_MOIS + ' mois après la remise du projet de santé ou le dépôt du dossier, le ' + dateFr_(devis.remisLe) + ' (conditions particulières, article 2)';
  emettreFacture_(projetId, p, devis, tranche, { motifSolde: motif });
  return donneesFacturation_([{ id: projetId }])[projetId];
}

function dateFact_(v) {
  var s = String(v || '').trim();
  if (!s) return '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error('Date non reconnue : ' + s + '.');
  return s;
}

/** Met à jour le suivi d'un devis ou d'une facture : état, dates, paiement, relances. Les montants d'une facture ne changent jamais. */
function enregistrerFacturation(requete) {
  var projetId = String(requete.projetId || '');
  projetLigne_(projetId);
  var d = requete.doc || {};
  var ligne = ligneFact_(projetId, d.id);
  if (!ligne) throw new Error('Document introuvable.');
  var actuel = factDepuisLigne_(ligne);
  var champs = {};
  if (d.statut !== undefined && d.statut !== actuel.statut) {
    var permis = actuel.type === 'devis' ? STATUTS_DEVIS_ : (actuel.type === 'appel' ? STATUTS_APPEL_ : STATUTS_FACTURE_);
    if (permis.indexOf(String(d.statut)) === -1) throw new Error('État non permis pour ce document.');
    if (actuel.type === 'facture' && actuel.statut === 'annulee') throw new Error('Une facture annulée ne se rouvre pas.');
    if (actuel.type === 'appel' && actuel.statut !== 'emis') throw new Error('Cette demande de règlement est close.');
    if (actuel.type === 'devis' && d.statut === 'accepte' && devisExpire_(actuel) && !actuel.contratSigneLe) {
      throw new Error("Devis expiré le " + dateFr_(actuel.echeance) + " : l'offre est caduque (art. 1117 du Code civil). Émettez un nouveau devis.");
    }
    if (actuel.type === 'devis' && actuel.statut === 'accepte' && d.statut !== 'accepte' && lireOnglet('Facturation').some(function (r) {
      return String(r.devis_id) === actuel.id && String(r.statut) !== 'annulee'; })) throw new Error('Des factures existent : le devis ne peut plus changer d\'état.');
    champs.statut = String(d.statut);
    if (d.statut === 'accepte' && !actuel.accepteLe && d.accepteLe === undefined) champs.accepteLe = aujourdhui_();
    if ((d.statut === 'payee' || d.statut === 'regle') && !actuel.payeLe && d.payeLe === undefined) champs.payeLe = aujourdhui_();
  }
  if (d.remisLe !== undefined && actuel.type === 'devis') champs.remisLe = dateFact_(d.remisLe);
  if (d.accepteLe !== undefined && actuel.type === 'devis') champs.accepteLe = dateFact_(d.accepteLe);
  if (d.arsValideLe !== undefined && actuel.type === 'devis') champs.arsValideLe = dateFact_(d.arsValideLe);
  if (d.payeLe !== undefined && actuel.type !== 'devis') champs.payeLe = dateFact_(d.payeLe);
  if (d.echeance !== undefined) champs.echeance = dateFact_(d.echeance);
  if (d.modePaiement !== undefined) champs.modePaiement = String(d.modePaiement).slice(0, 60);
  if (d.notes !== undefined) champs.notes = String(d.notes).slice(0, 2000);
  if (d.relances !== undefined) {
    champs.relances = JSON.stringify((Array.isArray(d.relances) ? d.relances : []).slice(0, 10).map(function (x) {
      return { date: dateFact_(x && x.date), niveau: Math.min(3, Math.max(1, Number(x && x.niveau) || 1)) };
    }));
  }
  if (actuel.type === 'facture' && champs.statut === 'payee' && !(champs.payeLe || actuel.payeLe)) throw new Error('Date de paiement obligatoire.');
  if (champs.payeLe && champs.payeLe > aujourdhui_()) throw new Error('La date d\'encaissement ne peut pas être future.');
  ecrireFact_(projetId, actuel.id, champs);
  // Acompte encaissé : la facture d'acompte est émise, acquittée.
  if (actuel.type === 'appel' && champs.statut === 'regle') {
    var devisA = factDepuisLigne_(ligneFact_(projetId, actuel.devisId));
    emettreFacture_(projetId, projetLigne_(projetId), devisA, ECHEANCIER_[0], {
      payeLe: champs.payeLe || actuel.payeLe || aujourdhui_(), modePaiement: champs.modePaiement || actuel.modePaiement || 'Virement'
    });
  }
  return donneesFacturation_([{ id: projetId }])[projetId];
}

/** Seuls un devis non accepté ou refusé se supprime ; une facture s'annule. */
function supprimerFacturation(requete) {
  var projetId = String(requete.projetId || '');
  var ligne = ligneFact_(projetId, requete.id);
  if (!ligne) throw new Error('Document introuvable.');
  if (ligne.type !== 'devis' || ['brouillon', 'refuse', 'expire'].indexOf(String(ligne.statut)) === -1) {
    throw new Error('Seul un devis en brouillon ou refusé se supprime. Une facture s\'annule : la numérotation reste continue.');
  }
  var feuille = assurerOnglet_('Facturation');
  var v = feuille.getDataRange().getValues();
  var iP = v[0].indexOf('projet_id'), iId = v[0].indexOf('id');
  for (var l = v.length - 1; l >= 1; l--) {
    if (String(v[l][iP]) === projetId && String(v[l][iId]) === String(requete.id)) feuille.deleteRow(l + 1);
  }
  return donneesFacturation_([{ id: projetId }])[projetId];
}

function htmlFacture_(p, em, f, devis, tranche, acompteHt) {
  var e = echapperHtml_;
  var police = 'font-family:Arial,sans-serif;';
  var bord = 'border:1pt solid ' + COULEURS_PDS.bordure + ';padding:5pt;';
  var cel = function (t, larg, tete, droite) {
    return '<td style="' + police + 'font-size:9.5pt;width:' + larg + ';' + bord + (tete ? 'background-color:' + COULEURS_PDS.entete + ';font-weight:bold;' : '')
      + (droite ? 'text-align:right;' : '') + '">' + t + '</td>';
  };
  var par = function (t) { return '<p style="' + police + 'font-size:9.5pt;line-height:1.35;">' + t + '</p>'; };
  var tva = arrondi_(f.montantHt * f.tauxTva / 100), ttc = arrondi_(f.montantHt + tva);
  var adresseClient = [p.adresse, [p.code_postal, p.ville].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  var representant = [p.client_nom, p.client_fonction].filter(Boolean).join(', ');
  var aCompleter = function (v) { return v ? e(v) : '[à compléter]'; };
  var lignes = '';
  if (tranche.tranche === ECHEANCIER_[0].tranche) {
    lignes = '<tr>' + cel('Acompte de ' + tranche.part + ' % à la commande — Devis ' + e(devis.numero) + ' (' + e(devis.libelle) + ')<br>Montant total du devis : ' + eurosFr_(devis.montantHt) + ' HT', '70%')
      + cel(eurosFr_(f.montantHt), '30%', false, true) + '</tr>';
  } else {
    lignes = '<tr>' + cel('Solde de ' + tranche.part + ' % — Devis ' + e(devis.numero) + ' (' + e(devis.libelle) + ')<br>' + e(f.motifSolde || ("Projet de santé validé par l'ARS le " + dateFr_(devis.arsValideLe)))
      + '<br>Montant total du devis : ' + eurosFr_(devis.montantHt) + ' HT, dont acompte déjà facturé : ' + eurosFr_(acompteHt) + ' HT', '70%')
      + cel(eurosFr_(f.montantHt), '30%', false, true) + '</tr>';
  }
  var banque = em.iban
    ? '<br>Titulaire : ' + aCompleter(em.titulaireCompte || em.denomination) + '<br>IBAN : ' + e(em.iban) + (em.bic ? ' — BIC : ' + e(em.bic) : '') + (em.banque ? ' (' + e(em.banque) + ')' : '')
    : '<br>Coordonnées bancaires : [à compléter dans la fiche Société émettrice]';
  return '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>'
    + '<p style="' + police + 'font-size:20pt;font-weight:bold;color:' + COULEURS_PDS.titre + ';">' + (f.appel ? 'DEMANDE DE RÈGLEMENT' : 'FACTURE') + '</p>'
    + (f.appel ? '<p style="' + police + 'font-size:9.5pt;color:#5b6b7b;">Ce document n\'est pas une facture. La facture d\'acompte, acquittée, vous sera adressée à réception du règlement.</p>' : '')
    + '<p style="' + police + 'font-size:10.5pt;"><strong>N° ' + e(f.numero) + '</strong> — ' + e(f.libelle) + '<br>Date : ' + dateFr_(f.dateDoc) + ' — Échéance : à réception (' + dateFr_(f.echeance) + ')</p>'
    + '<table style="border-collapse:collapse;width:100%;"><tr>'
    + '<td style="' + police + 'font-size:9.5pt;width:50%;vertical-align:top;' + bord + '"><strong>ÉMETTEUR</strong><br><strong>' + e(em.nomCommercial) + '</strong> — ' + e(em.denomination) + '<br>'
    + e(em.forme) + ', capital ' + e(em.capital) + '<br>' + e(em.adresse) + '<br>' + e(em.codePostal) + ' ' + e(em.ville) + '<br>SIRET ' + e(em.siret) + ' — APE ' + e(em.ape)
    + '<br>RCS : ' + aCompleter(em.rcs) + '<br>TVA intracommunautaire : ' + aCompleter(em.tvaIntracom) + '<br>' + e(em.telephone) + ' — ' + e(em.courriel) + '</td>'
    + '<td style="' + police + 'font-size:9.5pt;width:50%;vertical-align:top;' + bord + '"><strong>CLIENT</strong><br><strong>' + e(p.nom || '') + '</strong><br>'
    + (representant ? 'Représentée par : ' + e(representant) + '<br>' : '') + (adresseClient ? e(adresseClient) + '<br>' : '') + (p.client_email ? e(p.client_email) : '') + '</td></tr></table>'
    + '<p style="' + police + 'font-size:9.5pt;"> </p>'
    + '<table style="border-collapse:collapse;width:100%;"><tr>' + cel('Désignation', '70%', true) + cel('Montant HT', '30%', true, true) + '</tr>' + lignes + '</table>'
    + '<table style="border-collapse:collapse;width:100%;margin-top:6pt;"><tr>' + cel('', '60%') + cel('Total HT', '20%', true) + cel(eurosFr_(f.montantHt), '20%', false, true) + '</tr>'
    + '<tr>' + cel('', '60%') + cel('TVA ' + String(f.tauxTva).replace('.', ',') + ' %', '20%', true) + cel(eurosFr_(tva), '20%', false, true) + '</tr>'
    + '<tr>' + cel('', '60%') + cel('<strong>TOTAL TTC</strong>', '20%', true) + cel('<strong>' + eurosFr_(ttc) + '</strong>', '20%', false, true) + '</tr></table>'
    + (f.payeLe ? par('<strong>Facture acquittée</strong> le ' + dateFr_(f.payeLe) + (f.modePaiement ? ' (' + e(f.modePaiement) + ')' : '') + '.')
      : par('<strong>Règlement</strong> : par virement bancaire, à réception ' + (f.appel ? 'de la présente demande, en rappelant sa référence ' + e(f.numero) : 'de la facture') + '.' + banque))
    + par('<strong>Conditions</strong> : pas d\'escompte pour paiement anticipé. En cas de retard de paiement : intérêts de retard égaux à trois fois le taux d\'intérêt légal en vigueur, '
      + 'et indemnité forfaitaire pour frais de recouvrement de 40 €.')
    + '<p style="' + police + 'font-size:8.5pt;color:#5b6b7b;text-align:center;">' + e(em.nomCommercial) + ', nom commercial de ' + e(em.denomination) + ' — ' + e(em.adresse) + ', ' + e(em.codePostal) + ' ' + e(em.ville)
    + ' — SIRET ' + e(em.siret) + '</p></body></html>';
}

/* ==========================================================================
   PARCOURS CONTRACTUEL : DOSSIER À SIGNER, APPEL D'ACOMPTE, CLÔTURE

   1. Le devis est envoyé ; il est valable VALIDITE_DEVIS_JOURS jours, après
      quoi l'offre est caduque (art. 1117 du Code civil) : un nouveau devis
      est alors émis.
   2. Le dossier contractuel réunit en un seul document, signé une seule fois :
      les conditions particulières, le devis, le mandat d'accompagnement
      (conditions générales), l'accord de confidentialité et le mandat
      administratif. Sa signature complète vaut acceptation du devis.
   3. La demande de règlement de l'acompte n'est pas une facture ; la facture
      d'acompte, acquittée, est émise à l'encaissement.
   4. Le solde est exigible à la validation du projet de santé par l'ARS ou,
      au plus tard, DELAI_SOLDE_MOIS mois après la remise du projet de santé
      finalisé (formule F1) ou le dépôt du dossier complet (F2, F3).
   5. À la clôture : procès-verbal de fin de mission et accès client fermé.
   ========================================================================== */

var DELAI_SOLDE_MOIS = 3;
var STATUTS_APPEL_ = ['emis', 'regle', 'annule'];

function ajouterMois_(isoDate, n) {
  var d = new Date(isoDate + 'T00:00:00Z');
  var jour = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  var dernier = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(jour, dernier));
  return Utilities.formatDate(d, 'GMT', 'yyyy-MM-dd');
}

/** Date à laquelle le solde devient exigible, ou '' si rien ne le déclenche encore. */
function dateSoldeExigible_(devis) {
  var butoir = devis.remisLe ? ajouterMois_(devis.remisLe, DELAI_SOLDE_MOIS) : '';
  if (devis.arsValideLe && (!butoir || devis.arsValideLe <= butoir)) return devis.arsValideLe;
  return butoir;
}

function devisExpire_(devis) {
  return devis.type === 'devis' && ['brouillon', 'envoye'].indexOf(devis.statut) !== -1 && !!devis.echeance && aujourdhui_() > devis.echeance;
}

function idFichierDrive_(url) {
  var m = String(url || '').match(/\/d\/([-\w]{20,})/) || String(url || '').match(/[?&]id=([-\w]{20,})/);
  return m ? m[1] : '';
}

/** Recopie à la fin de `cible` le corps d'un Google Docs (paragraphes, tableaux, listes, sauts de page). */
function ajouterCorps_(cible, sourceId) {
  var src = DocumentApp.openById(sourceId).getBody();
  var T = DocumentApp.ElementType;
  for (var i = 0; i < src.getNumChildren(); i++) {
    var el = src.getChild(i).copy();
    var t = el.getType();
    if (t === T.PARAGRAPH) cible.appendParagraph(el);
    else if (t === T.TABLE) cible.appendTable(el);
    else if (t === T.LIST_ITEM) cible.appendListItem(el);
    else if (t === T.PAGE_BREAK) cible.appendPageBreak(el);
    else if (t === T.HORIZONTAL_RULE) cible.appendHorizontalRule();
  }
}

function htmlConditionsParticulieres_(p, em, devis) {
  var e = echapperHtml_;
  var police = 'font-family:Arial,sans-serif;';
  var titre = function (t) { return '<p style="' + police + 'font-size:12pt;font-weight:bold;color:' + COULEURS_PDS.titre + ';margin-top:10pt;">' + t + '</p>'; };
  var par = function (t) { return '<p style="' + police + 'font-size:10pt;line-height:1.4;text-align:justify;">' + t + '</p>'; };
  var acompteHt = arrondi_(devis.montantHt * ECHEANCIER_[0].part / 100);
  var soldeHt = arrondi_(devis.montantHt - acompteHt);
  var ttc = function (ht) { return eurosFr_(arrondi_(ht * (1 + devis.tauxTva / 100))); };
  var formule = String(p.formule || '');
  var remise = formule === 'F1'
    ? 'la remise au Client du projet de santé finalisé'
    : 'le dépôt auprès de l\'Agence régionale de santé du dossier complet comprenant le projet de santé';
  var representant = [p.client_nom, p.client_fonction].filter(Boolean).join(', ');
  return '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>'
    + '<p style="' + police + 'font-size:20pt;font-weight:bold;color:' + COULEURS_PDS.titre + ';">DOSSIER CONTRACTUEL</p>'
    + '<p style="' + police + 'font-size:11pt;"><strong>' + e(p.nom || '') + '</strong> — Devis n° ' + e(devis.numero) + ' du ' + dateFr_(devis.dateDoc)
    + ' — ' + e(devis.libelle) + '</p>'
    + par('Le présent dossier réunit, dans cet ordre : 1. les conditions particulières ; 2. le devis n° ' + e(devis.numero) + ' ; 3. le mandat d\'accompagnement (conditions générales de prestation) ; '
      + '4. l\'accord de confidentialité et son annexe 1 ; 5. le mandat administratif. <strong>Il est signé une seule fois, électroniquement, par le Client et par ElodiaTech. '
      + 'Cette signature unique vaut acceptation de chacun de ces documents.</strong>')
    + titre('CONDITIONS PARTICULIÈRES')
    + par('<strong>Entre</strong> ' + e(p.nom || '[Client]') + (representant ? ', représenté(e) par ' + e(representant) : '') + ', ci-après « le Client », <strong>et</strong> '
      + e(em.denomination) + ', exerçant sous le nom commercial ' + e(em.nomCommercial) + ', SIRET ' + e(em.siret) + ', ' + e(em.adresse) + ', ' + e(em.codePostal) + ' ' + e(em.ville)
      + ', représentée par ' + e(em.representant) + ', ' + e(String(em.qualite || '').toLowerCase()) + ', ci-après « ElodiaTech ».')
    + titre('Article 1 — Objet et ordre des documents')
    + par('Les présentes conditions particulières précisent et, en cas de contradiction, priment le mandat d\'accompagnement pour les points qu\'elles traitent. '
      + 'Pour le reste, l\'ordre de priorité fixé à l\'article 1 du mandat d\'accompagnement s\'applique.')
    + titre('Article 2 — Prix et échéancier')
    + par('Le prix de la mission est de <strong>' + eurosFr_(devis.montantHt) + ' HT</strong>, soit ' + ttc(devis.montantHt) + ' TTC (TVA ' + String(devis.tauxTva).replace('.', ',') + ' %). Il est payé en deux tranches :')
    + par('— <strong>Acompte de ' + ECHEANCIER_[0].part + ' %</strong>, soit ' + eurosFr_(acompteHt) + ' HT (' + ttc(acompteHt) + ' TTC), exigible à la signature du présent dossier. '
      + 'La mission démarre à son encaissement. La demande de règlement adressée au Client n\'est pas une facture ; la facture d\'acompte, acquittée, est émise à l\'encaissement.')
    + par('— <strong>Solde de ' + ECHEANCIER_[1].part + ' %</strong>, soit ' + eurosFr_(soldeHt) + ' HT (' + ttc(soldeHt) + ' TTC), exigible à la première des deux dates suivantes : '
      + 'la validation du projet de santé par l\'Agence régionale de santé, ou <strong>' + DELAI_SOLDE_MOIS + ' mois après ' + remise + '</strong>. '
      + 'La mission étant de moyens (article 2 du mandat d\'accompagnement), la décision de l\'organisme et la durée de son instruction n\'affectent pas l\'exigibilité du solde.')
    + par('Les factures sont payables à réception, par virement. Le Client pourra être invité à régler le solde par prélèvement SEPA : ce mode de paiement ne s\'applique '
      + 'qu\'après la signature par le Client d\'un mandat de prélèvement SEPA distinct, et chaque prélèvement est précédé d\'une notification de son montant et de sa date au moins 5 jours ouvrés à l\'avance.')
    + par('Tout retard de paiement entraîne de plein droit les pénalités et l\'indemnité forfaitaire prévues à l\'article 8 du mandat d\'accompagnement (art. L441-10 et D441-5 du Code de commerce).')
    + titre('Article 3 — Formation du contrat et validité de l\'offre')
    + par('Le devis est valable ' + VALIDITE_DEVIS_JOURS + ' jours à compter de son émission, soit jusqu\'au ' + dateFr_(devis.echeance) + '. Passé ce délai, l\'offre est caduque (art. 1117 du Code civil) : '
      + 'un nouveau devis, éventuellement actualisé, est émis. Le contrat est formé à la signature du présent dossier par les deux parties.')
    + titre('Article 4 — Espace de suivi en ligne')
    + par('ElodiaTech met à la disposition du Client un espace de suivi en ligne, accessible par un lien personnel réservé aux membres de son équipe. Le Client veille à la confidentialité de ce lien. '
      + 'L\'accès est fermé à la clôture de la mission. Avant cette date, le Client télécharge les documents qu\'il souhaite conserver ; ElodiaTech lui remet sur demande, '
      + 'dans les 30 jours suivant la clôture, une copie des livrables payés et des pièces qu\'il a fournies.')
    + titre('Article 5 — Fin de mission')
    + par('La mission prend fin à la remise des livrables définitifs et au paiement du solde. ElodiaTech adresse au Client un procès-verbal de fin de mission. '
      + 'Le Client dispose de 10 jours ouvrés pour formuler des réserves écrites et motivées ; à défaut, la mission est réputée achevée et acceptée.')
    + titre('Article 6 — Données personnelles')
    + par('Les données nécessaires à la gestion de la mission sont conservées pendant la durée de la relation contractuelle puis cinq ans (prescription de droit commun, art. 2224 du Code civil) ; '
      + 'les pièces comptables, dix ans (art. L123-22 du Code de commerce). Les droits prévus par le RGPD s\'exercent auprès de ' + e(em.courriel || 'contact@elodiatech.fr') + '.')
    + titre('Article 7 — Signature électronique')
    + par('Le présent dossier est signé par voie électronique. Chaque signataire reçoit un lien personnel, consulte le document en PDF, saisit son nom et l\'approuve ; l\'horodatage et l\'empreinte '
      + 'du document sont consignés dans un certificat de signature. Cette signature électronique a la même valeur que la signature manuscrite (art. 1366 et 1367 du Code civil).')
    + '</body></html>';
}

/** Dossier contractuel unique, à faire signer une seule fois. */
function genererDossierContractuel(requete) {
  var projetId = String(requete.projetId || '');
  var p = projetLigne_(projetId);
  var ligne = ligneFact_(projetId, requete.devisId);
  if (!ligne || ligne.type !== 'devis') throw new Error('Devis introuvable.');
  var devis = factDepuisLigne_(ligne);
  if (['refuse', 'expire'].indexOf(devis.statut) !== -1 || devisExpire_(devis)) throw new Error('Ce devis n\'est plus valable : émettez un nouveau devis.');
  if (devis.contratSigneLe) throw new Error('Le dossier contractuel de ce devis est déjà signé.');
  var em = emetteurFacture_();
  var dossier = sousDossierCategorie(dossierDuProjet(projetId), 'Juridique');
  var nom = 'Dossier contractuel — Devis ' + devis.numero + ' — ' + (p.nom || projetId);
  var cible = creerGoogleDoc_(nom, htmlConditionsParticulieres_(p, em, devis), dossier.getId());
  var doc = DocumentApp.openById(cible.id);
  var corps = doc.getBody();
  var parties = [idFichierDrive_(devis.docUrl), MODELES_TYPES.mandat_accompagnement.id, MODELES_TYPES.accord_confidentialite.id, MODELES_TYPES.mandat_administratif.id];
  parties.forEach(function (id) {
    if (!id) return;
    corps.appendPageBreak();
    ajouterCorps_(corps, id);
  });
  var accepte = 'par la signature du dossier contractuel';
  remplacementsClient_(p).concat([
    ['n° \\x{2026}+ du \\x{2026}/\\x{2026}/\\x{2026}+', 'n° ' + devis.numero + ' du ' + dateFr_(devis.dateDoc)],
    ['Accepté le \\x{2026}/\\x{2026}/\\x{2026}+', 'Accepté ' + accepte],
    ['accepté le \\x{2026}/\\x{2026}/\\x{2026}+', 'accepté ' + accepte]
  ]).forEach(function (r) { if (r[1]) corps.replaceText(r[0], r[1]); });
  doc.saveAndClose();

  ecrireFact_(projetId, devis.id, { contratUrl: cible.url });
  var docId = 'doc' + nouveauJeton().slice(0, 8);
  ecrireLigne(ECRITURE.documents, [projetId, docId], {
    nom: nom, cat: 'Juridique', type: 'gdoc', date: aujourdhui_(), auteur: 'ElodiaTech', url: cible.url, piece: ''
  });
  return {
    facturation: donneesFacturation_([{ id: projetId }])[projetId],
    document: { id: docId, nom: nom, cat: 'Juridique', type: 'gdoc', date: aujourdhui_(), auteur: 'ElodiaTech', url: cible.url, piece: '' }
  };
}

/** Le dossier contractuel d'un devis est entièrement signé : le devis est accepté. */
function contratSigne_(projetId, docId) {
  lireOnglet('Facturation').forEach(function (r) {
    if (String(r.projet_id) !== projetId || r.type !== 'devis' || idFichierDrive_(r.contrat_url) !== docId) return;
    var champs = { contratSigneLe: aujourdhui_() };
    if (['brouillon', 'envoye', 'expire'].indexOf(String(r.statut)) !== -1) champs.statut = 'accepte';
    if (!r.accepte_le) champs.accepteLe = aujourdhui_();
    ecrireFact_(projetId, String(r.id), champs);
  });
}

/** Demande de règlement de l'acompte : ce n'est pas une facture. */
function creerAppelAcompte(requete) {
  var projetId = String(requete.projetId || '');
  var p = projetLigne_(projetId);
  var ligne = ligneFact_(projetId, requete.devisId);
  if (!ligne || ligne.type !== 'devis') throw new Error('Devis introuvable.');
  var devis = factDepuisLigne_(ligne);
  if (devis.statut !== 'accepte') throw new Error('Le devis doit être accepté (dossier contractuel signé) avant la demande d\'acompte.');
  var existants = lireOnglet('Facturation').filter(function (r) {
    return String(r.projet_id) === projetId && String(r.devis_id) === devis.id && String(r.statut) !== 'annule' && String(r.statut) !== 'annulee'
      && (r.type === 'appel' || (r.type === 'facture' && r.tranche === ECHEANCIER_[0].tranche));
  });
  if (existants.length) throw new Error('Une demande ou une facture d\'acompte existe déjà pour ce devis.');
  var tranche = ECHEANCIER_[0];
  var ht = arrondi_(devis.montantHt * tranche.part / 100);
  var jour = aujourdhui_();
  var numero = numeroSuivant_('appel');
  var libelle = 'Demande de règlement — acompte ' + tranche.part + ' %';
  var fact = { numero: numero, libelle: libelle, tranche: tranche.tranche, montantHt: ht, tauxTva: devis.tauxTva, dateDoc: jour, echeance: jour, appel: true };
  var dossier = sousDossierCategorie(dossierDuProjet(projetId), 'Finances');
  var doc = creerGoogleDoc_('Demande de règlement ' + numero + ' — ' + (p.nom || projetId), htmlFacture_(p, emetteurFacture_(), fact, devis, tranche, ht), dossier.getId());
  ecrireFact_(projetId, 'fac' + nouveauJeton().slice(0, 8), {
    type: 'appel', numero: numero, statut: 'emis', libelle: libelle, tranche: tranche.tranche, montantHt: ht, tauxTva: devis.tauxTva,
    devisId: devis.id, dateDoc: jour, echeance: jour, docUrl: doc.url, creeLe: new Date().toISOString()
  });
  return donneesFacturation_([{ id: projetId }])[projetId];
}

/** Émet une facture d'une tranche ; `opts.payeLe` la crée acquittée (facture d'acompte à l'encaissement). */
function emettreFacture_(projetId, p, devis, tranche, opts) {
  opts = opts || {};
  var premiere = ECHEANCIER_[0];
  var acompteHt = arrondi_(devis.montantHt * premiere.part / 100);
  var ht = tranche.tranche === premiere.tranche ? acompteHt : arrondi_(devis.montantHt - acompteHt);
  var jour = aujourdhui_();
  var numero = numeroSuivant_('facture');
  var libelle = (tranche.tranche === premiere.tranche ? 'Facture d\'acompte' : 'Facture de solde') + ' — ' + tranche.part + ' %';
  var fact = { numero: numero, libelle: libelle, tranche: tranche.tranche, montantHt: ht, tauxTva: devis.tauxTva, dateDoc: jour, echeance: jour,
               payeLe: opts.payeLe || '', modePaiement: opts.modePaiement || '', motifSolde: opts.motifSolde || '' };
  var dossier = sousDossierCategorie(dossierDuProjet(projetId), 'Finances');
  var doc = creerGoogleDoc_('Facture ' + numero + ' — ' + (p.nom || projetId), htmlFacture_(p, emetteurFacture_(), fact, devis, tranche, acompteHt), dossier.getId());
  ecrireFact_(projetId, 'fac' + nouveauJeton().slice(0, 8), {
    type: 'facture', numero: numero, statut: opts.payeLe ? 'payee' : 'emise', libelle: libelle, tranche: tranche.tranche, montantHt: ht, tauxTva: devis.tauxTva,
    devisId: devis.id, dateDoc: jour, echeance: jour, payeLe: opts.payeLe || '', modePaiement: opts.modePaiement || '', docUrl: doc.url, creeLe: new Date().toISOString()
  });
}

/* --- Clôture de la mission --- */

function ecrireProjet_(projetId, champs) {
  var feuille = assurerOnglet_('Projets');
  var v = feuille.getDataRange().getValues();
  var h = v[0].map(String);
  for (var l = 1; l < v.length; l++) {
    if (String(v[l][h.indexOf('id')]) !== projetId) continue;
    Object.keys(champs).forEach(function (k) {
      var c = h.indexOf(k);
      if (c >= 0) feuille.getRange(l + 1, c + 1).setValue(champs[k]);
    });
    return;
  }
  throw new Error('Projet introuvable.');
}

function htmlPvFinMission_(p, em, devis, livrables, jour) {
  var e = echapperHtml_;
  var police = 'font-family:Arial,sans-serif;';
  var par = function (t) { return '<p style="' + police + 'font-size:10pt;line-height:1.4;text-align:justify;">' + t + '</p>'; };
  var representant = [p.client_nom, p.client_fonction].filter(Boolean).join(', ');
  return '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>'
    + '<p style="' + police + 'font-size:18pt;font-weight:bold;color:' + COULEURS_PDS.titre + ';">PROCÈS-VERBAL DE FIN DE MISSION</p>'
    + par('<strong>Client :</strong> ' + e(p.nom || '') + (representant ? ', représenté(e) par ' + e(representant) : '') + '<br><strong>Prestataire :</strong> '
      + e(em.nomCommercial) + ' (' + e(em.denomination) + '), représentée par ' + e(em.representant))
    + par('<strong>Mission :</strong> ' + (devis ? e(devis.libelle) + ' — devis n° ' + e(devis.numero) + ' du ' + dateFr_(devis.dateDoc) : '[devis à préciser]')
      + (devis && devis.accepteLe ? ', accepté le ' + dateFr_(devis.accepteLe) : '') + '<br><strong>Date de fin de mission :</strong> ' + dateFr_(jour))
    + par('<strong>Livrables remis</strong>')
    + (livrables.length
      ? '<ul>' + livrables.map(function (x) { return '<li style="' + police + 'font-size:10pt;">' + e(x) + '</li>'; }).join('') + '</ul>'
      : par('[liste des livrables à compléter]'))
    + par('ElodiaTech constate l\'achèvement de la mission. Le Client dispose de <strong>10 jours ouvrés</strong> à compter de la réception du présent procès-verbal pour formuler '
      + 'des réserves écrites et motivées ; à défaut, la mission est réputée achevée et acceptée (conditions particulières, article 5).')
    + par('L\'accès à l\'espace de suivi en ligne est fermé à la date de fin de mission. Sur demande dans les 30 jours, ElodiaTech remet au Client une copie des livrables payés et des pièces fournies. '
      + 'Les obligations de confidentialité se poursuivent pendant la durée prévue à l\'accord de confidentialité.')
    + par('Fait le ' + dateFr_(jour) + '.<br><br><strong>Pour le Client</strong> : ' + e(representant || '……………………') + '<br><br><strong>Pour ElodiaTech</strong> : ' + e(em.representant))
    + '</body></html>';
}

/** Clôture : procès-verbal, accès client fermé. Sans `force`, refuse tant que le solde n'est pas payé. */
function cloturerMission(requete) {
  var projetId = String(requete.projetId || '');
  var p = projetLigne_(projetId);
  if (String(p.statut_mission || '') === 'terminee') throw new Error('La mission est déjà clôturée.');
  var fact = donneesFacturation_([{ id: projetId }])[projetId];
  var devis = fact.filter(function (d) { return d.type === 'devis' && d.statut === 'accepte'; }).slice(-1)[0] || null;
  var solde = devis ? fact.filter(function (f) { return f.type === 'facture' && f.devisId === devis.id && f.tranche === ECHEANCIER_[1].tranche && f.statut !== 'annulee'; })[0] : null;
  if (!requete.force) {
    var manque = [];
    if (!devis) manque.push('aucun devis accepté');
    else if (!solde) manque.push('facture de solde non émise');
    else if (solde.statut !== 'payee') manque.push('solde non encaissé');
    if (manque.length) throw new Error('Clôture impossible : ' + manque.join(', ') + '. Confirmez la clôture forcée si vous le souhaitez.');
  }
  var titres = {};
  lireOnglet('Catalogue').forEach(function (c) { titres[String(c.prestation_id)] = String(c.titre || ''); });
  var livrables = lireOnglet('Prestations').filter(function (r) { return String(r.projet_id) === projetId && String(r.statut) === 'valide'; })
    .map(function (r) { return titres[String(r.prestation_id)] || String(r.prestation_id); });
  var jour = aujourdhui_();
  var dossier = sousDossierCategorie(dossierDuProjet(projetId), 'Juridique');
  var nom = 'Procès-verbal de fin de mission — ' + (p.nom || projetId);
  var doc = creerGoogleDoc_(nom, htmlPvFinMission_(p, emetteurFacture_(), devis, livrables, jour), dossier.getId());
  var docId = 'doc' + nouveauJeton().slice(0, 8);
  ecrireLigne(ECRITURE.documents, [projetId, docId], { nom: nom, cat: 'Juridique', type: 'gdoc', date: jour, auteur: 'ElodiaTech', url: doc.url, piece: '' });
  ecrireProjet_(projetId, { statut_mission: 'terminee', clos_le: jour, jeton: '' });
  return { pv: { id: docId, nom: nom, url: doc.url, date: jour }, closLe: jour };
}

/** Réouverture : la mission repart ; un nouveau lien client doit être créé. */
function rouvrirMission(requete) {
  var projetId = String(requete.projetId || '');
  projetLigne_(projetId);
  ecrireProjet_(projetId, { statut_mission: '', clos_le: '' });
  return { ok: true };
}

/* ==========================================================================
   UTILITAIRES
   ========================================================================== */
function lireOnglet(nom) {
  var feuille = SpreadsheetApp.getActive().getSheetByName(nom);
  if (!feuille) return [];
  var valeurs = feuille.getDataRange().getValues();
  if (valeurs.length < 2) return [];
  var entetes = valeurs[0].map(function (h) { return String(h).trim(); });
  return valeurs.slice(1)
    .filter(function (l) { return l.join('').trim() !== ''; })
    .map(function (l) {
      var obj = {};
      entetes.forEach(function (h, i) { obj[h] = l[i]; });
      return obj;
    });
}

function iso(valeur) {
  if (!valeur) return '';
  if (valeur instanceof Date) return Utilities.formatDate(valeur, 'GMT', 'yyyy-MM-dd');
  return String(valeur).slice(0, 10);
}

function json(objet) {
  return ContentService.createTextOutput(JSON.stringify(objet))
    .setMimeType(ContentService.MimeType.JSON);
}
