/**
 * Test des documents du dossier et de la signature interne.
 *
 *   node tests/signature.mjs
 *
 * Lettres d'engagement générées par professionnel, modèles types copiés et
 * préremplis, liens de signature personnels, page publique, signature,
 * certificat quand tous ont signé, accès réservé à l'expert.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert';
import { createHash } from 'node:crypto';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const CODE_EXPERT = 'code-expert-de-test';
const JETON_CLIENT = 'jetonclienttestabcdefgh';
const ID_DOSSIER = 'DOSSIERPROJET0123456789abcdef';

function feuilleSimulee(nom, entetes, lignes) {
  const grille = [entetes.slice(), ...lignes.map((l) => { const c = l.slice(); while (c.length < entetes.length) c.push(''); return c; })];
  return {
    getName: () => nom,
    getDataRange: () => ({ getValues: () => grille.map((l) => l.slice()) }),
    getLastRow: () => grille.length,
    getLastColumn: () => grille[0].length,
    getRange: (ligne, colonne, nl, nc) => ({
      getValues: () => [grille[ligne - 1].slice(colonne - 1, nc ? colonne - 1 + nc : undefined)],
      setValue: (v) => { grille[ligne - 1][colonne - 1] = v; },
      setValues: (v) => { grille[ligne - 1] = v[0].slice(); return { setFontWeight: () => ({ setFontColor: () => ({ setBackground: () => {} }) }) }; },
    }),
    appendRow: (v) => { const c = v.slice(); while (c.length < grille[0].length) c.push(''); grille.push(c); },
    deleteRow: (l) => { grille.splice(l - 1, 1); },
    setFrozenRows: () => {},
    _grille: grille,
  };
}

const iterateur = (l) => { let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; };
const dossiersCat = {};
const pdfCrees = [];
const dossier = (nom) => ({ getId: () => 'D-' + nom, getName: () => nom, getUrl: () => 'https://drive/' + nom, getFiles: () => iterateur([]), getFolders: () => iterateur([]),
  createFile: (blob) => { pdfCrees.push({ nom: blob.nom, dossier: nom, octets: blob.getBytes() }); return { getId: () => 'PDF' + pdfCrees.length, getUrl: () => 'https://drive/pdf' + pdfCrees.length }; } });
['01 — Projet de santé', '02 — Juridique', '04 — Finances', '06 — Équipe'].forEach((n) => { dossiersCat[n] = dossier(n); });
const dossierProjet = { getId: () => ID_DOSSIER, getFolders: () => iterateur(Object.values(dossiersCat)), getFiles: () => iterateur([]) };

const uploads = [];
const copies = [];
const textesDoc = {};
let contenuPdf = Buffer.from('%PDF lettre');
const fichiers = {
  DOCASIGNERabcdefghijklmnopqrstuvwxyz: { nom: "Lettre d'engagement — Christiane CATIN" },
  DOCBSIGNERabcdefghijklmnopqrstuvwxyz: { nom: 'Charte interne' },
};
const DriveApp = {
  getFolderById: (id) => { if (id !== ID_DOSSIER) throw new Error('inconnu'); return dossierProjet; },
  getFileById: (id) => {
    if (fichiers[id]) return {
      getName: () => fichiers[id].nom, getAs: () => ({ getBytes: () => [...contenuPdf] }),
      getParents: () => iterateur([dossiersCat['06 — Équipe']]),
    };
    if (id === '1yVXC3KscXV3DT2IRMI_qdM7qB3xvpzz80A37Fh09ilo') return {
      makeCopy: (nom, d) => { copies.push({ nom, d: d.getName() }); textesDoc.COPIE = 'Le Client : [dénomination ou nom, prénom] — [courriel du client]';
        return { getId: () => 'COPIE', getUrl: () => 'https://docs/COPIE', getName: () => nom }; },
    };
    throw new Error('fichier inconnu');
  },
};
const DocumentApp = {
  openById: (id) => ({
    getBody: () => ({ replaceText: (motif, par) => { textesDoc[id] = textesDoc[id].replace(new RegExp(motif, 'g'), par); } }),
    saveAndClose: () => {},
  }),
};
const UrlFetchApp = {
  fetch(url, opts) {
    const corps = Buffer.from(opts.payload).toString();
    uploads.push(corps);
    const id = 'GDOC' + uploads.length;
    return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ id, webViewLink: 'https://docs/' + id }) };
  },
};

const proprietes = new Map([['CODE_EXPERT', CODE_EXPERT]]);
const contexte = vm.createContext({
  SpreadsheetApp: { getActive: () => contexte.__classeur, flush: () => {} },
  LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => proprietes.get(k) || null, setProperty: () => {} }) },
  ContentService: { createTextOutput: (s) => ({ setMimeType: () => ({ _texte: s }) }), MimeType: { JSON: 'json' } },
  Utilities: {
    formatDate: (d) => d.toISOString().slice(0, 10), getUuid: () => 'a1b2c3d4-e5f6-a7b8-c9d0-e1f2a3b4c5d6'.replace(/[0-9a-f]/g, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]),
    base64Encode: (b) => Buffer.from(b).toString('base64'),
    newBlob: (s, t, nom) => ({ getBytes: () => Buffer.from(typeof s === 'string' ? s : s), nom }),
    computeDigest: (alg, octets) => [...createHash('sha256').update(Buffer.from(octets)).digest()].map((b) => (b > 127 ? b - 256 : b)),
    DigestAlgorithm: { SHA_256: 'sha256' },
  },
  DriveApp, DocumentApp, UrlFetchApp,
  ScriptApp: { getOAuthToken: () => 'x', getService: () => ({ getUrl: () => 'https://script/exec' }) },
  HtmlService: { createHtmlOutput: (h) => ({ setTitle: () => ({ _html: h }), _html: h }), XFrameOptionsMode: {} },
  console,
});
vm.runInContext(readFileSync(join(RACINE, 'apps-script/Code.gs'), 'utf8')
  + '\nglobalThis.__EXPORT = { doPost, doGet, signerDocument, refuserDocument, ONGLETS, AMORCE };', contexte);
const { ONGLETS, AMORCE } = contexte.__EXPORT;
const feuilles = {};
Object.keys(ONGLETS).filter((n) => n !== 'Signataires').forEach((n) => { feuilles[n] = feuilleSimulee(n, ONGLETS[n], AMORCE[n] || []); });
// Onglets créés avant l'ajout des colonnes de suivi : les colonnes manquantes doivent être ajoutées à la volée.
const ANCIENS_SIGNATAIRES = ONGLETS.Signataires.slice(0, 14);
feuilles.Signataires = feuilleSimulee('Signataires', ANCIENS_SIGNATAIRES, []);
feuilles.Signatures = feuilleSimulee('Signatures', ONGLETS.Signatures.slice(0, 7), []);
contexte.__classeur = { getSheetByName: (n) => feuilles[n] || null, insertSheet: (n) => (feuilles[n] = feuilleSimulee(n, [], [])) };
const P = feuilles.Projets._grille;
const col = (c) => P[0].indexOf(c);
P[1][col('jeton')] = JETON_CLIENT;
P[1][col('drive_url')] = `https://drive.google.com/drive/folders/${ID_DOSSIER}`;
const PID = P[1][col('id')];
const NOM = P[1][col('nom')];

const appel = (c) => JSON.parse(contexte.__EXPORT.doPost({ postData: { contents: JSON.stringify(c) } })._texte);
const expert = (c) => appel({ cle: CODE_EXPERT, ...c });
const controles = [];
const verifier = (i, ok, d) => controles.push([i, !!ok, d]);

// Professionnels du questionnaire
expert({ action: 'upsert', entite: 'questionnaire', id: `${PID}:equipe`, payload: { donnees: JSON.stringify({ pros: [
  { nom: 'CATIN', prenom: 'Christiane', profession: 'Médecin généraliste', email: 'c.catin@exemple.fr', site: 'Site 2' },
  { nom: 'THOMAS', prenom: 'Félix', profession: 'Médecin généraliste', email: '' },
  { nom: '[à recruter]', prenom: '', profession: 'IPA' }] }) } });

/* --- Lettres d'engagement --- */
const lettresClient = appel({ jeton: JETON_CLIENT, action: 'genererLettresEngagement', projetId: PID });
verifier('client : ne peut pas générer les lettres', !!lettresClient.erreur, lettresClient.erreur);
const lettres = expert({ action: 'genererLettresEngagement', projetId: PID });
verifier('une lettre par professionnel nommé (pas pour « à recruter »)', lettres.lettres?.length === 2, JSON.stringify(lettres));
verifier('lettre préremplie : structure, professionnel, profession', uploads[0].includes('Christiane CATIN') && uploads[0].includes(NOM)
  && uploads[0].includes('Médecin généraliste') && uploads[0].includes('"parents":["D-06 — Équipe"]'), uploads[0].slice(0, 300));
verifier('courriel repris pour la signature', lettres.lettres[0].email === 'c.catin@exemple.fr', lettres.lettres[0].email);

/* --- Modèle type copié et prérempli --- */
const copie = expert({ action: 'copierModele', projetId: PID, modele: 'mandat_accompagnement' });
verifier('modèle copié dans le dossier Juridique du client', copies[0]?.d === '02 — Juridique' && copies[0].nom.includes(NOM), JSON.stringify(copies));
verifier('modèle prérempli avec le nom du client', textesDoc.COPIE.includes(NOM) && !textesDoc.COPIE.includes('[dénomination'), textesDoc.COPIE);
verifier('modèle inconnu refusé', !!expert({ action: 'copierModele', projetId: PID, modele: 'xx' }).erreur, '');

/* --- Signature --- */
const doc = 'https://docs.google.com/document/d/DOCASIGNERabcdefghijklmnopqrstuvwxyz/edit';
const sigClient = appel({ jeton: JETON_CLIENT, action: 'preparerSignature', projetId: PID, docUrl: doc, signataires: [{ nom: 'X' }] });
verifier('client : ne peut pas préparer une signature', !!sigClient.erreur, sigClient.erreur);
expert({ action: 'upsert', entite: 'documents', id: `${PID}:docsrc`, payload: { nom: 'Lettre CATIN', cat: 'Équipe', type: 'gdoc', url: doc, piece: 'D12' } });
expert({ action: 'upsert', entite: 'documents', id: `${PID}:docautre`, payload: { nom: 'Lettre THOMAS', cat: 'Équipe', type: 'gdoc', url: 'https://docs.google.com/document/d/AUTREDOCabcdefghijklmnopqrstuvwxyz/edit', piece: 'D12' } });
expert({ action: 'upsert', entite: 'signatures', id: `${PID}:sig1`, payload: { titre: 'Lettre CATIN', desc: 'Signature interne — 2 signataire(s)', statut: 'a_signer', url: doc, circuit: 'interne', piece: 'D12' } });
const prep = expert({ action: 'preparerSignature', projetId: PID, docUrl: doc, titre: 'Lettre CATIN', signatureId: 'sig1', piece: 'D12', categorie: 'Équipe',
  signataires: [{ nom: 'Christiane CATIN', email: 'c.catin@exemple.fr', qualite: 'Médecin' }, { nom: 'Sébastien NARECE', qualite: 'Porteur' }] });
verifier('deux liens personnels créés', prep.signataires?.length === 2 && prep.signataires.every((s) => /\?signer=[a-z0-9]{24}$/.test(s.lien)), JSON.stringify(prep.signataires));
const jetons = feuilles.Signataires._grille.slice(1).map((l) => l[feuilles.Signataires._grille[0].indexOf('jeton')]);
const page = contexte.__EXPORT.doGet({ parameter: { signer: jetons[0] } });
verifier('page de signature : document, signataire, PDF à lire', page._html.includes('Lettre CATIN') && page._html.includes('Christiane CATIN')
  && page._html.includes('data:application/pdf;base64,'), '');
verifier('lien inconnu : page d\'erreur, sans document', contexte.__EXPORT.doGet({ parameter: { signer: 'inconnu123456789' } })._html.includes('invalide'), '');
const m1 = contexte.__EXPORT.signerDocument(jetons[0], 'Christiane CATIN');
const l1 = feuilles.Signataires._grille[1];
const h = feuilles.Signataires._grille[0];
verifier('signature enregistrée avec heure, nom et empreinte SHA-256', /enregistrée/.test(m1) && l1[h.indexOf('statut')] === 'signe'
  && l1[h.indexOf('empreinte')] === createHash('sha256').update(contenuPdf).digest('hex'), JSON.stringify(l1));
verifier('pas de certificat tant qu\'un signataire manque', !uploads.some((u) => u.includes('CERTIFICAT DE SIGNATURE')), '');
verifier('double signature sans effet', /déjà signé/.test(contexte.__EXPORT.signerDocument(jetons[0], 'Autre')), '');
let refus = '';
try { contexte.__EXPORT.signerDocument('inconnu123456789', 'X'); } catch (e) { refus = e.message; }
verifier('jeton inconnu refusé', /invalide/.test(refus), refus);
contexte.__EXPORT.signerDocument(jetons[1], 'Sébastien NARECE');
const cert = uploads.find((u) => u.includes('CERTIFICAT DE SIGNATURE'));
verifier('tous ont signé : certificat créé à côté du document', !!cert && cert.includes('Sébastien NARECE') && cert.includes('"parents":["D-06 — Équipe"]'), '');
const vue = expert({ action: 'getAll' });
verifier('expert : suit l\'état des signataires', vue.signataires?.[PID]?.every((s) => s.statut === 'signe'), JSON.stringify(vue.signataires?.[PID]));
verifier('client : ne reçoit pas les liens de signature', appel({ jeton: JETON_CLIENT, action: 'getAll' }).signataires === undefined, '');

/* --- Colonnes ajoutées à la volée dans des onglets déjà existants --- */
const hs = feuilles.Signataires._grille[0];
verifier('Signataires : colonnes de suivi ajoutées à l\'onglet existant', ['envoye_le', 'relance_le', 'nb_relances', 'refus_le', 'motif_refus', 'piece', 'categorie'].every((c) => hs.includes(c)), hs.join(','));
verifier('Signataires : pièce et catégorie consignées', feuilles.Signataires._grille[1][hs.indexOf('piece')] === 'D12' && feuilles.Signataires._grille[1][hs.indexOf('categorie')] === 'Équipe', '');
const hg = feuilles.Signatures._grille[0];
verifier('Signatures : colonnes circuit, pièce, certificat, envoi, relance ajoutées', ['circuit', 'piece', 'certificat', 'envoye', 'relance'].every((c) => hg.includes(c)), hg.join(','));

/* --- Exemplaire signé archivé et rattaché à la pièce du dépôt --- */
const pdfSigne = pdfCrees.find((x) => x.nom === 'Lettre CATIN — signé.pdf');
verifier('PDF signé créé à côté du document, sous son nom', !!pdfSigne && pdfSigne.dossier === '06 — Équipe' && Buffer.from(pdfSigne.octets).equals(contenuPdf), JSON.stringify(pdfCrees.map((x) => x.nom)));
verifier('le certificat porte l\'empreinte du PDF archivé', cert.includes(createHash('sha256').update(contenuPdf).digest('hex')), '');
const dg = feuilles.Documents._grille, hd = dg[0];
const ligneDoc = (id) => dg.find((l) => l[hd.indexOf('id')] === id);
const signeDoc = dg.find((l) => l[hd.indexOf('nom')] === 'Lettre CATIN — signé.pdf');
verifier('Documents : le PDF signé est rangé dans la pièce du dépôt', signeDoc && signeDoc[hd.indexOf('piece')] === 'D12' && signeDoc[hd.indexOf('type')] === 'pdf'
  && signeDoc[hd.indexOf('url')].startsWith('https://drive/pdf') && signeDoc[hd.indexOf('cat')] === 'Équipe', JSON.stringify(signeDoc));
verifier('Documents : la version non signée cède la pièce', ligneDoc('docsrc')[hd.indexOf('piece')] === '', '');
verifier('Documents : un autre document de la même pièce reste en place', ligneDoc('docautre')[hd.indexOf('piece')] === 'D12', '');
const ligneSig = feuilles.Signatures._grille.find((l) => l[hg.indexOf('id')] === 'sig1');
verifier('Signatures : acte signé, lien du PDF et du certificat', ligneSig[hg.indexOf('statut')] === 'signe' && ligneSig[hg.indexOf('url')].startsWith('https://drive/pdf')
  && ligneSig[hg.indexOf('certificat')].startsWith('https://docs/GDOC'), JSON.stringify(ligneSig));

/* --- Suivi des envois et relances --- */
const docB = 'https://docs.google.com/document/d/DOCBSIGNERabcdefghijklmnopqrstuvwxyz/edit';
expert({ action: 'upsert', entite: 'signatures', id: `${PID}:sig2`, payload: { titre: 'Charte interne', desc: 'Signature interne — 2 signataire(s)', statut: 'a_signer', url: docB, circuit: 'interne' } });
const prepB = expert({ action: 'preparerSignature', projetId: PID, docUrl: docB, titre: 'Charte interne', signatureId: 'sig2',
  signataires: [{ nom: 'Alice A', email: 'a@exemple.fr' }, { nom: 'Bruno B', email: 'b@exemple.fr' }] });
const idA = prepB.signataires.find((x) => x.nom === 'Alice A').id, idB = prepB.signataires.find((x) => x.nom === 'Bruno B').id;
verifier('nouveau signataire : ni envoyé ni relancé', prepB.signataires.every((x) => !x.envoyeLe && !x.relanceLe && x.nbRelances === 0), JSON.stringify(prepB.signataires[0]));
verifier('client : ne peut pas noter un envoi', !!appel({ jeton: JETON_CLIENT, action: 'suiviSignature', projetId: PID, id: idA }).erreur, '');
const s1 = expert({ action: 'suiviSignature', projetId: PID, id: idA }).signataires.find((x) => x.id === idA);
const aujourdhui = new Date().toISOString().slice(0, 10);
verifier('premier courriel : date d\'envoi notée, pas de relance', s1.envoyeLe === aujourdhui && !s1.relanceLe && s1.nbRelances === 0, JSON.stringify(s1));
const s2 = expert({ action: 'suiviSignature', projetId: PID, id: idA }).signataires.find((x) => x.id === idA);
verifier('second courriel : relance notée et comptée', s2.envoyeLe === aujourdhui && s2.relanceLe === aujourdhui && s2.nbRelances === 1, JSON.stringify(s2));
verifier('signataire inconnu refusé', !!expert({ action: 'suiviSignature', projetId: PID, id: 'inconnu' }).erreur, '');

/* --- Le document ne doit pas changer pendant la signature --- */
const jA = feuilles.Signataires._grille.find((l) => l[hs.indexOf('id')] === idA)[hs.indexOf('jeton')];
const jB = feuilles.Signataires._grille.find((l) => l[hs.indexOf('id')] === idB)[hs.indexOf('jeton')];
contexte.__EXPORT.signerDocument(jA, 'Alice A');
verifier('signé : plus de suivi possible', !!expert({ action: 'suiviSignature', projetId: PID, id: idA }).erreur, '');
const pdfOrigine = contenuPdf;
contenuPdf = Buffer.from('%PDF modifié après la première signature');
let modif = '';
try { contexte.__EXPORT.signerDocument(jB, 'Bruno B'); } catch (e) { modif = e.message; }
verifier('document modifié depuis la première signature : signature refusée', /modifié/.test(modif), modif);
contenuPdf = pdfOrigine;

/* --- Refus --- */
let sansMotif = '';
try { contexte.__EXPORT.refuserDocument(jB, '  '); } catch (e) { sansMotif = e.message; }
verifier('refus sans motif impossible', /motif/i.test(sansMotif), sansMotif);
const mRefus = contexte.__EXPORT.refuserDocument(jB, 'Je veux d\'abord relire l\'article 4');
const refB = expert({ action: 'getAll' }).signataires[PID].find((x) => x.id === idB);
verifier('refus consigné avec la date et le motif', /refus/.test(mRefus) && refB.statut === 'refuse' && refB.refusLe === aujourdhui && refB.motifRefus.includes('article 4'), JSON.stringify(refB));
verifier('la page de signature indique le refus', contexte.__EXPORT.doGet({ parameter: { signer: jB } })._html.includes('refusé'), '');
verifier('signature impossible après refus', /refusé/.test(contexte.__EXPORT.signerDocument(jB, 'Bruno B')), '');
verifier('acte marqué refusé dans le suivi', feuilles.Signatures._grille.find((l) => l[hg.indexOf('id')] === 'sig2')[hg.indexOf('statut')] === 'refuse', '');
verifier('pas de PDF signé tant que tous n\'ont pas signé', !pdfCrees.some((x) => x.nom === 'Charte interne — signé.pdf'), '');
verifier('un signataire qui a signé ne peut plus refuser', /déjà signé/.test(contexte.__EXPORT.refuserDocument(jA, 'trop tard')), '');
verifier('un refus peut être retiré pour recréer la demande', expert({ action: 'annulerSignature', projetId: PID, id: idB }).signataires.every((x) => x.id !== idB), '');

let echecs = 0;
controles.forEach(([i, ok, d]) => { if (!ok) echecs++; console.log(`${ok ? '  ok  ' : ' ÉCHEC'}  ${i}${ok ? '' : `  → ${d}`}`); });
console.log(`\n${controles.length - echecs} / ${controles.length} contrôles passés`);
assert.strictEqual(echecs, 0, `${echecs} contrôle(s) en échec`);
