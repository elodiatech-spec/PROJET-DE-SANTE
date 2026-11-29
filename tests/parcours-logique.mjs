/**
 * Test du parcours contractuel côté application, et de sa cohérence avec le script.
 *
 *   node tests/parcours-logique.mjs
 *
 * Validité et relances du devis, date butoir du solde, demande d'acompte,
 * étapes de la mission, feuille de route réduite au dossier contractuel.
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
  + '\nglobalThis.__E = { Store, Dates, PRESTATIONS, VALIDITE_DEVIS_JOURS, DELAI_SOLDE_MOIS, RELANCES_DEVIS_JOURS, STATUTS_FACTURATION };', app);
const { Store, Dates, PRESTATIONS, VALIDITE_DEVIS_JOURS, DELAI_SOLDE_MOIS, RELANCES_DEVIS_JOURS, STATUTS_FACTURATION } = app.__E;
const srv = vm.createContext({ console });
vm.runInContext(lire('apps-script/Code.gs') + '\nglobalThis.__S = { VALIDITE_DEVIS_JOURS, DELAI_SOLDE_MOIS, STATUTS_DEVIS_, STATUTS_APPEL_, AMORCE };', srv);
const S = srv.__S;

const controles = [];
const verifier = (i, ok, d) => controles.push([i, !!ok, d]);
const jour = (n) => Dates.addDays(Dates.today(), n);

verifier('validité du devis et délai du solde identiques dans le script', VALIDITE_DEVIS_JOURS === S.VALIDITE_DEVIS_JOURS && DELAI_SOLDE_MOIS === S.DELAI_SOLDE_MOIS, '');
verifier('tous les états du script ont un libellé', [...S.STATUTS_DEVIS_, ...S.STATUTS_APPEL_].every((k) => STATUTS_FACTURATION[k]), '');
const l0 = PRESTATIONS.filter((p) => p.lot === 'L0');
verifier('feuille de route : le cadrage se réduit au dossier contractuel', l0.length === 1 && l0[0].id === 'P04' && /dossier contractuel/.test(l0[0].titre), JSON.stringify(l0.map((p) => p.id)));
verifier('script : catalogue et prestations de démonstration sans P01, P02, P03, P05', !S.AMORCE.Catalogue.some((r) => ['P01', 'P02', 'P03', 'P05'].includes(r[0]))
  && !S.AMORCE.Prestations.some((r) => ['P01', 'P02', 'P03', 'P05'].includes(r[1])), '');

/* --- Devis : validité et relances --- */
const d = (o) => ({ id: 'd1', type: 'devis', statut: 'envoye', numero: 'D26-00001', dateDoc: jour(-1), echeance: jour(29), relances: [], montantHt: 8900, tauxTva: 8.5, ...o });
verifier('devis dans sa validité : non expiré', !Store.devisExpire(d({})), '');
verifier('devis dont l\'échéance est passée : expiré', Store.devisExpire(d({ echeance: jour(-1) })), '');
verifier('devis accepté : jamais expiré', !Store.devisExpire(d({ statut: 'accepte', echeance: jour(-10) })), '');
verifier('pas de rappel avant 7 jours', Store.relanceDevisAFaire(d({ dateDoc: jour(-RELANCES_DEVIS_JOURS[0] + 1) })) === 0, '');
verifier('premier rappel à 7 jours', Store.relanceDevisAFaire(d({ dateDoc: jour(-RELANCES_DEVIS_JOURS[0]) })) === 1, '');
verifier('premier rappel fait : rien avant 21 jours', Store.relanceDevisAFaire(d({ dateDoc: jour(-10), relances: [{ date: jour(-3), niveau: 1 }] })) === 0, '');
verifier('second rappel à 21 jours', Store.relanceDevisAFaire(d({ dateDoc: jour(-RELANCES_DEVIS_JOURS[1]), relances: [{ date: jour(-14), niveau: 1 }] })) === 2, '');
verifier('devis en brouillon ou expiré : pas de rappel', Store.relanceDevisAFaire(d({ statut: 'brouillon', dateDoc: jour(-10) })) === 0
  && Store.relanceDevisAFaire(d({ dateDoc: jour(-40), echeance: jour(-10) })) === 0, '');

/* --- Solde : validation ARS ou date butoir --- */
verifier('solde : rien sans date', Store.soldeExigibleLe(d({})) === '', '');
verifier('solde : 3 mois après la remise', Store.soldeExigibleLe(d({ remisLe: '2026-11-30' })) === '2027-02-28', Store.soldeExigibleLe(d({ remisLe: '2026-11-30' })));
verifier('solde : la validation ARS plus précoce prévaut', Store.soldeExigibleLe(d({ remisLe: '2026-11-30', arsValideLe: '2026-12-20' })) === '2026-12-20', '');

/* --- Étapes de la mission et facturation à mener --- */
Store.init();
Store.setRole('expert');
Store.setProjet('msp-fort-de-france');
const PID = 'msp-fort-de-france';
const poser = (liste) => Store.commit((s) => { s.facturation[PID] = liste; });
poser([d({ dateDoc: jour(-8) })]);
let ph = Store.phaseMission();
verifier('devis envoyé : étape suivante = dossier signé', ph.faits.devis && !ph.faits.contrat && ph.courante.id === 'contrat', JSON.stringify(ph.faits));
verifier('rappel du devis proposé dans les actions', Store.facturesAEmettre().some((a) => /Devis à relancer/.test(a.titre)), JSON.stringify(Store.facturesAEmettre()));
poser([d({ statut: 'envoye', dateDoc: jour(-40), echeance: jour(-10) })]);
verifier('devis expiré : plus de devis actif, nouveau devis proposé', !Store.devisActif() && Store.facturesAEmettre().some((a) => a.titre === 'Devis expiré'), '');
poser([d({ statut: 'accepte', contratSigneLe: jour(-2), accepteLe: jour(-2) })]);
verifier('dossier signé : demande d\'acompte à émettre', Store.facturesAEmettre().some((a) => /Demande d'acompte/.test(a.titre)) && Store.echeancier(Store.devisActif())[0].aEmettre, '');
poser([d({ statut: 'accepte', contratSigneLe: jour(-2) }), { id: 'r1', type: 'appel', statut: 'emis', devisId: 'd1', numero: 'R26-00001', tranche: 'commande', montantHt: 5340, montantTtc: 5793.9 }]);
verifier('demande d\'acompte envoyée : plus rien à émettre pour l\'acompte', !Store.echeancier(Store.devisActif())[0].aEmettre && Store.echeancier(Store.devisActif())[0].appel?.numero === 'R26-00001'
  && !Store.facturesAEmettre().some((a) => /acompte/.test(a.titre)), '');
verifier('acompte non encaissé : projet pas encore activé', !Store.phaseMission().faits.active, '');
poser([d({ statut: 'accepte', contratSigneLe: jour(-2), remisLe: jour(-100) }),
  { id: 'r1', type: 'appel', statut: 'regle', devisId: 'd1', tranche: 'commande' },
  { id: 'f1', type: 'facture', statut: 'payee', devisId: 'd1', tranche: 'commande', montantTtc: 5793.9, payeLe: jour(-1) }]);
ph = Store.phaseMission();
verifier('dossier signé et acompte encaissé : projet activé', ph.faits.contrat && ph.faits.acompte && ph.faits.active && ph.courante.id === 'solde', JSON.stringify(ph.faits));
verifier('date butoir passée : facture de solde à émettre', Store.facturesAEmettre().some((a) => a.titre === 'Facture de solde à émettre') && Store.echeancier(Store.devisActif())[1].aEmettre, '');
Store.commit((s) => { s.projets.find((p) => p.id === PID).statutMission = 'terminee'; });
verifier('mission clôturée : dernière étape franchie', Store.phaseMission().faits.terminee && !Store.phaseMission().courante?.id?.match(/terminee/), '');

let echecs = 0;
controles.forEach(([i, ok, dd]) => { if (!ok) echecs++; console.log(`${ok ? '  ok  ' : ' ÉCHEC'}  ${i}${ok ? '' : `  → ${dd}`}`); });
console.log(`\n${controles.length - echecs} / ${controles.length} contrôles passés`);
assert.strictEqual(echecs, 0, `${echecs} contrôle(s) en échec`);
