/**
 * Test des modes de clôture des prestations et du tableau de bord.
 *
 *   node tests/clotures-logique.mjs
 *
 * Seules les prestations « client » passent par « À valider par le client » ;
 * signatures, accusé de l'ARS et dossier contractuel terminent les étapes
 * d'office ; le porteur valide le projet de santé finalisé ; l'expert voit
 * ses propres actions, le client les siennes.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const lire = (f) => readFileSync(join(RACINE, f), 'utf8');
const memoire = new Map();
const app = vm.createContext({
  localStorage: { getItem: (k) => memoire.get(k) ?? null, setItem: (k, v) => memoire.set(k, v), removeItem: (k) => memoire.delete(k) },
  fetch: async () => ({ ok: true, json: async () => ({ ok: true }) }), console,
});
vm.runInContext(lire('assets/js/config.js') + '\n' + lire('assets/js/store.js')
  + '\nglobalThis.__E = { Store, Dates, PRESTATIONS, modeCloture, statutsPossibles, libelleStatut, DOCUMENT_FINAL };', app);
const { Store, Dates, PRESTATIONS, modeCloture, statutsPossibles, libelleStatut, DOCUMENT_FINAL } = app.__E;

const controles = [];
const verifier = (i, ok, d) => controles.push([i, !!ok, d]);
const mode = (id) => modeCloture(PRESTATIONS.find((p) => p.id === id));

/* --- Classement validé avec le client --- */
verifier('validation du client : logo, charte, déclinaisons et posts, site, projet de santé finalisé', ['P29', 'P30', 'P31', 'P32', 'P16'].every((id) => mode(id) === 'client'), '');
verifier('signature : dossier contractuel, signatures du projet de santé, statuts', ['P04', 'P38', 'P17'].every((id) => mode(id) === 'signature'), '');
verifier('preuve : Kbis, RNA, dépôt ARS, FINESS, ACI, accord national, France Santé, conformité, agrément, FIR, FEDER, conventions',
  ['P39', 'P40', 'P19', 'P37', 'P20', 'P41', 'P42', 'P36', 'P43', 'P21', 'P22', 'P23', 'P24', 'P25'].every((id) => mode(id) === 'preuve'), '');
verifier('travail interne : diagnostic, volets, qualité, prestataires, déploiement, coordination',
  ['P06', 'P07', 'P08', 'P09', 'P10', 'P11', 'P12', 'P13', 'P14', 'P15', 'P26', 'P27', 'P28', 'P33', 'P34'].every((id) => mode(id) === 'interne'), '');
verifier('pièce du client : équipe médicale minimale', mode('P44') === 'piece', '');
verifier('« À valider par le client » proposé seulement aux livrables du client',
  statutsPossibles(PRESTATIONS.find((p) => p.id === 'P29')).some((s) => s.id === 'a_valider') && !statutsPossibles(PRESTATIONS.find((p) => p.id === 'P19')).some((s) => s.id === 'a_valider'), '');
verifier('libellés de fin selon le mode', libelleStatut('valide', { id: 'P19' }) === 'Obtenu' && libelleStatut('valide', { id: 'P04' }) === 'Signé'
  && libelleStatut('valide', { id: 'P29' }) === 'Validé par le client' && libelleStatut('valide', { id: 'P06' }) === 'Terminé', '');

Store.init();
Store.setRole('expert');
Store.setProjet('msp-fort-de-france');
const PID = 'msp-fort-de-france';
const pr = (id) => Store.prestations().find((p) => p.id === id);
const poserStatut = (id, statut) => Store.commit((s) => { const p = s.projets.find((x) => x.id === PID); p.prestations[id] = { ...(p.prestations[id] || {}), statut }; });

/* --- Ancien fonctionnement --- */
poserStatut('P21', 'a_valider');
verifier('ancienne étape « à valider » hors client : redevient en cours', pr('P21').etat.statut === 'en_cours' && !Store.actionsClient().some((p) => p.id === 'P21'), pr('P21').etat.statut);
poserStatut('P29', 'a_valider');
verifier('logo à valider : reste à valider et figure dans les actions du client', pr('P29')?.etat.statut === 'a_valider' && Store.actionsClient().some((p) => p.id === 'P29'), '');

/* --- Clôtures automatiques --- */
poserStatut('P04', 'en_cours'); poserStatut('P38', 'a_faire'); poserStatut('P19', 'en_cours'); poserStatut('P17', 'en_cours');
Store.commit((s) => {
  s.facturation[PID] = [{ id: 'd1', type: 'devis', statut: 'accepte', numero: 'D26-00001', contratSigneLe: '2026-11-20', relances: [], montantHt: 8900, tauxTva: 8.5 }];
  s.signatures[PID] = [
    { id: 's1', titre: 'Projet de santé — version 2', statut: 'signe', date: '2026-11-22' },
    { id: 's2', titre: 'Statuts de la SISA', statut: 'signe', date: '2026-11-23' },
  ];
  s.envois[PID] = [{ id: 'e1', destinataire: 'ars', objet: 'Dépôt du projet de santé', statut: 'accuse', envoyeLe: '2026-11-24', arLe: '2026-11-26' }];
});
verifier('dossier contractuel signé : étape signée d\'office', pr('P04').etat.statut === 'valide' && pr('P04').etat.dateRealisation === '2026-11-20' && /contractuel/.test(pr('P04').etat.auto), JSON.stringify(pr('P04').etat));
verifier('projet de santé signé par l\'équipe : étape signée d\'office', pr('P38').etat.statut === 'valide' && pr('P38').etat.auto, JSON.stringify(pr('P38').etat));
verifier('statuts signés : étape signée d\'office', pr('P17').etat.statut === 'valide', JSON.stringify(pr('P17').etat));
verifier('accusé de réception de l\'ARS : dépôt obtenu d\'office', pr('P19').etat.statut === 'valide' && pr('P19').etat.dateRealisation === '2026-11-26', JSON.stringify(pr('P19').etat));
Store.commit((s) => { s.envois[PID][0].statut = 'envoye'; s.signatures[PID] = []; s.facturation[PID] = []; });
verifier('sans accusé ni signature : rien de terminé d\'office', pr('P19').etat.statut !== 'valide' && pr('P38').etat.statut !== 'valide' && pr('P04').etat.statut !== 'valide', '');
poserStatut('P38', 'bloque');
verifier('étape écartée (« Non nécessaire ») : jamais terminée d\'office', pr('P38').etat.statut === 'bloque', '');

/* --- Rédaction : volets terminés, projet finalisé soumis au porteur --- */
['P08', 'P09', 'P10', 'P16'].forEach((id) => poserStatut(id, 'en_cours'));
Store._majRedaction('ch2', { docUrl: 'https://docs.google.com/document/d/CH2/edit', statut: 'pret' });
Store.validerChapitre('ch2');
verifier('chapitre validé par l\'expert : ses volets sont terminés, sans attendre le client', ['P08', 'P09', 'P10'].every((id) => pr(id).etat.statut === 'valide'), ['P08', 'P09', 'P10'].map((id) => pr(id).etat.statut).join());
const remises = [];
Store.majFacturation = async (d) => { remises.push(d); return []; };
Store.commit((s) => { s.projets.find((x) => x.id === PID).formule = 'F1';
  s.facturation[PID] = [{ id: 'd1', type: 'devis', statut: 'accepte', numero: 'D26-00001', dateDoc: Dates.today(), echeance: Dates.addDays(Dates.today(), 30), relances: [], montantHt: 5900, tauxTva: 8.5 }]; });
Store._majRedaction(DOCUMENT_FINAL.id, { docUrl: 'https://docs.google.com/document/d/FINAL/edit', statut: 'pret' });
Store.validerChapitre(DOCUMENT_FINAL.id);
verifier('document final validé : soumis au porteur de projet', pr('P16').etat.statut === 'a_valider' && Store.actionsClient().some((p) => p.id === 'P16'), pr('P16').etat.statut);
verifier('formule F1 : la remise du projet de santé fait courir le délai du solde', remises.length === 1 && remises[0].remisLe === Dates.today(), JSON.stringify(remises));

/* --- Tableau de bord et notifications --- */
const titresExpert = Store.notifications().map((n) => n.titre);
verifier('expert : pas de « livrables à valider » ni de « documents à signer » dans ses actions', !titresExpert.some((t) => /livrables? à valider|à signer$/.test(t)), titresExpert.join(' | '));
const att = Store.attentesClient();
verifier('expert : compteur de ce qui est attendu du client', att.validations.some((p) => p.id === 'P16'), JSON.stringify(att.validations.map((p) => p.id)));
poserStatut('P07', 'a_faire');
Store.commit((s) => { const p = s.projets.find((x) => x.id === PID); p.prestations.P07 = { ...p.prestations.P07, echeance: Dates.addDays(Dates.today(), 5) }; });
const ech = Store.echeancesExpert();
verifier('expert : étapes à mener dans les 15 jours, sans les validations du client', ech.some((p) => p.id === 'P07') && !ech.some((p) => p.etat.statut === 'a_valider'), ech.map((p) => p.id).join());
Store.setRole('client');
const titresClient = Store.notifications().map((n) => n.titre);
verifier('client : ses livrables à valider figurent dans ses actions', titresClient.some((t) => /livrables? à valider/.test(t)), titresClient.join(' | '));
verifier('client : la prochaine étape est de valider un livrable', /^Valider/.test(Store.prochaineEtape().titre), Store.prochaineEtape().titre);

let echecs = 0;
controles.forEach(([i, ok, d]) => { if (!ok) echecs++; console.log(`${ok ? '  ok  ' : ' ÉCHEC'}  ${i}${ok ? '' : `  → ${d}`}`); });
console.log(`\n${controles.length - echecs} / ${controles.length} contrôles passés`);
assert.strictEqual(echecs, 0, `${echecs} contrôle(s) en échec`);
