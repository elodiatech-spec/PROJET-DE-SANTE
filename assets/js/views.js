/* ==========================================================================
   views.js — Rendu des vues
   Chaque vue renvoie une chaîne HTML. Toute donnée dynamique passe par esc()
   afin qu'un contenu saisi par un utilisateur ne puisse jamais être interprété
   comme du HTML.
   ========================================================================== */

/* --------------------------------------------------------------------------
   Helpers de rendu
   -------------------------------------------------------------------------- */

/** Échappe le HTML. À utiliser pour TOUTE donnée non maîtrisée. */
function esc(v) {
  if (v === null || v === undefined) return '';
  return String(v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** N'autorise que des URL http(s) — neutralise javascript:, data:, etc. */
function urlSure(v) {
  const s = String(v || '').trim();
  return /^https?:\/\//i.test(s) ? s : '';
}

function initiales(nom) {
  return String(nom || '?')
    .replace(/^(Dr|Mme|M\.|Pr)\s+/i, '')
    .split(/\s+/).filter(Boolean).slice(0, 2)
    .map((m) => m[0]).join('').toUpperCase();
}

function euros(n) {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n || 0);
}

/** Montant avec centimes, pour les devis et les factures. */
function eurosCts(n) {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n || 0);
}

/** Courriel prêt à envoyer dans Gmail ; l'expert relit, joint les fichiers et envoie lui-même. */
function lienGmail(to, sujet, corps) {
  return 'https://mail.google.com/mail/?view=cm&fs=1&tf=1'
    + `&to=${encodeURIComponent(to || '')}&su=${encodeURIComponent(sujet || '')}&body=${encodeURIComponent(corps || '')}`;
}

function badge(label, couleur, icone) {
  return `<span class="badge badge--${esc(couleur || 'neutre')}">${icone ? `<i class="${esc(icone)}"></i>` : ''}${esc(label)}</span>`;
}

function badgeStatut(idStatut, presta) {
  const s = STATUTS[idStatut] || STATUTS.a_faire;
  return badge(libelleStatut(idStatut, presta), s.couleur, s.icone);
}

function progressBar(pct, taille) {
  const p = Math.max(0, Math.min(100, Math.round(pct || 0)));
  const variante = p >= 100 ? 'ok' : p >= 50 ? '' : p >= 25 ? 'warn' : 'danger';
  return `<div class="progress ${taille ? 'progress--' + taille : ''}">
      <div class="progress__fill ${variante ? 'progress__fill--' + variante : ''}" style="width:${p}%"></div>
    </div>`;
}

function tint(hex, alpha) {
  return `color-mix(in srgb, ${hex} ${alpha}%, transparent)`;
}

/* --------------------------------------------------------------------------
   Fichiers — format, icône et taille
   Partagés par l’espace Documents, les livrables et la modale de dépôt.
   -------------------------------------------------------------------------- */

/** Extension → famille de format retenue par l'application. */
const FORMATS_FICHIER = {
  pdf: 'pdf',
  doc: 'doc', docx: 'doc', odt: 'doc', rtf: 'doc', txt: 'doc', md: 'doc',
  xls: 'xls', xlsx: 'xls', ods: 'xls', csv: 'xls',
  png: 'img', jpg: 'img', jpeg: 'img', gif: 'img', webp: 'img', svg: 'img', heic: 'img',
  zip: 'zip', rar: 'zip', '7z': 'zip',
};

const ICONES_FICHIER = {
  pdf: 'fa-file-pdf', doc: 'fa-file-word', xls: 'fa-file-excel',
  zip: 'fa-file-zipper', img: 'fa-file-image',
};

const CLASSES_FICHIER = {
  pdf: 'file-icon--pdf', doc: 'file-icon--doc', xls: 'file-icon--xls', img: 'file-icon--img',
};

/** Famille de format d'après l'extension. Chaîne vide si elle est inconnue. */
function formatFichier(nom) {
  return FORMATS_FICHIER[String(nom).split('.').pop().toLowerCase()] || '';
}

function iconeFichier(format) {
  return ICONES_FICHIER[format] || 'fa-file';
}

/** Taille lisible. Même découpage que côté script Google, pour un affichage cohérent. */
function formaterOctets(octets) {
  const n = Number(octets) || 0;
  if (n < 1024) return `${n} o`;
  if (n < 1048576) return `${Math.round(n / 1024)} Ko`;
  return `${(n / 1048576).toFixed(1).replace('.', ',')} Mo`;
}

/* --------------------------------------------------------------------------
   Aperçu intégré des liens
   -------------------------------------------------------------------------- */

/**
 * Adresse à donner à la visionneuse intégrée.
 *
 * Drive et Docs refusent d'être affichés dans un cadre sur leurs pages de
 * consultation et d'édition, mais l'acceptent sur leur variante « /preview ».
 * Sans cette conversion, l'aperçu de vos propres documents resterait blanc.
 * Toute autre adresse est rendue telle quelle.
 *
 * Les dossiers Drive ne sont volontairement pas convertis : leur affichage
 * intégré exige un partage public, ce que les dossiers de projet ne sont pas.
 */
function lienIntegrable(url) {
  const s = urlSure(url);
  if (!s) return '';

  const fichier = s.match(/^https:\/\/drive\.google\.com\/file\/d\/([-\w]+)/);
  if (fichier) return `https://drive.google.com/file/d/${fichier[1]}/preview`;

  const docGoogle = s.match(/^(https:\/\/docs\.google\.com\/(?:document|spreadsheets|presentation)\/d\/[-\w]+)/);
  if (docGoogle) return `${docGoogle[1]}/preview`;

  return s;
}

/**
 * Identifiant Drive d'un document, extrait de son adresse — qu'il s'agisse d'un
 * fichier déposé (`drive.google.com/file/d/…`) ou d'un document Google
 * (`docs.google.com/document/d/…`, Sheets, Slides). Chaîne vide sinon.
 *
 * Tous se lisent à travers le script (voir `Store.fichierDuDrive`) plutôt que
 * par leur adresse. Deux raisons distinctes :
 *   — un fichier déposé n'est partagé avec personne, son adresse ne s'ouvre
 *     donc ni pour le client ni dans un cadre ;
 *   — un document Google est rendu par le moteur `kix` côté navigateur, qui
 *     exige une session Google et reste muet dans un cadre intégré. Le script
 *     l'exporte en PDF, qui s'affiche partout sans rien exiger.
 */
function idFichierDrive(url) {
  const s = urlSure(url);
  const fichier = s.match(/^https:\/\/drive\.google\.com\/file\/d\/([-\w]+)/);
  if (fichier) return fichier[1];

  const docGoogle = s.match(/^https:\/\/docs\.google\.com\/(?:document|spreadsheets|presentation)\/d\/([-\w]+)/);
  return docGoogle ? docGoogle[1] : '';
}

/** Formats qu'un navigateur sait afficher lui-même, depuis les octets du fichier. */
function formatAffichableEnLigne(mimeType) {
  const m = String(mimeType || '');
  return m === 'application/pdf' || m.startsWith('image/') || m === 'text/plain';
}

/**
 * Vrai pour les adresses dont on a vérifié qu'elles s'affichent dans un cadre.
 *
 * Un fichier Drive en fait partie : il ne passe pas par son adresse mais par le
 * script, qui en renvoie les octets. Les documents Google (Docs, Sheets, Slides)
 * s'affichent par leur variante `/preview`, à condition d'être partagés.
 *
 * Tout le reste en est exclu : Canva, WM Goodflag et les portails officiels
 * l'interdisent (vérifié par leurs en-têtes `x-frame-options`), et rien côté
 * navigateur ne permet de le détecter à l'usage — mieux vaut ne pas promettre
 * un aperçu que de laisser l'utilisateur devant un cadre blanc.
 */
function probablementCadrable(url) {
  // `idFichierDrive` couvre désormais les deux familles : fichiers déposés et
  // documents Google. Toutes deux passent par la passerelle.
  return !!idFichierDrive(url);
}

/**
 * Bouton d'ouverture d'un lien. Rien n'est rendu si l'adresse n'est pas exploitable.
 *
 * S'il s'agit d'une adresse dont on sait qu'elle s'affiche dans un cadre (Drive,
 * Google Docs), le bouton ouvre la visionneuse intégrée. Sinon — Canva et la
 * plupart des outils tiers refusent le cadre — il ouvre franchement un nouvel
 * onglet : mieux vaut ça qu'une promesse d'aperçu qui reste blanche.
 * `titre` sert d'en-tête à la visionneuse quand elle s'ouvre.
 */
function boutonApercu(url, titre, label = 'Aperçu') {
  const s = urlSure(url);
  if (!s) return '';

  if (probablementCadrable(s)) {
    return `<button class="btn btn--sm" data-action="apercu-lien"
               data-url="${esc(s)}" data-titre="${esc(titre || '')}">
              <i class="fa-solid fa-eye"></i> ${esc(label)}
            </button>`;
  }

  return `<a class="btn btn--sm" href="${esc(s)}" target="_blank" rel="noopener noreferrer">
            <i class="fa-solid fa-arrow-up-right-from-square"></i> ${esc(label)}
          </a>`;
}

/**
 * Bouton d'accès à un échange, selon son canal.
 * Une visio ouvre le lien, un téléphone compose le numéro, WhatsApp ouvre la
 * conversation. Renvoie une chaîne vide si rien n'est joignable.
 */
function boutonEchange(evt, taille = 'sm') {
  const canal = CANAUX[evt.canal] || null;
  const valeur = String(evt.lien || '').trim();
  if (!canal || !valeur || !canal.action) return '';

  let href = '';
  if (/^https?:\/\//i.test(valeur)) {
    href = valeur;
  } else if (evt.canal === 'whatsapp') {
    // wa.me attend un numéro international sans séparateur.
    const chiffres = valeur.replace(/[^0-9]/g, '').replace(/^0/, '596');
    href = chiffres.length >= 8 ? `https://wa.me/${chiffres}` : '';
  } else if (evt.canal === 'telephone') {
    const chiffres = valeur.replace(/[^0-9+]/g, '');
    href = chiffres.length >= 6 ? `tel:${chiffres}` : '';
  }

  if (!href) return '';

  const externe = href.startsWith('http');
  return `<a class="btn btn--primary${taille === 'sm' ? ' btn--sm' : ''}" href="${esc(href)}"
             ${externe ? 'target="_blank" rel="noopener noreferrer"' : ''}>
            <i class="${esc(canal.icone)}"></i> ${esc(canal.action)}
          </a>`;
}

function empty(titre, texte, icone) {
  return `<div class="empty">
      <i class="${esc(icone || 'fa-solid fa-inbox')}"></i>
      <div class="empty__title">${esc(titre)}</div>
      <div class="empty__text">${esc(texte || '')}</div>
    </div>`;
}

/** Bandeau indiquant que le module dépend de la formule souscrite. */
function bandeauFormule(idLot) {
  const projet = Store.projet();
  const f = FORMULES[projet.formule];
  const lot = LOTS[idLot];
  if (!lot) return '';
  return `<div class="row-tight text-xs text-muted">
      <span class="badge badge--brand"><i class="fa-solid fa-tag"></i> Formule ${esc(f.code)} — ${esc(f.nom)}</span>
      <span><i class="fa-solid fa-layer-group"></i> Lot : ${esc(lot.nom)}</span>
    </div>`;
}

/* --------------------------------------------------------------------------
   Fragment : sélecteur d'offre par clic (réservé à l'expert)
   -------------------------------------------------------------------------- */
function selecteurOffre(projet, options = {}) {
  const cartes = Object.values(FORMULES).map((f) => {
    const actif = f.code === projet.formule;
    const nbPrestations = PRESTATIONS.filter((p) => f.lots.includes(p.lot)).length;
    return `
      <button type="button"
              class="offre-choix ${actif ? 'is-active' : ''}"
              style="--teinte:${esc(f.couleur)}"
              data-action="appliquer-formule"
              data-formule="${esc(f.code)}"
              data-projet="${esc(projet.id)}"
              aria-pressed="${actif}">
        <span class="offre-choix__check" aria-hidden="true"><i class="fa-solid fa-check"></i></span>
        ${f.recommandee ? '<span class="offre-choix__reco">★ Recommandée</span>' : ''}
        <span class="offre-choix__code">Formule ${esc(f.code)}</span>
        <span class="offre-choix__nom">${esc(f.nom)}</span>
        <span class="offre-choix__prix">${esc(euros(f.prixHT))} <small>HT</small></span>
        <span class="offre-choix__meta">
          ${f.lots.length} lots · ${nbPrestations} prestations · ${f.dureeMois} mois
        </span>
      </button>`;
  }).join('');

  return `
    <div class="card">
      <div class="card__head">
        <div>
          <h3 class="card__title"><i class="fa-solid fa-tags"></i> Offre souscrite par le client</h3>
          <p class="card__subtitle">
            Cliquez sur la formule retenue : le périmètre du projet, les prestations à conduire
            et les modules visibles par le client s'ajustent immédiatement.
          </p>
        </div>
        ${options.lienDetail !== false
          ? `<button class="btn btn--sm" data-action="aller" data-route="admin-offres">
               <i class="fa-solid fa-table-list"></i> Comparer les périmètres
             </button>`
          : ''}
      </div>
      <div class="grid grid-3">${cartes}</div>
    </div>`;
}

/* --------------------------------------------------------------------------
   Fragment : actions du tableau de bord — même source que la cloche
   -------------------------------------------------------------------------- */
function carteActions(expert) {
  const ordre = { danger: 0, warn: 1, info: 2, ok: 3 };
  // Agenda et comptes rendus restent dans la cloche : ce ne sont pas des actions.
  const items = Store.notifications().filter((n) => !['reunions', 'planning', 'comptes-rendus'].includes(n.route)).sort((a, b) => (ordre[a.ton] ?? 3) - (ordre[b.ton] ?? 3));
  const echeances = expert ? Store.echeancesExpert() : [];
  const att = expert ? Store.attentesClient() : null;
  const nbAtt = att ? att.validations.length + att.signatures.length + att.pieces.length : 0;
  const couleur = { danger: 'var(--danger-500)', warn: 'var(--warn-500)', info: 'var(--brand-500)', ok: 'var(--ok-500)' };
  const ligne = (n) => `
      <div class="file-row">
        <div class="file-icon" style="color:${couleur[n.ton] || 'var(--text-muted)'}"><i class="${esc(n.icone)}"></i></div>
        <div class="grow" style="min-width:0">
          <div class="text-sm fw-800">${esc(n.titre)}</div>
          ${n.texte ? `<div class="text-xs text-muted truncate">${esc(n.texte)}</div>` : ''}
        </div>
        ${n.action
          ? `<button class="btn btn--sm btn--primary" data-action="${esc(n.action)}" data-id="${esc(Store.state.projetActifId)}">${esc(n.bouton || 'Traiter')}</button>`
          : `<button class="btn btn--sm" data-action="aller" data-route="${esc(n.route)}">${expert ? 'Traiter' : 'Ouvrir'}</button>`}
      </div>`;
  const ligneEcheance = (p) => `
      <div class="file-row">
        <div class="file-icon" style="color:var(--brand-500)"><i class="fa-solid fa-calendar-day"></i></div>
        <div class="grow" style="min-width:0">
          <div class="text-sm fw-800">${esc(p.titre)}</div>
          <div class="text-xs text-muted">Échéance ${esc(Dates.format(p.etat.echeance))} · ${esc(LOTS[p.lot].nom)} · ${esc(MODES_CLOTURE[p.cloture].label)}</div>
        </div>
        ${badge(libelleStatut(p.etat.statut, p), STATUTS[p.etat.statut]?.couleur || 'neutre')}
      </div>`;
  const vide = !items.length && !echeances.length;
  return `<div class="card">
      <div class="card__head">
        <div>
          <h3 class="card__title"><i class="fa-solid fa-bolt"></i> ${expert ? 'Actions à conduire' : 'Vos actions'}</h3>
          <p class="card__subtitle">${expert
            ? "Ce qu'ElodiaTech doit faire maintenant : alertes, relances, facturation, puis les étapes dont l'échéance tombe dans les 15 jours."
            : 'Ce qui vous attend : livrables à valider, documents à signer, pièces et informations à transmettre.'}</p>
        </div>
        ${expert && nbAtt ? `<button class="btn btn--sm btn--ghost" data-action="aller" data-route="feuille-route" title="Validations, signatures et pièces attendues du client">
            <i class="fa-solid fa-user-clock"></i> En attente du client : ${nbAtt}</button>` : ''}
      </div>
      ${vide ? empty('Rien à traiter', expert ? 'Aucune alerte et aucune échéance dans les 15 jours.' : 'Aucune action ne vous attend pour le moment.', 'fa-solid fa-mug-hot')
        : `<div class="stack-sm">${items.map(ligne).join('')}${echeances.length ? `
          ${items.length ? '<div class="text-xs text-muted fw-800" style="margin-top:6px">ÉCHÉANCES À 15 JOURS</div>' : ''}
          ${echeances.slice(0, 6).map(ligneEcheance).join('')}` : ''}</div>`}
    </div>`;
}

/* --------------------------------------------------------------------------
   Fragment : carte d'une prestation
   -------------------------------------------------------------------------- */
function cartePrestation(p, index) {
  const expert = Store.estExpert();
  const st = STATUTS[p.etat.statut] || STATUTS.a_faire;
  const jours = Dates.daysUntil(p.etat.echeance);
  const retard = p.etat.statut !== 'valide' && jours !== null && jours < 0;

  const acteur = { expert: 'ElodiaTech', client: 'Vous', mixte: 'Co-construction' }[p.acteur] || '';

  const mode = MODES_CLOTURE[p.cloture || modeCloture(p)];
  const libelle = libelleStatut(p.etat.statut, p);
  const controle = expert && !p.etat.auto
    ? `<select class="input" style="min-width:180px" data-action="changer-statut" data-id="${esc(p.id)}" aria-label="Statut de la prestation ${esc(p.titre)}">
         ${statutsPossibles(p).map((s) => `<option value="${s.id}" ${s.id === p.etat.statut ? 'selected' : ''}>${esc(libelleStatut(s.id, p))}</option>`).join('')}
       </select>`
    : badge(libelle, st.couleur, st.icone);

  const actionClient = (!expert && p.etat.statut === 'a_valider')
    ? `<button class="btn btn--ok btn--sm" data-action="valider-prestation" data-id="${esc(p.id)}">
         <i class="fa-solid fa-check"></i> Valider
       </button>`
    : '';

  // Jalons attendus : la prestation ne peut être ni soumise ni validée avant.
  const manquants = p.etat.statut === 'valide' || p.etat.statut === 'bloque' ? [] : Store.prerequisManquants(p.id);
  const portail = p.portail ? PORTAILS.find((x) => x.id === p.portail) : null;

  const boutonDetail = `<button class="btn btn--ghost btn--sm" data-action="detail-prestation" data-id="${esc(p.id)}">
      <i class="fa-solid fa-circle-info"></i> Détail
    </button>`;

  return `<article class="presta presta--${esc(p.etat.statut)}">
      <div class="presta__num">${esc(String(index).padStart(2, '0'))}</div>
      <div class="presta__body">
        <h4 class="presta__title">${p.jalon ? '<span class="badge badge--warn" style="margin-right:6px"><i class="fa-solid fa-flag"></i> Jalon</span>' : ''}${esc(p.titre)}</h4>
        <div class="presta__meta">
          <span><i class="fa-solid fa-file-lines"></i> ${esc(p.livrable)}</span>
          <span><i class="fa-solid fa-user"></i> ${esc(acteur)}</span>
          <span title="${esc(mode.aide)}"><i class="${esc(mode.icone)}"></i> ${esc(mode.label)}</span>
          <span class="${retard ? 'text-danger fw-800' : ''}">
            <i class="fa-solid fa-calendar-day"></i>
            ${esc(Dates.format(p.etat.echeance))}${retard ? ` · en retard de ${Math.abs(jours)} j` : ''}
          </span>
          ${p.etat.dateRealisation ? `<span class="text-ok"><i class="fa-solid fa-calendar-check"></i> ${esc(libelle)} le ${esc(Dates.format(p.etat.dateRealisation))}</span>` : ''}
          ${p.etat.auto ? `<span class="text-ok"><i class="fa-solid fa-wand-magic-sparkles"></i> Automatique : ${esc(p.etat.auto)}</span>` : ''}
          ${p.etat.note ? `<span><i class="fa-solid fa-note-sticky"></i> ${esc(p.etat.note)}</span>` : ''}
        </div>
        ${manquants.length ? `<p class="presta__prerequis text-xs">
            <i class="fa-solid fa-lock"></i> En attente du jalon : ${manquants.map((m) => `<strong>${esc(m.titre)}</strong>`).join(', ')}.
            Cette étape ne peut être soumise ni validée avant.</p>` : ''}
        <details class="presta__pli">
          <summary>Description, liens et justificatifs</summary>
          <p class="presta__desc">${esc(p.desc)}</p>
          ${repereQuestionnaire(p)}
        ${portail ? `<div class="row-tight presta__portail">
            ${portail.liens.map((l) => `<a class="btn btn--sm ${l.primaire ? '' : 'btn--ghost'}" href="${esc(urlSure(l.url))}" target="_blank" rel="noopener noreferrer">
                <i class="fa-solid fa-arrow-up-right-from-square"></i> ${esc(l.label)}</a>`).join('')}
            <span class="text-xs text-muted">${esc(portail.nom)}</span>
          </div>` : ''}
        ${annexesPrestation(p)}
        </details>
      </div>
      <div class="presta__actions">
        ${controle}
        <div class="row-tight">${actionClient}${boutonDetail}</div>
      </div>
    </article>`;
}

/** Réponse du client qui éclaire une prestation (`repere`), si elle existe. */
function repereQuestionnaire(p) {
  if (!p.repere) return '';
  const rub = QUESTIONNAIRE.find((r) => r.id === p.repere.rubrique);
  const champ = rub?.champs.find((c) => c.id === p.repere.champ);
  const v = Store.reponsesRubrique(p.repere.rubrique)[p.repere.champ];
  if (!champ || !v) return '';
  return `<p class="text-xs" style="margin:8px 0 0"><i class="fa-solid fa-clipboard-list"></i>
      Informations du projet — ${esc(champ.label)} : <strong>${esc(v)}</strong></p>`;
}

/**
 * Fin de la feuille de route : où s'arrête la formule souscrite, ce qui reste
 * alors à la charge du client jusqu'à l'ouverture, et les obligations qui
 * suivent l'ouverture — quelle que soit la formule.
 */
function carteApresPerimetre(projet, formule, expert) {
  const a = Store.apresPerimetre(projet.id);
  const vous = expert ? 'le client' : 'vous';
  const charge = expert ? 'à la charge du client' : 'à votre charge';

  // Les démarches réglementaires d'abord : sans elles, pas d'ouverture.
  const estReglementaire = (x) => !!(x.reglementaire || LOTS[x.lot].reglementaire) && !x.jalon;
  const reglementaires = a.horsFormule.filter(estReglementaire);
  const autres = a.horsFormule.filter((x) => !estReglementaire(x) && !x.jalon);
  const item = (x) => `<li><span class="badge badge--neutre">${esc(LOTS[x.lot].nom)}</span> ${esc(x.titre)}</li>`;

  const horsFormule = a.horsFormule.length ? `
      <p class="text-sm">La formule ${esc(formule.code)} s'arrête à la dernière étape ci-dessus.</p>
      ${reglementaires.length ? `
        <h4 class="apres-titre"><i class="fa-solid fa-scale-balanced"></i> Démarches réglementaires ${charge}</h4>
        <p class="text-xs text-muted">Indispensables à l'ouverture, elles ne sont pas comprises dans la formule.</p>
        <ul class="apres-liste">${reglementaires.map(item).join('')}</ul>` : ''}
      <h4 class="apres-titre"><i class="fa-solid fa-door-open"></i> Ouverture</h4>
      <ul class="apres-liste"><li>${esc(APRES_PERIMETRE.ouverture)} — ${charge}.</li></ul>
      ${autres.length ? `
        <h4 class="apres-titre"><i class="fa-solid fa-plus"></i> Prestations disponibles dans une formule supérieure</h4>
        <ul class="apres-liste">${autres.map(item).join('')}</ul>` : ''}`
    : `<p class="text-sm">${a.ouvertureCouverte
        ? `La formule ${esc(formule.code)} couvre l'ensemble du parcours, jusqu'à l'ouverture de la structure.`
        : `Toutes les démarches du catalogue sont comprises dans la formule ${esc(formule.code)}.`}</p>`;

  return `<div class="card">
      <div class="card__head">
        <div>
          <h3 class="card__title"><i class="fa-solid fa-signs-post"></i> Après votre formule</h3>
          <p class="card__subtitle">Ce que ${vous} ${expert ? 'conduit' : 'conduisez'} hors du périmètre souscrit, puis les obligations qui suivent l'ouverture.</p>
        </div>
        <span class="badge badge--accent"><i class="fa-solid fa-tag"></i> Formule ${esc(formule.code)}</span>
      </div>
      ${horsFormule}
      <h4 class="apres-titre"><i class="fa-solid fa-arrows-rotate"></i> Après l'ouverture</h4>
      <ul class="apres-liste">
        ${a.suivi.map((e) => `<li><strong>${esc(e.titre)}</strong><br><span class="text-xs text-muted">${esc(e.detail)}</span></li>`).join('')}
      </ul>
    </div>`;
}

/** Catégorie documentaire par défaut d'une prestation, d'après son lot. */
const CATEGORIE_PAR_LOT = {
  L0: 'Projet', LA: 'Projet', LB: 'Juridique', LC: 'Finances',
  LD: 'Partenariats', LE: 'Projet', LF: 'Identité', LG: 'Projet',
};

/** Catégorie du sous-dossier Drive où déposer les pièces d'une prestation. */
function categorieDePrestation(p) {
  return p.categorieDoc || CATEGORIE_PAR_LOT[p.lot] || 'Projet';
}

/** Pièces réclamées par l'ARS, l'Assurance maladie et les financeurs : fournies ou attendues. */
function cartePieces() {
  const expert = Store.estExpert();
  const projet = Store.projet();
  const pieces = Store.pieces();
  const fournies = pieces.filter((p) => p.document).length;
  const manquantesClient = pieces.filter((p) => !p.document && p.par === 'client');
  const depotDirect = Store.ecritureActive();
  return `
      <!-- Les pièces à réunir -->
      <div class="card">
        <div class="card__head">
          <div>
            <h3 class="card__title"><i class="fa-solid fa-folder-tree"></i> Pièces du dossier</h3>
            <p class="card__subtitle">
              ${expert
                ? "Ce que réclament les financeurs. Les pièces marquées « à fournir » sont attendues du client."
                : "Ces documents nous sont demandés par les financeurs. Déposez ceux qui relèvent de votre structure."}
            </p>
          </div>
          <div class="row-tight">
            <span class="badge badge--${fournies === pieces.length ? 'ok' : 'warn'}">
              ${fournies} / ${pieces.length} réunies
            </span>
            ${expert ? `
              <button class="btn btn--primary btn--sm" data-action="fiche-piece">
                <i class="fa-solid fa-plus"></i> Demander une pièce
              </button>` : ''}
          </div>
        </div>

        ${!expert && manquantesClient.length ? `
          <div class="card card--flat" style="margin-bottom:var(--sp-4);border-left:3px solid var(--warn-500)">
            <p class="text-sm text-soft">
              <i class="fa-solid fa-circle-info text-warn"></i>
              <strong>${manquantesClient.length} document${manquantesClient.length > 1 ? 's' : ''} à nous transmettre.</strong>
              ${depotDirect
                ? `Le bouton « Téléverser » ouvre l'explorateur de votre ordinateur : le fichier part
                   directement dans le bon sous-dossier de votre Drive, rien à ranger vous-même.`
                : `Déposez le fichier dans votre dossier Drive, puis rattachez-le à la ligne correspondante
                   avec le bouton « Référencer ».`}
            </p>
          </div>` : ''}

        <div class="stack-xs">
          ${pieces.map((p) => {
            const fournie = !!p.document;
            const aMoi = p.par === 'client' ? !expert : expert;
            const lien = fournie ? urlSure(p.document.url) : '';

            return `
            <div class="file-row" style="border-left:3px solid ${fournie ? 'var(--ok-500)' : (p.par === 'client' ? 'var(--warn-500)' : 'var(--border-strong)')}">
              <div class="file-icon" style="color:${fournie ? 'var(--ok-500)' : 'var(--text-muted)'}">
                <i class="fa-solid ${fournie ? 'fa-circle-check' : 'fa-file-circle-question'}"></i>
              </div>

              <div class="grow" style="min-width:0">
                <div class="text-sm fw-800">${esc(p.nom)}</div>
                <div class="text-xs text-muted">${esc(p.aide)}</div>
                <div class="row-tight" style="margin-top:6px">
                  ${p.pour.map((d) => badge(DOSSIERS_AIDE[d]?.label || d, DOSSIERS_AIDE[d]?.couleur || 'neutre')).join('')}
                  ${p.sur_mesure && expert ? badge('Demande de ce dossier', 'brand', 'fa-solid fa-user-pen') : ''}
                  ${fournie
                    ? `<span class="text-xs text-muted">${esc(p.document.nom)} · ${esc(Dates.format(p.document.date))}</span>`
                    : badge(p.par === 'client' ? 'À fournir par le client' : 'Produit par ElodiaTech',
                            p.par === 'client' ? 'warn' : 'neutre')}
                </div>
              </div>

              ${fournie && lien
                ? `${boutonApercu(lien, p.nom, 'Voir')}
                   ${boutonTelechargement(lien, 'btn btn--ghost btn--sm', '')}`
                : ''}
              ${fournie && expert
                ? `<button class="btn btn--ghost btn--sm" data-action="detacher-piece" data-piece="${esc(p.id)}" title="Détacher ce document"><i class="fa-solid fa-link-slash"></i></button>`
                : ''}
              ${!fournie && aMoi ? `
                ${depotDirect ? `
                  <button class="btn btn--primary btn--sm" data-action="televerser-piece" data-piece="${esc(p.id)}">
                    <i class="fa-solid fa-cloud-arrow-up"></i> Téléverser
                  </button>` : ''}
                <button class="btn btn--sm" data-action="deposer-piece" data-piece="${esc(p.id)}">
                  <i class="fa-solid fa-link"></i> Référencer
                </button>` : ''}
              ${!fournie && !aMoi ? badge('En attente', 'neutre') : ''}
              ${expert && p.sur_mesure ? `
                <button class="btn btn--ghost btn--sm" data-action="fiche-piece" data-piece="${esc(p.id)}" title="Modifier la demande">
                  <i class="fa-solid fa-pen"></i>
                </button>
                <button class="btn btn--ghost btn--sm" data-action="supprimer-piece" data-piece="${esc(p.id)}" title="Retirer la demande">
                  <i class="fa-solid fa-trash"></i>
                </button>` : ''}
            </div>`;
          }).join('')}
        </div>

        ${urlSure(projet.driveUrl) ? `
          <div class="row-tight" style="margin-top:var(--sp-4)">
            <a class="btn btn--sm" href="${esc(urlSure(projet.driveUrl))}" target="_blank" rel="noopener noreferrer">
              <i class="fa-brands fa-google-drive"></i> Ouvrir le Drive du projet
            </a>
            <span class="text-xs text-muted">Déposez-y vos fichiers avant de les rattacher ci-dessus.</span>
          </div>` : ''}
      </div>

`;
}

/* ====================== ATELIER : ÉTAPES 4 À 6 ====================== */

/** 4. Documents du dossier : modèles ElodiaTech, lettres d'engagement, actes générés. */
function carteDocumentsDossier(actif, pros) {
  const docs = Store.liste('documents');
  const deja = (texte) => docs.find((d) => String(d.nom || '').startsWith(texte));
  const nommes = pros.filter((x) => x.nom && !/^\[/.test(String(x.nom)));
  const lettres = docs.filter((d) => String(d.nom || '').startsWith("Lettre d'engagement"));
  return `<div class="card">
      <div class="card__head"><div>
        <h3 class="card__title"><i class="fa-solid fa-file-pen"></i> Documents à produire</h3>
        <p class="card__subtitle">Copiés dans le dossier Drive du client, préremplis avec sa fiche, puis rangés dans Documents. À relire avant signature.</p>
      </div></div>
      <div class="grid grid-2">
        <div class="card card--flat"><strong class="text-sm">Contrat ElodiaTech</strong>
          <div class="stack-xs" style="margin-top:8px">
            ${MODELES_TYPES.map((m) => {
              const existant = deja(m.titre);
              return `<div class="row-between"><span class="text-sm">${esc(m.titre)}</span>
                ${existant ? `<a class="btn btn--sm btn--ghost" href="${esc(urlSure(existant.url))}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-file-word"></i> Ouvrir</a>`
                  : `<button class="btn btn--sm" data-action="atelier-modele" data-modele="${esc(m.id)}" ${actif ? '' : 'disabled'}><i class="fa-solid fa-copy"></i> Préparer</button>`}</div>`;
            }).join('')}
            <div class="row-between"><span class="text-sm">Devis et factures</span>
              <button class="btn btn--sm btn--ghost" data-action="aller" data-route="facturation"><i class="fa-solid fa-file-invoice-dollar"></i> Facturation</button></div>
          </div></div>
        <div class="card card--flat"><strong class="text-sm">Lettres d'engagement de l'équipe</strong>
          <p class="text-xs text-muted" style="margin:6px 0">Une lettre par professionnel nommé dans les informations du projet (${nommes.length}), à faire signer dans l’onglet Signatures.</p>
          ${lettres.length ? `<ul class="text-sm">${lettres.map((d) => `<li><a href="${esc(urlSure(d.url))}" target="_blank" rel="noopener noreferrer">${esc(d.nom)}</a></li>`).join('')}</ul>` : ''}
          <button class="btn btn--sm ${lettres.length ? '' : 'btn--primary'}" data-action="atelier-lettres" ${actif ? '' : 'disabled title="Connectez la source Google Sheets"'}>
            <i class="fa-solid fa-envelope-open-text"></i> ${lettres.length ? 'Générer à nouveau' : 'Générer les lettres'}</button>
        </div>
      </div>
      <div style="margin-top:var(--sp-3)">${carteActes()}</div>
    </div>`;
}

/** Courriel (brouillon Gmail) à un signataire : premier envoi du lien personnel, ou relance. */
function courrielSignature(x, relance) {
  const corps = relance
    ? `Bonjour ${x.nom},\n\nJe me permets de vous relancer : le document « ${x.docTitre} » attend encore votre signature. Il se lit et se signe en quelques instants à l'adresse suivante (lien personnel, à ne pas transférer) :\n${x.lien}\n\nBien cordialement,\nElodiaTech`
    : `Bonjour ${x.nom},\n\nMerci de lire et signer le document « ${x.docTitre} » à l'adresse suivante (lien personnel, à ne pas transférer) :\n${x.lien}\n\nBien cordialement,\nElodiaTech`;
  return lienGmail(x.email, `${relance ? 'Rappel — ' : ''}Signature — ${x.docTitre}`, corps);
}

/** Courriel au client pour un acte placé sur un parapheur externe (DocuSeal, WM Goodflag). */
function courrielParapheur(s, relance) {
  const p = Store.projet();
  const corps = `Bonjour,\n\n${relance ? 'Je me permets de vous relancer : l' : 'L'}'acte « ${s.titre} » est prêt à être signé en ligne. Après authentification, la signature prend quelques minutes :\n${s.url}\n\nBien cordialement,\nElodiaTech`;
  return lienGmail(p?.client?.email, `${relance ? 'Rappel — ' : ''}${p?.nom || ''} — signature de « ${s.titre} »`, corps);
}

/** Pièce du dépôt visée par une demande de signature, en pastille. */
function pastillePiece(pieceId) {
  const pi = pieceId ? Store.pieces().find((x) => x.id === pieceId) : null;
  return pi ? badge(`Dépôt : ${pi.nom}`, 'info', 'fa-solid fa-paperclip') : '';
}

/** Suivi des signatures internes : liens personnels, envois, relances, refus, exemplaire signé. */
function carteSignaturesInternes(actif) {
  const sig = Store.signataires();
  const parDoc = {};
  sig.forEach((x) => { (parDoc[x.docId] = parDoc[x.docId] || { titre: x.docTitre, signatureId: x.signatureId, piece: x.piece, liste: [] }).liste.push(x); });
  const etat = (x) => {
    if (x.statut === 'signe') return `<span class="text-xs text-ok"><i class="fa-solid fa-check"></i> signé le ${esc(Dates.format(String(x.signeLe).slice(0, 10)))}</span>`;
    if (x.statut === 'refuse') return `<span class="text-xs text-danger"><i class="fa-solid fa-ban"></i> refusé le ${esc(Dates.format(x.refusLe))} : ${esc(x.motifRefus)}</span>`;
    if (!x.envoyeLe) return '<span class="text-xs text-warn"><i class="fa-solid fa-envelope"></i> lien à envoyer</span>';
    const dernier = x.relanceLe || x.envoyeLe;
    const nb = x.nbRelances ? ` · relancé ${x.nbRelances} fois` : '';
    return `<span class="text-xs ${Store.signataireARelancer(x) ? 'text-warn' : 'text-muted'}"><i class="fa-solid fa-paper-plane"></i> envoyé le ${esc(Dates.format(x.envoyeLe))}${nb}`
      + `${Store.signataireARelancer(x) ? ` · sans signature depuis ${-Dates.daysUntil(dernier)} jours : à relancer` : ''}</span>`;
  };
  return `<div class="card">
      <div class="card__head"><div>
        <h3 class="card__title"><i class="fa-solid fa-pen-nib"></i> Signature interne</h3>
        <p class="card__subtitle">Pour les lettres d'engagement, chartes et le projet de santé : chaque signataire reçoit un lien personnel, lit le PDF, tape son nom et approuve, ou refuse en indiquant le motif.
          Quand tous ont signé, le PDF signé est archivé dans le dossier du client avec un certificat, et rattaché à la pièce du dépôt choisie.
          Les statuts et actes juridiques passent par DocuSeal ou WM Goodflag (Validation & signatures). Vous envoyez vous-même les courriels : l'application en garde la trace
          et signale les relances à faire après ${DELAI_RELANCE_SIGNATURE_JOURS} jours.</p>
      </div>
        <button class="btn btn--sm btn--primary" data-action="atelier-signer" ${actif ? '' : 'disabled'}><i class="fa-solid fa-pen-nib"></i> Faire signer un document</button>
      </div>
      ${Object.keys(parDoc).length ? Object.values(parDoc).map((d) => {
        const faits = d.liste.filter((x) => x.statut === 'signe').length;
        const refuses = d.liste.filter((x) => x.statut === 'refuse').length;
        const acte = Store.liste('signatures').find((s) => s.id === d.signatureId);
        const complet = faits === d.liste.length;
        return `<div class="card card--flat" style="margin-bottom:8px">
          <div class="row-between"><strong class="text-sm">${esc(d.titre)}</strong>
            <span class="row-tight">${pastillePiece(d.piece)}${refuses ? badge(`${refuses} refus`, 'danger', 'fa-solid fa-ban') : ''}
              ${badge(`${faits} / ${d.liste.length} signé${faits > 1 ? 's' : ''}`, complet ? 'ok' : 'warn')}</span></div>
          ${complet && acte?.url && urlSure(acte.url) ? `<div class="row-tight" style="margin-top:6px">
            <a class="btn btn--sm" href="${esc(urlSure(acte.url))}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-file-pdf"></i> PDF signé</a>
            ${urlSure(acte.certificat) ? `<a class="btn btn--sm btn--ghost" href="${esc(urlSure(acte.certificat))}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-certificate"></i> Certificat</a>` : ''}
          </div>` : ''}
          <div class="stack-xs" style="margin-top:6px">${d.liste.map((x) => `<div class="row-between text-sm">
            <span>${esc(x.nom)}${x.qualite ? ` <span class="text-muted">· ${esc(x.qualite)}</span>` : ''}<br>${etat(x)}</span>
            ${x.statut === 'signe' ? ''
              : `<span class="row-tight">
                  ${x.statut === 'refuse' ? '' : (x.email
                    ? `<button class="btn btn--sm ${Store.signataireARelancer(x) ? 'btn--primary' : ''}" data-action="sig-courriel" data-id="${esc(x.id)}"><i class="fa-solid fa-envelope"></i> ${x.envoyeLe ? 'Relancer' : 'Écrire'}</button>`
                    : '<span class="text-xs text-warn">sans courriel</span>')}
                  ${x.statut === 'refuse' ? '' : `<button class="btn btn--sm btn--ghost" data-action="copier-texte" data-texte="${esc(x.lien)}"><i class="fa-solid fa-link"></i> Lien</button>`}
                  <button class="btn btn--sm btn--ghost" data-action="atelier-annuler-signataire" data-id="${esc(x.id)}" aria-label="Retirer"><i class="fa-solid fa-xmark"></i></button>
                </span>`}</div>`).join('')}</div></div>`;
      }).join('') : empty('Aucune signature en cours', 'Choisissez un document de l\'espace Documents et ses signataires.', 'fa-solid fa-pen-nib')}
    </div>`;
}

/** Dépôt : où en est chaque dossier (pièces réunies) et où le déposer. La liste détaillée suit. */
function carteDepot(ars) {
  const pieces = Store.pieces();
  // Le contrat conventionnel dépend du type de structure : ACI pour une MSP, accord national pour un centre de santé.
  const horsType = Store.projet()?.type === 'CDS' ? 'ACI' : 'ANCS';
  const dossiers = [...new Set(pieces.flatMap((p) => p.pour || []))].filter((d) => d !== horsType);
  const decl = DECLARATIONS_CONVENTIONNELLES[Store.projet()?.type];
  return `<div class="card">
      <div class="card__head"><div>
        <h3 class="card__title"><i class="fa-solid fa-box-archive"></i> Dépôt des dossiers</h3>
        <p class="card__subtitle">Pièces réunies par dossier. Une pièce est réunie dès qu'un document lui est rattaché.</p>
      </div>
        <div class="row-tight">
          ${ars ? `<a class="btn btn--sm" href="${esc(ars)}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-arrow-up-right-from-square"></i> Site de l'ARS</a>` : ''}
          ${decl ? `<a class="btn btn--sm" href="${esc(decl.url)}" target="_blank" rel="noopener noreferrer" title="${esc(decl.libelle)}"><i class="fa-solid fa-file-invoice"></i> Déclaration des indicateurs</a>` : ''}
        </div>
      </div>
      <div class="grid grid-4">${dossiers.map((d) => {
        const liste = pieces.filter((p) => (p.pour || []).includes(d));
        const ok = liste.filter((p) => p.document).length;
        return `<div class="card card--flat"><div class="text-xs text-muted">${esc(DOSSIERS_AIDE[d]?.label || d)}</div>
          <strong>${ok} / ${liste.length}</strong> <span class="text-xs text-muted">pièces réunies</span>
          <div style="margin-top:6px">${progressBar(liste.length ? Math.round(ok / liste.length * 100) : 0, 'sm')}</div></div>`;
      }).join('')}</div>
      ${decl?.aCompleter ? `<p class="text-xs text-warn" style="margin-top:8px">${esc(decl.aCompleter)}</p>` : ''}
    </div>`;
}

/* ====================== FACTURATION (expert) ====================== */

/** Texte de la relance selon le niveau : rappel courtois, relance ferme, mise en demeure. */
function courrielRelance(f, niveau) {
  const p = Store.projet();
  const em = Store.emetteur();
  const retard = f.echeance ? Math.max(0, -Dates.daysUntil(f.echeance)) : 0;
  const ref = `facture n° ${f.numero} du ${Dates.format(f.dateDoc)}, d'un montant de ${eurosCts(f.montantTtc)} TTC, échue le ${Dates.format(f.echeance)}`;
  const precedente = (f.relances || []).slice(-1)[0];
  const intro = {
    1: `Sauf erreur de notre part, la ${ref}, n'a pas été réglée à ce jour.\n\nNous vous remercions de bien vouloir procéder au règlement par virement bancaire. Si le paiement a déjà été effectué, merci de ne pas tenir compte de ce message.`,
    2: `Malgré notre précédent rappel${precedente ? ` du ${Dates.format(precedente.date)}` : ''}, la ${ref}, demeure impayée (${retard} jours de retard).\n\nNous vous demandons de la régler sous 8 jours. Rappelons que des pénalités de retard égales à trois fois le taux d'intérêt légal et l'indemnité forfaitaire de recouvrement de 40 € sont dues de plein droit à compter de l'échéance.`,
    3: `Mise en demeure de payer.\n\nLa ${ref}, reste impayée malgré nos relances (${retard} jours de retard).\n\nNous vous mettons en demeure de régler la somme de ${eurosCts(f.montantTtc)} TTC sous 8 jours à compter de la réception du présent courriel, faute de quoi nous engagerons les démarches de recouvrement, sans nouvel avis. Les pénalités de retard et l'indemnité forfaitaire de 40 € sont dues.`,
  }[niveau] || '';
  const corps = `Madame, Monsieur,\n\n${intro}\n\nLa facture est jointe à ce message pour mémoire.\n\nCordialement,\n${em.representant || ''}\n${em.nomCommercial || em.denomination || ''}`;
  return lienGmail(p?.client?.email, `${p?.nom || ''} — ${niveau === 3 ? 'Mise en demeure' : 'Relance'} facture ${f.numero}`, corps);
}

/** Rappel d'un devis envoyé et non signé : il précise la date de fin de validité. */
function courrielRelanceDevis(d, rang) {
  const p = Store.projet();
  const em = Store.emetteur();
  const corps = `Madame, Monsieur,\n\n${rang === 1 ? 'Je reviens vers vous au sujet de' : 'Je me permets de vous rappeler'} notre proposition d'accompagnement (devis n° ${d.numero} du ${Dates.format(d.dateDoc)}, ${d.libelle}, ${eurosCts(d.montantHt)} HT).`
    + `\n\nCette proposition est valable jusqu'au ${Dates.format(d.echeance)}. Le dossier contractuel se signe en ligne en quelques minutes ; la mission démarre dès réception de l'acompte de ${ECHEANCIER[0].part} %.`
    + `\n\nJe reste à votre disposition pour en parler, par téléphone ou en visioconférence.\n\nCordialement,\n${em.representant || ''}\n${em.nomCommercial || em.denomination || ''}`;
  return lienGmail(p?.client?.email, `${p?.nom || ''} — votre proposition d'accompagnement (devis ${d.numero})`, corps);
}

/** Étapes du parcours contractuel : devis, dossier signé, acompte, activation, solde, clôture. */
function frisePhases() {
  const ph = Store.phaseMission();
  return `<div class="row-tight" style="flex-wrap:wrap;gap:6px;margin-bottom:var(--sp-4)">${ph.etapes.map((e, i) =>
    badge(`${i + 1}. ${e.label}`, e.fait ? 'ok' : (ph.courante?.id === e.id ? 'warn' : 'neutre'), e.fait ? 'fa-solid fa-circle-check' : (ph.courante?.id === e.id ? 'fa-solid fa-arrow-right' : 'fa-regular fa-circle'))).join('')}</div>`;
}

function ligneDocFacturation(f) {
  const expire = Store.devisExpire(f);
  const st = expire ? STATUTS_FACTURATION.expire : (STATUTS_FACTURATION[f.statut] || STATUTS_FACTURATION.brouillon);
  const retard = Store.factureEnRetard(f);
  const rangRelance = Store.relanceDevisAFaire(f);
  const nomType = { devis: 'Devis', appel: 'Demande de règlement', facture: 'Facture' }[f.type] || 'Document';
  const lien = urlSure(f.docUrl);
  const niveau = Store.niveauRelanceConseille(f);
  const dates = [
    f.type === 'devis' && f.dateDoc ? `émis le ${Dates.format(f.dateDoc)}` : '',
    f.type === 'devis' && f.echeance && ['brouillon', 'envoye'].includes(f.statut) ? `valable jusqu'au ${Dates.format(f.echeance)}` : '',
    f.contratSigneLe ? `dossier contractuel signé le ${Dates.format(f.contratSigneLe)}` : '',
    f.accepteLe && !f.contratSigneLe ? `accepté le ${Dates.format(f.accepteLe)}` : '',
    f.remisLe ? `projet remis ou dossier déposé le ${Dates.format(f.remisLe)}` : '',
    f.arsValideLe ? `projet de santé validé par l'ARS le ${Dates.format(f.arsValideLe)}` : '',
    f.type === 'appel' && f.dateDoc ? `demandée le ${Dates.format(f.dateDoc)}` : '',
    f.type === 'facture' && f.dateDoc ? `émise le ${Dates.format(f.dateDoc)}` : '',
    f.type === 'facture' && f.echeance && f.statut === 'emise' ? `échéance le ${Dates.format(f.echeance)}` : '',
    f.payeLe ? `${f.type === 'appel' ? 'encaissée' : 'payée'} le ${Dates.format(f.payeLe)}${f.modePaiement ? ` (${f.modePaiement})` : ''}` : '',
  ].filter(Boolean).join(' · ');
  const couleur = retard ? 'var(--danger-500)' : (['payee', 'accepte', 'regle'].includes(f.statut) ? 'var(--ok-500)' : (rangRelance ? 'var(--warn-500)' : 'var(--border-strong)'));
  const relances = (f.relances || []).map((r) => `${NIVEAUX_RELANCE[r.niveau]?.label || 'Relance'} le ${Dates.format(r.date)}`).join(' · ');
  const aDesFactures = f.type === 'devis' && Store.facturation().some((x) => x.devisId === f.id && x.statut !== 'annulee');

  return `<div class="file-row" style="border-left:3px solid ${couleur};align-items:flex-start">
      <div class="file-icon"><i class="fa-solid ${{ devis: 'fa-file-signature', appel: 'fa-hand-holding-dollar' }[f.type] || 'fa-file-invoice'}"></i></div>
      <div class="grow" style="min-width:0">
        <div class="text-sm fw-800">${esc(nomType)} ${esc(f.numero)} — ${esc(f.type === 'appel' ? `acompte ${ECHEANCIER[0].part} %` : f.libelle)}</div>
        <div class="text-xs text-muted">${esc(eurosCts(f.montantHt))} HT · TVA ${esc(String(f.tauxTva).replace('.', ','))} % ${esc(eurosCts(f.montantTva))} · <strong>${esc(eurosCts(f.montantTtc))} TTC</strong></div>
        <div class="row-tight" style="margin-top:6px">
          ${badge(st.label, st.couleur, st.icone)}
          ${retard ? badge(`Échue depuis ${-Dates.daysUntil(f.echeance)} j`, 'danger', 'fa-solid fa-clock') : ''}
          ${rangRelance ? badge(rangRelance === 1 ? 'Premier rappel à faire' : 'Second rappel à faire', 'warn', 'fa-solid fa-bell') : ''}
          ${dates ? `<span class="text-xs text-muted">${esc(dates)}</span>` : ''}
        </div>
        ${relances ? `<p class="text-xs text-soft" style="margin-top:6px"><i class="fa-solid fa-bell"></i> ${esc(relances)}</p>` : ''}
        ${f.notes ? `<p class="text-xs text-soft" style="margin-top:4px">${esc(f.notes)}</p>` : ''}
      </div>
      <div class="row-tight" style="flex-wrap:wrap;justify-content:flex-end">
        ${lien ? `<a class="btn btn--sm btn--ghost" href="${esc(lien)}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-file-lines"></i> Ouvrir</a>` : ''}
        ${f.type === 'devis' && urlSure(f.contratUrl) ? `<a class="btn btn--sm btn--ghost" href="${esc(urlSure(f.contratUrl))}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-file-contract"></i> Dossier contractuel</a>` : ''}
        ${f.type === 'devis' && f.statut === 'brouillon' && !expire ? `<button class="btn btn--sm" data-action="fact-statut" data-id="${esc(f.id)}" data-statut="envoye"><i class="fa-solid fa-paper-plane"></i> Marquer envoyé</button>` : ''}
        ${f.type === 'devis' && ['brouillon', 'envoye'].includes(f.statut) && !expire ? `
          <button class="btn btn--sm btn--primary" data-action="fact-contrat" data-id="${esc(f.id)}"><i class="fa-solid fa-file-contract"></i> ${f.contratUrl ? 'Régénérer le dossier à signer' : 'Dossier contractuel à signer'}</button>
          <button class="btn btn--sm btn--ghost" data-action="fact-statut" data-id="${esc(f.id)}" data-statut="refuse">Refusé</button>` : ''}
        ${rangRelance ? `<a class="btn btn--sm" href="${esc(courrielRelanceDevis(f, rangRelance))}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-envelope"></i> Rappel au client</a>
          <button class="btn btn--sm btn--ghost" data-action="fact-relance" data-id="${esc(f.id)}" title="Consigner le rappel envoyé"><i class="fa-solid fa-bell"></i> Rappel envoyé</button>` : ''}
        ${f.type === 'appel' && f.statut === 'emis' ? `<button class="btn btn--sm btn--primary" data-action="fact-encaisser" data-id="${esc(f.id)}"><i class="fa-solid fa-circle-check"></i> Acompte encaissé</button>` : ''}
        ${f.type === 'devis' && (['brouillon', 'refuse', 'expire'].includes(f.statut) || expire) && !aDesFactures ? `<button class="btn btn--sm btn--ghost" data-action="fact-supprimer" data-id="${esc(f.id)}" title="Supprimer" aria-label="Supprimer"><i class="fa-solid fa-trash"></i></button>` : ''}
        ${f.type === 'facture' && f.statut === 'emise' ? `
          <button class="btn btn--sm btn--primary" data-action="fact-payer" data-id="${esc(f.id)}"><i class="fa-solid fa-circle-check"></i> Payée</button>
          ${retard ? `<a class="btn btn--sm" href="${esc(courrielRelance(f, niveau))}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-envelope"></i> Relance : ${esc(NIVEAUX_RELANCE[niveau].label.toLowerCase())}</a>
            <button class="btn btn--sm btn--ghost" data-action="fact-relance" data-id="${esc(f.id)}" title="Consigner la relance envoyée"><i class="fa-solid fa-bell"></i> Relance envoyée</button>` : ''}
          <button class="btn btn--sm btn--ghost" data-action="fact-modifier" data-id="${esc(f.id)}" title="Échéance, notes" aria-label="Modifier"><i class="fa-solid fa-pen"></i></button>
          <button class="btn btn--sm btn--ghost" data-action="fact-annuler" data-id="${esc(f.id)}" title="Annuler la facture" aria-label="Annuler"><i class="fa-solid fa-ban"></i></button>` : ''}
      </div>
    </div>`;
}

/** Clôture : procès-verbal de fin de mission et fermeture de l'accès client. */
function carteClotureMission() {
  const p = Store.projet();
  const ph = Store.phaseMission();
  if (!p) return '';
  const close = p.statutMission === 'terminee';
  return `<div class="card">
      <div class="card__head"><div>
        <h3 class="card__title"><i class="fa-solid fa-flag-checkered"></i> Clôture de la mission</h3>
        <p class="card__subtitle">${close
          ? `Mission clôturée le ${esc(Dates.format(p.closLe))} : l'accès client est fermé. Le procès-verbal de fin de mission est dans Documents.`
          : "La clôture crée le procès-verbal de fin de mission (réserves possibles sous 10 jours ouvrés) et ferme l'accès du client à son espace. Prévenez-le de télécharger ses documents avant."}</p>
      </div>
        ${close ? `<button class="btn btn--sm btn--ghost" data-action="mission-rouvrir"><i class="fa-solid fa-rotate-left"></i> Rouvrir</button>`
          : `<button class="btn btn--sm ${ph.faits.solde ? 'btn--primary' : ''}" data-action="mission-cloturer"><i class="fa-solid fa-flag-checkered"></i> Clôturer la mission</button>`}
      </div>
    </div>`;
}

function carteFacturation() {
  const projet = Store.projet();
  const devis = Store.devisActif();
  const docs = Store.facturation();
  const t = Store.totauxFacturation();
  const kpi = [
    { l: 'Facturé TTC', v: t.facture, c: '' }, { l: 'Encaissé', v: t.encaisse, c: 'ok' },
    { l: 'Reste à encaisser', v: t.reste, c: 'warn' }, { l: 'Dont échu', v: t.enRetard, c: 'danger' },
  ];
  const formule = FORMULES[projet?.formule];
  const tranches = Store.echeancier(devis);

  return `<div class="card">
      <div class="card__head"><div>
        <h3 class="card__title"><i class="fa-solid fa-file-invoice-dollar"></i> Devis, factures et règlements</h3>
        <p class="card__subtitle">Règlement de toutes les formules : <strong>${ECHEANCIER[0].part} % ${esc(ECHEANCIER[0].court)}</strong>, <strong>${ECHEANCIER[1].part} % ${esc(ECHEANCIER[1].court)}</strong>, au plus tard ${DELAI_SOLDE_MOIS} mois après la remise du projet ou le dépôt du dossier.
          Devis valable ${VALIDITE_DEVIS_JOURS} jours ; l'acompte se demande, sa facture est émise à l'encaissement.
          Les documents sont créés dans le Drive du client (« 04 — Finances ») ; vous les envoyez vous-même.</p>
      </div>
        ${devis ? '' : `<button class="btn btn--primary btn--sm" data-action="fact-devis"><i class="fa-solid fa-plus"></i> ${docs.some((d) => d.type === 'devis') ? 'Nouveau devis' : 'Préparer le devis'}</button>`}
      </div>
      ${frisePhases()}
      <div class="grid grid-4" style="margin-bottom:var(--sp-4)">${kpi.map((k) => `
        <div class="card card--flat"><div class="text-xs text-muted">${esc(k.l)}</div>
          <strong class="${k.v && k.c ? `text-${k.c}` : ''}" style="font-size:1.3rem">${esc(eurosCts(k.v))}</strong></div>`).join('')}</div>
      ${devis ? `
        <div class="stack-xs">${docs.filter((d) => d.type === 'devis').map(ligneDocFacturation).join('')}</div>
        ${docs.some((d) => d.type === 'appel') ? `<div class="stack-xs" style="margin-top:8px">${docs.filter((d) => d.type === 'appel').map(ligneDocFacturation).join('')}</div>` : ''}
        <h4 class="text-sm fw-800" style="margin:var(--sp-4) 0 var(--sp-2)">Échéancier du contrat</h4>
        <div class="table-wrap"><table class="table">
          <thead><tr><th>Tranche</th><th>Part</th><th>HT</th><th>TTC</th><th>État</th><th></th></tr></thead>
          <tbody>${tranches.map((tr) => {
            const f = tr.facture;
            const st = f ? (STATUTS_FACTURATION[f.statut] || {}) : null;
            return `<tr>
              <td class="table__strong">${esc(tr.libelle)}</td>
              <td>${tr.part} %</td><td class="mono">${esc(eurosCts(tr.montantHt))}</td><td class="mono">${esc(eurosCts(tr.montantTtc))}</td>
              <td>${f ? `${badge(st.label, st.couleur, st.icone)} <span class="text-xs text-muted">${esc(f.numero)}</span>`
                : (tr.appel ? `${badge('Demande envoyée', 'warn', 'fa-solid fa-hourglass-half')} <span class="text-xs text-muted">${esc(tr.appel.numero)}</span>`
                : (tr.aEmettre ? badge('À émettre', 'warn', 'fa-solid fa-bell')
                  : badge(devis.statut !== 'accepte' ? 'En attente de la signature du dossier contractuel'
                    : (tr.exigible ? `Exigible le ${Dates.format(tr.exigible)}` : "En attente de la validation ARS ou de la remise du projet"), 'neutre', 'fa-solid fa-hourglass-half')))}</td>
              <td class="text-right">
                ${tr.aEmettre && tr.tranche === ECHEANCIER[0].tranche ? `<button class="btn btn--sm btn--primary" data-action="fact-appel" data-id="${esc(devis.id)}"><i class="fa-solid fa-hand-holding-dollar"></i> Demander l'acompte</button>` : ''}
                ${tr.aEmettre && tr.tranche !== ECHEANCIER[0].tranche ? `<button class="btn btn--sm btn--primary" data-action="fact-facturer" data-devis="${esc(devis.id)}" data-tranche="${esc(tr.tranche)}"><i class="fa-solid fa-file-invoice"></i> Émettre la facture</button>` : ''}
                ${tr.tranche === 'validation_ars' && devis.statut === 'accepte' && !f ? `
                  <button class="btn btn--sm" data-action="fact-remis" data-id="${esc(devis.id)}"><i class="fa-solid fa-box-archive"></i> ${devis.remisLe ? 'Date de remise' : 'Projet remis ou déposé'}</button>
                  <button class="btn btn--sm" data-action="fact-ars" data-id="${esc(devis.id)}"><i class="fa-solid fa-landmark"></i> ${devis.arsValideLe ? 'Modifier la date' : "L'ARS a validé"}</button>` : ''}
              </td></tr>`;
          }).join('')}</tbody></table></div>` : empty('Aucun devis pour ce client',
            `Le devis reprend votre devis type de la formule ${formule ? `${formule.code} — ${formule.nom} (${euros(formule.prixHT)} HT)` : ''}, avec l'échéancier ${ECHEANCIER[0].part} % / ${ECHEANCIER[1].part} %.`, 'fa-solid fa-file-signature')}
    </div>
    ${carteClotureMission()}
    ${docs.some((d) => d.type === 'facture') ? `<div class="card">
      <div class="card__head"><div>
        <h3 class="card__title"><i class="fa-solid fa-file-invoice"></i> Factures</h3>
        <p class="card__subtitle">Une facture ne se supprime pas : elle s'annule, la numérotation reste continue. Une relance est proposée une fois la facture échue ;
          pour une mise en demeure, doublez le courriel d'un courrier recommandé.</p>
      </div></div>
      <div class="stack-xs">${docs.filter((d) => d.type === 'facture').map(ligneDocFacturation).join('')}</div>
    </div>` : ''}`;
}

/* ====================== ENVOIS & DÉMARCHES (expert) ====================== */

/** Définition du destinataire d'après le nom enregistré dans l'envoi. */
function defDestinataire(nom) {
  const n = String(nom || '').toLowerCase();
  return DESTINATAIRES_ENVOIS.find((d) => d.label.toLowerCase() === n || d.long.toLowerCase() === n || d.id === n) || null;
}

/** Lien du site ou du téléservice officiel du destinataire, selon le type de structure. */
function lienDestinataire(dest, ars) {
  if (!dest) return null;
  const type = Store.projet()?.type;
  if (dest.id === 'ars' && ars) return { libelle: "Site de l'ARS", url: ars };
  if (dest.id === 'cpam') { const d = DECLARATIONS_CONVENTIONNELLES[type]; return d ? { libelle: d.libelle, url: d.url } : null; }
  return dest.lien?.[type] || null;
}

/** Courriel prêt à envoyer dans Gmail : destinataire, objet et corps renseignés. L'expert joint les fichiers du dossier d'envoi et envoie lui-même. */
function courrielEnvoi(e) {
  const p = Store.projet();
  const em = Store.emetteur();
  const pieces = (e.pieces || []).map((x, i) => `${i + 1}. ${x.nom}`).join('\n');
  const corps = `Madame, Monsieur,\n\nAu nom de ${p?.nom || 'la structure'}, nous vous transmettons, au titre de : ${e.objet}`
    + `${e.reference ? ` (référence ${e.reference})` : ''}, les pièces suivantes :\n${pieces || '[pièces à lister]'}\n\n`
    + `Nous vous remercions de bien vouloir nous en accuser réception.\n\nCordialement,\n${em.representant || ''}\n${em.nomCommercial || em.denomination || ''}`;
  return 'https://mail.google.com/mail/?view=cm&fs=1&tf=1'
    + `&to=${encodeURIComponent(e.courrielDest || '')}&su=${encodeURIComponent(`${p?.nom || ''} — ${e.objet}`)}&body=${encodeURIComponent(corps)}`;
}

function ligneEnvoi(e, ars) {
  const st = STATUTS_ENVOI[e.statut] || STATUTS_ENVOI.a_preparer;
  const canal = CANAUX_ENVOI[e.canal] || CANAUX_ENVOI.courriel;
  const relancer = Store.envoiARelancer(e);
  const dest = defDestinataire(e.destinataire);
  const lien = e.canal === 'teleservice' ? lienDestinataire(dest, ars) : null;
  const avantEnvoi = ['a_preparer', 'pret'].includes(e.statut);
  const dates = [
    e.envoyeLe ? `envoyé le ${Dates.format(e.envoyeLe)}` : '',
    e.arLe ? `accusé le ${Dates.format(e.arLe)}` : '',
    e.relanceLe && !['reponse', 'clos'].includes(e.statut) ? `relance prévue le ${Dates.format(e.relanceLe)}` : '',
  ].filter(Boolean).join(' · ');
  const couleur = relancer ? 'var(--warn-500)' : (e.statut === 'complements' ? 'var(--danger-500)' : (['reponse', 'clos'].includes(e.statut) ? 'var(--ok-500)' : 'var(--border-strong)'));
  const nbPieces = (e.pieces || []).length;

  return `<div class="file-row envoi" style="border-left:3px solid ${couleur};align-items:flex-start">
      <div class="file-icon"><i class="${esc(dest?.icone || 'fa-solid fa-paper-plane')}"></i></div>
      <div class="grow" style="min-width:0">
        <div class="text-sm fw-800">${esc(e.objet)}</div>
        <div class="text-xs text-muted">${esc(e.destinataire)} · <i class="${esc(canal.icone)}"></i> ${esc(canal.label)} · ${nbPieces} pièce${nbPieces > 1 ? 's' : ''}${e.reference ? ` · réf. ${esc(e.reference)}` : ''}</div>
        <div class="row-tight" style="margin-top:6px">
          ${badge(st.label, st.couleur, st.icone)}
          ${relancer ? badge('À relancer', 'warn', 'fa-solid fa-bell') : ''}
          ${dates ? `<span class="text-xs text-muted">${esc(dates)}</span>` : ''}
        </div>
        ${e.reponse ? `<p class="text-xs text-soft" style="margin-top:6px"><i class="fa-solid fa-reply"></i> ${esc(e.reponse)}</p>` : ''}
      </div>
      <div class="row-tight" style="flex-wrap:wrap;justify-content:flex-end">
        ${avantEnvoi ? `<button class="btn btn--sm ${e.statut === 'a_preparer' ? 'btn--primary' : ''}" data-action="envoi-preparer" data-id="${esc(e.id)}">
            <i class="fa-solid fa-box-open"></i> ${e.dossierUrl ? 'Refaire le dossier' : "Préparer l'envoi"}</button>` : ''}
        ${urlSure(e.dossierUrl) ? `<a class="btn btn--sm btn--ghost" href="${esc(urlSure(e.dossierUrl))}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-folder-open"></i> Dossier</a>` : ''}
        ${urlSure(e.lettreUrl) ? `<a class="btn btn--sm btn--ghost" href="${esc(urlSure(e.lettreUrl))}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-file-lines"></i> Lettre</a>` : ''}
        ${e.canal === 'courriel' && (avantEnvoi || e.statut === 'complements' || relancer) ? `<a class="btn btn--sm" href="${esc(courrielEnvoi(e))}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-envelope"></i> Courriel</a>` : ''}
        ${lien && avantEnvoi ? `<a class="btn btn--sm" href="${esc(lien.url)}" target="_blank" rel="noopener noreferrer" title="${esc(lien.libelle)}"><i class="fa-solid fa-arrow-up-right-from-square"></i> Téléservice</a>` : ''}
        <button class="btn btn--sm" data-action="envoi-suivi" data-id="${esc(e.id)}"><i class="fa-solid fa-list-check"></i> Suivi</button>
        <button class="btn btn--sm btn--ghost" data-action="envoi-modifier" data-id="${esc(e.id)}" title="Modifier" aria-label="Modifier"><i class="fa-solid fa-pen"></i></button>
        <button class="btn btn--sm btn--ghost" data-action="envoi-supprimer" data-id="${esc(e.id)}" title="Supprimer" aria-label="Supprimer"><i class="fa-solid fa-trash"></i></button>
      </div>
    </div>`;
}

function carteEnvois(ars) {
  const liste = Store.envois();
  const ordre = Object.keys(STATUTS_ENVOI);
  const trie = [...liste].sort((a, b) => {
    const ra = Store.envoiARelancer(a) ? 0 : 1, rb = Store.envoiARelancer(b) ? 0 : 1;
    if (ra !== rb) return ra - rb;
    const ca = ['clos'].includes(a.statut) ? 1 : 0, cb = ['clos'].includes(b.statut) ? 1 : 0;
    return ca - cb || ordre.indexOf(a.statut) - ordre.indexOf(b.statut);
  });
  const n = (f) => liste.filter(f).length;
  const kpi = [
    { l: 'À préparer ou prêts', v: n((e) => ['a_preparer', 'pret'].includes(e.statut)), c: 'info' },
    { l: 'En attente de réponse', v: n((e) => ['envoye', 'accuse'].includes(e.statut)), c: 'warn' },
    { l: 'À relancer', v: Store.envoisARelancer().length, c: 'danger' },
    { l: 'Compléments demandés', v: n((e) => e.statut === 'complements'), c: 'danger' },
    { l: 'Réponses reçues', v: n((e) => ['reponse', 'clos'].includes(e.statut)), c: 'ok' },
  ];
  return `<div class="card">
      <div class="card__head"><div>
        <h3 class="card__title"><i class="fa-solid fa-paper-plane"></i> Envois en cours et passés</h3>
        <p class="card__subtitle">Ce qui est transmis aux administrations et organismes, avec l'accusé de réception, les compléments demandés et les relances.
          L'application prépare le dossier et le courriel ; l'envoi reste de votre main.</p>
      </div>
        <button class="btn btn--primary btn--sm" data-action="envoi-nouveau"><i class="fa-solid fa-plus"></i> Nouvel envoi</button>
      </div>
      <div class="grid grid-5" style="margin-bottom:var(--sp-4)">${kpi.map((k) => `
        <div class="card card--flat"><div class="text-xs text-muted">${esc(k.l)}</div>
          <strong class="${k.v && k.c !== 'info' ? `text-${k.c}` : ''}" style="font-size:1.4rem">${k.v}</strong></div>`).join('')}</div>
      ${trie.length
        ? `<div class="stack-xs">${trie.map((e) => ligneEnvoi(e, ars)).join('')}</div>`
        : empty('Aucun envoi pour ce client', 'Choisissez une démarche ci-dessous, ou créez un envoi libre.', 'fa-solid fa-paper-plane')}
    </div>`;
}

function carteDestinataires(ars) {
  const type = Store.projet()?.type;
  const pieces = Store.pieces();
  const envois = Store.envois();
  const dests = DESTINATAIRES_ENVOIS.filter((d) => d.id !== 'autre' && d.types.includes(type || 'MSP'));
  return `<div class="card">
      <div class="card__head"><div>
        <h3 class="card__title"><i class="fa-solid fa-sitemap"></i> Destinataires et démarches</h3>
        <p class="card__subtitle">Les démarches courantes d'une ${type === 'CDS' ? 'centre de santé' : 'maison de santé'}, avec l'état des pièces du dépôt et le lien officiel.
          Les points à confirmer auprès du destinataire sont signalés.</p>
      </div></div>
      <div class="grid grid-2">${dests.map((d) => {
        const lien = lienDestinataire(d, ars);
        const demarches = d.demarches.filter((x) => !x.types || x.types.includes(type || 'MSP'));
        return `<article class="card card--flat">
          <strong class="text-sm"><i class="${esc(d.icone)}"></i> ${esc(d.label)}</strong>
          <div class="text-xs text-muted">${esc(d.long)}</div>
          ${lien ? `<a class="text-xs" style="display:inline-block;margin:4px 0 8px" href="${esc(lien.url)}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-arrow-up-right-from-square"></i> ${esc(lien.libelle)}</a>` : '<div style="margin-bottom:8px"></div>'}
          <div class="stack-xs">${demarches.map((x) => {
            const dossiers = x.dossiers || d.dossiers;
            const liste = dossiers.length ? pieces.filter((pi) => (pi.pour || []).some((z) => dossiers.includes(z))) : [];
            const ok = liste.filter((pi) => pi.document).length;
            const faits = envois.filter((e) => e.objet === x.objet && e.destinataire === d.label).length;
            const cadre = x.cadre?.[type] || '';
            return `<div class="envoi-demarche">
              <div class="text-sm">${esc(x.objet)}</div>
              ${cadre || x.aide ? `<div class="text-xs text-muted">${esc(cadre || x.aide)}</div>` : ''}
              ${x.aConfirmer ? `<div class="text-xs text-warn"><i class="fa-solid fa-circle-info"></i> À confirmer : ${esc(x.aConfirmer)}</div>` : ''}
              <div class="row-tight" style="margin-top:4px">
                ${liste.length ? badge(`${ok} / ${liste.length} pièces réunies`, ok === liste.length ? 'ok' : 'warn') : ''}
                ${faits ? badge(`${faits} envoi${faits > 1 ? 's' : ''}`, 'brand') : ''}
                <button class="btn btn--sm" data-action="envoi-nouveau" data-dest="${esc(d.id)}" data-objet="${esc(x.objet)}"><i class="fa-solid fa-plus"></i> Préparer</button>
              </div>
            </div>`;
          }).join('') || '<p class="text-xs text-muted">Aucune démarche type : créez un envoi libre.</p>'}</div>
        </article>`;
      }).join('')}</div>
    </div>`;
}

/* ====================== CONSOLE : SOCIÉTÉ ÉMETTRICE ====================== */
function carteEmetteur() {
  const e = Store.emetteur();
  const manquants = Store.emetteurManquants();
  const ligne = (label, valeur) => `
    <div class="text-xs"><span class="text-muted">${esc(label)} :</span>
      ${valeur ? esc(valeur) : '<span class="text-warn">à compléter</span>'}</div>`;
  const iban = e.iban ? `${e.iban.replace(/\s/g, '').slice(0, 4)} •••• ${e.iban.replace(/\s/g, '').slice(-4)}` : '';

  return `
    <div class="card" style="border-left:3px solid ${manquants.length ? 'var(--warn-500)' : 'var(--ok-500)'}">
      <div class="card__head">
        <div>
          <h2 class="card__title"><i class="fa-solid fa-building"></i> Société émettrice</h2>
          <p class="card__subtitle">
            Reprise sur les devis, factures, mandats et accords générés. Le jour où la société
            change (SASU), seule cette fiche est à modifier.
          </p>
        </div>
        <button class="btn btn--primary btn--sm" data-action="fiche-emetteur">
          <i class="fa-solid fa-pen"></i> Modifier
        </button>
      </div>
      <div class="grid grid-2">
        <div class="stack" style="gap:4px">
          <strong class="text-sm">${esc(e.denomination)}${e.nomCommercial ? ` — ${esc(e.nomCommercial)}` : ''}</strong>
          ${ligne('Forme', e.forme)}
          ${ligne('Capital', e.capital)}
          ${ligne('Siège', [e.adresse, `${e.codePostal} ${e.ville}`.trim()].filter(Boolean).join(', '))}
          ${ligne('Représentant', e.representant ? `${e.representant}, ${e.qualite}` : '')}
        </div>
        <div class="stack" style="gap:4px">
          ${ligne('SIRET', e.siret)}
          ${ligne('RCS', e.rcs)}
          ${ligne('TVA intracommunautaire', e.tvaIntracom)}
          ${ligne('TVA appliquée', e.tauxTva)}
          ${ligne('IBAN', iban)}
        </div>
      </div>
      <p class="text-xs ${manquants.length ? 'text-warn' : 'text-muted'}" style="margin-top:10px">
        ${manquants.length
          ? `<i class="fa-solid fa-triangle-exclamation"></i> Mentions obligatoires à compléter : ${esc(manquants.join(', '))}.`
          : '<i class="fa-solid fa-circle-check text-ok"></i> Toutes les mentions obligatoires sont renseignées.'}
      </p>
    </div>`;
}

/**
 * Pièces rattachées à une prestation.
 * Le champ `piece` de l'entité documents porte l'identifiant de la prestation :
 * aucune colonne supplémentaire n'a été nécessaire pour les relier.
 */
function piecesDePrestation(idPrestation) {
  return Store.liste('documents').filter((d) => d.piece === idPrestation);
}

/**
 * Document d'un chapitre du projet de santé, rattaché sous la forme « CHAP01 »
 * dans le même champ `piece`. Le chapitre apparaît donc aussi dans le
 * coffre-fort, où il se cherche et se filtre comme toute autre pièce.
 */
/**
 * Espace de rédaction avec Claude, réservé à l'expert : un chapitre par ligne,
 * dans l'ordre du plan ARS, avec son état, son brouillon et ses actions.
 */
function carteRedaction() {
  const etats = Store.redactionProjet();
  const actif = Store.ecritureActive();
  const nbValides = CHAPITRES_REDACTION.filter((c) => etats[c.id]?.statut === 'valide').length;

  const ligne = (c) => {
    const e = etats[c.id] || {};
    const st = STATUTS_REDACTION[e.statut || ''] || STATUTS_REDACTION[''];
    const doc = urlSure(e.docUrl);
    const enCours = e.statut === 'en_cours';
    const aCompleter = String(e.aCompleter || '').split('\n').map((l) => l.trim()).filter(Boolean);

    return `<div class="redac-ligne">
        <div class="row-between">
          <div class="grow">
            <h4 class="redac-titre">${esc(c.titre)}</h4>
            <p class="text-xs text-muted">${esc(c.resume)}</p>
          </div>
          <span class="badge badge--${st.couleur}"><i class="${st.icone}"></i> ${esc(st.label)}${e.version ? ` · v${esc(e.version)}` : ''}</span>
        </div>
        ${e.message ? `<p class="text-xs redac-message"><i class="fa-solid fa-circle-info"></i> ${esc(e.message)}
          ${e.majLe ? `<span class="text-muted"> — ${esc(Dates.format(String(e.majLe).slice(0, 10)))}</span>` : ''}</p>` : ''}
        ${(() => {
          if (e.statut === 'valide' || enCours) return '';
          const m = Store.manquantsChapitre(c.id);
          if (!m.bloquants.length && !m.conseilles.length) return '';
          return `<div class="redac-manques ${m.bloquants.length ? 'is-bloquant' : ''}">
            ${m.bloquants.length ? `<p class="text-xs fw-800"><i class="fa-solid fa-triangle-exclamation"></i> Avant de rédiger, il manque :</p>
              <ul class="text-xs">${m.bloquants.map((x) => `<li><a href="#" data-action="aller-manque" data-route="${esc(x.route)}" data-rub="${esc(x.rub || '')}">${esc(x.texte)}</a></li>`).join('')}</ul>` : ''}
            ${m.conseilles.length ? `<p class="text-xs text-muted"><i class="fa-solid fa-circle-info"></i> Conseillé : ${m.conseilles.map((x) => esc(x.texte)).join(' · ')}</p>` : ''}
          </div>`;
        })()}
        ${aCompleter.length ? `<details class="redac-details"><summary class="text-xs fw-800">
            ${aCompleter.length} élément${aCompleter.length > 1 ? 's' : ''} à compléter</summary>
            <ul class="text-xs">${aCompleter.slice(0, 30).map((l) => `<li>${esc(l.replace(/^[-•]\s*/, ''))}</li>`).join('')}</ul>
          </details>` : ''}
        <div class="row-tight" style="margin-top:8px">
          <button class="btn btn--sm ${doc ? '' : 'btn--primary'}" data-action="redac-rediger" data-chapitre="${esc(c.id)}"
                  ${enCours || !actif ? 'disabled' : ''}>
            <i class="fa-solid fa-wand-magic-sparkles"></i> ${doc ? 'Rédiger à nouveau' : 'Rédiger avec Claude'}
          </button>
          <button class="btn btn--sm btn--ghost" data-action="redac-importer" data-chapitre="${esc(c.id)}"
                  ${enCours || !actif ? 'disabled' : ''} title="Rattacher un Google Docs déjà rédigé">
            <i class="fa-solid fa-file-import"></i> Importer</button>
          ${enCours ? `<button class="btn btn--sm" data-action="redac-suivre" data-chapitre="${esc(c.id)}">
              <i class="fa-solid fa-rotate"></i> Vérifier maintenant</button>` : ''}
          ${doc ? `<a class="btn btn--sm" href="${esc(doc)}" target="_blank" rel="noopener noreferrer">
              <i class="fa-solid fa-file-word"></i> Ouvrir le Google Docs</a>` : ''}
          ${doc && e.statut === 'pret' ? `<button class="btn btn--sm btn--primary" data-action="redac-valider" data-chapitre="${esc(c.id)}">
              <i class="fa-solid fa-check"></i> Valider (visible par le client)</button>` : ''}
        </div>
      </div>`;
  };

  return `<div class="card">
      <div class="card__head">
        <div>
          <h3 class="card__title"><i class="fa-solid fa-wand-magic-sparkles"></i> 2. Rédaction avec Claude
            <span class="badge badge--neutre" style="margin-left:6px"><i class="fa-solid fa-lock"></i> Visible par vous seul</span></h3>
          <p class="card__subtitle">
            Claude rédige chaque chapitre à partir du dossier : fiche du projet, informations du client,
            partenaires, financements et sources déposées dans « 01 — Projet de santé » (exports CartoSanté,
            INSEE, ODISSÉ… en PDF, Google Docs ou Google Sheets). Chaque chapitre ne reçoit que
            « Sources — Commun », son propre dossier (« Sources — Chapitre 1 »…) et, pour les chapitres 2 et 3,
            les « Pièces du projet » (devis, prévisionnel, plans, sécurité) : moins de pages
            envoyées, moins de coût. Les chapitres déjà rédigés lui sont rappelés pour garder un document
            cohérent. Toute donnée absente des sources est signalée <em>[donnée à compléter]</em>, jamais inventée.
          </p>
          <p class="text-xs text-muted"><i class="fa-solid fa-microchip"></i>
            Chapitres 1 et 2 rédigés par Claude Opus (analyse des données) ; les autres par Claude Sonnet,
            deux fois moins coûteux.</p>
          <button class="btn btn--sm" data-action="redac-sources" ${actif ? '' : 'disabled'} style="margin-top:6px">
            <i class="fa-solid fa-folder-tree"></i> Créer les dossiers de sources</button>
        </div>
        <span class="badge badge--${nbValides === CHAPITRES_REDACTION.length ? 'ok' : 'neutre'}">${nbValides} / ${CHAPITRES_REDACTION.length} validés</span>
      </div>
      ${actif ? '' : `<p class="text-xs text-muted"><i class="fa-solid fa-plug-circle-xmark"></i>
          La rédaction s'effectue par la base Google Sheets : elle n'est pas disponible en démonstration.</p>`}
      <p class="text-xs text-muted"><i class="fa-solid fa-clock"></i>
        Une rédaction prend en général de 5 à 30 minutes. Vous pouvez quitter la page : le chapitre sera
        récupéré à votre retour. Le brouillon n'est visible par le client qu'après votre validation.</p>
      <div class="redac-liste">${CHAPITRES_REDACTION.map(ligne).join('')}</div>
    </div>`;
}

/** Assemblage des chapitres validés en un seul document prêt pour l'ARS. */
function blocDocumentFinal(etats, nbValides, actif) {
  const e = etats[DOCUMENT_FINAL.id] || {};
  const doc = urlSure(e.docUrl);
  const st = STATUTS_REDACTION[e.statut || ''] || STATUTS_REDACTION[''];
  const total = CHAPITRES_REDACTION.length;
  const manquants = String(e.aCompleter || '').split('\n').map((l) => l.trim()).filter(Boolean);
  // Un chapitre validé après l'assemblage rend le document final périmé.
  const perime = doc && CHAPITRES_REDACTION.some((c) => etats[c.id]?.statut === 'valide'
    && String(etats[c.id]?.majLe || '') > String(e.majLe || ''));

  return `<div class="redac-ligne" style="border-left:3px solid var(--accent-500);margin-top:var(--sp-3)">
      <div class="row-between">
        <div class="grow">
          <h4 class="redac-titre"><i class="fa-solid fa-book"></i> ${esc(DOCUMENT_FINAL.titre)}</h4>
          <p class="text-xs text-muted">Les chapitres validés réunis en un seul Google Docs : page de garde (avec le logo
            de la structure s'il est déposé dans son dossier Drive sous un nom contenant « logo »), sommaire,
            chapitres dans l'ordre du plan ARS, pied de page.</p>
        </div>
        ${doc ? `<span class="badge badge--${st.couleur}"><i class="${st.icone}"></i> ${esc(st.label)}${e.version ? ` · v${esc(e.version)}` : ''}</span>`
              : `<span class="badge badge--${nbValides === total ? 'ok' : 'neutre'}">${nbValides} / ${total} chapitres validés</span>`}
      </div>
      ${e.message ? `<p class="text-xs redac-message"><i class="fa-solid fa-circle-info"></i> ${esc(e.message)}</p>` : ''}
      ${perime ? `<p class="text-xs text-warn"><i class="fa-solid fa-triangle-exclamation"></i>
          Un chapitre a été validé depuis le dernier assemblage : assemblez à nouveau.</p>` : ''}
      ${manquants.length ? `<details class="redac-details"><summary class="text-xs fw-800 text-warn">
          Document incomplet : ${manquants.length} chapitre${manquants.length > 1 ? 's' : ''} manquant${manquants.length > 1 ? 's' : ''}</summary>
          <ul class="text-xs">${manquants.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></details>` : ''}
      <div class="row-tight" style="margin-top:8px">
        <button class="btn btn--sm ${doc ? '' : 'btn--primary'}" data-action="redac-assembler" ${!actif || !nbValides ? 'disabled' : ''}>
          <i class="fa-solid fa-layer-group"></i> ${doc ? 'Assembler à nouveau' : 'Assembler le document final'}
        </button>
        ${doc ? `<a class="btn btn--sm" href="${esc(doc)}" target="_blank" rel="noopener noreferrer">
            <i class="fa-solid fa-file-word"></i> Ouvrir le Google Docs</a>` : ''}
        ${doc && e.statut === 'pret' ? `<button class="btn btn--sm btn--primary" data-action="redac-valider" data-chapitre="${DOCUMENT_FINAL.id}">
            <i class="fa-solid fa-check"></i> Valider (visible par le client)</button>` : ''}
      </div>
      ${!nbValides ? '<p class="text-xs text-muted" style="margin-top:6px">Disponible dès qu\'un chapitre est validé.</p>' : ''}
    </div>`;
}

/**
 * Actes et documents générés avec Claude, réservés à l'expert : ceux qu'un
 * modèle type ne suffit pas à produire. Validés, ils passent au client et,
 * s'ils se signent, dans ses actes à signer.
 */
function carteActes() {
  const etats = Store.actesProjet();
  const actif = Store.ecritureActive();
  const liste = Store.actesApplicables();
  const groupes = [];
  liste.forEach((a) => {
    let g = groupes.find((x) => x.nom === a.groupe);
    if (!g) groupes.push(g = { nom: a.groupe, actes: [] });
    g.actes.push(a);
  });

  const ligne = (a) => {
    const e = etats[a.id] || {};
    const st = STATUTS_REDACTION[e.statut || ''] || STATUTS_REDACTION[''];
    const doc = urlSure(e.docUrl);
    const enCours = e.statut === 'en_cours';
    const sig = SIGNATURES_ACTE[a.signature] || SIGNATURES_ACTE.aucune;
    const aCompleter = String(e.aCompleter || '').split('\n').map((l) => l.trim()).filter(Boolean);
    return `<div class="redac-ligne">
        <div class="row-between">
          <div class="grow">
            <h4 class="redac-titre">${esc(a.titre)}</h4>
            <p class="text-xs text-muted">${esc(sig.label)}${sig.detail ? ` — ${esc(sig.detail)}` : ''} · dossier « ${esc(a.categorie)} »</p>
          </div>
          <span class="badge badge--${st.couleur}"><i class="${st.icone}"></i> ${esc(st.label)}${e.version ? ` · v${esc(e.version)}` : ''}</span>
        </div>
        ${e.message ? `<p class="text-xs redac-message"><i class="fa-solid fa-circle-info"></i> ${esc(e.message)}</p>` : ''}
        ${aCompleter.length ? `<details class="redac-details"><summary class="text-xs fw-800">
            ${aCompleter.length} élément${aCompleter.length > 1 ? 's' : ''} à compléter ou vérifier</summary>
            <ul class="text-xs">${aCompleter.slice(0, 30).map((l) => `<li>${esc(l.replace(/^[-•]\s*/, ''))}</li>`).join('')}</ul>
          </details>` : ''}
        <div class="row-tight" style="margin-top:8px">
          <button class="btn btn--sm ${doc ? '' : 'btn--primary'}" data-action="acte-rediger" data-acte="${esc(a.id)}"
                  ${enCours || !actif ? 'disabled' : ''}>
            <i class="fa-solid fa-wand-magic-sparkles"></i> ${doc ? 'Rédiger à nouveau' : 'Rédiger avec Claude'}
          </button>
          ${enCours ? `<button class="btn btn--sm" data-action="acte-suivre" data-acte="${esc(a.id)}">
              <i class="fa-solid fa-rotate"></i> Vérifier maintenant</button>` : ''}
          ${doc ? `<a class="btn btn--sm" href="${esc(doc)}" target="_blank" rel="noopener noreferrer">
              <i class="fa-solid fa-file-word"></i> Ouvrir le Google Docs</a>` : ''}
          ${doc && e.statut === 'pret' ? `<button class="btn btn--sm btn--primary" data-action="acte-valider" data-acte="${esc(a.id)}">
              <i class="fa-solid fa-check"></i> ${a.signature === 'aucune' ? 'Valider (visible par le client)' : 'Valider et mettre à la signature'}</button>` : ''}
        </div>
      </div>`;
  };

  const nbValides = liste.filter((a) => etats[a.id]?.statut === 'valide').length;
  return `<div class="card">
      <div class="card__head">
        <div>
          <h3 class="card__title"><i class="fa-solid fa-file-contract"></i> Actes et documents générés
            <span class="badge badge--neutre" style="margin-left:6px"><i class="fa-solid fa-lock"></i> Visible par vous seul</span></h3>
          <p class="card__subtitle">
            Statuts, charte, règlement de fonctionnement, conventions, contrats : Claude les rédige à partir du
            projet de santé (chapitres et fil conducteur), des informations du client et des sources officielles
            déposées dans le Drive, dossier « Sources officielles des actes », un sous-dossier par document.
            Toute donnée absente est signalée <em>[à compléter]</em>.
          </p>
        </div>
        <span class="badge badge--${nbValides && nbValides === liste.length ? 'ok' : 'neutre'}">${nbValides} / ${liste.length} validés</span>
      </div>
      <p class="text-xs text-muted"><i class="fa-solid fa-scale-balanced"></i>
        Chaque document est un projet : relisez-le, et faites valider les actes juridiques par un professionnel du droit
        avant de les mettre à la signature. Validé, il rejoint les documents du client et, s'il se signe, ses actes à signer.</p>
      ${actif ? '' : `<p class="text-xs text-muted"><i class="fa-solid fa-plug-circle-xmark"></i>
          La rédaction s'effectue par la base Google Sheets : elle n'est pas disponible en démonstration.</p>`}
      ${groupes.map((g) => `<h4 class="apres-titre">${esc(g.nom)}</h4>
        <div class="redac-liste">${g.actes.map(ligne).join('')}</div>`).join('')}
    </div>`;
}

function documentDeChapitre(num) {
  return Store.liste('documents').find((d) => d.piece === `CHAP${num}`) || null;
}

/**
 * Adresse de téléchargement direct d'un fichier Drive.
 * `uc?export=download` sert le fichier lui-même, là où `/view` ouvre la
 * visionneuse de Google. Toute autre adresse est rendue telle quelle.
 */
function lienTelechargement(url) {
  const s = urlSure(url);
  if (!s) return '';
  const fichier = s.match(/^https:\/\/drive\.google\.com\/file\/d\/([-\w]+)/);
  return fichier ? `https://drive.google.com/uc?export=download&id=${fichier[1]}` : s;
}

/**
 * Bouton de téléchargement d'un document.
 *
 * Un fichier du dossier Drive du projet passe par la passerelle : son adresse
 * Drive échouerait pour le client, qui n'a aucun droit dessus. Toute autre
 * adresse — document partagé par lien, ressource externe — reste un lien direct.
 */
function boutonTelechargement(url, classe = 'btn btn--sm', libelle = 'Télécharger') {
  const s = urlSure(url);
  if (!s) return '';

  const fileId = idFichierDrive(s);
  if (fileId && Store.ecritureActive()) {
    return `<button class="${classe}" data-action="telecharger-fichier" data-fichier="${esc(fileId)}"
               ${libelle ? '' : `aria-label="Télécharger"`} title="Télécharger">
              <i class="fa-solid fa-download"></i>${libelle ? ` ${esc(libelle)}` : ''}
            </button>`;
  }

  return `<a class="${classe}" href="${esc(lienTelechargement(s))}" download
             ${libelle ? '' : `aria-label="Télécharger"`} title="Télécharger">
            <i class="fa-solid fa-download"></i>${libelle ? ` ${esc(libelle)}` : ''}
          </a>`;
}

/**
 * Pastilles de fichiers : nom cliquable pour l'aperçu, puis nouvel onglet.
 * `avecTelechargement` ajoute le téléchargement direct — utile pour un visuel
 * qu'on veut récupérer, pas seulement regarder.
 */
function chipsFichiers(fichiers, avecTelechargement) {
  return `<div class="presta__pieces">
      ${fichiers.map((d) => {
        const lien = urlSure(d.url);
        return `<span class="presta__piece">
            <i class="fa-solid ${iconeFichier(d.type)}"></i>
            <button class="presta__piece-nom" data-action="apercu-lien"
                    data-url="${esc(lien)}" data-titre="${esc(d.nom)}"
                    title="Visualiser ${esc(d.nom)}">${esc(d.nom)}</button>
            ${lien && avecTelechargement ? boutonTelechargement(d.url, 'presta__piece-lien', '') : ''}
            ${lien ? `
              <a href="${esc(lien)}" target="_blank" rel="noopener noreferrer"
                 aria-label="Ouvrir ${esc(d.nom)} dans un nouvel onglet" title="Nouvel onglet">
                <i class="fa-solid fa-arrow-up-right-from-square"></i>
              </a>` : ''}
          </span>`;
      }).join('')}
    </div>`;
}

/**
 * Bandeau d'annexes d'une prestation.
 *
 * `actes: true` → l'acte se signe, se visualise, et son justificatif se dépose
 * dans le sous-dossier Drive de sa catégorie.
 * `declinaisons: true` → la prestation porte des visuels à voir et à télécharger.
 * `courriel` → le dossier se dépose par courriel auprès d'un guichet nommé.
 * Sans aucun des trois, rien n'est rendu : la carte reste telle qu'avant.
 */
function annexesPrestation(p) {
  const expert = Store.estExpert();
  const guichet = p.courriel ? GUICHETS_COURRIEL[p.courriel] : null;

  // `actes` implique un lien consultable ; `lien` le porte sans acte à signer,
  // pour un livrable qui se consulte simplement — une charte graphique, par exemple.
  const porteLien = !!(p.actes || p.lien);
  if (!porteLien && !p.declinaisons && !guichet) return '';

  const lignes = [];

  if (porteLien) {
    const pieces = piecesDePrestation(p.id);
    // Deux voies pour rendre le travail consultable : un fichier déposé, ou un
    // lien saisi vers le document en ligne. Le fichier déposé a la préséance.
    const lienSaisi = urlSure(p.etat.livrableUrl);

    lignes.push(`
      <div class="row-tight">
        ${p.actes ? `
          <button class="btn btn--sm" data-action="aller" data-route="signatures">
            <i class="fa-solid fa-file-signature"></i> Actes à signer
          </button>` : ''}
        ${pieces.length
          ? boutonApercu(pieces[0].url, pieces[0].nom, 'Visualiser')
          : (lienSaisi
              ? boutonApercu(lienSaisi, p.livrable, 'Visualiser')
              : `<span class="text-xs text-muted">
                   <i class="fa-solid fa-circle-info"></i>
                   ${p.actes ? 'Aucun justificatif déposé' : 'Aucun document consultable'}
                 </span>`)}
        ${pieces.length ? boutonTelechargement(pieces[0].url) : ''}
        ${expert && p.actes ? `
          <button class="btn btn--sm" data-action="deposer-justificatif" data-id="${esc(p.id)}">
            <i class="fa-solid fa-cloud-arrow-up"></i> Déposer le justificatif
          </button>` : ''}
        ${expert && !p.actes ? `
          <button class="btn btn--sm" data-action="deposer-justificatif" data-id="${esc(p.id)}">
            <i class="fa-solid fa-cloud-arrow-up"></i> Déposer le fichier
          </button>` : ''}
      </div>`);

    // Le téléchargement direct vaut aussi pour un acte : une convention signée
    // se conserve, elle ne se regarde pas seulement.
    if (pieces.length) lignes.push(chipsFichiers(pieces, true));

    if (expert) {
      lignes.push(`
        <div class="field">
          <label class="field__label" for="lien-presta-${esc(p.id)}">
            Lien du document en ligne${pieces.length ? ' — le fichier déposé ci-dessus reste prioritaire' : ''}
          </label>
          <div class="input-group">
            <input type="url" id="lien-presta-${esc(p.id)}" class="input input--mono"
                   data-lien-presta="${esc(p.id)}" value="${esc(p.etat.livrableUrl || '')}"
                   placeholder="https://docs.google.com/… ou https://www.canva.com/…">
            <button class="btn btn--sm" data-action="enregistrer-lien-prestation" data-id="${esc(p.id)}"
                    title="Enregistrer le lien">
              <i class="fa-solid fa-floppy-disk"></i>
            </button>
          </div>
          <span class="field__hint">Visible par le client, qui pourra le consulter depuis son espace.</span>
        </div>`);
    }
  }

  // Livrables graphiques : posts réseaux sociaux, supports, déclinaisons.
  if (p.declinaisons) {
    const visuels = piecesDePrestation(p.id);

    lignes.push(`
      <div class="row-tight">
        <span class="text-xs text-muted">
          <i class="fa-solid fa-images"></i>
          ${visuels.length
            ? `${visuels.length} visuel${visuels.length > 1 ? 's' : ''} — posts réseaux, supports et déclinaisons`
            : 'Aucun visuel déposé — posts réseaux, supports et déclinaisons'}
        </span>
        ${expert ? `
          <button class="btn btn--sm" data-action="deposer-declinaison" data-id="${esc(p.id)}">
            <i class="fa-solid fa-cloud-arrow-up"></i> Déposer un visuel
          </button>` : ''}
      </div>`);

    if (visuels.length) lignes.push(chipsFichiers(visuels, true));
  }

  if (guichet) {
    const projet = Store.projet();
    const objet = `${p.titre} — ${projet?.nom || ''}`;

    // Le projet de santé se transmet avec son lien de lecture : sans lui,
    // l'ARS n'a que le courriel, pas le document. Rien n'est envoyé de force —
    // le lien manque simplement du corps si personne ne l'a encore renseigné.
    const gdoc = urlSure(projet?.gdocProjetSante);
    let corps = '';
    if (p.courrielAvecProjetSante) {
      corps = `Bonjour,\n\nVeuillez trouver ci-après le projet de santé de ${projet?.nom || 'la structure'}`
            + (gdoc ? ` :\n${gdoc}` : ', dont le lien sera transmis séparément.')
            + `\n\nCordialement,\n${projet?.consultant?.nom || 'ElodiaTech'}`;
    }

    const parametres = [`subject=${encodeURIComponent(objet)}`]
      .concat(corps ? [`body=${encodeURIComponent(corps)}`] : [])
      .join('&');

    lignes.push(`
      <div class="row-tight">
        <a class="btn btn--sm" href="mailto:${esc(guichet.adresse)}?${esc(parametres)}">
          <i class="fa-solid fa-envelope"></i> Déposer par courriel
        </a>
        <span class="text-xs text-muted">
          ${esc(guichet.libelle)} — <span class="mono">${esc(guichet.adresse)}</span>
        </span>
      </div>
      ${p.courrielAvecProjetSante && !gdoc ? `
        <p class="text-xs text-muted" style="margin-top:6px">
          <i class="fa-solid fa-circle-info"></i> Aucun lien de projet de santé renseigné — le mail
          partira sans lui. Ajoutez-le depuis la page « Projet de santé ».
        </p>` : ''}`);
  }

  return `<div class="presta__annexes">${lignes.join('')}</div>`;
}

/* --------------------------------------------------------------------------
   Les vues
   -------------------------------------------------------------------------- */
/* ---- Questionnaire : rendu des champs ---- */
function champQuestionnaire(rub, champ, valeurs) {
  const id = `q-${rub.id}-${champ.id}`;
  const v = valeurs[champ.id];
  const label = `<label class="field__label" for="${id}">${esc(champ.label)}${champ.requis ? ' *' : ''}</label>`;
  const attr = `data-q-champ="${esc(rub.id)}.${esc(champ.id)}"`;

  if (champ.type === 'texte') {
    return `<div class="field">${label}<input type="text" id="${id}" ${attr} value="${esc(v || '')}"></div>`;
  }
  if (champ.type === 'zone') {
    return `<div class="field" style="grid-column:1 / -1">${label}<textarea id="${id}" ${attr} rows="3">${esc(v || '')}</textarea></div>`;
  }
  if (champ.type === 'choix') {
    return `<div class="field">${label}<select id="${id}" ${attr}>
        <option value="">— Choisir —</option>
        ${champ.options.map((o) => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}
      </select></div>`;
  }
  if (champ.type === 'fichiers') {
    const fichiers = Store.fichiersQuestion(rub.id, champ.id);
    return `<div class="field" style="grid-column:1 / -1">${label}
      <div class="q-fichiers">
        ${fichiers.length ? fichiers.map((f) => `<div class="file-row">
            <div class="file-icon"><i class="${iconeFichier(f.type)}"></i></div>
            <div class="grow"><div class="text-sm fw-800 truncate">${esc(f.nom)}</div>
              <div class="text-xs text-muted">${esc(f.taille || '')} · ${esc(Dates.format(f.date))}</div></div>
            ${f.url ? boutonApercu(f.url, f.nom, 'Visualiser') : ''}
          </div>`).join('') : '<div class="text-xs text-muted"><i class="fa-solid fa-circle-info"></i> Aucun fichier déposé.</div>'}
        <button class="btn btn--sm" data-action="q-deposer" data-rub="${esc(rub.id)}" data-champ="${esc(champ.id)}">
          <i class="fa-solid fa-cloud-arrow-up"></i> Déposer un fichier
        </button>
      </div></div>`;
  }
  if (champ.type === 'tableau') {
    const lignes = Array.isArray(v) && v.length ? v : [{}];
    const cellule = (c, l, i) => {
      const a = `data-q-cellule="${esc(rub.id)}.${esc(champ.id)}.${i}.${esc(c.id)}" aria-label="${esc(c.label)}"`;
      const val = l[c.id] || '';
      if (c.options) {
        return `<select ${a}><option value=""></option>${c.options.map((o) => `<option ${o === val ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
      }
      if (c.long) return `<textarea ${a} rows="2">${esc(val)}</textarea>`;
      return `<input type="text" ${a} value="${esc(val)}">`;
    };
    const retirer = (i) => `<button class="btn btn--ghost btn--sm" data-action="q-retirer-ligne" data-rub="${esc(rub.id)}"
        data-champ="${esc(champ.id)}" data-ligne="${i}" title="Retirer cette ligne"><i class="fa-solid fa-xmark"></i></button>`;
    const ajouter = `<button class="btn btn--sm" style="margin-top:8px;align-self:flex-start" data-action="q-ajouter-ligne" data-rub="${esc(rub.id)}" data-champ="${esc(champ.id)}">
        <i class="fa-solid fa-plus"></i> Ajouter une ligne</button>`;

    // Colonnes de texte long : une fiche par ligne plutôt qu'un tableau étroit.
    if (champ.long) {
      return `<div class="field" style="grid-column:1 / -1">${label}
        ${lignes.map((l, i) => `<div class="q-fiche">
            <div class="row-between"><span class="text-xs fw-800">${esc(champ.ligne || 'Ligne')} ${i + 1}</span>${retirer(i)}</div>
            <div class="grid grid-2">${champ.colonnes.map((c) => `<div class="field" ${c.long ? 'style="grid-column:1 / -1"' : ''}>
                <span class="field__label">${esc(c.label)}</span>${cellule(c, l, i)}</div>`).join('')}</div>
          </div>`).join('')}${ajouter}</div>`;
    }
    return `<div class="field" style="grid-column:1 / -1">${label}
      <div class="table-wrap"><table class="table q-table">
        <thead><tr>${champ.colonnes.map((c) => `<th>${esc(c.label)}</th>`).join('')}<th></th></tr></thead>
        <tbody>${lignes.map((l, i) => `<tr>${champ.colonnes.map((c) => `<td>${cellule(c, l, i)}</td>`).join('')}<td>${retirer(i)}</td></tr>`).join('')}</tbody>
      </table></div>${ajouter}</div>`;
  }
  return '';
}

/** Lien vers les prestations d'un lot, gérées dans la seule Feuille de route. */
function lienPrestationsLot(lot) {
  const prestas = Store.prestationsApplicables().filter((p) => p.lot === lot);
  if (!prestas.length) return '';
  const faites = prestas.filter((p) => p.etat.statut === 'valide').length;
  const retard = prestas.filter((p) => p.etat.statut !== 'valide' && (Dates.daysUntil(p.etat.echeance) ?? 1) < 0).length;
  return `<div class="card card--flat row-between">
      <span class="text-sm"><i class="fa-solid fa-list-check text-brand"></i>
        <strong>${prestas.length} prestation${prestas.length > 1 ? 's' : ''}</strong> dans ce lot · ${faites} validée${faites > 1 ? 's' : ''}
        ${retard ? ` · <span class="text-danger">${retard} en retard</span>` : ''}</span>
      <button class="btn btn--sm" data-action="voir-lot" data-lot="${esc(lot)}">Suivre dans la feuille de route <i class="fa-solid fa-arrow-right"></i></button>
    </div>`;
}

/** Nombre de fichiers déjà déposés dans « Sources — <dossier> », si l'inventaire est connu. */
function nbFichiers(dossier) {
  const inv = Store.state.inventaires?.[Store.state.projetActifId];
  if (!inv) return '';
  const n = inv[dossier] || 0;
  return `<span class="badge badge--${n ? 'ok' : 'warn'}" title="Fichiers dans « Sources — ${esc(dossier)} »">
    <i class="fa-solid fa-file"></i> ${n} fichier${n > 1 ? 's' : ''}</span>`;
}

/* ====================== PROJET DE SANTÉ : état commun aux onglets ====================== */
function etatAtelier() {
  const p = Store.projet();
  const etats = Store.redactionProjet();
  const pros = (Store.reponsesRubrique('equipe').pros || []);
  return {
    p, etats, pros,
    actif: Store.ecritureActive(),
    q: Store.completudeQuestionnaire(),
    nbValides: CHAPITRES_REDACTION.filter((c) => etats[c.id]?.statut === 'valide').length,
    final: etats[DOCUMENT_FINAL.id] || {},
    commune: p?.ville || '',
    sansCourriel: pros.filter((x) => x.nom && !String(x.email || '').includes('@')).length,
    ars: ARS_SITES[String(p?.departement || '').trim()],
  };
}

/** État de chaque onglet du projet de santé, affiché sous son libellé. */
function statutsOnglets(idRubrique) {
  if (idRubrique !== 'projet') return {};
  const { q, sansCourriel, nbValides, final } = etatAtelier();
  return {
    'atelier-collecte': `Informations ${q.pct} %${sansCourriel ? ` · ${sansCourriel} sans courriel` : ''}`,
    'atelier-redaction': `${nbValides} / ${CHAPITRES_REDACTION.length} validés`,
    'atelier-final': final.docUrl ? `Version ${final.version || 1}${final.statut === 'valide' ? ' validée' : ' à valider'}` : 'Pas encore assemblé',
  };
}


const Views = {

  /* ====================== VUE D'ENSEMBLE ====================== */
  dashboard() {
    const projet = Store.projet();
    const formule = Store.formule(projet);
    const pct = Store.avancement();
    const prestations = Store.prestationsApplicables();
    const validees = prestations.filter((p) => p.etat.statut === 'valide').length;
    const horsPerimetre = Store.prestations().length - prestations.length;
    const aValider = Store.actionsClient();
    const sigs = Store.signaturesEnAttente();
    const retard = Store.enRetard();
    const echeances = Store.echeances(projet.id, 5);
    const expert = Store.estExpert();

    const prochaine = echeances[0];

    return `
    <section class="view stack">

      <div class="hero">
        <div>
          <div class="row-tight">
            <span class="badge badge--accent"><i class="fa-solid fa-tag"></i> Formule ${esc(formule.code)} — ${esc(formule.nom)}</span>
            <span class="badge badge--brand"><i class="fa-solid fa-${projet.type === 'MSP' ? 'house-medical' : 'hospital'}"></i> ${esc(projet.type)}</span>
          </div>
          <h1>${esc(projet.nom)} — ${esc(projet.ville)}</h1>
          <p>${expert
            ? `Vous pilotez ce dossier pour ${esc(projet.client.nom)}. Le périmètre d'intervention est défini par la formule souscrite : ${esc(formule.lots.length)} lots, ${esc(prestations.length)} prestations à conduire.`
            : `Bienvenue sur votre espace de suivi. Vous retrouvez ici l'avancement réel de votre projet, les livrables produits par ElodiaTech et les actions qui attendent votre validation.`}</p>
        </div>
        <div class="row">
          <div class="hero__stat">
            <span class="hero__stat-label">Avancement</span>
            <span class="hero__stat-value">${pct} %</span>
            <span class="text-xs" style="opacity:.8">${validees} / ${prestations.length} prestations terminées</span>
          </div>
        </div>
      </div>

      ${(() => {
        const e = Store.prochaineEtape();
        return `<button class="card card--interactive row" data-action="aller" data-route="${esc(e.route)}"
            style="width:100%;text-align:left;border-left:4px solid var(--accent-500)">
          <i class="fa-solid fa-circle-arrow-right text-brand" style="font-size:1.6rem"></i>
          <span class="grow"><span class="text-xs text-muted fw-800">PROCHAINE ÉTAPE</span><br>
            <strong>${esc(e.titre)}</strong><br><span class="text-sm text-muted">${esc(e.texte)}</span></span>
          <span class="btn btn--accent">Y aller <i class="fa-solid fa-arrow-right"></i></span>
        </button>`;
      })()}

      <div class="grid grid-4">
        <div class="card card--interactive" data-action="aller" data-route="feuille-route">
          <div class="kpi">
            <div class="kpi__head">
              <span class="kpi__label">Prestations terminées</span>
              <i class="fa-solid fa-circle-check kpi__icon text-ok"></i>
            </div>
            <span class="kpi__value">${validees} / ${prestations.length}</span>
            ${progressBar(pct, 'sm')}
            ${horsPerimetre ? `<span class="text-xs text-muted" style="margin-top:4px;display:block">${horsPerimetre} jugée${horsPerimetre > 1 ? 's' : ''} non nécessaire${horsPerimetre > 1 ? 's' : ''}, hors calcul</span>` : ''}
          </div>
        </div>

        <div class="card card--interactive" data-action="aller" data-route="feuille-route">
          <div class="kpi">
            <div class="kpi__head">
              <span class="kpi__label">${expert ? 'En attente client' : 'À valider par vous'}</span>
              <i class="fa-solid fa-hourglass-half kpi__icon text-warn"></i>
            </div>
            <span class="kpi__value">${aValider.length}</span>
            <span class="kpi__hint ${aValider.length ? 'text-warn' : 'text-muted'}">
              ${aValider.length ? esc(aValider[0].titre) : 'Aucune action en attente'}
            </span>
          </div>
        </div>

        <div class="card card--interactive" data-action="aller" data-route="signatures">
          <div class="kpi">
            <div class="kpi__head">
              <span class="kpi__label">Signatures en attente</span>
              <i class="fa-solid fa-file-signature kpi__icon" style="color:var(--purple-500)"></i>
            </div>
            <span class="kpi__value">${sigs.length}</span>
            <span class="kpi__hint ${sigs.length ? 'text-warn' : 'text-muted'}">
              ${sigs.length ? esc(sigs[0].titre) : 'Tous les actes sont signés'}
            </span>
          </div>
        </div>

        <div class="card card--interactive" data-action="aller" data-route="planning">
          <div class="kpi">
            <div class="kpi__head">
              <span class="kpi__label">Prochaine échéance</span>
              <i class="fa-solid fa-calendar-day kpi__icon text-brand"></i>
            </div>
            <span class="kpi__value" style="font-size:1.05rem">${prochaine ? esc(Dates.format(prochaine.date)) : '—'}</span>
            <span class="kpi__hint text-muted truncate">${prochaine ? esc(prochaine.titre) : 'Aucune échéance planifiée'}</span>
          </div>
        </div>
      </div>

      ${retard.length ? `
      <div class="card" style="border-color:color-mix(in srgb, var(--danger-500) 45%, transparent)">
        <div class="row">
          <i class="fa-solid fa-triangle-exclamation text-danger" style="font-size:1.2rem"></i>
          <div class="grow">
            <h3 class="text-sm fw-800 text-danger">${retard.length} prestation${retard.length > 1 ? 's' : ''} en retard</h3>
            <p class="text-xs text-muted">${esc(retard.map((r) => r.titre).join(' · '))}</p>
          </div>
          <button class="btn btn--sm" data-action="aller" data-route="feuille-route">Traiter</button>
        </div>
      </div>` : ''}

      ${carteActions(expert)}

      <div class="card">
        <div class="card__head">
          <div>
            <h3 class="card__title"><i class="fa-solid fa-tags"></i> Votre périmètre d'accompagnement</h3>
            <p class="card__subtitle">${esc(formule.pitch)}</p>
          </div>
          <div class="row-tight">
            <span class="badge badge--brand">${esc(formule.prixLabel)}</span>
            <span class="badge badge--neutre"><i class="fa-solid fa-clock"></i> ${formule.dureeMois} mois indicatifs</span>
            ${expert ? `<button class="btn btn--sm" data-action="aller" data-route="admin-offres"><i class="fa-solid fa-pen"></i> Gérer l'offre</button>` : ''}
          </div>
        </div>
        <p class="text-xs text-muted" style="margin:0">Le détail des prestations, leurs dates et l'avancement par lot sont dans la
          <a href="#" data-action="aller" data-route="feuille-route">Feuille de route <i class="fa-solid fa-arrow-right"></i></a>.</p>
      </div>

    </section>`;
  },

  /* ====================== FEUILLE DE ROUTE ====================== */
  'feuille-route'(filtres = {}) {
    const projet = Store.projet();
    const formule = Store.formule(projet);
    const expert = Store.estExpert();
    const pct = Store.avancement();
    const lots = Store.avancementParLot();
    let liste = Store.prestations();

    if (filtres.lot) liste = liste.filter((p) => p.lot === filtres.lot);
    if (filtres.statut) liste = liste.filter((p) => p.etat.statut === filtres.statut);
    if (filtres.q) {
      const q = filtres.q.toLowerCase();
      liste = liste.filter((p) => p.titre.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q));
    }

    const groupes = {};
    liste.forEach((p) => { (groupes[p.lot] = groupes[p.lot] || []).push(p); });

    let compteur = 0;

    return `
    <section class="view stack">
      <div class="card">
        <div class="card__head">
          <div>
            <h2 class="card__title"><i class="fa-solid fa-list-check"></i> Feuille de route du projet</h2>
            <p class="card__subtitle">
              ${expert
                ? "Pilotez chaque prestation du périmètre souscrit : faites évoluer le statut, l'échéance et les notes de suivi."
                : "Suivez en temps réel l'avancement de chaque prestation prévue par votre formule."}
            </p>
          </div>
          <div class="row-tight">
            <span class="badge badge--accent"><i class="fa-solid fa-tag"></i> Formule ${esc(formule.code)}</span>
            ${expert ? `<button class="btn btn--sm" data-action="planifier-echeances"><i class="fa-solid fa-wand-magic-sparkles"></i> Recalculer le rétroplanning</button>` : ''}
          </div>
        </div>

        <div class="card card--flat" style="margin-bottom:var(--sp-4)">
          <div class="spread" style="margin-bottom:10px">
            <div>
              <div class="text-xs text-muted fw-800" style="text-transform:uppercase;letter-spacing:.08em">Avancement global</div>
              <div style="font-size:1.8rem;font-weight:900;line-height:1.1">${pct} %</div>
            </div>
            <div class="text-xs text-muted text-center">
              ${Store.prestations().filter((p) => p.etat.statut === 'valide').length} prestations terminées
              sur ${Store.prestations().length} · démarrage ${esc(Dates.format(projet.dateDebut))}
            </div>
          </div>
          ${progressBar(pct, 'lg')}
        </div>

        <div class="grid grid-4" style="margin-bottom:var(--sp-4)">
          ${lots.map((l) => `
            <button class="card card--flat card--interactive" data-action="filtrer-lot" data-lot="${esc(l.id)}" style="text-align:left;border-left:3px solid ${esc(l.couleur)}">
              <div class="row-tight" style="justify-content:space-between;margin-bottom:6px">
                <span class="text-xs fw-800 truncate"><i class="${esc(l.icone)}" style="color:${esc(l.couleur)}"></i> ${esc(l.nom)}</span>
                <span class="text-xs fw-800">${l.pct} %</span>
              </div>
              <div class="progress progress--sm">
                <div class="progress__fill" style="width:${l.pct}%;background:${esc(l.couleur)}"></div>
              </div>
              <div class="text-xs text-muted" style="margin-top:5px">${l.valides}/${l.total} terminées</div>
            </button>`).join('')}
        </div>

        <div class="row" style="gap:var(--sp-2)">
          <div class="grow" style="max-width:320px">
            <input type="search" id="filtre-q" placeholder="Rechercher une prestation…" value="${esc(filtres.q || '')}" aria-label="Rechercher une prestation">
          </div>
          <select id="filtre-lot" style="max-width:260px" aria-label="Filtrer par lot">
            <option value="">Tous les lots</option>
            ${formule.lots.map((id) => `<option value="${id}" ${filtres.lot === id ? 'selected' : ''}>${esc(LOTS[id].nom)}</option>`).join('')}
          </select>
          <select id="filtre-statut" style="max-width:220px" aria-label="Filtrer par statut">
            <option value="">Tous les statuts</option>
            ${Object.values(STATUTS).map((s) => `<option value="${s.id}" ${filtres.statut === s.id ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}
          </select>
          ${(filtres.lot || filtres.statut || filtres.q)
            ? `<button class="btn btn--ghost btn--sm" data-action="reset-filtres"><i class="fa-solid fa-xmark"></i> Réinitialiser</button>` : ''}
        </div>
      </div>

      ${Object.keys(groupes).length ? Object.keys(groupes).map((idLot) => {
        const lot = LOTS[idLot];
        const info = lots.find((l) => l.id === idLot) || { pct: 0, total: 0, valides: 0 };
        // Un lot terminé se replie ; il se rouvre au clic ou quand un filtre est actif.
        const ouvert = info.pct < 100 || filtres.lot || filtres.statut || filtres.q;
        return `
        <details class="lot-pli" ${ouvert ? 'open' : ''}>
          <summary class="lot-header">
            <div class="lot-header__icon" style="background:${tint(lot.couleur, 18)};color:${esc(lot.couleur)}">
              <i class="${esc(lot.icone)}"></i>
            </div>
            <div class="grow">
              <div class="lot-header__name">${esc(lot.nom)}</div>
              <div class="lot-header__meta">${info.valides} / ${info.total} prestations terminées · ${info.pct} %</div>
            </div>
            <div style="width:120px">${progressBar(info.pct)}</div>
          </summary>
          <div class="stack-sm">
            ${groupes[idLot].map((p) => cartePrestation(p, ++compteur)).join('')}
          </div>
        </details>`;
      }).join('') : empty('Aucune prestation', 'Aucune prestation ne correspond aux filtres sélectionnés.', 'fa-solid fa-filter')}

      ${(filtres.lot || filtres.statut || filtres.q) ? '' : carteApresPerimetre(projet, formule, expert)}
    </section>`;
  },

  /* ====================== PROJET DE SANTÉ ====================== */
  'projet-sante'() {
    const projet = Store.projet();
    const expert = Store.estExpert();
    const prestas = Store.prestations().filter((p) => p.lot === 'LA');
    const info = Store.avancementParLot().find((l) => l.id === 'LA') || { pct: 0 };
    const gdoc = urlSure(projet.gdocProjetSante);
    let n = 0;

    return `
    <section class="view stack">
      <div class="card">
        <div class="card__head">
          <div>
            <h2 class="card__title"><i class="fa-solid fa-book-medical"></i> Projet de santé</h2>
            <p class="card__subtitle">Document de référence attendu par l'ARS. Rédigé de façon collaborative, il structure l'ensemble de votre exercice coordonné.</p>
            ${bandeauFormule('LA')}
          </div>
          <div class="row-tight">
            <span class="badge badge--${info.pct >= 100 ? 'ok' : 'warn'}">${info.pct} % rédigé</span>
            <button class="btn btn--sm" data-action="imprimer"><i class="fa-solid fa-print"></i> Imprimer</button>
          </div>
        </div>

        <div class="card card--flat" style="border-color:color-mix(in srgb, var(--info-500) 40%, transparent)">
          <div class="row" style="margin-bottom:12px">
            <div class="file-icon file-icon--doc" style="width:44px;height:44px;font-size:1.1rem"><i class="fa-solid fa-file-lines"></i></div>
            <div class="grow">
              <h3 class="text-sm fw-800">Document du projet de santé</h3>
              <p class="text-xs text-muted">Google Docs, Canva ou tout autre outil de rédaction partagé avec votre référent ElodiaTech.</p>
            </div>
          </div>
          ${expert ? `
            <div class="field">
              <label class="field__label" for="gdoc-url">Lien du document</label>
              <div class="input-group">
                <input type="url" id="gdoc-url" class="input input--mono" value="${esc(projet.gdocProjetSante)}" placeholder="https://docs.google.com/document/d/… ou https://www.canva.com/design/…">
                <button class="btn btn--primary" data-action="enregistrer-gdoc"><i class="fa-solid fa-floppy-disk"></i> Enregistrer</button>
              </div>
              <span class="field__hint">
                Ce lien est visible par le client depuis son espace. La rédaction se fait dans l'outil
                lui-même — seule sa lecture se fait ici.
              </span>
            </div>` : ''}
          <div class="row-tight" style="margin-top:12px">
            ${gdoc
              ? boutonApercu(gdoc, `Projet de santé — ${projet.nom}`, 'Lire le projet de santé')
              : `<span class="badge badge--neutre"><i class="fa-solid fa-link-slash"></i> Aucun lien renseigné pour l'instant</span>`}
            ${urlSure(projet.driveUrl) ? `<a class="btn" href="${esc(urlSure(projet.driveUrl))}" target="_blank" rel="noopener noreferrer"><i class="fa-brands fa-google-drive"></i> Dossier Drive</a>` : ''}
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card__head"><div>
          <h3 class="card__title"><i class="fa-solid fa-layer-group"></i> Chapitres du projet de santé</h3>
          <p class="card__subtitle">${expert ? 'Les chapitres validés dans l’Atelier sont visibles ici par le client.' : 'Chapitres validés par ElodiaTech, à relire.'}</p>
        </div></div>
        <div class="stack-xs">${CHAPITRES_REDACTION.map((c) => {
          const etat = Store.redactionProjet()[c.id] || {};
          const lien = etat.statut === 'valide' ? urlSure(etat.docUrl) : '';
          return `<div class="row-between text-sm">
              <span>${lien ? '<i class="fa-solid fa-circle-check text-ok"></i>' : '<i class="fa-regular fa-circle text-muted"></i>'} ${esc(c.titre)}</span>
              ${lien ? boutonApercu(lien, c.titre, 'Lire') : '<span class="text-xs text-muted">En cours de rédaction</span>'}
            </div>`;
        }).join('')}</div>
      </div>
    </section>`;
  },

  /* ====================== STRUCTURATION JURIDIQUE ====================== */
  juridique() {
    const projet = Store.projet();
    const expert = Store.estExpert();
    const modele = MODELES_JURIDIQUES[projet.modeleJuridique] || MODELES_JURIDIQUES.sisa;
    const prestas = Store.prestations().filter((p) => p.lot === 'LB');
    let n = 0;

    return `
    <section class="view stack">
      <div class="card">
        <div class="card__head">
          <div>
            <h2 class="card__title"><i class="fa-solid fa-scale-balanced"></i> Structuration juridique</h2>
            <p class="card__subtitle">Choix du véhicule juridique, rédaction des statuts et formalités d'immatriculation.</p>
            ${bandeauFormule('LB')}
          </div>
          ${expert ? `
            <div class="segmented" role="group" aria-label="Modèle juridique">
              ${Object.values(MODELES_JURIDIQUES).map((m) => `
                <button class="${projet.modeleJuridique === m.id ? 'is-active' : ''}" data-action="modele-juridique" data-modele="${esc(m.id)}">
                  <i class="${esc(m.icone)}"></i> ${esc(m.nom)}
                </button>`).join('')}
            </div>` : badge(modele.nom, 'purple', modele.icone)}
        </div>

        <!-- L'encadré « Repère » a été reversé ici : le repère porte sur le
             modèle juridique, il se lit mieux dans sa propre carte. -->
        <div class="card card--flat">
          <div class="row" style="margin-bottom:10px">
            <div class="file-icon" style="color:var(--purple-500);width:44px;height:44px;font-size:1.1rem"><i class="${esc(modele.icone)}"></i></div>
            <div>
              <h3 class="text-sm fw-800">${esc(modele.libelle)}</h3>
              <p class="text-xs text-muted">Adapté à : ${esc(modele.cible)}</p>
            </div>
          </div>
          <ul class="offre__list">
            ${modele.points.map((pt) => `<li><i class="fa-solid fa-circle-check"></i> <span>${esc(pt)}</span></li>`).join('')}
          </ul>
          ${modele.repere ? `
            <p class="text-sm text-soft" style="margin-top:14px;padding-top:14px;border-top:1px solid var(--border)">
              <i class="fa-solid fa-circle-info text-brand"></i> ${esc(modele.repere)}
            </p>` : ''}
          <!-- « Actes à signer » et « Pièces juridiques » ne sont plus ici : la
               prestation « Structuration SISA ou association 1901 » porte déjà
               ces mêmes accès, au plus près de l'acte concerné. -->
        </div>
      </div>

      ${lienPrestationsLot('LB')}
    </section>`;
  },

  /* ====================== FINANCEMENTS & AIDES ======================
     Guichets de dépôt, demandes en cours, pièces justificatives et
     prestations du lot : tout ce qui touche à l'argent au même endroit.
     ================================================================== */
  financements() {
    const expert = Store.estExpert();
    const projet = Store.projet();
    const formule = Store.formule(projet);
    const liste = Store.liste('financements');
    const prestas = Store.prestations().filter((p) => p.lot === 'LC');
    const pieces = Store.pieces();

    const total = liste.reduce((s, f) => s + f.montant, 0);
    const acquis = liste.filter((f) => f.statut === 'accorde').reduce((s, f) => s + f.montant, 0);
    const enCours = liste.filter((f) => ['depose', 'instruction'].includes(f.statut))
      .reduce((s, f) => s + f.montant, 0);

    const fournies = pieces.filter((p) => p.document).length;
    const manquantesClient = pieces.filter((p) => !p.document && p.par === 'client');
    // Le téléversement suppose un script relié : sans lui, pas de dossier Drive
    // où écrire, et le référencement par lien reste la seule voie.
    const depotDirect = Store.ecritureActive();
    let n = 0;

    return `
    <section class="view stack">

      <div class="card">
        <div class="card__head">
          <div>
            <h2 class="card__title"><i class="fa-solid fa-sack-dollar"></i> Financements & aides</h2>
            <p class="card__subtitle">
              ${expert
                ? "Guichets de dépôt et demandes en cours. Les pièces à réunir sont dans Documents & signatures › Dépôt."
                : "Les aides sollicitées pour votre projet, et les pièces qu'il nous faut pour les obtenir."}
            </p>
            ${bandeauFormule('LC')}
          </div>
          ${expert ? `<button class="btn btn--primary btn--sm" data-action="ajouter-financement"><i class="fa-solid fa-plus"></i> Ajouter une demande</button>` : ''}
        </div>

        <div class="grid grid-4">
          <div class="card card--flat"><div class="kpi">
            <span class="kpi__label">Total sollicité</span>
            <span class="kpi__value">${esc(euros(total))}</span>
          </div></div>
          <div class="card card--flat"><div class="kpi">
            <span class="kpi__label">Accordé</span>
            <span class="kpi__value text-ok">${esc(euros(acquis))}</span>
          </div></div>
          <div class="card card--flat"><div class="kpi">
            <span class="kpi__label">En instruction</span>
            <span class="kpi__value text-warn">${esc(euros(enCours))}</span>
          </div></div>
          <div class="card card--flat"><div class="kpi">
            <span class="kpi__label">Pièces réunies</span>
            <span class="kpi__value">${fournies} / ${pieces.length}</span>
            ${progressBar((fournies / pieces.length) * 100, 'sm')}
          </div></div>
        </div>
      </div>

      <!-- Les portails par lesquels on dépose -->
      <div class="card">
        <div class="card__head">
          <div>
            <h3 class="card__title"><i class="fa-solid fa-landmark"></i> Guichets de dépôt</h3>
            <p class="card__subtitle">
              Les portails officiels sur lesquels les demandes sont déposées et suivies.
            </p>
          </div>
        </div>
        <div class="grid grid-3">
          ${PORTAILS.filter((p) => !p.formules || p.formules.includes(formule.code)).map((p) => `
            <div class="card card--flat" style="border-top:3px solid ${esc(p.couleur)}">
              <h4>${esc(p.nom)}</h4>
              <p class="text-xs text-muted" style="margin:6px 0 12px">${esc(p.desc)}</p>
              <div class="row-tight">
                ${p.liens.map((l) => `
                  <a class="btn btn--sm ${l.primaire ? 'btn--primary' : ''}" href="${esc(urlSure(l.url))}" target="_blank" rel="noopener noreferrer">
                    ${esc(l.label)} <i class="fa-solid fa-arrow-up-right-from-square" style="font-size:.65rem"></i>
                  </a>`).join('')}
              </div>
            </div>`).join('')}

          <!-- Pas un guichet à proprement parler : un rappel que d'autres
               sources existent, et que leur recherche revient à l'expert. -->
          <div class="card card--flat" style="border-top:3px solid var(--border-strong)">
            <h4><i class="fa-solid fa-magnifying-glass-dollar"></i> Autres sources de financements</h4>
            <p class="text-xs text-muted" style="margin:6px 0 12px">
              Selon le profil et les paramètres de la structure, d'autres sources — ponctuelles ou
              récurrentes — peuvent être mobilisables en complément des guichets ci-contre.
              ${expert
                ? "Cette recherche vous revient : ajoutez-les au fil de vos découvertes."
                : "Votre référent ElodiaTech identifie ces opportunités au fil du dossier."}
            </p>
            ${expert ? `
              <button class="btn btn--sm" data-action="ajouter-financement" data-autre="1">
                <i class="fa-solid fa-plus"></i> Autres financements
              </button>` : ''}
          </div>
        </div>
      </div>

      <!-- Les demandes en cours -->
      <div class="card">
        <div class="card__head">
          <h3 class="card__title"><i class="fa-solid fa-file-invoice-dollar"></i> Demandes déposées</h3>
        </div>
        ${liste.length ? `
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Guichet / source</th><th>Montant</th><th>Statut</th><th>Échéance</th>${expert ? '<th></th>' : ''}</tr></thead>
            <tbody>
              ${liste.map((f) => {
                const st = STATUTS_FINANCEMENT[f.statut] || STATUTS_FINANCEMENT.etude;
                return `<tr>
                  <td class="table__strong">${esc(f.source)}</td>
                  <td class="mono">${esc(euros(f.montant))}</td>
                  <td>${badge(st.label, st.couleur)}</td>
                  <td class="table__muted">${esc(Dates.format(f.echeance))}</td>
                  ${expert ? `<td><button class="btn btn--ghost btn--sm" data-action="cycle-financement" data-id="${esc(f.id)}" title="Faire évoluer le statut"><i class="fa-solid fa-rotate"></i></button></td>` : ''}
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>` : empty('Aucune demande enregistrée',
                        expert ? "Les demandes apparaîtront ici dès leur montage."
                               : "Votre référent déposera les demandes dès que le dossier sera complet.",
                        'fa-solid fa-sack-dollar')}
      </div>

      ${lienPrestationsLot('LC')}
    </section>`;
  },
  /* ====================== CONVENTIONS & PARTENARIATS ====================== */
  partenariats() {
    const expert = Store.estExpert();
    const liste = Store.liste('partenaires');
    const prestas = Store.prestations().filter((p) => p.lot === 'LD');
    let n = 0;

    return `
    <section class="view stack">
      <div class="card">
        <div class="card__head">
          <div>
            <h2 class="card__title"><i class="fa-solid fa-handshake"></i> Conventions & partenariats</h2>
            <p class="card__subtitle">Collectivités, établissements de santé et acteurs de la prévention du territoire.</p>
            ${bandeauFormule('LD')}
          </div>
          ${expert ? `<button class="btn btn--primary btn--sm" data-action="ajouter-partenaire"><i class="fa-solid fa-plus"></i> Ajouter un partenaire</button>` : ''}
        </div>

        ${liste.length ? `
        <div class="stack-xs">
          ${liste.map((p) => {
            const st = STATUTS_PARTENAIRE[p.statut] || STATUTS_PARTENAIRE.a_faire;
            // La convention est rattachée au partenaire par le champ `piece`.
            const conventions = piecesDePrestation(`PART:${p.id}`);
            const signee = p.statut === 'signe';

            return `<div class="file-row" style="flex-wrap:wrap">
                <div class="file-icon" style="color:var(--brand-500)"><i class="fa-solid fa-handshake-angle"></i></div>
                <div class="grow" style="min-width:180px">
                  <div class="text-sm fw-800">${esc(p.nom)}</div>
                  <div class="text-xs text-muted">${esc(p.type)}</div>
                </div>
                ${badge(st.label, st.couleur)}

                ${signee
                  ? ''
                  // Le libellé ne redit pas le badge : il nomme le geste à faire.
                  : `<button class="btn btn--sm" data-action="aller" data-route="signatures">
                       <i class="fa-solid fa-file-signature"></i> Acte à signer
                     </button>`}

                ${conventions.length
                  ? `${boutonApercu(conventions[0].url, conventions[0].nom, 'Visualiser')}
                     ${boutonTelechargement(conventions[0].url)}`
                  : `<span class="text-xs text-muted"><i class="fa-solid fa-circle-info"></i> Aucune convention déposée</span>`}

                ${expert ? `
                  <button class="btn btn--ghost btn--sm" data-action="deposer-convention" data-id="${esc(p.id)}"
                          title="Déposer la convention dans le Drive">
                    <i class="fa-solid fa-cloud-arrow-up"></i>
                  </button>
                  <button class="btn btn--ghost btn--sm" data-action="cycle-partenaire" data-id="${esc(p.id)}" title="Faire évoluer le statut">
                    <i class="fa-solid fa-rotate"></i>
                  </button>

                  <div class="field" style="flex-basis:100%;margin-top:8px">
                    <label class="field__label" for="lien-part-${esc(p.id)}">Lien de la convention en ligne</label>
                    <div class="input-group">
                      <input type="url" id="lien-part-${esc(p.id)}" class="input input--mono"
                             data-lien-partenaire="${esc(p.id)}"
                             value="${esc(conventions.length ? conventions[0].url : '')}"
                             placeholder="https://docs.google.com/…">
                      <button class="btn btn--sm" data-action="enregistrer-lien-partenaire" data-id="${esc(p.id)}"
                              title="Enregistrer le lien">
                        <i class="fa-solid fa-floppy-disk"></i>
                      </button>
                    </div>
                  </div>` : ''}
              </div>`;
          }).join('')}
        </div>` : empty('Aucun partenaire', 'Les conventions apparaîtront ici au fil de leur signature.', 'fa-solid fa-handshake')}
      </div>

      ${lienPrestationsLot('LD')}
    </section>`;
  },

  /* ====================== INFORMATIONS DU PROJET ====================== */
  questionnaire(filtres = {}) {
    const expert = Store.estExpert();
    const projet = Store.projet();
    const global = Store.completudeQuestionnaire();
    const q = Store.questionnaire();
    // Une rubrique à la fois : celle choisie, sinon la première incomplète.
    const courante = QUESTIONNAIRE.find((r) => r.id === filtres.rub)
      || QUESTIONNAIRE.find((r) => Store.completudeRubrique(r).pct < 100) || QUESTIONNAIRE[0];
    const rang = QUESTIONNAIRE.indexOf(courante);
    const precedente = QUESTIONNAIRE[rang - 1];
    const suivante = QUESTIONNAIRE[rang + 1];

    return `
    <section class="view stack">
      <div class="card">
        <div class="card__head">
          <div>
            <h2 class="card__title"><i class="fa-solid fa-clipboard-list"></i> Informations du projet</h2>
            <p class="card__subtitle">${expert
              ? `Les informations fournies par ${esc(projet.client?.nom || 'le client')} pour la rédaction du projet de santé. Vous pouvez les compléter.`
              : 'Ces informations servent à rédiger votre projet de santé. Renseignez chaque rubrique puis cliquez sur « Enregistrer » ; vous pouvez revenir les modifier à tout moment.'}</p>
          </div>
        </div>
        <div class="progress-row">
          <span class="progress-row__label">Éléments attendus renseignés</span>
          <span class="progress-row__value">${global.pct} %</span>
        </div>
        ${progressBar(global.pct, 'lg')}
        <div class="q-sommaire">
          ${QUESTIONNAIRE.map((r) => {
            const c = Store.completudeRubrique(r);
            const ton = c.pct >= 100 ? 'ok' : (q[r.id] ? 'warn' : 'muted');
            return `<button class="q-puce q-puce--${ton} ${r.id === courante.id ? 'is-active' : ''}" data-action="q-rubrique" data-rub="${esc(r.id)}"
              ${r.id === courante.id ? 'aria-current="step"' : ''}><i class="${esc(r.icone)}"></i> ${esc(r.titre)}
              <span>${c.pct >= 100 ? '<i class="fa-solid fa-check"></i>' : `${c.faits}/${c.total}`}</span></button>`;
          }).join('')}
        </div>
      </div>

      ${[courante].map((r) => {
        const entree = q[r.id];
        const valeurs = entree?.donnees || {};
        const c = Store.completudeRubrique(r);
        const maj = entree?.majLe
          ? `Enregistré le ${esc(Dates.format(entree.majLe.slice(0, 10)))} par ${entree.majPar === 'client' ? (expert ? 'le client' : 'vous') : 'ElodiaTech'}`
          : 'Pas encore renseigné';
        return `<div class="card" id="q-${esc(r.id)}">
          <div class="card__head">
            <div>
              <h3 class="card__title"><i class="${esc(r.icone)}"></i> ${esc(r.titre)}</h3>
              <p class="card__subtitle">${esc(r.aide)}</p>
            </div>
            ${c.pct >= 100 ? badge('Complet', 'ok', 'fa-solid fa-check') : badge(`${c.faits}/${c.total} attendus`, 'warn')}
          </div>
          <div class="grid grid-2">${r.champs.map((ch) => champQuestionnaire(r, ch, valeurs)).join('')}</div>
          <div class="row-between" style="margin-top:14px">
            <span class="text-xs text-muted"><i class="fa-regular fa-clock"></i> ${maj} · rubrique ${rang + 1} / ${QUESTIONNAIRE.length}</span>
            <span class="row-tight">
              ${precedente ? `<button class="btn btn--sm" data-action="q-enregistrer" data-rub="${esc(r.id)}" data-aller="${esc(precedente.id)}">
                <i class="fa-solid fa-arrow-left"></i> ${esc(precedente.titre)}</button>` : ''}
              <button class="btn btn--sm ${suivante ? '' : 'btn--primary'}" data-action="q-enregistrer" data-rub="${esc(r.id)}">
                <i class="fa-solid fa-floppy-disk"></i> Enregistrer</button>
              ${suivante ? `<button class="btn btn--primary btn--sm" data-action="q-enregistrer" data-rub="${esc(r.id)}" data-aller="${esc(suivante.id)}">
                Enregistrer et continuer <i class="fa-solid fa-arrow-right"></i></button>` : ''}
            </span>
          </div>
        </div>`;
      }).join('')}
    </section>`;
  },

  /* ====================== PRESTATAIRES & OUTILS ====================== */
  prestataires() {
    const expert = Store.estExpert();
    const prestas = Store.prestations().filter((p) => p.lot === 'LE');
    const annuaire = Store.state.prestataires || [];
    let n = 0;

    // Tri par métier puis par nom : l'annuaire reste lisible en s'étoffant.
    const tries = annuaire.slice().sort((a, b) =>
      (a.metier || '').localeCompare(b.metier || '') || (a.nom || '').localeCompare(b.nom || ''));

    return `
    <section class="view stack">
      <div class="card">
        <div class="card__head">
          <div>
            <h2 class="card__title"><i class="fa-solid fa-screwdriver-wrench"></i> Prestataires & outils métier</h2>
            <p class="card__subtitle">
              ${expert
                ? "Votre annuaire de partenaires, partagé entre tous vos dossiers."
                : 'Les partenaires que votre référent ElodiaTech peut mobiliser sur votre projet.'}
            </p>
            ${bandeauFormule('LE')}
          </div>
          ${expert ? `
            <button class="btn btn--primary btn--sm" data-action="fiche-prestataire">
              <i class="fa-solid fa-plus"></i> Ajouter un prestataire
            </button>` : ''}
        </div>

        ${tries.length ? `
          <div class="grid grid-3">
            ${tries.map((v) => `
              <div class="card card--flat" style="display:flex;flex-direction:column">
                <div class="spread" style="margin-bottom:8px">
                  <span class="badge badge--${v.lot === 'LF' ? 'purple' : 'brand'}">${esc(v.metier || 'Prestataire')}</span>
                  ${expert ? `
                    <span class="row-tight" style="gap:2px">
                      <button class="btn btn--ghost btn--sm" data-action="fiche-prestataire" data-id="${esc(v.id)}" title="Modifier">
                        <i class="fa-solid fa-pen"></i>
                      </button>
                      <button class="btn btn--ghost btn--sm" data-action="supprimer-prestataire" data-id="${esc(v.id)}" title="Retirer de l'annuaire">
                        <i class="fa-solid fa-trash"></i>
                      </button>
                    </span>` : ''}
                </div>
                <h4>${esc(v.nom)}</h4>
                <p class="text-xs text-muted" style="margin-top:4px">${esc(v.specialite)}</p>
                <div class="mt-auto" style="padding-top:10px">
                  ${v.contact ? `
                    <a class="text-xs" href="mailto:${esc(v.contact)}" style="display:block">
                      <i class="fa-solid fa-envelope"></i> ${esc(v.contact)}
                    </a>` : ''}
                  ${v.tel ? `
                    <a class="text-xs" href="tel:${esc(String(v.tel).replace(/[^0-9+]/g, ''))}" style="display:block;margin-top:4px">
                      <i class="fa-solid fa-phone"></i> ${esc(v.tel)}
                    </a>` : ''}
                </div>
              </div>`).join('')}
          </div>`
          : empty('Annuaire vide',
                  expert ? 'Ajoutez vos partenaires : expert-comptable, éditeurs, architectes…'
                         : 'Aucun prestataire référencé pour le moment.',
                  'fa-solid fa-screwdriver-wrench')}
      </div>

      ${lienPrestationsLot('LE')}
    </section>`;
  },

  /* ====================== IMMOBILIER (option) ====================== */
  immobilier() {
    const projet = Store.projet();
    const expert = Store.estExpert();

    return `
    <section class="view stack">
      <div class="card">
        <div class="card__head">
          <div>
            <h2 class="card__title"><i class="fa-solid fa-building-circle-check"></i> Immobilier, locaux & conformité ERP</h2>
            <p class="card__subtitle">Localisation, intervenants du chantier et cahier des charges d'aménagement.</p>
            <div class="row-tight text-xs text-muted">
              <span class="badge badge--neutre"><i class="fa-solid fa-puzzle-piece"></i> Module optionnel</span>
              <span><i class="fa-solid fa-ruler-combined"></i> ${esc(projet.surface || 0)} m²</span>
            </div>
          </div>
          ${expert ? `<button class="btn btn--sm btn--danger" data-action="desactiver-immobilier"><i class="fa-solid fa-eye-slash"></i> Désactiver le module</button>` : ''}
        </div>

        <div class="grid grid-sidebar">
          <div>
            <h3 class="section-title"><i class="fa-solid fa-location-dot"></i> Localisation du site</h3>
            <div id="map" role="img" aria-label="Carte de localisation du site du projet"></div>
            <p class="text-xs text-muted" style="margin-top:8px"><i class="fa-solid fa-map-pin"></i> ${esc(projet.adresse || 'Adresse non renseignée')}</p>
          </div>

          <div>
            <h3 class="section-title"><i class="fa-solid fa-users-gear"></i> Intervenants du projet</h3>
            <div class="stack-xs">
              ${Store.state.intervenantsImmo.map((i) => {
                const st = STATUTS[i.statut] || STATUTS.a_faire;
                return `<div class="file-row">
                    <div class="file-icon"><i class="${esc(i.icone)}"></i></div>
                    <div class="grow text-sm fw-800">${esc(i.etape)}</div>
                    ${badge(st.label, st.couleur)}
                  </div>`;
              }).join('')}
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card__head">
          <div>
            <h3 class="card__title"><i class="fa-solid fa-clipboard-list"></i> Cahier des charges ElodiaTech</h3>
            <p class="card__subtitle">19 critères réglementaires et techniques applicables aux MSP et centres de santé.</p>
          </div>
          <span class="badge badge--brand">${CAHIER_ERP.reduce((s, g) => s + g.criteres.length, 0)} critères</span>
        </div>
        <div class="grid grid-4">
          ${CAHIER_ERP.map((g) => `
            <div class="card card--flat" style="border-top:3px solid ${esc(g.couleur)}">
              <div class="text-xs fw-800" style="color:${esc(g.couleur)};text-transform:uppercase;letter-spacing:.06em;margin-bottom:10px">
                <i class="${esc(g.icone)}"></i> ${esc(g.groupe)}
              </div>
              <ul class="offre__list">
                ${g.criteres.map((c) => `<li><i class="fa-solid fa-square-check"></i> <span>${esc(c)}</span></li>`).join('')}
              </ul>
            </div>`).join('')}
        </div>
      </div>
    </section>`;
  },

  /* ====================== IDENTITÉ VISUELLE & WEB ====================== */
  identite() {
    const projet = Store.projet();
    const expert = Store.estExpert();
    const prestas = Store.prestations().filter((p) => p.lot === 'LF');
    let n = 0;

    return `
    <section class="view stack">
      <div class="card">
        <div class="card__head">
          <div>
            <h2 class="card__title"><i class="fa-solid fa-palette"></i> Identité visuelle & présence en ligne</h2>
            <p class="card__subtitle">Logo, charte graphique, déclinaisons et site internet professionnel de la structure.</p>
            ${bandeauFormule('LF')}
          </div>
        </div>

        <div class="card card--flat">
          <h3 class="section-title"><i class="fa-solid fa-globe"></i> Site internet</h3>
          ${expert ? `
            <div class="field">
              <label class="field__label" for="site-url">Adresse du site publié</label>
              <div class="input-group">
                <input type="url" id="site-url" class="input input--mono" value="${esc(projet.siteUrl || '')}" placeholder="https://…">
                <button class="btn btn--primary" data-action="enregistrer-site"><i class="fa-solid fa-floppy-disk"></i> Enregistrer</button>
              </div>
            </div>` : ''}
          <div class="row-tight" style="margin-top:12px">
            ${urlSure(projet.siteUrl)
              ? `<a class="btn btn--primary" href="${esc(urlSure(projet.siteUrl))}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-arrow-up-right-from-square"></i> Visiter le site</a>`
              : badge('Site non encore publié', 'neutre', 'fa-solid fa-hourglass-half')}
          </div>
        </div>
      </div>

      ${lienPrestationsLot('LF')}
    </section>`;
  },

  /* ====================== DÉPLOIEMENT ====================== */
  deploiement() {
    const prestas = Store.prestations().filter((p) => p.lot === 'LG');
    const evts = Store.liste('evenements').filter((e) => ['formation', 'jalon'].includes(e.type));
    let n = 0;

    return `
    <section class="view stack">
      <div class="card">
        <div class="card__head">
          <div>
            <h2 class="card__title"><i class="fa-solid fa-rocket"></i> Déploiement & coordination</h2>
            <p class="card__subtitle">Installation des outils, formation de l'équipe et coordination jusqu'à l'ouverture.</p>
            ${bandeauFormule('LG')}
          </div>
        </div>
        ${evts.length ? `
          <div class="timeline">
            ${evts.map((e) => `
              <div class="timeline__item">
                <div class="timeline__dot"><i class="fa-solid fa-${e.type === 'formation' ? 'chalkboard-user' : 'flag'}"></i></div>
                <div>
                  <div class="timeline__date">${esc(Dates.format(e.date))}</div>
                  <div class="timeline__title">${esc(e.titre)}</div>
                  <div class="timeline__desc">${esc([e.heure, e.lieu].filter(Boolean).join(' · '))}</div>
                </div>
              </div>`).join('')}
          </div>` : empty('Aucun jalon de déploiement', 'Les formations et jalons apparaîtront ici.', 'fa-solid fa-rocket')}
      </div>

      ${lienPrestationsLot('LG')}
    </section>`;
  },

  /* ====================== COFFRE-FORT DOCUMENTAIRE ====================== */
  documents(filtres = {}) {
    const projet = Store.projet();
    const expert = Store.estExpert();
    let docs = Store.liste('documents');
    if (filtres.cat) docs = docs.filter((d) => d.cat === filtres.cat);
    if (filtres.q) docs = docs.filter((d) => d.nom.toLowerCase().includes(filtres.q.toLowerCase()));

    // Le dépôt direct suppose un script relié : sans lui, aucun dossier Drive
    // où écrire. Le référencement par lien, lui, marche toujours.
    const depotDirect = Store.ecritureActive();

    return `
    <section class="view stack">
      <div class="card">
        <div class="card__head">
          <div>
            <h2 class="card__title"><i class="fa-solid fa-folder-open"></i> Documents</h2>
            <p class="card__subtitle">Ensemble des pièces du dossier, synchronisées avec le dossier Drive du projet.</p>
          </div>
          <div class="row-tight">
            ${urlSure(projet.driveUrl)
              ? `<a class="btn btn--sm" href="${esc(urlSure(projet.driveUrl))}" target="_blank" rel="noopener noreferrer">
                   <i class="fa-brands fa-google-drive"></i> Ouvrir le Drive du projet
                 </a>`
              : ''}
            <button class="btn btn--sm" data-action="ajouter-document">
              <i class="fa-solid fa-link"></i> Référencer un lien
            </button>
            ${depotDirect ? `
              <button class="btn btn--primary btn--sm" data-action="televerser-documents">
                <i class="fa-solid fa-cloud-arrow-up"></i> Déposer des fichiers
              </button>` : ''}
          </div>
        </div>

        <div class="card card--flat" style="margin-bottom:var(--sp-4);border-color:color-mix(in srgb, var(--info-500) 35%, transparent)">
          <div class="row">
            <i class="fa-brands fa-google-drive" style="font-size:1.3rem;color:var(--info-500)"></i>
            <p class="text-sm text-soft grow">
              ${depotDirect
                ? `« Déposer des fichiers » ouvre l'explorateur de votre ordinateur : les fichiers choisis
                   partent directement dans le sous-dossier Drive de leur catégorie, et sont référencés ici
                   dans le même geste. ${expert ? 'Le client dispose du même bouton.' : "Votre référent ElodiaTech y a accès aussitôt."}`
                : (urlSure(projet.driveUrl)
                    ? `Déposez vos fichiers dans le dossier Drive du projet, dans le sous-dossier correspondant à leur catégorie,
                       puis référencez-les ici pour qu'ils apparaissent dans le suivi. ${expert ? 'Le client dispose des mêmes accès.' : "Votre référent ElodiaTech reçoit la notification du dépôt."}`
                    : "Le dossier Drive de ce projet n'est pas encore renseigné. Vous pouvez déjà référencer un document en collant son lien de partage.")}
            </p>
          </div>
        </div>

        <div class="row" style="margin-bottom:var(--sp-4)">
          <div class="grow" style="max-width:320px">
            <input type="search" id="doc-q" placeholder="Rechercher un document…" value="${esc(filtres.q || '')}" aria-label="Rechercher un document">
          </div>
          <select id="doc-cat" style="max-width:220px" aria-label="Filtrer par catégorie">
            <option value="">Toutes les catégories</option>
            ${CATEGORIES_DOC.map((c) => `<option value="${esc(c)}" ${filtres.cat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
          </select>
        </div>

        ${docs.length ? `
          <div class="stack-xs">
            ${docs.map((d) => `
              <div class="file-row">
                <div class="file-icon ${CLASSES_FICHIER[d.type] || ''}"><i class="fa-solid ${iconeFichier(d.type)}"></i></div>
                <div class="grow">
                  <div class="text-sm fw-800 truncate">${esc(d.nom)}</div>
                  <div class="text-xs text-muted">${esc(d.cat)} · ${esc(d.taille || '')} · déposé le ${esc(Dates.format(d.date))} par ${esc(d.auteur || '—')}</div>
                </div>
                ${urlSure(d.url)
                  ? `${boutonApercu(d.url, d.nom)}
                     <a class="btn btn--ghost btn--sm" href="${esc(urlSure(d.url))}" target="_blank" rel="noopener noreferrer"
                        aria-label="Ouvrir ${esc(d.nom)} dans un nouvel onglet" title="Ouvrir dans un nouvel onglet">
                       <i class="fa-solid fa-arrow-up-right-from-square"></i>
                     </a>`
                  : `<button class="btn btn--sm" data-action="apercu-document" data-id="${esc(d.id)}"><i class="fa-solid fa-eye"></i> Aperçu</button>`}
                ${expert ? `<button class="btn btn--ghost btn--sm" data-action="supprimer-document" data-id="${esc(d.id)}" aria-label="Supprimer ${esc(d.nom)}"><i class="fa-solid fa-trash"></i></button>` : ''}
              </div>`).join('')}
          </div>` : empty('Aucun document', "Aucun document ne correspond à votre recherche.", 'fa-solid fa-folder-open')}
      </div>
    </section>`;
  },

  /* ====================== SIGNATURES ====================== */
  signatures() {
    const expert = Store.estExpert();
    // La signature interne a sa propre carte (expert) : on ne la répète pas dans la liste du parapheur.
    const liste = Store.liste('signatures').filter((x) => !(expert && Store.circuitSignature(x) === 'interne'));
    const enAttente = liste.filter((s) => s.statut === 'a_signer');
    const signes = liste.filter((s) => s.statut === 'signe');

    const carte = (s) => {
      const st = STATUTS_SIGNATURE[s.statut] || STATUTS_SIGNATURE.a_signer;
      const lien = urlSure(s.url);
      return `<div class="card card--flat" ${s.statut === 'a_signer' ? 'style="border-color:color-mix(in srgb, var(--warn-500) 45%, transparent)"' : ''}>
          <div class="row-tight" style="justify-content:space-between;margin-bottom:8px">
            ${badge(st.label, st.couleur, st.icone)}
            ${s.date ? `<span class="text-xs text-muted">${esc(Dates.format(s.date))}</span>` : ''}
          </div>
          <h4>${esc(s.titre)}</h4>
          <p class="text-xs text-muted" style="margin:4px 0 12px">${esc(s.desc)}</p>
          ${s.piece ? `<div style="margin-bottom:8px">${pastillePiece(s.piece)}</div>` : ''}
          ${expert && s.statut === 'a_signer' && urlSure(s.url) ? `<p class="text-xs ${Store.parapheurARelancer(s) ? 'text-warn' : 'text-muted'}" style="margin:0 0 8px">
              ${s.envoye ? `<i class="fa-solid fa-paper-plane"></i> Envoyé au client le ${esc(Dates.format(s.envoye))}${s.relance ? `, relancé le ${esc(Dates.format(s.relance))}` : ''}${Store.parapheurARelancer(s) ? ' : à relancer' : ''}`
                         : '<i class="fa-solid fa-envelope"></i> Lien pas encore envoyé au client'}</p>` : ''}
          ${expert ? `
            <div class="field" style="margin-bottom:10px">
              <label class="field__label">Lien du parapheur électronique</label>
              <div class="input-group">
                <input type="url" class="input input--mono" data-sig-url="${esc(s.id)}" value="${esc(s.url || '')}" placeholder="https://…">
                <button class="btn btn--sm" data-action="enregistrer-signature" data-id="${esc(s.id)}"><i class="fa-solid fa-floppy-disk"></i></button>
              </div>
            </div>` : ''}
          <div class="row-tight">
            ${s.statut === 'a_signer'
              ? (lien
                  // La signature elle-même s'ouvre en propre : un parapheur a
                  // besoin de toute la fenêtre pour authentifier le signataire.
                  ? `<a class="btn btn--primary btn--sm" href="${esc(lien)}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-pen-nib"></i> Signer le document</a>`
                  : badge('Parapheur en préparation', 'neutre', 'fa-solid fa-hourglass-half'))
              : (lien
                  ? `${boutonApercu(lien, s.titre, "Consulter l'original signé")}
                     <a class="btn btn--ghost btn--sm" href="${esc(lien)}" target="_blank" rel="noopener noreferrer"
                        aria-label="Ouvrir ${esc(s.titre)} dans un nouvel onglet" title="Ouvrir dans un nouvel onglet">
                       <i class="fa-solid fa-arrow-up-right-from-square"></i>
                     </a>`
                  : `<button class="btn btn--sm" data-action="apercu-signature" data-id="${esc(s.id)}"><i class="fa-solid fa-eye"></i> Consulter</button>`)}
            ${expert && s.statut === 'a_signer' && lien
              ? `<button class="btn btn--sm ${Store.parapheurARelancer(s) ? 'btn--primary' : ''}" data-action="sig-parapheur-courriel" data-id="${esc(s.id)}"><i class="fa-solid fa-envelope"></i> ${s.envoye ? 'Relancer le client' : 'Écrire au client'}</button>` : ''}
            ${expert && s.statut === 'a_signer'
              ? `<button class="btn btn--ok btn--sm" data-action="marquer-signe" data-id="${esc(s.id)}"><i class="fa-solid fa-check"></i> Marquer comme signé</button>` : ''}
          </div>
        </div>`;
    };

    return `
    <section class="view stack">
      ${expert ? carteSignaturesInternes(Store.ecritureActive()) : ''}
      <div class="card">
        <div class="card__head">
          <div>
            <h2 class="card__title"><i class="fa-solid fa-file-signature"></i> Validation & signatures électroniques</h2>
            <p class="card__subtitle">
              ${expert
                ? "Déposez ici les liens des parapheurs créés pour chaque acte : le client y accède directement depuis son espace."
                : "Les actes de votre dossier sont signés électroniquement. Chaque document signé est horodaté puis archivé dans vos Documents."}
            </p>
          </div>
          <div class="row-tight">
            ${badge(`${enAttente.length} en attente`, enAttente.length ? 'warn' : 'neutre')}
            ${badge(`${signes.length} signé${signes.length > 1 ? 's' : ''}`, 'ok')}
          </div>
        </div>

        ${expert ? `
          <div class="card card--flat" style="border-left:3px solid var(--brand-500);margin-bottom:var(--sp-4)">
            <div class="row" style="align-items:flex-start">
              <div class="file-icon" style="color:var(--brand-500);width:44px;height:44px;font-size:1.1rem">
                <i class="${esc(PARAPHEUR.icone)}"></i>
              </div>
              <div class="grow" style="min-width:0">
                <div class="row-tight" style="margin-bottom:2px">
                  <strong class="text-sm">Parapheur — ${esc(PARAPHEUR.nom)}</strong>
                  ${badge('Réservé à ElodiaTech', 'neutre', 'fa-solid fa-lock')}
                </div>
                <p class="text-xs text-muted">${esc(PARAPHEUR.desc)}</p>
                <div class="row-tight" style="margin-top:10px">
                  <a class="btn btn--primary btn--sm" href="${esc(urlSure(PARAPHEUR.url))}" target="_blank" rel="noopener noreferrer">
                    <i class="fa-solid fa-arrow-up-right-from-square"></i> Ouvrir le parapheur
                  </a>
                  <span class="text-xs text-muted">
                    S'ouvre dans un onglet : le parapheur interdit l'affichage intégré.
                  </span>
                </div>
                <p class="text-xs text-muted" style="margin-top:10px">
                  Une fois la demande créée, collez le lien de signature dans l'acte correspondant
                  ci-dessous : il apparaît aussitôt dans l'espace du client.
                </p>
              </div>
            </div>
          </div>` : ''}

        <div class="card card--flat" style="border-color:color-mix(in srgb, var(--info-500) 35%, transparent);margin-bottom:var(--sp-4)">
          <div class="row">
            <i class="fa-solid fa-shield-halved" style="font-size:1.3rem;color:var(--info-500)"></i>
            <p class="text-sm text-soft grow">
              La signature s'effectue sur un parapheur électronique après authentification du signataire.
              Chaque acte signé fait l'objet d'un certificat d'horodatage conforme au règlement eIDAS,
              puis l'original est archivé dans l’espace Documents du projet.
            </p>
          </div>
        </div>

        ${enAttente.length ? `
          <h3 class="section-title"><i class="fa-solid fa-pen-nib"></i> En attente de signature</h3>
          <div class="grid grid-3" style="margin-bottom:var(--sp-5)">${enAttente.map(carte).join('')}</div>` : ''}

        ${signes.length ? `
          <h3 class="section-title"><i class="fa-solid fa-circle-check"></i> Actes signés & archivés</h3>
          <div class="grid grid-3">${signes.map(carte).join('')}</div>` : ''}

        ${!liste.length ? empty('Aucun acte', "Aucun document n'est encore soumis à signature.", 'fa-solid fa-file-signature') : ''}
      </div>
    </section>`;
  },

  /* La vue « Livrables » a été retirée : la feuille de route porte déjà chaque
     livrable, son statut et son lien. Deux écrans pour la même information
     entretenaient le doute sur celui qui faisait foi. Le lien d'un livrable
     s'enregistre depuis « Détail » sur la prestation.
     ---------------------------------------------------------------------- */

  /* ====================== MESSAGERIE ====================== */
  messagerie() {
    const projet = Store.projet();
    const expert = Store.estExpert();
    const msgs = Store.liste('messages');
    const interlocuteur = expert ? projet.client.nom : projet.consultant.nom;

    return `
    <section class="view stack">
      <div class="card">
        <div class="card__head">
          <div>
            <h2 class="card__title"><i class="fa-solid fa-comments"></i> Messagerie du projet</h2>
            <p class="card__subtitle">Échanges avec ${esc(interlocuteur)} — historique conservé dans le dossier.</p>
          </div>
          <span class="badge badge--ok"><span class="dot" style="background:var(--ok-500)"></span> En ligne</span>
        </div>

        <div class="chat" id="chat">
          ${msgs.length ? msgs.map((m) => {
            const sortant = (expert && m.role === 'expert') || (!expert && m.role === 'client');
            return `<div class="msg ${sortant ? 'msg--out' : ''}">
                <div class="avatar ${m.role === 'expert' ? 'avatar--admin' : ''}">${esc(initiales(m.auteur))}</div>
                <div>
                  ${!sortant ? `<div class="msg__author">${esc(m.auteur)}</div>` : ''}
                  <div class="msg__bubble">
                    ${esc(m.texte)}
                    <span class="msg__time">${esc(Dates.format(m.date.slice(0, 10)))}</span>
                  </div>
                </div>
              </div>`;
          }).join('') : `<div class="empty" style="margin:auto"><i class="fa-solid fa-comments"></i>
              <div class="empty__title">Aucun message</div>
              <div class="empty__text">Démarrez la conversation avec votre ${expert ? 'client' : 'référent'}.</div></div>`}
        </div>

        <form id="form-message" class="row" style="margin-top:var(--sp-3);flex-wrap:nowrap">
          <input type="text" id="message-input" class="grow" placeholder="Écrire un message…" required maxlength="1000" autocomplete="off" aria-label="Votre message">
          <button type="submit" class="btn btn--primary"><i class="fa-solid fa-paper-plane"></i> Envoyer</button>
        </form>
      </div>
    </section>`;
  },

  /* ====================== PLANNING ====================== */
  planning(filtres = {}) {
    const expert = Store.estExpert();

    // Vue consolidée du portefeuille, réservée à l'expert.
    if (expert && filtres.portee === 'tous') return Views._planningGlobal(filtres);

    const evts = Store.liste('evenements').slice().sort((a, b) => a.date.localeCompare(b.date));
    const prestas = Store.prestationsApplicables()
      .filter((p) => p.etat.statut !== 'valide' && p.etat.echeance)
      .sort((a, b) => a.etat.echeance.localeCompare(b.etat.echeance))
      .slice(0, 8);

    const parMois = {};
    evts.forEach((e) => {
      const cle = e.date.slice(0, 7);
      (parMois[cle] = parMois[cle] || []).push(e);
    });


    return `
    <section class="view stack">
      <div class="card">
        <div class="card__head">
          <div>
            <h2 class="card__title"><i class="fa-solid fa-calendar-days"></i> Rendez-vous et réunions</h2>
            <p class="card__subtitle">Rendez-vous, jalons réglementaires et dates de livraison.</p>
          </div>
          <div class="row-tight">
            ${expert ? Views._basculePortee('projet') : ''}
            ${expert ? `
              <button class="btn btn--primary btn--sm" data-action="programmer-echange">
                <i class="fa-solid fa-comments"></i> Programmer un échange
              </button>
              <button class="btn btn--sm" data-action="ajouter-evenement">
                <i class="fa-solid fa-flag"></i> Jalon ou livraison
              </button>` : ''}
          </div>
        </div>

        ${Object.keys(parMois).length ? Object.keys(parMois).sort().map((mois) => `
          <div style="margin-bottom:var(--sp-5)">
            <h3 class="section-title">
              <i class="fa-solid fa-calendar"></i>
              ${esc(new Date(mois + '-01T00:00:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }))}
            </h3>
            <div class="stack-xs">
              ${parMois[mois].map((e) => {
                const j = Dates.daysUntil(e.date);
                const passe = j !== null && j < 0;
                const echange = estUnEchange(e.type);
                const canal = CANAUX[e.canal];
                const typeEvt = TYPES_EVENEMENT[e.type] || TYPES_EVENEMENT.jalon;

                return `<div class="file-row" ${passe ? 'style="opacity:.6"' : ''}>
                    <div class="file-icon" style="color:var(--brand-500)">
                      <i class="${esc(echange && canal ? canal.icone : typeEvt.icone)}"></i>
                    </div>
                    <div class="grow" style="min-width:0">
                      <div class="text-sm fw-800">${esc(e.titre)}</div>
                      <div class="text-xs text-muted">
                        ${echange && canal ? esc(canal.label) + ' · ' : ''}${esc(Dates.formatLong(e.date))}${e.heure ? ' · ' + esc(e.heure) : ''}${e.lieu ? ' · ' + esc(e.lieu) : ''}
                      </div>
                    </div>
                    ${passe ? '' : boutonEchange(e)}
                    ${passe ? badge('Passé', 'neutre') : badge(j === 0 ? "Aujourd'hui" : `J-${j}`, j <= 7 ? 'warn' : 'brand')}
                    ${expert && passe && echange
                      ? `<button class="btn btn--sm" data-action="cr-depuis-evenement" data-id="${esc(e.id)}">
                           <i class="fa-solid fa-pen"></i> Compte rendu
                         </button>` : ''}
                    ${expert ? `<button class="btn btn--ghost btn--sm" data-action="supprimer-evenement" data-id="${esc(e.id)}" aria-label="Supprimer ${esc(e.titre)}"><i class="fa-solid fa-trash"></i></button>` : ''}
                  </div>`;
              }).join('')}
            </div>
          </div>`).join('') : empty('Aucun événement', 'Le planning est vide.', 'fa-solid fa-calendar')}
      </div>

      <p class="text-xs text-muted"><i class="fa-solid fa-circle-info"></i> Les échéances des étapes du projet sont dans la
        <a href="#" data-action="aller" data-route="feuille-route">Feuille de route</a>.</p>
    </section>`;
  },

  /** Bascule « ce projet » / « tous les projets » du planning. */
  _basculePortee(active) {
    return `
      <div class="segmented" role="group" aria-label="Portée du planning">
        <button class="${active === 'projet' ? 'is-active' : ''}" data-action="portee-planning" data-portee="projet">
          <i class="fa-solid fa-folder-open"></i> Ce projet
        </button>
        <button class="${active === 'tous' ? 'is-active' : ''}" data-action="portee-planning" data-portee="tous">
          <i class="fa-solid fa-layer-group"></i> Tous les projets
        </button>
      </div>`;
  },

  /** Planning consolidé du portefeuille. */
  _planningGlobal(filtres = {}) {
    let entrees = Store.planningGlobal();

    if (filtres.projet) entrees = entrees.filter((e) => e.projetId === filtres.projet);
    if (filtres.masquerPasse !== false) {
      const aujourdhui = Dates.today();
      entrees = entrees.filter((e) => e.date >= aujourdhui);
    }

    const parMois = {};
    entrees.forEach((e) => { (parMois[e.date.slice(0, 7)] = parMois[e.date.slice(0, 7)] || []).push(e); });

    const couleurProjet = {};
    Store.state.projets.forEach((p) => { couleurProjet[p.id] = FORMULES[p.formule].couleur; });

    const icones = { echange: 'fa-comments', reunion: 'fa-comments', jalon: 'fa-flag',
                     livrable: 'fa-box', formation: 'fa-chalkboard-user', prestation: 'fa-list-check' };

    const sept = Dates.addDays(Dates.today(), 7);
    const trente = Dates.addDays(Dates.today(), 30);

    return `
    <section class="view stack">
      <div class="card">
        <div class="card__head">
          <div>
            <h2 class="card__title"><i class="fa-solid fa-calendar-days"></i> Planning général du portefeuille</h2>
            <p class="card__subtitle">
              Rendez-vous, jalons et échéances de prestations de l'ensemble de vos clients,
              sur une seule frise.
            </p>
          </div>
          <div class="row-tight">
            ${Views._basculePortee('tous')}
            <button class="btn btn--primary btn--sm" data-action="ajouter-evenement"><i class="fa-solid fa-plus"></i> Ajouter un événement</button>
          </div>
        </div>

        <div class="grid grid-3" style="margin-bottom:var(--sp-4)">
          <div class="card card--flat"><div class="kpi">
            <span class="kpi__label">Dans les 7 jours</span>
            <span class="kpi__value">${entrees.filter((e) => e.date <= sept).length}</span>
          </div></div>
          <div class="card card--flat"><div class="kpi">
            <span class="kpi__label">Dans les 30 jours</span>
            <span class="kpi__value">${entrees.filter((e) => e.date <= trente).length}</span>
          </div></div>
          <div class="card card--flat"><div class="kpi">
            <span class="kpi__label">Clients concernés</span>
            <span class="kpi__value">${new Set(entrees.map((e) => e.projetId)).size} / ${Store.state.projets.length}</span>
          </div></div>
        </div>

        <div class="row" style="margin-bottom:var(--sp-4)">
          <select id="planning-projet" style="max-width:280px" aria-label="Filtrer par client">
            <option value="">Tous les clients</option>
            ${Store.state.projets.map((p) => `<option value="${esc(p.id)}" ${filtres.projet === p.id ? 'selected' : ''}>${esc(p.nom)} — ${esc(p.ville)}</option>`).join('')}
          </select>
          ${filtres.projet ? `<button class="btn btn--ghost btn--sm" data-action="reset-filtres"><i class="fa-solid fa-xmark"></i> Tout afficher</button>` : ''}
        </div>

        ${Object.keys(parMois).length ? Object.keys(parMois).sort().map((mois) => `
          <div style="margin-bottom:var(--sp-5)">
            <h3 class="section-title">
              <i class="fa-solid fa-calendar"></i>
              ${esc(new Date(mois + '-01T00:00:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }))}
              <span class="text-xs text-muted" style="font-weight:600;text-transform:none;letter-spacing:0">
                — ${parMois[mois].length} échéance${parMois[mois].length > 1 ? 's' : ''}
              </span>
            </h3>
            <div class="stack-xs">
              ${parMois[mois].map((e) => {
                const j = Dates.daysUntil(e.date);
                return `
                <div class="file-row" style="border-left:3px solid ${esc(couleurProjet[e.projetId] || 'var(--border)')}">
                  <div class="file-icon" style="color:${esc(couleurProjet[e.projetId] || 'var(--brand-500)')}">
                    <i class="fa-solid ${icones[e.type] || 'fa-circle'}"></i>
                  </div>
                  <div class="grow" style="min-width:0">
                    <div class="text-sm fw-800 truncate">${esc(e.titre)}</div>
                    <div class="text-xs text-muted">
                      ${esc(Dates.format(e.date))}${e.heure ? ' · ' + esc(e.heure) : ''}${e.lieu ? ' · ' + esc(e.lieu) : ''}
                    </div>
                  </div>
                  <button class="badge badge--neutre" data-action="ouvrir-projet" data-id="${esc(e.projetId)}"
                          title="Ouvrir ${esc(e.projetNom)}" style="cursor:pointer;max-width:180px">
                    <i class="fa-solid fa-hospital"></i> <span class="truncate">${esc(e.projetNom)}</span>
                  </button>
                  ${boutonEchange(e)}
                  ${badge(j === 0 ? "Aujourd'hui" : `J-${j}`, j <= 7 ? 'warn' : 'brand')}
                  ${Store.estExpert() && e.type !== 'prestation' ? `
                    <button class="btn btn--ghost btn--sm" data-action="supprimer-evenement"
                            data-id="${esc(e.id)}" data-projet="${esc(e.projetId)}"
                            aria-label="Supprimer ${esc(e.titre)}">
                      <i class="fa-solid fa-trash"></i>
                    </button>` : ''}
                </div>`;
              }).join('')}
            </div>
          </div>`).join('')
          : empty('Aucune échéance à venir', 'Le portefeuille n\'a pas d\'échéance planifiée.', 'fa-solid fa-calendar-check')}
      </div>
    </section>`;
  },

  /* ====================== COMPTES RENDUS ====================== */
  /** Réunions : planning et comptes rendus réunis. */
  reunions(filtres = {}) {
    return Views.planning(filtres) + Views['comptes-rendus'](filtres);
  },

  'comptes-rendus'() {
    const expert = Store.estExpert();
    const liste = Store.liste('comptesRendus');
    const projet = Store.projet();

    // Échanges déjà passés qui n'ont pas encore de compte rendu.
    const aujourdhui = Dates.today();
    const aConsigner = Store.liste('evenements')
      .filter((e) => estUnEchange(e.type)
        && e.date <= aujourdhui
        && !liste.some((cr) => cr.objet === e.titre))
      .sort((a, b) => b.date.localeCompare(a.date));

    return `
    <section class="view stack">
      ${expert && aConsigner.length ? `
      <div class="card" style="border-color:color-mix(in srgb, var(--warn-500) 40%, transparent)">
        <div class="card__head">
          <div>
            <h3 class="card__title"><i class="fa-solid fa-pen-to-square"></i> Échanges à consigner</h3>
            <p class="card__subtitle">
              Ces échanges ont eu lieu et n'ont pas encore de compte rendu.
              Le client les retrouvera dans son espace une fois rédigés.
            </p>
          </div>
          <span class="badge badge--warn">${aConsigner.length} en attente</span>
        </div>
        <div class="stack-xs">
          ${aConsigner.map((e) => {
            const canal = CANAUX[e.canal] || CANAUX.visio;
            return `<div class="file-row">
                <div class="file-icon" style="color:var(--warn-500)"><i class="${esc(canal.icone)}"></i></div>
                <div class="grow" style="min-width:0">
                  <div class="text-sm fw-800 truncate">${esc(e.titre)}</div>
                  <div class="text-xs text-muted">${esc(canal.label)} · ${esc(Dates.formatLong(e.date))}${e.heure ? ' · ' + esc(e.heure) : ''}</div>
                </div>
                <button class="btn btn--primary btn--sm" data-action="cr-depuis-evenement" data-id="${esc(e.id)}">
                  <i class="fa-solid fa-pen"></i> Rédiger
                </button>
              </div>`;
          }).join('')}
        </div>
      </div>` : ''}

      <div class="card">
        <div class="card__head">
          <div>
            <h2 class="card__title"><i class="fa-solid fa-clipboard-check"></i> Comptes rendus & relevés de décisions</h2>
            <p class="card__subtitle">
              ${expert
                ? 'Les échanges se programment dans le planning ; ils se consignent ici.'
                : 'Le relevé de chaque échange avec votre référent ElodiaTech.'}
            </p>
          </div>
          <div class="row-tight">
            <span class="badge badge--neutre">${liste.length} compte${liste.length > 1 ? 's' : ''} rendu${liste.length > 1 ? 's' : ''}</span>
            ${expert ? `
              <button class="btn btn--sm" data-action="ajouter-cr">
                <i class="fa-solid fa-plus"></i> Compte rendu libre
              </button>
              <button class="btn btn--sm" data-action="aller" data-route="planning">
                <i class="fa-solid fa-calendar-days"></i> Programmer un échange
              </button>` : ''}
          </div>
        </div>

        ${liste.length ? `
          <div class="stack-sm">
            ${liste.map((cr) => {
              const t = TYPES_ECHANGE[cr.type] || TYPES_ECHANGE.visio;
              const meet = urlSure(cr.lienMeet);
              const doc = urlSure(cr.lienDoc);
              return `
              <article class="card card--flat">
                <div class="spread" style="margin-bottom:8px">
                  <div class="row-tight">
                    ${badge(t.label, t.couleur, t.icone)}
                    <span class="text-xs text-muted">${esc(Dates.formatLong(cr.date))}</span>
                  </div>
                  <div class="row-tight">
                    ${doc ? boutonApercu(doc, `Compte rendu — ${cr.objet}`, 'Google Doc') : ''}
                    ${meet ? `<a class="btn btn--sm" href="${esc(meet)}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-video"></i> Lien Meet</a>` : ''}
                    ${expert ? `
                      <button class="btn btn--ghost btn--sm" data-action="modifier-cr" data-id="${esc(cr.id)}" title="Modifier"><i class="fa-solid fa-pen"></i></button>
                      <button class="btn btn--ghost btn--sm" data-action="supprimer-cr" data-id="${esc(cr.id)}" title="Supprimer"><i class="fa-solid fa-trash"></i></button>` : ''}
                  </div>
                </div>
                <h4>${esc(cr.objet)}</h4>
                ${cr.participants ? `<p class="text-xs text-muted" style="margin-top:3px"><i class="fa-solid fa-users"></i> ${esc(cr.participants)}</p>` : ''}
                ${cr.decisions
                  ? `<p class="text-sm text-soft" style="margin-top:10px">${esc(cr.decisions)}</p>`
                  : `<p class="text-sm text-muted" style="margin-top:10px"><em>Décisions non encore saisies${doc ? ' — voir le Google Doc' : ''}.</em></p>`}
              </article>`;
            }).join('')}
          </div>`
          : empty('Aucun compte rendu',
                  expert ? 'Collez un lien Meet ci-dessus, ou créez un compte rendu manuel.' : 'Les relevés de décisions apparaîtront ici.',
                  'fa-solid fa-clipboard')}
      </div>
    </section>`;
  },

  /* ====================== FAQ ====================== */
  faq(filtres = {}) {
    const q = (filtres.q || '').toLowerCase();
    const liste = q ? FAQ.filter((f) => f.q.toLowerCase().includes(q) || f.r.toLowerCase().includes(q)) : FAQ;

    return `
    <section class="view stack">
      <div class="card">
        <div class="card__head">
          <div>
            <h2 class="card__title"><i class="fa-solid fa-circle-question"></i> FAQ réglementaire</h2>
            <p class="card__subtitle">Les réponses aux questions les plus fréquentes sur les MSP, les centres de santé et leurs financements.</p>
          </div>
        </div>

        <div style="max-width:420px;margin-bottom:var(--sp-4)">
          <input type="search" id="faq-q" placeholder="Rechercher une question (ACI, SISA, FEDER…)" value="${esc(filtres.q || '')}" aria-label="Rechercher dans la FAQ">
        </div>

        ${liste.length ? liste.map((f, i) => `
          <div class="accordion" data-accordion>
            <button class="accordion__head" data-action="toggle-accordion" aria-expanded="false">
              <span><span class="badge badge--neutre" style="margin-right:8px">${esc(f.cat)}</span>${esc(f.q)}</span>
              <i class="fa-solid fa-chevron-down"></i>
            </button>
            <div class="accordion__body">${esc(f.r)}</div>
          </div>`).join('') : empty('Aucun résultat', 'Aucune question ne correspond à votre recherche.', 'fa-solid fa-magnifying-glass')}
      </div>
    </section>`;
  },

  /* ====================== CONSOLE D'ACCUEIL (expert) ====================== */
  accueil() {
    const lignes = Store.portefeuille();
    const actifs = lignes.filter((l) => !l.close);
    const tous = (cle) => lignes.flatMap((l) => l[cle].map((x) => ({ ...x, l })));
    const retards = tous('retards');
    const attentes = tous('attentes');
    const ordreF = { danger: 0, warn: 1, info: 2 };
    const factures = tous('factures').sort((a, b) => (ordreF[a.ton] ?? 3) - (ordreF[b.ton] ?? 3));
    const impaye = lignes.reduce((t, l) => t + l.impaye, 0);
    const echu = lignes.reduce((t, l) => t + l.enRetardMontant, 0);
    const acces = actifs.filter((l) => ['a_inviter', 'a_relancer'].includes(l.acces?.etat) && (l.acces.pret || l.acces.etat === 'a_relancer'));
    const nbClients = (liste) => new Set(liste.map((x) => x.l.projet.id)).size;
    const couleur = { danger: 'var(--danger-500)', warn: 'var(--warn-500)', info: 'var(--brand-500)', ok: 'var(--ok-500)' };

    const ligne = (x, ton, icone) => `
      <div class="file-row">
        <div class="file-icon" style="color:${couleur[x.ton || ton]}"><i class="${icone}"></i></div>
        <div class="grow" style="min-width:0">
          <div class="text-xs fw-800" style="color:var(--brand-600)">${esc(x.l.projet.nom)}</div>
          <div class="text-sm fw-800 truncate">${esc(x.titre)}</div>
          ${x.texte ? `<div class="text-xs text-muted truncate">${esc(x.texte)}</div>` : ''}
        </div>
        ${x.action
          ? `<button class="btn btn--sm btn--primary" data-action="${esc(x.action)}" data-id="${esc(x.l.projet.id)}">${esc(x.bouton || 'Traiter')}</button>`
          : `<button class="btn btn--sm" data-action="traiter-client" data-id="${esc(x.l.projet.id)}" data-route="${esc(x.route)}">Traiter</button>`}
      </div>`;
    const colonne = (titre, icone, sous, liste, ton, iconeLigne, vide) => `
      <div class="card">
        <div class="card__head"><div>
          <h3 class="card__title"><i class="${icone}"></i> ${titre} ${liste.length ? badge(String(liste.length), ton) : ''}</h3>
          <p class="card__subtitle">${sous}</p>
        </div></div>
        ${liste.length
          ? `<div class="stack-sm">${liste.slice(0, 8).map((x) => ligne(x, ton, iconeLigne)).join('')}</div>
             ${liste.length > 8 ? `<p class="text-xs text-muted" style="margin-top:8px">… et ${liste.length - 8} autre(s) : voir le tableau des clients ci-dessous.</p>` : ''}`
          : empty('Rien à signaler', vide, 'fa-solid fa-mug-hot')}
      </div>`;

    const kpi = (label, valeur, hint, ton) => `
      <div class="card card--flat"><div class="kpi">
        <span class="kpi__label">${label}</span>
        <span class="kpi__value ${ton ? 'text-' + ton : ''}">${valeur}</span>
        <span class="kpi__hint text-muted">${hint}</span>
      </div></div>`;

    const tri = [...lignes].sort((a, b) => (a.close - b.close) || (b.poids - a.poids) || a.projet.nom.localeCompare(b.projet.nom));

    return `
    <section class="view stack">
      <div class="card">
        <div class="card__head">
          <div>
            <h2 class="card__title"><i class="fa-solid fa-house"></i> Console d'accueil</h2>
            <p class="card__subtitle">Tous vos clients d'un coup d'œil : ${actifs.length} mission${actifs.length > 1 ? 's' : ''} en cours${lignes.length > actifs.length ? `, ${lignes.length - actifs.length} clôturée${lignes.length - actifs.length > 1 ? 's' : ''}` : ''}. « Traiter » ouvre le dossier à la bonne page.</p>
          </div>
          <div class="row-tight">
            <button class="btn btn--sm" data-action="aller" data-route="planning"><i class="fa-solid fa-calendar-days"></i> Planning général</button>
            <button class="btn btn--sm" data-action="aller" data-route="admin-projets"><i class="fa-solid fa-address-card"></i> Fiches clients</button>
            <a class="btn btn--sm btn--ghost" href="${esc(GUIDE_EXPERT_URL)}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-book-open"></i> Guide utilisateur</a>
          </div>
        </div>
        <div class="grid grid-4">
          ${kpi('Retards et relances', retards.length, retards.length ? `${nbClients(retards)} client(s) concerné(s)` : 'Aucun retard', retards.length ? 'danger' : '')}
          ${kpi('En attente du client', attentes.length, attentes.length ? `${nbClients(attentes)} client(s) : validations, signatures, pièces` : 'Rien en attente', attentes.length ? 'warn' : '')}
          ${kpi('Factures impayées', esc(eurosCts(impaye)), echu ? `dont ${esc(eurosCts(echu))} échus` : 'Aucune échéance dépassée', echu ? 'danger' : (impaye ? 'warn' : ''))}
          ${kpi('Accès client', acces.length, acces.length ? 'à inviter ou à relancer' : 'Tous les clients actifs sont invités', acces.length ? 'warn' : '')}
        </div>
      </div>

      <div class="grid grid-3">
        ${colonne('Retards', 'fa-solid fa-triangle-exclamation', 'Échéances dépassées, envois et signatures à relancer, invitations restées sans suite.', retards, 'danger', 'fa-solid fa-clock', 'Aucun retard dans le portefeuille.')}
        ${colonne('Validations en attente', 'fa-solid fa-user-clock', 'Ce que les clients doivent valider, signer ou fournir, et les invitations à envoyer.', attentes, 'warn', 'fa-solid fa-hourglass-half', 'Aucun client ne vous fait attendre.')}
        ${colonne('Facturation', 'fa-solid fa-file-invoice-dollar', "Factures impayées, acomptes non réglés, relances de devis et factures à émettre.", factures, 'warn', 'fa-solid fa-file-invoice', 'Aucune facture impayée ni à émettre.')}
      </div>

      <div class="card">
        <div class="card__head"><div>
          <h3 class="card__title"><i class="fa-solid fa-table-list"></i> Clients</h3>
          <p class="card__subtitle">Classés par urgence. La phase suit le parcours contractuel ; l'accès indique si le client a ouvert son espace.</p>
        </div></div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr>
              <th>Client</th><th>Phase</th><th style="min-width:140px">Avancement</th>
              <th>À traiter</th><th>Impayé</th><th>Accès client</th><th></th>
            </tr></thead>
            <tbody>
              ${tri.map((l) => {
                const p = l.projet;
                const phase = l.close ? 'Mission terminée' : (l.phase.courante ? `À venir : ${l.phase.courante.label}` : 'Toutes les étapes franchies');
                const a = l.acces;
                const boutonAcces = l.close ? ''
                  : `<button class="btn btn--sm ${a.etat === 'a_inviter' && a.pret || a.etat === 'a_relancer' ? 'btn--primary' : 'btn--ghost'}" data-action="inviter-client" data-id="${esc(p.id)}">
                      <i class="fa-solid fa-user-plus"></i> ${a.etat === 'a_inviter' ? 'Inviter' : (a.etat === 'actif' ? 'Lien' : 'Relancer')}</button>`;
                return `<tr ${l.close ? 'style="opacity:.6"' : ''}>
                  <td><span class="table__strong">${esc(p.nom)}</span><br>
                    <span class="table__muted">${esc(p.client?.nom || 'Porteur non renseigné')} · ${esc(p.formule)} · ${esc(p.ville || '')}</span></td>
                  <td class="text-xs">${esc(phase)}</td>
                  <td><div class="text-xs fw-800" style="margin-bottom:4px">${l.avancement} %</div>${progressBar(l.avancement, 'sm')}</td>
                  <td><div class="row-tight">
                    ${l.retards.length ? badge(`${l.retards.length} retard${l.retards.length > 1 ? 's' : ''}`, 'danger', 'fa-solid fa-clock') : ''}
                    ${l.attentes.length ? badge(`${l.attentes.length} en attente`, 'warn', 'fa-solid fa-hourglass-half') : ''}
                    ${l.factures.length ? badge(`${l.factures.length} facturation`, l.enRetardMontant ? 'danger' : 'brand', 'fa-solid fa-file-invoice') : ''}
                    ${!l.retards.length && !l.attentes.length && !l.factures.length ? '<span class="table__muted">—</span>' : ''}
                  </div></td>
                  <td class="text-sm ${l.enRetardMontant ? 'text-danger fw-800' : ''}">${l.impaye ? esc(eurosCts(l.impaye)) : '<span class="table__muted">—</span>'}</td>
                  <td>${badge(a.label, a.ton)}</td>
                  <td><div class="row-tight" style="justify-content:flex-end;flex-wrap:nowrap">
                    ${boutonAcces}
                    <button class="btn btn--sm" data-action="traiter-client" data-id="${esc(p.id)}" data-route="dashboard">Ouvrir</button>
                  </div></td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </section>`;
  },

  /* ====================== CONSOLE : PORTEFEUILLE ====================== */
  'admin-projets'() {
    const projets = Store.state.projets;

    return `
    <section class="view stack">
      <div class="card">
        <div class="card__head">
          <div>
            <h2 class="card__title"><i class="fa-solid fa-diagram-project"></i> Portefeuille clients</h2>
            <p class="card__subtitle">Vue consolidée de tous les accompagnements en cours.</p>
          </div>
          <div class="row-tight">
            <button class="btn btn--sm" data-action="creer-dossiers-drive">
              <i class="fa-brands fa-google-drive"></i> Créer les dossiers Drive
            </button>
            <button class="btn btn--sm" data-action="aller" data-route="planning"><i class="fa-solid fa-calendar-days"></i> Planning général</button>
            <button class="btn btn--primary btn--sm" data-action="fiche-client"><i class="fa-solid fa-plus"></i> Nouveau client</button>
          </div>
        </div>

        <div class="grid grid-4" style="margin-bottom:var(--sp-5)">
          <div class="card card--flat"><div class="kpi">
            <span class="kpi__label">Projets accompagnés</span>
            <span class="kpi__value">${projets.length}</span>
          </div></div>
          <div class="card card--flat"><div class="kpi">
            <span class="kpi__label">Chiffre d'affaires engagé</span>
            <span class="kpi__value">${esc(euros(projets.reduce((s, p) => s + FORMULES[p.formule].prixHT, 0)))}</span>
            <span class="kpi__hint text-muted">Base tarifaire HT des formules</span>
          </div></div>
          <div class="card card--flat"><div class="kpi">
            <span class="kpi__label">Avancement moyen</span>
            <span class="kpi__value">${Math.round(projets.reduce((s, p) => s + Store.avancement(p.id), 0) / projets.length)} %</span>
          </div></div>
          <div class="card card--flat"><div class="kpi">
            <span class="kpi__label">Actions client en attente</span>
            <span class="kpi__value text-warn">${projets.reduce((s, p) => s + Store.actionsClient(p.id).length, 0)}</span>
          </div></div>
        </div>

        <h3 class="section-title"><i class="fa-solid fa-address-card"></i> Clients accompagnés</h3>
        <p class="text-xs text-muted" style="margin:-6px 0 14px">
          Cliquez sur une étiquette pour ouvrir la vue d'ensemble du projet et le piloter.
        </p>

        <div class="grid grid-3">
          ${projets.map((p) => {
            const f = FORMULES[p.formule];
            const pct = Store.avancement(p.id);
            const attente = Store.actionsClient(p.id).length + Store.signaturesEnAttente(p.id).length;
            const retard = Store.enRetard(p.id).length;
            const actif = p.id === Store.state.projetActifId;

            return `
            <article class="etiquette ${actif ? 'is-active' : ''}" style="--teinte:${esc(f.couleur)}">
              <button class="etiquette__zone" data-action="ouvrir-projet" data-id="${esc(p.id)}"
                      aria-label="Ouvrir le projet ${esc(p.nom)}">
                <span class="etiquette__entete">
                  <span class="etiquette__pastille"><i class="fa-solid fa-${p.type === 'MSP' ? 'house-medical' : 'hospital'}"></i></span>
                  <span class="grow" style="min-width:0">
                    <span class="etiquette__nom">${esc(p.nom)}</span>
                    <span class="etiquette__lieu">${esc(p.ville)} · ${esc(p.departement)}</span>
                  </span>
                  ${actif ? badge('En cours', 'brand') : ''}
                </span>

                <span class="etiquette__client">
                  <i class="fa-solid fa-user"></i> ${esc(p.client?.nom || 'Porteur non renseigné')}
                  ${p.client?.fonction ? `<span class="text-muted"> · ${esc(p.client.fonction)}</span>` : ''}
                </span>

                <span class="etiquette__offre">
                  <span class="badge badge--accent"><i class="fa-solid fa-tag"></i> ${esc(f.code)} — ${esc(f.nom)}</span>
                  ${attente ? badge(`${attente} en attente`, 'warn', 'fa-solid fa-hourglass-half') : ''}
                  ${retard ? badge(`${retard} en retard`, 'danger', 'fa-solid fa-triangle-exclamation') : ''}
                </span>

                <span class="etiquette__avancement">
                  <span class="row-tight" style="justify-content:space-between;margin-bottom:4px">
                    <span class="text-xs text-muted">${Store.prestationsApplicables(p.id).filter((x) => x.etat.statut === 'valide').length} / ${Store.prestationsApplicables(p.id).length} prestations</span>
                    <span class="text-xs fw-800">${pct} %</span>
                  </span>
                  ${progressBar(pct, 'sm')}
                </span>
              </button>

              <div class="etiquette__pied">
                ${!urlSure(p.driveUrl) || String(p.driveUrl).includes('EXEMPLE')
                  ? `<button class="btn btn--ghost btn--sm" data-action="creer-dossiers-drive" data-id="${esc(p.id)}"
                             title="Créer le dossier Drive de ce client">
                       <i class="fa-brands fa-google-drive"></i> Drive
                     </button>`
                  : `<a class="btn btn--ghost btn--sm" href="${esc(urlSure(p.driveUrl))}" target="_blank" rel="noopener noreferrer"
                        title="Ouvrir le dossier Drive">
                       <i class="fa-brands fa-google-drive"></i> Drive
                     </a>`}
                <div class="offre-pills" role="group" aria-label="Formule de ${esc(p.nom)}">
                  ${Object.values(FORMULES).map((x) => `
                    <button type="button" class="offre-pill ${x.code === p.formule ? 'is-active' : ''}"
                            style="--teinte:${esc(x.couleur)}"
                            data-action="appliquer-formule" data-formule="${esc(x.code)}" data-projet="${esc(p.id)}"
                            aria-pressed="${x.code === p.formule}"
                            title="${esc(x.nom)} — ${esc(x.prixLabel)}">${esc(x.code)}</button>`).join('')}
                </div>
                <div class="row-tight">
                  ${p.statutMission === 'terminee' ? '' : `<button class="btn btn--ghost btn--sm" data-action="inviter-client" data-id="${esc(p.id)}"
                          title="${esc(Store.etatInvitation(p.id).label)}">
                    <i class="fa-solid fa-user-plus"></i> ${Store.etatInvitation(p.id).etat === 'a_inviter' ? 'Inviter' : 'Accès'}
                  </button>`}
                  <button class="btn btn--ghost btn--sm" data-action="fiche-client" data-id="${esc(p.id)}" title="Modifier la fiche client">
                    <i class="fa-solid fa-address-card"></i> Fiche
                  </button>
                  ${projets.length > 1
                    ? `<button class="btn btn--ghost btn--sm" data-action="supprimer-projet" data-id="${esc(p.id)}" aria-label="Supprimer ${esc(p.nom)}"><i class="fa-solid fa-trash"></i></button>`
                    : ''}
                </div>
              </div>
            </article>`;
          }).join('')}
        </div>
      </div>
    </section>`;
  },

  /* ====================== CONSOLE : OFFRES ====================== */
  'admin-offres'() {
    const projet = Store.projet();

    return `
    <section class="view stack">
      <div class="card">
        <div class="card__head">
          <div>
            <h2 class="card__title"><i class="fa-solid fa-tags"></i> Offres & périmètres d'intervention</h2>
            <p class="card__subtitle">
              La formule souscrite détermine les lots activés, les prestations à conduire et les modules visibles par le client.
              Modifier la formule d'un projet met immédiatement à jour son espace.
            </p>
          </div>
        </div>

        <div class="card card--flat" style="margin-bottom:var(--sp-5)">
          <div class="spread">
            <div>
              <div class="text-xs text-muted fw-800" style="text-transform:uppercase;letter-spacing:.08em">Projet en cours de pilotage</div>
              <h3>${esc(projet.nom)} — ${esc(projet.ville)}</h3>
              <div class="text-xs text-muted">Formule appliquée : <strong>${esc(projet.formule)} — ${esc(FORMULES[projet.formule].nom)}</strong></div>
            </div>
            <div class="field">
              <label class="field__label" for="opt-immo">Module immobilier</label>
              <select id="opt-immo" data-action="option-immobilier">
                <option value="1" ${projet.options?.immobilier ? 'selected' : ''}>Activé</option>
                <option value="0" ${!projet.options?.immobilier ? 'selected' : ''}>Désactivé</option>
              </select>
            </div>
          </div>
        </div>

        <div class="grid grid-3">
          ${Object.values(FORMULES).map((f) => {
            const actives = PRESTATIONS.filter((p) => f.lots.includes(p.lot));
            const inactives = PRESTATIONS.filter((p) => !f.lots.includes(p.lot));
            const estActive = f.code === projet.formule;
            return `
            <div class="offre ${estActive ? 'offre--active' : ''} ${f.recommandee ? 'offre--reco' : ''}">
              ${f.recommandee ? '<span class="offre__flag">★ Recommandée</span>' : ''}
              <div>
                <div class="offre__code">Formule ${esc(f.code)}</div>
                <div class="offre__name">${esc(f.nom)}</div>
              </div>
              <div class="offre__price">${esc(euros(f.prixHT))}<small>${esc(f.prixLabel)}</small></div>
              <p class="offre__pitch">${esc(f.pitch)}</p>
              <p class="text-xs text-soft"><i class="fa-solid fa-coins"></i> Règlement : ${ECHEANCIER.map((t) => `${t.part} % ${esc(t.court)}`).join(' · ')}</p>
              <div class="row-tight">
                ${badge(`${f.lots.length} lots`, 'brand', 'fa-solid fa-layer-group')}
                ${badge(`${actives.length} prestations`, 'neutre', 'fa-solid fa-list-check')}
                ${badge(`${f.dureeMois} mois`, 'neutre', 'fa-solid fa-clock')}
              </div>
              <ul class="offre__list">
                ${f.lots.map((idLot) => `<li><i class="fa-solid fa-circle-check"></i> <span><strong>${esc(LOTS[idLot].nom)}</strong> — ${PRESTATIONS.filter((p) => p.lot === idLot).length} prestations</span></li>`).join('')}
              </ul>
              ${inactives.length ? `
                <ul class="offre__list offre__list--off">
                  ${[...new Set(inactives.map((p) => p.lot))].map((idLot) => `<li><i class="fa-solid fa-circle-minus"></i> <span>${esc(LOTS[idLot].nom)}</span></li>`).join('')}
                </ul>` : ''}
              <div class="mt-auto" style="padding-top:var(--sp-3)">
                ${estActive
                  ? `<button class="btn btn--block" disabled><i class="fa-solid fa-check"></i> Formule appliquée</button>`
                  : `<button class="btn btn--primary btn--block" data-action="appliquer-formule" data-formule="${esc(f.code)}">Appliquer à ce projet</button>`}
              </div>
            </div>`;
          }).join('')}
        </div>
      </div>

      <div class="card">
        <div class="card__head">
          <div>
            <h3 class="card__title"><i class="fa-solid fa-table-list"></i> Détail du catalogue de prestations</h3>
            <p class="card__subtitle">Correspondance entre les prestations et les formules qui les incluent.</p>
          </div>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>#</th><th>Prestation</th><th>Lot</th><th>Livrable</th><th>F1</th><th>F2</th><th>F3</th></tr></thead>
            <tbody>
              ${PRESTATIONS.map((p, i) => `
                <tr>
                  <td class="mono">${String(i + 1).padStart(2, '0')}</td>
                  <td class="table__strong">${esc(p.titre)}</td>
                  <td class="table__muted">${esc(LOTS[p.lot].nom)}</td>
                  <td class="table__muted">${esc(p.livrable)}</td>
                  ${['F1', 'F2', 'F3'].map((code) => `
                    <td class="text-center">${FORMULES[code].lots.includes(p.lot)
                      ? '<i class="fa-solid fa-circle-check text-ok"></i>'
                      : '<i class="fa-solid fa-minus text-muted"></i>'}</td>`).join('')}
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </section>`;
  },

  /* ====================== ATELIER PROJET DE SANTÉ (expert) ====================== */
  /* ====================== PROJET DE SANTÉ (expert) : onglets de l'atelier ====================== */
  'atelier-collecte'() {
    const a = etatAtelier();
    const { actif, q, commune, sansCourriel, ars } = a;
    const lienPlateforme = (pl) => `<li><a href="${esc(pl.url.replace('{commune}', encodeURIComponent(commune)))}" target="_blank" rel="noopener noreferrer">
        <i class="fa-solid fa-arrow-up-right-from-square"></i> ${esc(pl.nom)}</a> <span class="text-xs text-muted">— ${esc(pl.quoi)}</span></li>`;
    return `
    <section class="view stack">
      <div class="card">
        <div class="card__head"><div>
          <h3 class="card__title"><i class="fa-solid fa-magnifying-glass-chart"></i> 1. Collecte</h3>
          <p class="card__subtitle">Les informations du projet, puis les données officielles, chapitre par chapitre. Déposez chaque export
            (PDF, Google Docs ou Sheets) dans le dossier de sources du chapitre : Claude ne reçoit que celui-ci et « Sources — Commun ».</p>
        </div>
          <button class="btn btn--sm" data-action="redac-sources" ${actif ? '' : 'disabled'}><i class="fa-solid fa-folder-tree"></i> Ouvrir les dossiers de sources</button>
        </div>
        <div class="row-tight" style="margin-bottom:10px">
          <button class="btn btn--sm btn--primary" data-action="aller" data-route="questionnaire"><i class="fa-solid fa-clipboard-list"></i> Informations du projet (${q.pct} %)</button>
          ${sansCourriel ? `<span class="text-xs text-warn"><i class="fa-solid fa-triangle-exclamation"></i> Courriel manquant pour ${sansCourriel} professionnel(s) : nécessaire pour les lettres d'engagement et les signatures.</span>` : ''}
        </div>
        <p class="text-xs text-muted" style="margin-bottom:8px"><i class="fa-solid fa-circle-info"></i>
          <strong>Sources</strong> : exports officiels (PDF, Google Docs, Sheets), lus par Claude pour rédiger.
          <strong>Visuels</strong> : vos schémas, photos ou plans en PNG / JPG ; Claude les place à l'endroit pertinent du chapitre et les commente.
          Un document utile à tous les chapitres va dans « Commun ».</p>
        <div class="row-tight" style="margin-bottom:10px">
          <button class="btn btn--sm" data-action="atelier-deposer" data-dossier="Sources — Commun" ${actif ? '' : 'disabled'}>
            <i class="fa-solid fa-cloud-arrow-up"></i> Sources communes à tous les chapitres</button>
          ${nbFichiers('Commun')}
        </div>

        <div class="card card--flat" style="border-left:3px solid var(--accent-500);margin-bottom:12px">
          <div class="row-between"><strong class="text-sm"><i class="fa-solid fa-briefcase"></i> Pièces du projet</strong>
            <span class="row-tight">${nbFichiers('Pièces du projet')}
              <button class="btn btn--sm btn--primary" data-action="atelier-deposer" data-dossier="Sources — Pièces du projet" ${actif ? '' : 'disabled'}>
                <i class="fa-solid fa-file-arrow-up"></i> Déposer des pièces</button></span></div>
          <p class="text-xs text-muted" style="margin:6px 0">Les documents opérationnels du projet, en PDF ou image. Claude les exploite pour rédiger
            le chapitre 2 (moyens matériels et financiers, projet immobilier) et le chapitre 3 (gestion des crises, sécurité, accessibilité),
            en citant chaque pièce comme source.</p>
          <div class="row-tight" style="flex-wrap:wrap">${PIECES_PROJET.map((x) => `<span class="badge badge--neutre" title="${esc(x.usage)}">${esc(x.nom)}</span>`).join('')}</div>
        </div>

        <div class="grid grid-2">
          ${CHAPITRES_REDACTION.map((c) => {
            const court = c.id === 'intro' ? 'Introduction' : `Chapitre ${c.id.slice(2)}`;
            return `
            <div class="card card--flat"><strong class="text-sm">${esc(c.titre)}</strong>
              <ul class="text-sm" style="margin-top:6px">
                ${(PLATEFORMES_SOURCES[c.id] || []).map(lienPlateforme).join('')}
                ${c.id === 'ch1' && ars ? lienPlateforme({ nom: 'ARS — zonage des médecins', url: ars, quoi: 'Arrêté de zonage en vigueur (ZIP / ZAC)' }) : ''}
              </ul>
              <div class="row-tight" style="margin-top:8px">
                <button class="btn btn--sm" data-action="atelier-deposer" data-dossier="Sources — ${court}" ${actif ? '' : 'disabled'}>
                  <i class="fa-solid fa-file-arrow-up"></i> Déposer des sources</button>
                ${nbFichiers(court)}
                <button class="btn btn--sm" data-action="atelier-deposer" data-dossier="Visuels — ${court}" data-images="1" ${actif ? '' : 'disabled'}>
                  <i class="fa-solid fa-image"></i> Déposer des visuels</button>
              </div></div>`;
          }).join('')}
        </div>
      </div>

    </section>`;
  },

  'atelier-redaction'() {
    return `<section class="view stack">${carteRedaction()}</section>`;
  },

  'atelier-final'() {
    const a = etatAtelier();
    const { etats, nbValides, actif } = a;
    return `
    <section class="view stack">
      <div class="card">
        <div class="card__head"><div>
          <h3 class="card__title"><i class="fa-solid fa-book"></i> 3. Document final</h3>
        </div></div>
        ${blocDocumentFinal(etats, nbValides, actif)}
      </div>

    </section>`;
  },

  /* ====================== DOCUMENTS & SIGNATURES : À produire, Dépôt ====================== */
  'a-produire'() {
    const a = etatAtelier();
    return `<section class="view stack">${carteDocumentsDossier(a.actif, a.pros)}</section>`;
  },

  depot() {
    return `<section class="view stack">${carteDepot(etatAtelier().ars)}${cartePieces()}</section>`;
  },

  facturation() {
    return `<section class="view stack">${carteFacturation()}</section>`;
  },

  envois() {
    const ars = etatAtelier().ars;
    return `<section class="view stack">${carteEnvois(ars)}${carteDestinataires(ars)}</section>`;
  },

  /* ====================== CONSOLE : ÉQUIPE ====================== */
  'admin-experts'() {
    const experts = Store.state.experts || [];
    const projets = Store.state.projets;

    return `
    <section class="view stack">
      ${carteEmetteur()}
      <div class="card">
        <div class="card__head">
          <div>
            <h2 class="card__title"><i class="fa-solid fa-user-tie"></i> Équipe ElodiaTech</h2>
            <p class="card__subtitle">
              Les personnes qui accompagnent vos clients. Le référent d'un projet se choisit
              dans cette liste, depuis la fiche client.
            </p>
          </div>
          <button class="btn btn--primary btn--sm" data-action="fiche-expert">
            <i class="fa-solid fa-plus"></i> Ajouter un expert
          </button>
        </div>

        <div class="grid grid-2">
          ${experts.map((e) => {
            const suivis = projets.filter((p) => p.consultant?.nom === e.nom);
            return `
            <article class="card card--flat" style="border-left:3px solid ${e.principal === 'OUI' ? 'var(--accent-500)' : 'var(--border-strong)'}">
              <div class="row" style="align-items:flex-start">
                <span class="avatar avatar--lg avatar--admin">${esc(initiales(e.nom))}</span>
                <div class="grow" style="min-width:0">
                  <div class="row-tight" style="margin-bottom:2px">
                    <strong class="text-sm">${esc(e.nom)}</strong>
                    ${e.principal === 'OUI' ? badge('Administrateur', 'accent', 'fa-solid fa-star') : ''}
                  </div>
                  <div class="text-xs text-muted">${esc(e.fonction || 'Consultant ElodiaTech')}</div>
                  <div class="text-xs text-muted" style="margin-top:6px">
                    ${e.email ? `<i class="fa-solid fa-envelope"></i> ${esc(e.email)}` : ''}
                    ${e.tel ? ` · <i class="fa-solid fa-phone"></i> ${esc(e.tel)}` : ''}
                  </div>
                  <div class="text-xs" style="margin-top:8px">
                    ${suivis.length
                      ? badge(`${suivis.length} client${suivis.length > 1 ? 's' : ''} suivi${suivis.length > 1 ? 's' : ''}`, 'brand', 'fa-solid fa-address-card')
                      : badge('Aucun client rattaché', 'neutre')}
                  </div>
                </div>
              </div>
              <div class="row-tight" style="margin-top:12px;padding-top:12px;border-top:1px solid var(--border)">
                <button class="btn btn--ghost btn--sm" data-action="fiche-expert" data-id="${esc(e.id)}">
                  <i class="fa-solid fa-pen"></i> Modifier
                </button>
                ${experts.length > 1 && !suivis.length
                  ? `<button class="btn btn--ghost btn--sm" data-action="supprimer-expert" data-id="${esc(e.id)}">
                       <i class="fa-solid fa-trash"></i> Supprimer
                     </button>`
                  : `<span class="text-xs text-muted">
                       ${experts.length <= 1 ? 'Dernier expert : non supprimable' : 'Des clients lui sont rattachés'}
                     </span>`}
              </div>
            </article>`;
          }).join('')}
        </div>

        <div class="card card--flat" style="margin-top:var(--sp-4);border-left:3px solid var(--info-500)">
          <p class="text-sm text-soft">
            <i class="fa-solid fa-circle-info text-brand"></i>
            Ajouter un expert lui permet d'être désigné référent d'un projet et d'apparaître
            comme interlocuteur dans l'espace du client.
          </p>
          <p class="text-sm text-muted" style="margin-top:8px">
            En revanche, <strong>le code d'accès reste unique</strong> : il est défini dans le script
            Google et partagé par toute l'équipe. Un code par personne demanderait un vrai serveur
            d'authentification.
          </p>
        </div>
      </div>
    </section>`;
  },

  /* ====================== CONSOLE : PARAMÈTRES ====================== */
  'admin-params'() {
    const r = Store.state.reglages;

    return `
    <section class="view stack">
      <div class="card">
        <div class="card__head">
          <div>
            <h2 class="card__title"><i class="fa-solid fa-sliders"></i> Paramètres & source de données</h2>
            <p class="card__subtitle">Configuration de la connexion Google Sheets et gestion des données locales.</p>
          </div>
          ${badge(r.source === 'sheets' ? 'Connecté à Google Sheets' : 'Jeu de démonstration local',
                  r.source === 'sheets' ? 'ok' : 'neutre',
                  r.source === 'sheets' ? 'fa-solid fa-plug-circle-check' : 'fa-solid fa-database')}
        </div>

        <div class="grid grid-sidebar">
          <div class="card card--flat">
            <h3 class="section-title"><i class="fa-brands fa-google"></i> Connexion Google Sheets</h3>
            <p class="text-sm text-muted" style="margin-bottom:12px">
              Renseignez l'URL de l'application web générée par le script Apps Script associé à votre feuille de calcul.
              La procédure complète figure dans <span class="mono">docs/connexion-google-sheets.md</span>.
            </p>
            <div class="field">
              <label class="field__label" for="sheets-url">URL de l'application web (/exec)</label>
              <input type="url" id="sheets-url" class="input input--mono" value="${esc(r.webAppUrl || '')}"
                     placeholder="https://script.google.com/macros/s/…/exec" ${WEB_APP_URL ? 'readonly' : ''}>
              <span class="field__hint">L'URL doit se terminer par <span class="mono">/exec</span> et le déploiement être accessible.</span>
            </div>

            ${WEB_APP_URL ? `
              <div class="card card--flat" style="margin-top:12px;border-left:3px solid var(--ok-500)">
                <p class="text-sm text-soft">
                  <i class="fa-solid fa-circle-check text-ok"></i>
                  Cette adresse est inscrite dans le code de l'application
                  (<span class="mono">WEB_APP_URL</span> dans <span class="mono">assets/js/config.js</span>).
                  Elle vaut pour tous les navigateurs : vos clients accèdent à leur dossier
                  sans aucun réglage de leur côté.
                </p>
              </div>`
            : `
              <div class="card card--flat" style="margin-top:12px;border-left:3px solid var(--warn-500)">
                <p class="text-sm text-soft">
                  <i class="fa-solid fa-triangle-exclamation text-warn"></i>
                  <strong>Cette adresse n'est enregistrée que dans ce navigateur.</strong>
                  Vos clients, eux, ne la connaissent pas : leurs liens transportent donc
                  l'adresse, ce qui les allonge et les rend fragiles.
                </p>
                <p class="text-sm text-muted" style="margin-top:8px">
                  Pour y remédier une fois pour toutes, reportez-la dans
                  <span class="mono">assets/js/config.js</span>, à la constante
                  <span class="mono">WEB_APP_URL</span>.
                </p>
              </div>`}
            <div class="row-tight" style="margin-top:12px">
              <button class="btn btn--primary" data-action="enregistrer-sheets"><i class="fa-solid fa-floppy-disk"></i> Enregistrer</button>
              <button class="btn" data-action="synchroniser" ${r.webAppUrl ? '' : 'disabled'}><i class="fa-solid fa-rotate"></i> Synchroniser maintenant</button>
            </div>
            ${r.derniereSync ? `<p class="text-xs text-muted" style="margin-top:10px">Dernière synchronisation : ${esc(new Date(r.derniereSync).toLocaleString('fr-FR'))}</p>` : ''}
          </div>

          <div class="card card--flat">
            <h3 class="section-title"><i class="fa-solid fa-database"></i> Données locales</h3>
            <p class="text-sm text-muted" style="margin-bottom:12px">
              Tant qu'aucune source externe n'est connectée, vos modifications sont conservées dans le navigateur.
              Elles restent disponibles d'une session à l'autre sur ce poste.
            </p>
            <div class="stack-xs">
              <button class="btn btn--block" data-action="exporter-json"><i class="fa-solid fa-file-export"></i> Exporter les données (JSON)</button>
              <button class="btn btn--block btn--danger" data-action="reinitialiser"><i class="fa-solid fa-arrow-rotate-left"></i> Réinitialiser le jeu de démonstration</button>
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card__head">
          <h3 class="card__title"><i class="fa-solid fa-circle-info"></i> À propos</h3>
        </div>
        <div class="grid grid-3 text-sm">
          <div><span class="text-muted">Application</span><br><strong>${esc(APP.produit)}</strong></div>
          <div><span class="text-muted">Version</span><br><strong class="mono">${esc(APP.version)}</strong></div>
          <div><span class="text-muted">Prestations au catalogue</span><br><strong>${PRESTATIONS.length}</strong></div>
        </div>
      </div>
    </section>`;
  },
};
