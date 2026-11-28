/**
 * Test de la logique des signatures côté application.
 *
 *   node tests/signature-logique.mjs
 *
 * Circuit d'une demande, relance après le délai, refus, notifications,
 * rattachement de l'exemplaire signé à la pièce du dépôt, accès expert.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = [
  readFileSync(join(RACINE, 'assets/js/config.js'), 'utf8'),
  readFileSync(join(RACINE, 'assets/js/store.js'), 'utf8'),
  'globalThis.__EXPORT = { Store, Dates, DELAI_RELANCE_SIGNATURE_JOURS, PIECE_DEPOT_ACTE, ACTES_GENERES };',
].join('\n');
const memoire = new Map();
const contexte = vm.createContext({
  localStorage: { getItem: (k) => memoire.get(k) ?? null, setItem: (k, v) => memoire.set(k, v), removeItem: (k) => memoire.delete(k) },
  fetch: async () => ({ ok: true, json: async () => ({ ok: true }) }), console,
});
vm.runInContext(source, contexte);
const { Store, Dates, DELAI_RELANCE_SIGNATURE_JOURS: DELAI, PIECE_DEPOT_ACTE, ACTES_GENERES } = contexte.__EXPORT;

const controles = [];
const verifier = (i, ok, d) => controles.push([i, !!ok, d]);
const jour = (n) => Dates.addDays(Dates.today(), n);

Store.init();
Store.setRole('expert');
Store.setProjet('msp-fort-de-france');
const PID = 'msp-fort-de-france';
const sg = (o) => ({ id: 'x', docTitre: 'Charte', nom: 'A', statut: 'en_attente', envoyeLe: '', relanceLe: '', nbRelances: 0, ...o });

/* --- Circuit d'une demande --- */
verifier('demande ancienne « Signature interne » : circuit interne', Store.circuitSignature({ desc: 'Signature interne — 2 signataire(s)' }) === 'interne', '');
verifier('demande ancienne sans mention : parapheur', Store.circuitSignature({ desc: 'Statuts en attente' }) === 'parapheur', '');
verifier('circuit explicite prioritaire', Store.circuitSignature({ circuit: 'parapheur', desc: 'Signature interne' }) === 'parapheur', '');

/* --- Relance après le délai --- */
verifier('lien jamais envoyé : pas « à relancer » (il est « à envoyer »)', !Store.signataireARelancer(sg({})), '');
verifier(`envoyé depuis ${DELAI} jours : à relancer`, Store.signataireARelancer(sg({ envoyeLe: jour(-DELAI) })), '');
verifier('envoyé récemment : pas à relancer', !Store.signataireARelancer(sg({ envoyeLe: jour(-2) })), '');
verifier('la dernière relance repart le délai', !Store.signataireARelancer(sg({ envoyeLe: jour(-30), relanceLe: jour(-1) })), '');
verifier('relance ancienne : de nouveau à relancer', Store.signataireARelancer(sg({ envoyeLe: jour(-30), relanceLe: jour(-DELAI) })), '');
verifier('signé ou refusé : jamais à relancer', !Store.signataireARelancer(sg({ statut: 'signe', envoyeLe: jour(-30) })) && !Store.signataireARelancer(sg({ statut: 'refuse', envoyeLe: jour(-30) })), '');
verifier('parapheur envoyé depuis le délai : à relancer', Store.parapheurARelancer({ circuit: 'parapheur', statut: 'a_signer', envoye: jour(-DELAI) }), '');
verifier('parapheur jamais envoyé : pas à relancer', !Store.parapheurARelancer({ circuit: 'parapheur', statut: 'a_signer' }), '');
verifier('parapheur signé : pas à relancer', !Store.parapheurARelancer({ circuit: 'parapheur', statut: 'signe', envoye: jour(-30) }), '');
verifier('circuit interne : suivi par signataire, pas par acte', !Store.parapheurARelancer({ circuit: 'interne', statut: 'a_signer', envoye: jour(-30) }), '');

/* --- Notifications (expert) --- */
Store.commit((s) => {
  s.signataires[PID] = [
    sg({ id: 'a', nom: 'Alice', envoyeLe: jour(-10) }),
    sg({ id: 'b', nom: 'Bruno' }),
    sg({ id: 'c', nom: 'Carla', statut: 'refuse', motifRefus: 'article 4' }),
    sg({ id: 'd', nom: 'Denis', statut: 'signe', envoyeLe: jour(-20) }),
  ];
});
const titres = () => Store.notifications().map((n) => n.titre);
verifier('une signature à relancer signalée', titres().includes('1 signature à relancer'), titres().join(' | '));
verifier('un lien à envoyer signalé', titres().includes('1 lien de signature à envoyer'), titres().join(' | '));
verifier('un refus signalé en alerte', Store.notifications().some((n) => n.titre === '1 signature refusée' && n.ton === 'danger' && n.texte.includes('article 4')), '');
verifier('la liste des relances sépare signataires et parapheurs', Store.signaturesARelancer().signataires.length === 1 && Array.isArray(Store.signaturesARelancer().parapheurs), '');
Store.setRole('client');
verifier('client : aucune notification de suivi des signatures', !titres().some((t) => /relancer|à envoyer|refusée/.test(t)), titres().join(' | '));
Store.setRole('expert');

/* --- Trace d'un courriel sur un parapheur externe --- */
Store.commit((s) => { s.signatures[PID] = [{ id: 'p1', titre: 'Statuts de la SISA', desc: 'Signature renforcée', statut: 'a_signer', date: jour(-3), url: 'https://exemple.fr/p', piece: 'D02' }]; });
Store.suiviParapheur('p1');
const p1 = () => Store.liste('signatures').find((x) => x.id === 'p1');
verifier('premier courriel : date d\'envoi notée', p1().envoye === jour(0) && !p1().relance, JSON.stringify(p1()));
Store.suiviParapheur('p1');
verifier('second courriel : relance notée', p1().relance === jour(0), JSON.stringify(p1()));
Store.suiviParapheur('inconnu');
verifier('demande inconnue : sans effet ni erreur', true, '');

/* --- Acte signé : exemplaire rattaché à la pièce du dépôt --- */
const avant = Store.liste('documents').length;
Store.commit((s) => { s.documents[PID] = [
  { id: 'dsrc', nom: 'Statuts de la SISA', cat: 'Juridique', type: 'doc', url: '', piece: 'D02', date: jour(-9) },
  { id: 'dautre', nom: 'Autre statut', cat: 'Juridique', type: 'doc', url: '', piece: 'D02', date: jour(-9) },
]; });
Store.validerSignature('p1', { url: 'https://drive.google.com/file/d/ABC/view', piece: 'D02' });
const docs = Store.liste('documents');
verifier('acte marqué signé, lien de l\'exemplaire signé conservé', p1().statut === 'signe' && p1().url.includes('/ABC/') && p1().piece === 'D02', JSON.stringify(p1()));
const nouveau = docs.find((d) => d.nom === 'Statuts de la SISA — signé');
verifier('l\'exemplaire signé entre dans Documents, rattaché à la pièce', nouveau && nouveau.piece === 'D02' && nouveau.type === 'pdf' && nouveau.cat === 'Juridique', JSON.stringify(nouveau));
verifier('la version non signée du même acte cède la pièce', docs.find((d) => d.id === 'dsrc').piece === '', '');
verifier('un autre document de la pièce reste en place', docs.find((d) => d.id === 'dautre').piece === 'D02', '');
verifier('la pièce du dépôt n\'est plus rattachée à la version non signée', Store.pieces().find((p) => p.id === 'D02').document?.id !== 'dsrc', '');

Store.commit((s) => { s.signatures[PID].unshift({ id: 'p2', titre: 'Convention', desc: '', statut: 'a_signer', date: jour(0), url: '', piece: 'D02' }); });
const nbDocs = Store.liste('documents').length;
Store.validerSignature('p2', {});
verifier('sans lien d\'exemplaire signé : l\'acte est signé, aucun document créé', Store.liste('signatures').find((x) => x.id === 'p2').statut === 'signe' && Store.liste('documents').length === nbDocs, '');

/* --- Actes générés : la pièce du dépôt est connue d'avance --- */
verifier('statuts de la SISA et de l\'association : pièce D02', PIECE_DEPOT_ACTE.statuts_sisa === 'D02' && PIECE_DEPOT_ACTE.statuts_assoc === 'D02', '');
verifier('les actes mappés existent', Object.keys(PIECE_DEPOT_ACTE).every((id) => ACTES_GENERES.some((a) => a.id === id)), '');

let echecs = 0;
controles.forEach(([i, ok, d]) => { if (!ok) echecs++; console.log(`${ok ? '  ok  ' : ' ÉCHEC'}  ${i}${ok ? '' : `  → ${d}`}`); });
console.log(`\n${controles.length - echecs} / ${controles.length} contrôles passés`);
assert.strictEqual(echecs, 0, `${echecs} contrôle(s) en échec`);
