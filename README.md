# ElodiaTech — Plateforme Projets de Santé

Application de pilotage des projets de santé pour **maisons de santé pluriprofessionnelles (MSP)** et
**centres de santé (CDS)**, avec deux espaces distincts :

- **Espace client** — le porteur de projet suit l'avancement réel de son dossier, consulte les livrables
  et valide ce qui attend son retour.
- **Espace expert** — le consultant ElodiaTech pilote son portefeuille de projets, fait évoluer chaque
  prestation et administre le périmètre d'intervention.

Le cœur de l'application est **l'offre souscrite** : la formule choisie par le client détermine
automatiquement les lots de travail activés, les prestations à conduire, les livrables attendus
et les modules visibles dans la navigation.

---

## Démarrage

Aucune installation, aucune dépendance à construire. Ouvrez `index.html` dans un navigateur.

Pour un service local (recommandé) :

```bash
npx --yes serve plateforme-projet-sante
```

Publication sur GitHub Pages : poussez le dossier tel quel et activez Pages sur la branche voulue.

---

## Les trois formules

| | Formule 1 | Formule 2 | Formule 3 |
|---|---|---|---|
| **Intitulé** | Projet de santé | Création complète | Création & déploiement Premium |
| **Tarif** | À partir de 5 900 € HT | À partir de 8 900 € HT | À partir de 12 500 € HT |
| **Lots couverts** | 2 | 6 | 8 |
| **Prestations** | 16 | 28 | 34 |
| **Durée indicative** | 4 mois | 8 mois | 12 mois |

### Les 8 lots de travail

| Lot | Intitulé | F1 | F2 | F3 |
|---|---|:--:|:--:|:--:|
| L0 | Cadrage & démarrage | ✅ | ✅ | ✅ |
| LA | Projet de santé | ✅ | ✅ | ✅ |
| LB | Structuration juridique & dossier ARS | — | ✅ | ✅ |
| LC | Financements & subventions (dont ACI) | — | ✅ | ✅ |
| LD | Conventions & partenariats | — | ✅ | ✅ |
| LE | Prestataires & outils métier | — | ✅ | ✅ |
| LF | Identité visuelle & digital | — | — | ✅ |
| LG | Déploiement & coordination | — | — | ✅ |

Changer la formule d'un projet depuis **Console expert → Offres & périmètres** met immédiatement
à jour l'espace du client : les modules hors périmètre disparaissent de sa navigation et les
nouvelles prestations sont créées au statut « À faire ».

Le module **Immobilier, locaux & ERP** est une option activable projet par projet, indépendamment
de la formule.

---

## Actes et documents générés avec Claude (expert)

Page **Projet de santé**, carte « Actes et documents générés ». Les documents qu'un modèle type ne
suffit pas à produire (statuts de SISA ou d'association, règlement intérieur, pacte d'associés, charte
interne, règlement de fonctionnement, organigramme, demande d'adhésion à l'accord national, budget,
conventions de partenariat, contrats de travail en centre de santé, mise à disposition des locaux,
cahier des charges, rapport annuel, avenant au projet de santé) suivent le circuit des chapitres :

1. Sources officielles dans le Drive : « ElodiaTech — Projets de Santé / Sources officielles des
   actes / <document> » (un sous-dossier par document, plus « 00 — Commun à tous les actes »).
2. Claude reçoit le dossier du projet, le texte des chapitres rédigés (validés d'abord), le fil
   conducteur, ces sources officielles et les pièces du dossier de la catégorie du client.
3. Le projet de document devient un Google Docs dans le dossier de sa catégorie (« 02 — Juridique »…).
4. « Valider et mettre à la signature » : document transmis au client, acte ajouté à « Validation &
   signatures » (lien DocuSeal ou WM Goodflag à coller), prestation liée soumise au client.

Onglet **Actes** créé automatiquement. Test : `node tests/actes.mjs`.

## Organisation du menu (audit UX du 28 novembre 2026)

Le menu compte 11 rubriques en 3 groupes ; une rubrique qui regroupe plusieurs pages les affiche en onglets
(`RUBRIQUES` et `GROUPES_MENU` dans `config.js`, onglets rendus par `App.ongletsRubrique`).

| Groupe | Rubrique | Onglets |
|---|---|---|
| Pilotage | Tableau de bord | — (bouton « Prochaine étape » : `Store.prochaineEtape()`) |
| | Feuille de route | — (seul endroit où l'on modifie une prestation ; lots terminés repliés) |
| | Informations du projet | — (une rubrique du questionnaire à la fois) |
| Production | Projet de santé | Expert : Collecte · Rédaction · Document final ; client : lecture |
| | Juridique & locaux | Juridique · Locaux & ERP |
| | Financements & partenaires | Financements · Conventions · Prestataires |
| | Identité & déploiement | Identité & site · Déploiement |
| Dossier & échanges | Documents & signatures | Documents · À produire (expert) · Signatures · Dépôt ARS / ACI |
| | Échanges | Messagerie · Réunions et comptes rendus |

Clients et Réglages (Offres · Société & équipe · Données) sont dans le menu du profil, en haut à droite ;
la FAQ réglementaire s'ouvre par l'icône d'aide. Les pages de lot n'affichent plus leurs prestations :
un lien ouvre la Feuille de route filtrée sur le lot. Les anciennes adresses (`atelier`, `planning`,
`comptes-rendus`, `projet-sante` côté expert…) sont redirigées par `Store.resoudreRoute`.

## Parcours administratif (audit du 26 novembre 2026)

La feuille de route suit le parcours réel de chaque structure :

| | MSP (SISA) | Centre de santé (association) |
|---|---|---|
| Personne morale | P39 — Immatriculation de la SISA (guichet unique INPI) | P40 — Déclaration de l'association (e-création) |
| Jalon | P44 — Équipe médicale minimale réunie | P44 — Équipe médicale minimale réunie |
| ARS | P38, P19, P37 | P36, P43 — Agrément (dentaire, ophtalmologie, orthoptie ; « Non nécessaire » par défaut), P38, P19, P37 |
| Assurance Maladie | P20 — ACI (circuit d'instruction détaillé) | P41 — Adhésion à l'accord national (ANCS) |
| Label | P42 — Déclaration d'intention France Santé | P42 — Déclaration d'intention France Santé |

- `prerequis` : tant que le jalon P44 n'est ni validé ni « Non nécessaire », P38, P19, P36, P20 et P41
  ne peuvent pas passer « À valider » ou « Validé ».
- `modeles` : la forme juridique du projet, quand elle est connue, l'emporte sur le type de structure.
- `portail` : le lien du guichet en ligne s'affiche sur la carte de la prestation.
- En fin de feuille de route, la carte « Après votre formule » liste les démarches réglementaires
  hors formule (à la charge du client), l'ouverture, puis le suivi après l'ouverture.
- Questionnaire : champs « Label France Santé » et « Activité dentaire, ophtalmologique ou orthoptique ».

Le catalogue de l'onglet Catalogue du script est régénéré depuis `config.js` ; `tests/parcours.mjs`
vérifie qu'ils concordent.

## Rédaction du projet de santé avec Claude (expert)

Tout se fait dans **Ingénierie du projet › Atelier projet de santé** (expert seul), en trois étapes :
1. **Collecte** — avancement des informations du projet, professionnels sans courriel signalés,
   liens vers les plateformes officielles par chapitre (`PLATEFORMES_SOURCES`, site de l'ARS selon le
   département), ouverture des dossiers de sources ;
2. **Rédaction** — les chapitres : rédiger avec Claude, importer un Google Docs existant, valider ;
3. **Document final** — assemblage, page de garde, contrôle des mentions à compléter.

Chaque chapitre suit un gabarit (`GABARITS_CHAPITRES` du script : longueur, structure, part de texte) ;
les schémas et logigrammes (`<figure data-schema>`) sont rendus en étapes colorées, les titres en
bandeaux, et l'introduction propose la phrase d'accroche de la page de garde.

Page **Projet de santé**, carte « Rédaction avec Claude », visible par l'expert seul. Un bouton par
chapitre du plan ARS (introduction et préambule, chapitres 1 à 6 et conclusion).

1. Déposer les sources dans **« 01 — Projet de santé »**, dans les sous-dossiers créés par le
   bouton « Créer les dossiers de sources » (ou à la première rédaction) : **« Sources — Commun »**
   (joint à tous les chapitres) et **« Sources — Introduction »**, **« Sources — Chapitre 1 »** à
   **« Sources — Chapitre 6 »** (joint au seul chapitre concerné). Exports CartoSanté, INSEE,
   ODISSÉ, POSS… en PDF, Google Docs ou Google Sheets ; les fichiers Word ou Excel ne sont pas lus.
   Les fichiers posés à la racine ou dans d'autres sous-dossiers restent joints à tous les chapitres.
2. « Rédiger avec Claude » : le script joint la fiche du projet, les informations du client,
   les partenaires, les financements, les sources, un chapitre modèle (structure et ton seulement)
   et les faits retenus par les chapitres déjà rédigés. La demande part par l'API Message Batches
   Modèles : `claude-opus-5-5` pour les chapitres 1 et 2 (analyse), `claude-sonnet-5-5` pour les
   autres chapitres et les actes (deux fois moins coûteux) ; la propriété `CLAUDE_MODELE` remplace
   le modèle par défaut. Facturation à l'usage, tarif « Batch » (−50 %).
3. L'application vérifie toutes les 40 secondes ; à la fin, le chapitre devient un Google Docs
   mis en forme (titres, tableaux, encadrés, graphiques rendus en image) dans « 01 — Projet de santé ».
4. « Valider et transmettre au client » : le chapitre rejoint les documents du client et les
   prestations correspondantes passent « à valider ».
5. « Assembler le document final » (dès qu'un chapitre est validé) : un seul Google Docs dans
   « 01 — Projet de santé », versionné — page de garde (structure, type, adresse, ARS compétente
   d'après le département, logo si un fichier image dont le nom contient « logo » est dans le
   dossier Drive du projet), sommaire des titres, chapitres validés dans l'ordre du plan, pied de
   page. Les chapitres manquants sont listés sur la page de garde (« document incomplet ») et le
   nombre de mentions [à compléter] restantes est affiché. Validé, il devient le projet de santé
   du client (lien de sa fiche) et soumet l'étape « Document finalisé » (P16). Pour un sommaire
   paginé : menu Insertion › Table des matières de Google Docs.

Mise en service : menu **ElodiaTech → Définir ma clé Claude** dans la feuille de base (clé créée
sur console.anthropic.com, conservée dans les propriétés du script). Les rédactions sont suivies
dans l'onglet **Redaction**, créé automatiquement. Test : `node tests/redaction.mjs`.

### Préambule, pièces du projet, éléments primordiaux (28 novembre 2026)

- **Préambule** : le premier chapitre n'a plus d'introduction ; il suit le préambule d'Atlantic Santé (modèle
  `1a7lFAhA…`). La page de garde est produite à l'assemblage, sauf si le préambule importé porte déjà la sienne
  (paragraphe « PROJET DE SANTÉ ») : elle est alors reprise, jusqu'à son titre « SOMMAIRE » exclu.
- **Mise en page infographiée** (`mettreEnForme_`) : bandeau « CHAPITRE N », encadré « Dans ce chapitre »,
  encadrés de lecture `<aside data-encadre="consequence|lecture|risque|enjeu|methode">`, chiffres clés
  `<figure data-chiffres>`, graphiques avec message clé (type `anneau` en plus), première colonne des tableaux
  mise en valeur, en-tête « PROJET DE SANTÉ · structure » sur chaque page.
- **Pièces du projet** : `Sources — Pièces du projet` (devis, factures, prévisionnel, plan des locaux,
  vidéoprotection, extincteurs…), jointes aux chapitres 2 et 3 (`pieces: true`) sous `<piece_du_projet>`.
- **Éléments primordiaux** (`ESSENTIELS_CHAPITRES`, `Store.manquantsChapitre`) : rubriques du questionnaire,
  chapitres validés et dossiers de sources requis ; affichés sous chaque chapitre, en notification pour le
  prochain chapitre à rédiger, et rappelés avant de lancer Claude. L'action `inventaireSources` compte les
  fichiers de chaque dossier de sources.

## Informations du projet (questionnaire)

Le module **Pilotage → Informations du projet** recueille, auprès du client, les éléments
nécessaires à la rédaction du projet de santé, en huit rubriques :

| Rubrique | Contenu |
|---|---|
| Votre structure | MSP ou centre de santé, nom, forme juridique, commune, porteur, coordinateur |
| Professionnels impliqués | Tableau des professionnels (profession, statut, temps, rôle, engagement), secrétariat |
| Assistants médicaux | Présence ou souhait de recrutement, tableau des assistants |
| Adresses et locaux | Sites, **plan des locaux** (dépôt dans « 05 — Immobilier »), occupation, surface, accessibilité, projet immobilier |
| Horaires d'ouverture | Horaires par site et par jour |
| Axes du projet de santé | Axes proposés par le client, ou demande de proposition par ElodiaTech |
| Moyens financiers et matériels | Plan de financement, ACI, apports, documents (dépôt dans « 04 — Finances »), équipements |
| Logiciel médical | Logiciel métier, rendez-vous en ligne, téléconsultation, outils |

Le client renseigne chaque rubrique puis l'enregistre ; l'expert voit les mêmes réponses et peut
les compléter. Chaque rubrique indique sa date d'enregistrement et son auteur, fixés par le
serveur. Une notification rappelle au client le pourcentage d'éléments attendus encore manquants.

Les réponses sont rangées dans l'onglet **Questionnaire** de la base (une ligne par projet et
par rubrique, réponses au format JSON). Le serveur n'accepte que les rubriques et les champs
déclarés dans `QUESTIONNAIRE_CHAMPS` (`apps-script/Code.gs`), qui doivent rester identiques à
`QUESTIONNAIRE` (`assets/js/config.js`) : le test `questionnaire` vérifie cette concordance.

**Mise en service** : après avoir collé la nouvelle version du script, lancez
**ElodiaTech → Mettre à jour la structure** pour créer l'onglet `Questionnaire`, puis
redéployez une nouvelle version de l'application web.

---

## Statuts d'une prestation

L'avancement global n'est pas saisi à la main : il est calculé à partir du statut de chaque prestation.

| Statut | Poids dans l'avancement | Qui agit |
|---|:--:|---|
| À faire | 0 % | — |
| En cours | 50 % | ElodiaTech |
| À valider par le client | 85 % | Le client |
| Validé | 100 % | — |
| Bloqué | 20 % | ElodiaTech |

L'expert fait évoluer le statut depuis la feuille de route. Le client ne dispose que d'une action :
valider ce qui lui est soumis.

---

## Structure du projet

```
plateforme-projet-sante/
├── index.html                    Coque de l'application
├── assets/
│   ├── css/app.css               Design system : thèmes clair/sombre, composants, responsive
│   ├── img/                      Logo ElodiaTech (complet, wordmark, marque carrée)
│   └── js/
│       ├── config.js             Référentiels : formules, lots, 43 prestations, modules, FAQ, ERP
│       ├── store.js              État, persistance, sélecteurs calculés, adaptateur Google Sheets
│       ├── views.js              Rendu des 21 vues
│       └── app.js                Navigation, interactions, modales, graphiques, carte
├── apps-script/
│   └── Code.gs                   Passerelle Google Sheets & Drive (à coller dans Apps Script)
├── outils/
│   └── serveur-local.mjs         Serveur statique pour essayer en local
├── tests/
│   ├── aller-retour.mjs          Test d'intégration de la synchronisation
│   ├── isolation.mjs             Test du cloisonnement des accès
│   ├── televersement.mjs         Test du dépôt de fichiers dans le Drive
│   ├── avancement.mjs            Test du calcul d'avancement (statut « Non nécessaire »)
│   └── lecture-fichier.mjs       Test du cloisonnement à la lecture des fichiers Drive
├── docs/
│   └── connexion-google-sheets.md
└── README.md
```

L'ordre des balises `<script>` dans `index.html` est significatif : `config` → `store` → `views` → `app`.

### Où modifier quoi

| Besoin | Fichier | Repère |
|---|---|---|
| Tarifs, intitulés, périmètre des offres | `config.js` | `FORMULES` |
| Ajouter ou reformuler une prestation | `config.js` | `PRESTATIONS` |
| Ajouter un module de navigation | `config.js` | `MODULES` + une entrée dans `Views` |
| Questions de la FAQ | `config.js` | `FAQ` |
| Critères du cahier des charges ERP | `config.js` | `CAHIER_ERP` |
| Pièces du dossier ARS | `config.js` | `PIECES_DOSSIER` |
| Couleurs, typographie, espacements | `app.css` | section 1 et 2 |
| Projets de démonstration | `store.js` | `demoProjets()` |

---

## Données : Google Sheets & Drive

Par défaut, l'application fonctionne sur un **jeu de démonstration** (4 projets, une formule
différente chacun). Les modifications sont conservées dans le navigateur (`localStorage`),
ce qui permet de tester l'application de façon réaliste avant tout branchement.

La base Google est déjà créée :

- **Dossier racine** — [ElodiaTech — Projets de Santé](https://drive.google.com/drive/folders/1MOmLg078g_VyPUFS614WkGrh30W4LAAP)
- **Feuille de calcul** — [ElodiaTech — Base Projets de Santé](https://docs.google.com/spreadsheets/d/1sM39tIIMygSjLwncVNbldBuhaoaZaAUZEH_IExfi7SM/edit)

Le script [`apps-script/Code.gs`](apps-script/Code.gs) construit les onglets, crée
l'arborescence Drive de chaque projet et sert les données à l'application.
Procédure complète : [docs/connexion-google-sheets.md](docs/connexion-google-sheets.md).

Chaque projet dispose d'un dossier Drive à huit sous-dossiers correspondant aux catégories
documentaires. Depuis le coffre-fort, **« Déposer des fichiers » ouvre l'explorateur du poste**
(ou accepte un glisser-déposer) : les fichiers partent dans le sous-dossier de leur catégorie
et sont référencés dans le même geste. Le nom, le format et la taille sont lus sur le fichier.

C'est le compte propriétaire du script qui écrit dans le Drive : un client dépose ses pièces
sans qu'aucun dossier ne lui soit partagé, et sans jamais pouvoir écrire ailleurs que chez lui.
Au-delà de 10 Mo, le bouton **« Référencer un lien »** reste la voie : on dépose dans le Drive,
puis on colle l'adresse de partage.

Une fois la feuille reliée, la synchronisation est **bidirectionnelle** : la lecture recharge
tout depuis la feuille, et chaque modification faite dans l'interface — formule, prestations,
documents, signatures, planning, financements, partenaires, messages — y est renvoyée
automatiquement. Le détail figure dans la documentation de connexion.

Un export JSON complet est disponible depuis **Console expert → Paramètres & données**.

## Essayer en local

```bash
node outils/serveur-local.mjs
```

Sert le dépôt sur `http://localhost:4173`, sans dépendance. La mise en ligne réelle
est assurée par GitHub Pages.

## Tests

```bash
node tests/aller-retour.mjs
node tests/isolation.mjs
node tests/televersement.mjs
node tests/avancement.mjs
node tests/lecture-fichier.mjs
node tests/questionnaire.mjs
node tests/redaction.mjs
node tests/parcours.mjs
node tests/actes.mjs
```

**aller-retour** vérifie l'intégration Google Sheets de bout en bout : les actions de
l'interface produisent-elles les bonnes écritures, et une relecture rend-elle l'état attendu.

**isolation** éprouve le cloisonnement : un jeton client ne rapporte-t-il que son dossier,
peut-il écrire ailleurs, une requête sans secret est-elle refusée.

**televersement** couvre le dépôt de fichiers : le fichier atterrit-il dans le sous-dossier de
sa catégorie, un jeton client peut-il déposer chez un autre, un refus est-il toujours motivé.

**avancement** couvre le calcul : une prestation « Non nécessaire » est-elle bien exclue du
pourcentage, du ratio affiché et des alertes de retard, sans disparaître de la feuille de route.

**questionnaire** couvre le module « Informations du projet » : le client n'écrit que dans son
projet, les rubriques et champs inconnus sont écartés, la taille est bornée, l'auteur et la date
sont fixés par le serveur, et les champs de l'application concordent avec ceux du script.

**lecture-fichier** éprouve le contrôle le plus sensible de la passerelle. Le script lit les
fichiers avec les droits du compte propriétaire : il pourrait donc renvoyer n'importe quel
fichier de ce Drive. Le test vérifie, sur un Drive simulé où cohabitent deux clients et un
dossier privé, qu'un fichier n'est jamais servi s'il ne descend pas du dossier du projet
demandé — pour l'expert comme pour le client.

Tous s'exécutent sur un classeur — et pour deux d'entre eux un Drive — simulés en mémoire,
avec le vrai code du script (`avancement` teste directement l'application, sans classeur).
Aucune donnée réelle n'est touchée. À relancer après toute modification de `store.js` ou de
`apps-script/Code.gs`.

---

## Fonctionnalités

**Pilotage**
- Tableau de bord adapté au rôle : avancement, actions attendues, échéances, alertes de retard
- Feuille de route : avancement par lot, filtres, statut et échéance pilotables par l'expert
- Rétroplanning recalculable à partir de la charge indicative de chaque prestation
- Chaque prestation porte deux dates distinctes : une **échéance prévisionnelle** (la cible) et
  une **date de réalisation** (le jour où le travail a réellement été fait), pour ne pas
  confondre planification et constat
- Statut **« Non nécessaire »** (`STATUTS.bloque` dans le code, nom conservé pour ne pas casser
  les dossiers existants) : une prestation jugée hors périmètre pour ce client. Elle reste dans
  la feuille de route, mais disparaît du calcul d'avancement, du ratio « prestations validées »
  et des alertes de retard — `Store.prestationsApplicables()` centralise cette exclusion

**Ingénierie**
- Projet de santé : document collaboratif, 5 chapitres réglementaires alimentés par les
  prestations, chacun portant le lien de son document et sa lecture intégrée
- Structuration juridique : SISA ou association loi 1901, formalités de la constitution
  jusqu'à l'immatriculation FINESS. Chaque acte porte ses trois gestes — acte à signer,
  visualisation, dépôt du justificatif dans le sous-dossier Drive — et les dépôts qui se
  font par courriel affichent l'adresse du guichet, préremplie
- Immobilier : carte, intervenants, cahier des charges ERP en 19 critères

Certaines prestations changent de nom selon le type de structure : un centre de santé tient
un **règlement de fonctionnement** là où une maison de santé tient une **charte interne**, et
l'**engagement de conformité** ne s'affiche que pour un centre de santé. C'est le champ
`variantes` du catalogue qui le porte, et `types` qui restreint la visibilité.

**Financements & partenaires**
- **Financements & aides** — un seul écran pour tout ce qui touche à l'argent :
  les guichets de dépôt (Stars FIR, e-Synergie), les demandes
  et leur statut, les douze pièces justificatives, et les prestations du lot.
  Chaque pièce indique à quels dossiers elle sert et qui doit la fournir.
  Le client **téléverse** sa pièce depuis l'explorateur de son ordinateur : le fichier part
  dans le sous-dossier Drive de la catégorie de la pièce, sans qu'il ait à ranger quoi que ce
  soit ni à recevoir de droit Drive. L'expert peut par ailleurs **demander une pièce** propre
  à un dossier, en plus du socle commun — le client ne peut ni en créer ni en retirer.
- Conventions et partenariats
- Annuaire des prestataires

**Documents & validation**
- Coffre-fort documentaire par catégorie
- Parapheurs de signature électronique administrés par l'expert

> Il n'y a **pas** d'écran « Livrables » distinct : la feuille de route porte déjà chaque
> livrable, son statut et son lien. Deux écrans pour la même information entretenaient le
> doute sur celui qui faisait foi. Le lien d'un livrable s'enregistre depuis « Détail » sur
> la prestation.

**Collaboration** — trois rôles distincts, sans recouvrement

1. **Messagerie** — l'écrit au fil de l'eau.
2. **Planning** — on y *programme* les échanges. Quatre canaux : visioconférence
   Google Meet, entretien téléphonique, WhatsApp, rencontre sur site. Le client voit le
   rendez-vous, reçoit une notification à l'approche et rejoint d'un clic — le bouton
   s'adapte au canal (`tel:` pour un appel, `wa.me` pour WhatsApp). S'y ajoutent les
   jalons réglementaires et les livraisons, qui n'appellent pas de rendez-vous.
   Pour l'expert, une bascule ouvre le **planning général** de tout le portefeuille.
3. **Comptes rendus** — on y *consigne* ce qui s'est dit. Les échanges passés sans compte
   rendu sont listés en tête, prêts à être rédigés en un clic, pré-remplis depuis le
   planning. Chaque compte rendu porte son canal, le lien de l'échange et celui du
   Google Doc de notes. Le client en est notifié et les retrouve dans son espace.

**Console expert**
- Portefeuille en **étiquettes clients** : un clic ouvre la vue d'ensemble du projet
- **Fiche client** complète, créable et modifiable : structure, porteur, référent,
  cadrage, notes internes
- **Lien d'accès** de chaque client, créé à la demande, transmissible par Gmail
  (depuis l'adresse ElodiaTech du référent), par la messagerie du poste ou par
  WhatsApp. Le numéro est composé à partir de l'indicatif pays de la fiche client :
  sans indicatif exploitable, aucun lien n'est proposé plutôt qu'un mauvais.
- **Dossiers Drive** créés depuis l'application, pour un client ou pour tous
- **Équipe ElodiaTech** : ajout et retrait d'experts ; le référent d'un projet se
  choisit dans cette liste. Un expert rattaché à des clients ne peut pas être retiré,
  et il en reste toujours au moins un.
- **Société émettrice** (même page, « Équipe & société ») : une fiche unique —
  dénomination, forme, capital, siège, SIRET, RCS, TVA, représentant, coordonnées
  bancaires — reprise par les devis, factures, mandats et accords. Les mentions
  obligatoires manquantes sont signalées. Elle vit dans l'onglet « Emetteur »
  (créé à la première saisie), lu par l'expert seul ; les coordonnées bancaires
  ne figurent jamais dans le code, ce dépôt étant public. Au passage en SASU,
  seule cette fiche change.
- **Annuaire des prestataires** partagé entre tous les dossiers, modifiable par
  l'expert et consultable par le client
- Attribution des formules et des options
- Paramètres et source de données

> Le code d'accès expert est **unique** et partagé par l'équipe : il est défini dans le
> script Google. Un code par personne demanderait un vrai serveur d'authentification.

**Accès**
- Page de connexion aux couleurs ElodiaTech : une adresse électronique reconnue
  ouvre directement le bon espace — celui de l'expert, ou le dossier du client
  correspondant. Une liste de profils permet aussi d'entrer sans saisie.
- Hors session, l'application n'est pas rendue : rien à voir dans la page.
- La session est conservée d'une visite à l'autre ; déconnexion depuis le menu du profil.

> Cet écran **identifie** un profil, il ne vérifie aucun mot de passe. C'est une
> commodité de navigation, pas une barrière de sécurité : voir la section
> « Sécurité du rendu » plus bas.

**Transverse**
- Thèmes clair et sombre
- Recherche globale (`Ctrl` / `⌘` + `K`)
- Responsive mobile, tablette et bureau
- Navigation au clavier, `Échap` ferme modales et panneaux, styles d'impression

---

## Cloisonnement des accès

Le script Apps Script fait office de serveur : c'est **lui** qui décide de ce que chaque
requête a le droit de lire et d'écrire. L'interface ne fait qu'afficher ce qu'elle reçoit.

- **Code expert** — rangé dans les propriétés du script, donc absent du dépôt et du
  navigateur. Ouvre l'ensemble du portefeuille et toutes les écritures.
- **Lien client** — un jeton par projet. Ne rapporte que ce dossier, sans les notes
  internes, et n'autorise que trois écritures : valider une prestation qui lui est
  soumise, envoyer un message, référencer un document.

Une requête sans code ni jeton valide ne reçoit aucune donnée. Un navigateur modifié n'y
change rien : le serveur ne renvoie simplement pas ce à quoi la requête ne donne pas droit.

Mise en service : [docs/connexion-google-sheets.md](docs/connexion-google-sheets.md), étape 2 bis.

**Limites à connaître.** Le lien client tient lieu de mot de passe : qui l'obtient accède au
dossier, comme pour un document Google partagé par lien. Il n'y a ni expiration automatique,
ni double authentification, ni journal des accès. C'est suffisant pour un usage professionnel
courant, pas pour de l'hébergement de données de santé au sens réglementaire.

Tant qu'aucun code expert n'est défini, le script répond à tout le monde — nécessaire pour la
mise en service, à corriger avant d'entrer de vraies données.

## Sécurité du rendu

Toute donnée dynamique passe par `esc()` avant insertion dans le DOM, et seules les URL
`http(s)` sont acceptées via `urlSure()`. Un message de messagerie ou un nom de document
contenant du HTML est affiché tel quel, jamais interprété.

---

## Dépendances externes

Chargées par CDN, aucune installation :

- [Chart.js](https://www.chartjs.org/) — graphiques
- [Leaflet](https://leafletjs.com/) + OpenStreetMap — cartographie
- [Font Awesome](https://fontawesome.com/) — icônes
- Google Fonts (Plus Jakarta Sans) — typographie

## Envois & démarches (29 novembre 2026)

Onglet de « Documents & signatures », réservé à l'expert. Il suit ce qui est transmis aux administrations et organismes pour le compte du client :

- **Destinataires types** (`DESTINATAIRES_ENVOIS`, config.js) : ARS, Assurance Maladie (CPAM ou CGSS), ordres professionnels, greffe ou préfecture, financeurs. Les démarches dépendent du type de structure (ACI pour une MSP, accord national pour un centre de santé). Une référence réglementaire n'est inscrite que lorsqu'elle est sûre ; le reste est marqué « À confirmer ».
- **Suivi** : état (à préparer, prêt, envoyé, accusé de réception, compléments demandés, réponse reçue, clos), dates, référence, réponse, relance. Un envoi sans réponse au bout de 15 jours (ou à la date de relance fixée) apparaît dans les notifications.
- **Préparer l'envoi** : crée dans le Drive du client, sous « 09 — Envois et démarches », un dossier daté contenant une copie numérotée des pièces cochées et la lettre d'accompagnement avec son bordereau (Google Docs). Les copies gardent la trace exacte de ce qui a été transmis.
- **Rien ne part automatiquement** : le bouton « Courriel » ouvre Gmail avec destinataire, objet et corps prêts ; l'expert joint les fichiers du dossier d'envoi et envoie lui-même, puis consigne l'envoi dans « Suivi ». Aucune autorisation Gmail n'est demandée au script.
- Données : onglet `Envois` du classeur (créé à la première écriture), lu et écrit par l'expert seul. Tests : `tests/envois.mjs` (serveur) et `tests/envois-logique.mjs` (application).

## Facturation (28 novembre 2026)

Onglet de « Documents & signatures », réservé à l'expert. Règlement commun à toutes les formules : **60 % à la commande** (acceptation du devis), **40 % à la validation du projet de santé par l'ARS** (`ECHEANCIER`, config.js ; `ECHEANCIER_`, script). La formule **F3** est la seule marquée « Recommandée ».

- **Devis** : copie du devis type de la formule (modèles du Drive), préremplie (numéro, date, validité 30 jours, client, règlement). Un montant différent du prix de la formule remplace les trois montants du modèle (HT, TVA, TTC).
- **Factures** : acompte de 60 % dès que le devis est accepté ; solde de 40 % une fois la date de validation par l'ARS saisie. Le solde est « total moins acompte », sans écart d'arrondi. TVA reprise de la fiche Société émettrice (8,5 %). Mentions : pénalités de retard, indemnité de 40 €, pas d'escompte ; coordonnées bancaires lues dans la fiche Émetteur du classeur (jamais dans le code).
- **Numérotation** continue par série et par année (D26-00001, F26-00001). Une facture ne se supprime pas : elle s'annule, et sa tranche redevient à émettre.
- **Paiements et relances** : date et mode de paiement ; relance en trois niveaux (rappel courtois, relance ferme après 15 jours, mise en demeure après 30 jours) avec courriel prêt à envoyer dans Gmail ; l'expert envoie lui-même puis consigne la relance. Notifications : facture échue, acompte ou solde à émettre.
- Données : onglet `Facturation` (créé à la première écriture), lu et écrit par l'expert seul. Tests : `tests/facturation.mjs` (serveur, 42 contrôles) et `tests/facturation-logique.mjs` (application et cohérence avec le script, 26 contrôles).

## Signatures : suivi, relances, dépôt (29 novembre 2026)

- **Deux circuits, un seul suivi** : signature interne (lien personnel par signataire) et parapheur externe (DocuSeal, WM Goodflag). Chaque demande porte son circuit (`circuit`) ; les demandes anciennes sont reconnues d'après leur description.
- **Envois et relances tracés** : le bouton « Écrire » / « Relancer » ouvre un brouillon Gmail et note la date d'envoi, puis les relances (colonnes `envoye_le`, `relance_le`, `nb_relances` de l'onglet Signataires ; `envoye`, `relance` de l'onglet Signatures pour un parapheur). Rien n'est envoyé automatiquement. Délai de relance : `DELAI_RELANCE_SIGNATURE_JOURS` (7 jours).
- **Refus** : la page de signature permet de refuser en indiquant le motif ; l'acte passe à « refusé » et une alerte apparaît chez l'expert.
- **Intégrité** : si le document change entre la première et la dernière signature, la signature est refusée et le circuit doit être relancé.
- **Exemplaire signé** : quand tous ont signé, le PDF est archivé dans le dossier du client (« … — signé.pdf »), avec le certificat (empreinte SHA-256 du PDF archivé). Si une pièce du dépôt est choisie, le PDF signé y est rattaché et remplace la version non signée du même document ; les autres documents de la pièce restent en place. Pour un parapheur externe, « Marquer comme signé » demande le lien de l'exemplaire signé et la pièce.
- **Colonnes ajoutées à la volée** dans les onglets existants (`completerEntetes_`), sans manipulation dans la feuille.
- **Notifications (expert)** : refus, signatures à relancer, liens à envoyer.
- Tests : `tests/signature.mjs` (serveur), `tests/signature-logique.mjs` (application).

## Parcours contractuel (29 novembre 2026)

- **Devis** valable 30 jours (`VALIDITE_DEVIS_JOURS`) ; rappels proposés à 7 et 21 jours (`RELANCES_DEVIS_JOURS`), avec courriel prêt dans Gmail. Passé le délai, l'offre est caduque (art. 1117 du Code civil) : acceptation refusée, l'ancien devis est classé « expiré » et un nouveau peut être émis.
- **Dossier contractuel unique** (bouton « Dossier contractuel à signer ») : conditions particulières générées, puis devis, mandat d'accompagnement (conditions générales), accord de confidentialité et mandat administratif, recopiés dans un seul Google Docs rangé dans « Juridique ». Les liens de signature du client et d'ElodiaTech sont créés aussitôt ; la signature complète accepte le devis (`contratSigne_`).
- **Acompte** : demande de règlement (série R26-…, « ce n'est pas une facture »), puis facture d'acompte acquittée émise automatiquement à l'encaissement.
- **Solde** exigible à la validation ARS ou, au plus tard, `DELAI_SOLDE_MOIS` (3) mois après la remise du projet de santé (F1) ou le dépôt du dossier (F2, F3). Clause SEPA prévue dans les conditions particulières, active seulement après signature d'un mandat SEPA distinct.
- **Clôture** : procès-verbal de fin de mission (réserves sous 10 jours ouvrés) et accès client fermé (`statut_mission = terminee`, jeton effacé) ; réouverture possible.
- **Feuille de route** : le cadrage se réduit à la signature du dossier contractuel (P01 à P03 et P05 retirés en attendant la refonte).
- Livrets d'accueil et courriels de bienvenue : générateurs dans `outils/livret/`.
- Tests : `tests/parcours-contractuel.mjs` (serveur), `tests/parcours-logique.mjs` (application), `tests/facturation.mjs` mis à jour.

## Modes de clôture des prestations (30 novembre 2026)

- Chaque prestation a un mode de clôture (`CLOTURE_PRESTATIONS`, `modeCloture`) : **validation du client** (logo, charte, déclinaisons et posts, site, projet de santé finalisé), **signature** (dossier contractuel, signatures du projet de santé, statuts), **preuve obtenue** (Kbis, RNA, dépôt ARS, FINESS, ACI, accord national, France Santé, conformité, agrément, FIR, FEDER, conventions), **travail interne** (par défaut) et **pièce du client** (équipe médicale minimale).
- « À valider par le client » est réservé aux livrables du client ; les anciennes étapes dans cet état redeviennent « En cours ».
- Clôtures automatiques (`Store._clotureAuto`) : dossier contractuel signé, projet de santé signé par l'équipe, statuts signés, accusé de réception (ou réponse) de l'ARS sur le dépôt du projet de santé. L'accusé (F2, F3) ou la remise du document final (F1) renseigne la date de remise qui fait courir le délai du solde.
- Un chapitre validé dans Rédaction termine ses volets ; le document final est soumis au porteur de projet, qui le valide.
- Tableau de bord : « Actions à conduire » (expert) et « Vos actions » (client) lisent la même source que la cloche ; l'expert voit ses alertes, relances, facturation et échéances à 15 jours, plus un compteur « En attente du client ».
- Test : `tests/clotures-logique.mjs`.

## Console d'accueil et invitation du client (30 novembre 2026)

- **Console d'accueil** (`accueil`, réservée à l'expert, page d'arrivée après connexion) : tous les clients sur une page, en trois colonnes — retards (échéances dépassées, envois et signatures à relancer, invitations sans suite), validations en attente du client (livrables, signatures, pièces, informations du projet, invitations à envoyer), facturation (impayés échus ou non, acomptes non réglés, devis à relancer, factures à émettre) — puis un tableau des clients classés par urgence. « Traiter » ouvre le dossier à la bonne page (`Store.portefeuille`).
- **Inviter le client** : lien personnel, courriel de bienvenue repris des modèles du kit (livret d'accueil de la formule, suivi en ligne, prochaines étapes, règlement), ouvert dans Gmail, la messagerie ou WhatsApp ; rien ne part tout seul. La date et le moyen sont consignés (`invite_le`, `invite_canal`). Avant l'activation (dossier contractuel signé et acompte encaissé), le courriel se limite à l'ouverture de l'espace. La facture d'acompte acquittée est à joindre.
- **Suivi de l'accès** : le script note la première et la dernière ouverture de l'espace par lien client (`premiere_connexion`, `derniere_connexion`, une écriture par jour au plus). Sans ouverture 7 jours après l'invitation, la console propose de relancer. Une mission clôturée ferme l'accès et ne peut pas être invitée.
- Test : `tests/accueil-invitation.mjs`.

## Guide utilisateur de l'expert (30 novembre 2026)

- Google Docs privé « Guide utilisateur — Espace expert » dans « ElodiaTech — Projets de Santé » (`GUIDE_EXPERT_URL`).
- Accessible depuis le menu du profil (expert) et l'en-tête de la console d'accueil. Le client n'y a pas accès : le document n'est pas partagé.
- À mettre à jour à chaque évolution visible de la plateforme.
