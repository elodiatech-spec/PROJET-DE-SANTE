/**
 * Test du parcours contractuel.
 *
 *   node tests/parcours-contractuel.mjs
 *
 * Dossier contractuel unique (conditions particulières, devis, mandat
 * d'accompagnement, confidentialité, mandat administratif), acceptation du
 * devis à sa signature, validité et expiration du devis, date butoir du
 * solde, clôture de la mission et fermeture de l'accès client.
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
const uploads = [];
const copies = [];
const dossiersCrees = [];
let numeroDossier = 0;
const dossierEnvoi = (nom) => {
  const fichiersDedans = [];
  const ident = 'DENVOI' + String(++numeroDossier).padStart(2, '0') + '0123456789abcdefghijklmn';
  const d = { getId: () => ident, getName: () => nom, getUrl: () => 'https://drive.google.com/drive/folders/' + ident,
    getFiles: () => iterateur(fichiersDedans), getFolders: () => iterateur([]), _fichiers: fichiersDedans };
  return d;
};
const dossierProjet = { getId: () => ID_DOSSIER, getFolders: () => iterateur(dossiersCrees.filter((d) => d._racine)), getFiles: () => iterateur([]),
  createFolder: (nom) => { const d = dossierEnvoi(nom); d._racine = true; dossiersCrees.push(d); return d; } };
dossierProjet.createFolder = (nom) => {
  const d = dossierEnvoi(nom);
  if (/^(09|04)/.test(nom)) { d._racine = true; d.createFolder = (sous) => { const e = dossierEnvoi(sous); e._sous = true; dossiersCrees.push(e); return e; }; }
  dossiersCrees.push(d);
  return d;
};
dossierProjet.createFolder('04 — Finances');
const textesDoc = {};
const ID_MODELE = { F1: '1fpYIeMmmoi6Dw0UCOcaN9xhzCGLzAAGJjU_HX62Xcx4', F2: '1d6JzxzISJIbk5rLT841Hvu1m4Q02eEAbuaP1gFJQHO0', F3: '15Lz6P_OIKDnXKp33TrZEVuz5H-5u16bnjqQ_7iCLCPE' };
const ID_COPIE = 'COPIEDEVIS0123456789abcdefgh';
// Corps des Google Docs simulés : une ligne par élément.
const corpsDocs = {
  '1yVXC3KscXV3DT2IRMI_qdM7qB3xvpzz80A37Fh09ilo': ['MANDAT D\'ACCOMPAGNEMENT', 'Devis n° …………… du …/…/……', 'Accepté le …/…/……', 'Le Client : [dénomination ou nom, prénom]'],
  '19kU7-IMMhjc28NvmKtETTL8HVG0axT189DGcHAzJqyU': ['ACCORD DE CONFIDENTIALITÉ', 'par le devis n° …………… du …/…/……, accepté le …/…/……'],
  '1Z7QjJ-tHBsRykJjw0Ah9dQFRvl-Nwt-b6D9USew-8YQ': ['MANDAT ADMINISTRATIF', 'conformément au devis n° …………… du …/…/……, accepté le …/…/……'],
};
const DriveApp = {
  getFolderById: (id) => {
    if (id === ID_DOSSIER) return dossierProjet;
    const d = dossiersCrees.find((x) => x.getId() === id);
    if (d) return d;
    throw new Error('inconnu');
  },
  getFileById: (id) => {
    const f = Object.keys(ID_MODELE).find((k) => ID_MODELE[k] === id);
    if (!f) throw new Error('fichier inconnu');
    return { makeCopy: (nom, dossier) => { copies.push({ nom, d: dossier.getName() }); corpsDocs[ID_COPIE] = ['DEVIS N° D26[•••••] Date : [jj/mm/aaaa]'];
      return { getId: () => ID_COPIE, getUrl: () => `https://docs.google.com/document/d/${ID_COPIE}/edit`, getName: () => nom }; } };
  },
};
const motifJs = (m) => new RegExp(m.replace(/\\x\{([0-9A-Fa-f]{4})\}/g, '\\u$1'), 'g');
const DocumentApp = {
  ElementType: { PARAGRAPH: 'PARAGRAPH', TABLE: 'TABLE', LIST_ITEM: 'LIST_ITEM', PAGE_BREAK: 'PAGE_BREAK', HORIZONTAL_RULE: 'HORIZONTAL_RULE' },
  openById: (id) => {
    if (!corpsDocs[id]) corpsDocs[id] = [uploads.find((u) => u.includes(`"${id}"`)) || `[document ${id}]`];
    const lignes = corpsDocs[id];
    return {
      getBody: () => ({
        getNumChildren: () => lignes.length,
        getChild: (i) => ({ copy: () => ({ getType: () => 'PARAGRAPH', _t: lignes[i] }) }),
        appendParagraph: (el) => lignes.push(el._t),
        appendTable: (el) => lignes.push(el._t),
        appendListItem: (el) => lignes.push(el._t),
        appendPageBreak: () => lignes.push('<saut de page>'),
        appendHorizontalRule: () => lignes.push('<filet>'),
        replaceText: (motif, par) => { for (let i = 0; i < lignes.length; i++) lignes[i] = lignes[i].replace(motifJs(motif), par); },
      }),
      saveAndClose: () => {},
    };
  },
};
const UrlFetchApp = {
  fetch(url, opts) {
    const corps = Buffer.from(opts.payload).toString();
    const id = 'GDOC' + (uploads.length + 1);
    uploads.push(`"${id}" ` + corps);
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
    newBlob: (s) => ({ getBytes: () => Buffer.from(String(s)) }),
    computeDigest: (alg, octets) => [...createHash('sha256').update(Buffer.from(octets)).digest()].map((b) => (b > 127 ? b - 256 : b)),
    DigestAlgorithm: { SHA_256: 'sha256' },
  },
  DriveApp, DocumentApp, UrlFetchApp,
  ScriptApp: { getOAuthToken: () => 'x', getService: () => ({ getUrl: () => 'https://script/exec' }) },
  HtmlService: { createHtmlOutput: (h) => ({ setTitle: () => ({ _html: h }), _html: h }), XFrameOptionsMode: {} },
  console,
});
vm.runInContext(readFileSync(join(RACINE, 'apps-script/Code.gs'), 'utf8')
  + '\nglobalThis.__EXPORT = { doPost, doGet, ONGLETS, AMORCE, ajouterMois_, dateSoldeExigible_, contratSigne_, idFichierDrive_ };', contexte);
const { ONGLETS, AMORCE } = contexte.__EXPORT;
const feuilles = {};
Object.keys(ONGLETS).filter((n) => n !== 'Envois').forEach((n) => { feuilles[n] = feuilleSimulee(n, ONGLETS[n], AMORCE[n] || []); });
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


P[1][col('formule')] = 'F2';
P[1][col('client_nom')] = 'Dr Marc Dubois';
P[1][col('client_email')] = 'client@exemple.fr';
const X = contexte.__EXPORT;
const aujourdhui = new Date().toISOString().slice(0, 10);
const jour = (n) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

/* --- Calcul des dates --- */
verifier('3 mois après le 31 janvier : 30 avril (fin de mois)', X.ajouterMois_('2027-01-31', 3) === '2027-04-30', X.ajouterMois_('2027-01-31', 3));
verifier('3 mois après le 15 novembre : 15 février', X.ajouterMois_('2026-11-15', 3) === '2027-02-15', '');
verifier('solde : la validation ARS antérieure à la date butoir prévaut', X.dateSoldeExigible_({ remisLe: '2026-11-01', arsValideLe: '2026-12-10' }) === '2026-12-10', '');
verifier('solde : la date butoir prévaut si l\'ARS tarde', X.dateSoldeExigible_({ remisLe: '2026-11-01', arsValideLe: '2027-06-01' }) === '2027-02-01', '');
verifier('solde : rien sans date de remise ni validation', X.dateSoldeExigible_({}) === '', '');
verifier('identifiant Drive tiré d\'un lien Google Docs', X.idFichierDrive_('https://docs.google.com/document/d/ABCDEFGHIJKLMNOPQRSTUV12/edit') === 'ABCDEFGHIJKLMNOPQRSTUV12', '');

/* --- Dossier contractuel --- */
const devis = expert({ action: 'creerDevis', projetId: PID }).facturation[0];
verifier('client : ne peut pas générer le dossier contractuel', !!appel({ jeton: JETON_CLIENT, action: 'genererDossierContractuel', projetId: PID, devisId: devis.id }).erreur, '');
const g = expert({ action: 'genererDossierContractuel', projetId: PID, devisId: devis.id });
verifier('dossier généré et rangé dans Documents (Juridique)', g.ok && g.document?.cat === 'Juridique' && g.document.nom.startsWith('Dossier contractuel — Devis ' + devis.numero), JSON.stringify(g).slice(0, 300));
const idDossier = X.idFichierDrive_(g.document.url) || g.document.url.split('/').pop();
const corpsDossier = (corpsDocs[g.document.url.split('/').pop()] || []).join('\n');
verifier('conditions particulières : échéancier, date butoir, SEPA, accès fermé, validité', /CONDITIONS PARTICULIÈRES/.test(corpsDossier) && /3 mois après le dépôt/.test(corpsDossier)
  && /prélèvement SEPA/.test(corpsDossier) && /mandat de prélèvement SEPA distinct/.test(corpsDossier) && /fermé à la clôture/.test(corpsDossier) && /art\. 1117/.test(corpsDossier), corpsDossier.slice(0, 400));
verifier('montants : 8 900 € HT, acompte 5 340 € HT, solde 3 560 € HT', corpsDossier.includes('8 900,00 € HT') && corpsDossier.includes('5 340,00 € HT') && corpsDossier.includes('3 560,00 € HT'), '');
const ordre = ['DOSSIER CONTRACTUEL', 'DEVIS N°', 'MANDAT D\'ACCOMPAGNEMENT', 'ACCORD DE CONFIDENTIALITÉ', 'MANDAT ADMINISTRATIF'].map((t) => corpsDossier.indexOf(t));
verifier('les cinq documents réunis dans l\'ordre, séparés par des sauts de page', ordre.every((v, i) => v >= 0 && (i === 0 || v > ordre[i - 1])) && (corpsDossier.match(/<saut de page>/g) || []).length === 4, JSON.stringify(ordre));
verifier('numéro et date du devis reportés dans chaque document', !corpsDossier.includes('n° ……………') && (corpsDossier.match(new RegExp(devis.numero, 'g')) || []).length >= 4, corpsDossier);
verifier('« accepté le » remplacé par la signature du dossier', !corpsDossier.includes('…/…/……') && /Accepté par la signature du dossier contractuel/.test(corpsDossier) && /accepté par la signature du dossier contractuel/.test(corpsDossier), '');
verifier('client prérempli dans le mandat d\'accompagnement', corpsDossier.includes('Le Client : ' + NOM), '');
const dv = g.facturation.find((x) => x.id === devis.id);
verifier('lien du dossier conservé sur le devis', dv.contratUrl === g.document.url && !dv.contratSigneLe, JSON.stringify(dv));
verifier('Documents : une ligne Juridique pour le dossier', feuilles.Documents._grille.some((l) => l.includes(g.document.nom) && l.includes('Juridique')), '');

/* --- Signature complète : le devis est accepté --- */
X.contratSigne_(PID, X.idFichierDrive_(g.document.url));
const apres = expert({ action: 'getAll' }).facturation[PID].find((x) => x.id === devis.id);
verifier('dossier signé : devis accepté, dates posées', apres.statut === 'accepte' && apres.contratSigneLe === aujourdhui && apres.accepteLe === aujourdhui, JSON.stringify(apres));
verifier('dossier déjà signé : pas de régénération', /déjà signé/.test(expert({ action: 'genererDossierContractuel', projetId: PID, devisId: devis.id }).erreur || ''), '');

/* --- Validité du devis --- */
const PID2 = P[2][col('id')];
P[2][col('formule')] = 'F1';
P[2][col('drive_url')] = P[1][col('drive_url')];
const d2 = expert({ action: 'creerDevis', projetId: PID2 }).facturation[0];
verifier('devis valable 30 jours', d2.echeance === jour(30), d2.echeance);
// La validité est dépassée : on recule la date d'échéance dans la feuille.
const F = feuilles.Facturation._grille, hF = F[0];
F.find((l) => l[hF.indexOf('id')] === d2.id)[hF.indexOf('echeance')] = jour(-1);
expert({ action: 'enregistrerFacturation', projetId: PID2, doc: { id: d2.id, statut: 'envoye' } });
verifier('devis expiré : acceptation refusée (offre caduque)', /caduque/.test(expert({ action: 'enregistrerFacturation', projetId: PID2, doc: { id: d2.id, statut: 'accepte' } }).erreur || ''), '');
verifier('devis expiré : dossier contractuel refusé', /plus valable/.test(expert({ action: 'genererDossierContractuel', projetId: PID2, devisId: d2.id }).erreur || ''), '');
const d3 = expert({ action: 'creerDevis', projetId: PID2 });
verifier('devis expiré : un nouveau devis peut être émis, l\'ancien est classé expiré', d3.ok && d3.facturation.find((x) => x.id === d2.id).statut === 'expire' && d3.facturation.filter((x) => x.type === 'devis').length === 2, JSON.stringify(d3.facturation.map((x) => [x.numero, x.statut])));
verifier('devis expiré : peut être supprimé', expert({ action: 'supprimerFacturation', projetId: PID2, id: d2.id }).ok, '');

/* --- Clôture de la mission --- */
verifier('client : ne peut pas clôturer', !!appel({ jeton: JETON_CLIENT, action: 'cloturerMission', projetId: PID }).erreur, '');
verifier('clôture refusée tant que le solde n\'est pas encaissé', /solde/.test(expert({ action: 'cloturerMission', projetId: PID }).erreur || ''), '');
verifier('client : accès ouvert avant la clôture', !appel({ jeton: JETON_CLIENT, action: 'getAll' }).erreur, '');
const cl = expert({ action: 'cloturerMission', projetId: PID, force: true });
verifier('clôture forcée : procès-verbal créé', cl.ok && cl.closLe === aujourdhui && /Procès-verbal de fin de mission/.test(cl.pv?.nom || ''), JSON.stringify(cl));
const pv = uploads.find((u) => u.includes('PROCÈS-VERBAL DE FIN DE MISSION')) || '';
verifier('procès-verbal : réserves sous 10 jours ouvrés, accès fermé, devis cité', pv.includes('10 jours ouvrés') && pv.includes('fermé') && pv.includes(devis.numero), pv.slice(0, 200));
const lp = P.find((l) => l[col('id')] === PID);
verifier('fiche projet : mission terminée, jeton effacé', lp[P[0].indexOf('statut_mission')] === 'terminee' && lp[col('jeton')] === '', JSON.stringify(P[0].slice(-3)));
verifier('client : l\'ancien lien ne donne plus accès', !!appel({ jeton: JETON_CLIENT, action: 'getAll' }).erreur, '');
verifier('mission clôturée : pas de nouveau lien client', /rouvrez/.test(expert({ action: 'genererJeton', projetId: PID }).erreur || ''), '');
verifier('mission clôturée : seconde clôture refusée', /déjà clôturée/.test(expert({ action: 'cloturerMission', projetId: PID, force: true }).erreur || ''), '');
const vu = expert({ action: 'getAll' }).projets.find((p) => p.id === PID);
verifier('expert : voit la mission terminée et sa date', vu.statutMission === 'terminee' && vu.closLe === aujourdhui, JSON.stringify(vu).slice(0, 200));
verifier('réouverture', expert({ action: 'rouvrirMission', projetId: PID }).ok && expert({ action: 'getAll' }).projets.find((p) => p.id === PID).statutMission === '', '');
verifier('réouverture : nouveau lien client possible', /^[a-z0-9]{12,}$/i.test(expert({ action: 'genererJeton', projetId: PID }).jeton || ''), '');

let echecs = 0;
controles.forEach(([i, ok, d]) => { if (!ok) echecs++; console.log(`${ok ? '  ok  ' : ' ÉCHEC'}  ${i}${ok ? '' : `  → ${d}`}`); });
console.log(`\n${controles.length - echecs} / ${controles.length} contrôles passés`);
assert.strictEqual(echecs, 0, `${echecs} contrôle(s) en échec`);
