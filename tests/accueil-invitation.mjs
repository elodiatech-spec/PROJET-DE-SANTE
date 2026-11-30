/**
 * Test de la console d'accueil et de l'invitation du client.
 *
 *   node tests/accueil-invitation.mjs
 *
 * L'invitation suit l'état de l'accès (à inviter, invité, à relancer, actif,
 * fermé) ; la console rassemble, client par client, retards, attentes du
 * client et factures impayées ; le script trace l'ouverture de l'espace.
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
  + '\nglobalThis.__E = { Store, Dates, MODULES, RUBRIQUES, LIVRETS_ACCUEIL, CONTENU_FORMULES, DELAI_RELANCE_INVITATION_JOURS };', app);
const { Store, Dates, MODULES, RUBRIQUES, LIVRETS_ACCUEIL, CONTENU_FORMULES, DELAI_RELANCE_INVITATION_JOURS } = app.__E;

const controles = [];
const verifier = (i, ok, d = '') => controles.push([i, !!ok, d]);

/* --- Configuration --- */
const mod = MODULES.find((m) => m.id === 'accueil');
verifier('module Accueil réservé à l\'expert', mod && mod.roles?.join() === 'expert');
verifier('rubrique Accueil en tête du pilotage', RUBRIQUES[0].id === 'accueil' && RUBRIQUES[0].pages.join() === 'accueil');
verifier('un livret et un contenu par formule', ['F1', 'F2', 'F3'].every((f) => /docs\.google\.com\/presentation\/d\/.+\/view$/.test(LIVRETS_ACCUEIL[f]) && CONTENU_FORMULES[f]));

Store.init();
const PID = 'msp-fort-de-france';
Store.connecter({ role: 'expert', projetId: PID });
verifier("l'expert arrive sur la console d'accueil", Store.state.route === 'accueil', Store.state.route);
Store.setRole('client');
verifier('le client ne voit pas la console', !Store.moduleAccessible('accueil'));
Store.setRole('expert');
verifier("l'expert y a accès", Store.moduleAccessible('accueil'));

/* --- Projet activé : dossier signé, acompte payé --- */
const aujourd = Dates.today();
const activer = (pid, paye = true) => Store.commit((s) => {
  s.facturation = s.facturation || {};
  s.facturation[pid] = [
    { id: 'dv1', type: 'devis', numero: 'D26-00001', statut: 'accepte', montantHt: 10000, tauxTva: 8.5, dateDoc: aujourd, echeance: Dates.addDays(aujourd, 30), contratSigneLe: aujourd },
    { id: 'fa1', type: 'facture', numero: 'F26-00001', statut: paye ? 'payee' : 'emise', tranche: 'commande', devisId: 'dv1', montantHt: 6000, tauxTva: 8.5, montantTtc: 6510, dateDoc: aujourd, echeance: Dates.addDays(aujourd, -10), docUrl: 'https://docs.google.com/document/d/x/edit' },
  ];
});
const majP = (pid, champs) => Store.commit((s) => Object.assign(s.projets.find((p) => p.id === pid), champs));

majP(PID, { inviteLe: '', premiereConnexion: '', derniereConnexion: '', statutMission: '' });
Store.commit((s) => { s.facturation = {}; });
let e = Store.etatInvitation(PID);
verifier('sans contrat ni acompte : pas encore invité, rien ne presse', e.etat === 'a_inviter' && !e.pret && e.ton === 'neutre', JSON.stringify(e));

activer(PID);
e = Store.etatInvitation(PID);
verifier('projet activé : à inviter', e.etat === 'a_inviter' && e.pret && e.ton === 'warn', JSON.stringify(e));
verifier("facture d'acompte retrouvée pour la pièce jointe", Store.factureAcompte(PID)?.numero === 'F26-00001');
verifier("l'expert est prévenu dans ses actions", Store.notifications(PID).some((n) => n.action === 'inviter-client' && n.bouton === 'Inviter'));
let ligne = Store.portefeuille().find((l) => l.projet.id === PID);
verifier('console : « Inviter le client » en tête des attentes', ligne.attentes[0]?.action === 'inviter-client', JSON.stringify(ligne.attentes[0]));

Store.noterInvitation(PID, 'gmail');
e = Store.etatInvitation(PID);
verifier('invitation consignée : date et moyen', Store.projet(PID).inviteLe === aujourd && Store.projet(PID).inviteCanal === 'gmail' && e.etat === 'invite', JSON.stringify(e));
verifier('la date et le moyen partent vers la feuille', Store._ligneProjet(Store.projet(PID)).inviteLe === aujourd && Store._ligneProjet(Store.projet(PID)).inviteCanal === 'gmail');
verifier("plus d'alerte une fois invité", !Store.notifications(PID).some((n) => n.action === 'inviter-client'));

majP(PID, { inviteLe: Dates.addDays(aujourd, -DELAI_RELANCE_INVITATION_JOURS) });
e = Store.etatInvitation(PID);
verifier(`invité depuis ${DELAI_RELANCE_INVITATION_JOURS} jours sans ouverture : à relancer`, e.etat === 'a_relancer');
ligne = Store.portefeuille().find((l) => l.projet.id === PID);
verifier('console : invitation sans suite parmi les retards', ligne.retards.some((x) => x.action === 'inviter-client'));
verifier('tableau de bord : bouton Relancer', Store.notifications(PID).some((n) => n.action === 'inviter-client' && n.bouton === 'Relancer'));

majP(PID, { premiereConnexion: aujourd, derniereConnexion: aujourd });
e = Store.etatInvitation(PID);
verifier('espace ouvert par le client : actif, date de visite', e.etat === 'actif' && e.label.includes(Dates.format(aujourd)), e.label);
verifier("plus rien à faire sur l'accès", !Store.portefeuille().find((l) => l.projet.id === PID).retards.some((x) => x.action));

/* --- Factures dans la console --- */
activer(PID, false);
ligne = Store.portefeuille().find((l) => l.projet.id === PID);
const imp = ligne.factures.find((f) => f.titre.includes('F26-00001'));
verifier('facture échue non payée : en rouge, montant TTC compté', imp?.ton === 'danger' && ligne.impaye === 6510 && ligne.enRetardMontant === 6510, JSON.stringify(ligne.factures));
Store.commit((s) => { s.facturation[PID][1].echeance = Dates.addDays(aujourd, 10); });
ligne = Store.portefeuille().find((l) => l.projet.id === PID);
verifier('facture émise non échue : en attente, comptée sans retard', ligne.factures.some((f) => f.ton === 'warn' && /en attente de paiement/.test(f.titre)) && ligne.impaye === 6510 && ligne.enRetardMontant === 0);

/* --- Retards et attentes --- */
Store.commit((s) => { const p = s.projets.find((x) => x.id === PID); p.prestations.P07 = { ...(p.prestations.P07 || {}), statut: 'en_cours', echeance: Dates.addDays(aujourd, -4) }; });
ligne = Store.portefeuille().find((l) => l.projet.id === PID);
verifier('prestation échue : dans les retards, avec la page à ouvrir', ligne.retards.some((x) => x.route === 'feuille-route' && /4 j/.test(x.texte)), JSON.stringify(ligne.retards));
Store.commit((s) => { const p = s.projets.find((x) => x.id === PID); p.prestations.P29 = { ...(p.prestations.P29 || {}), statut: 'a_valider' }; });
ligne = Store.portefeuille().find((l) => l.projet.id === PID);
verifier('livrable soumis au client : dans les validations en attente', Store.formule(Store.projet(PID)).lots.includes('LF')
  ? ligne.attentes.some((x) => /À valider/.test(x.titre)) : true, JSON.stringify(ligne.attentes));
verifier('chaque entrée renvoie vers une page ou une action', [...ligne.retards, ...ligne.attentes, ...ligne.factures].every((x) => x.route || x.action));

/* --- Mission clôturée --- */
majP(PID, { statutMission: 'terminee' });
ligne = Store.portefeuille().find((l) => l.projet.id === PID);
verifier('mission clôturée : accès fermé, plus de retards ni d\'attentes, impayés conservés',
  Store.etatInvitation(PID).etat === 'ferme' && !ligne.retards.length && !ligne.attentes.length && ligne.impaye === 6510);
verifier('tout le portefeuille figure dans la console', Store.portefeuille().length === Store.state.projets.length);

/* --- Script : colonnes et trace de l'ouverture --- */
const gs = lire('apps-script/Code.gs');
const entetes = gs.match(/"Projets": \[([\s\S]*?)\]/)[1];
verifier('onglet Projets : invitation et connexions', ['invite_le', 'invite_canal', 'premiere_connexion', 'derniere_connexion'].every((c) => entetes.includes(`"${c}"`)));
verifier("l'expert écrit la date et le moyen d'invitation", /inviteLe: 'invite_le', inviteCanal: 'invite_canal'/.test(gs));
verifier('le client ne peut pas écrire ses connexions', !/premiereConnexion: 'premiere_connexion'|derniereConnexion: 'derniere_connexion'/.test(gs));
verifier("l'ouverture par lien client est tracée", /if \(acces\.role === 'client'\) noterConnexionClient_\(acces\.projetId\);/.test(gs)
  && /function noterConnexionClient_[\s\S]*?if \(iso\(p\.derniere_connexion\) === jour\) return;[\s\S]*?catch/.test(gs));
verifier('le client ne reçoit pas ces informations', /inviteLe: projetIdUnique \? '' :/.test(gs) && /derniereConnexion: projetIdUnique \? '' :/.test(gs));

/* --- Application : invitation --- */
const appJs = lire('assets/js/app.js');
verifier('le courriel reprend livret, lien, informations du projet et règlement', /LIVRETS_ACCUEIL\[f\.code\]/.test(appJs) && /Informations du projet/.test(appJs) && /est jointe à ce courriel/.test(appJs));
verifier('rien ne part tout seul : le moyen choisi s\'ouvre, puis est consigné', /'envoyer-invitation'\(el\)[\s\S]*?window\.open\(href[\s\S]*?Store\.noterInvitation/.test(appJs));
verifier("guide de l'expert : lien dans le profil et la console", /GUIDE_EXPERT_URL/.test(appJs) && /GUIDE_EXPERT_URL/.test(lire('assets/js/views.js'))
  && /^const GUIDE_EXPERT_URL = 'https:\/\/docs\.google\.com\/document\/d\/[\w-]+\/edit';$/m.test(lire('assets/js/config.js')));
verifier('mission clôturée : invitation refusée', /statutMission === 'terminee'[\s\S]{0,80}toast\("Mission clôturée/.test(appJs));

let echecs = 0;
controles.forEach(([i, ok, d]) => { if (!ok) echecs++; console.log(`${ok ? '  ok  ' : ' ÉCHEC'}  ${i}${ok ? '' : `  → ${d}`}`); });
console.log(`\n${controles.length - echecs} / ${controles.length} contrôles passés`);
assert.strictEqual(echecs, 0, `${echecs} contrôle(s) en échec`);
