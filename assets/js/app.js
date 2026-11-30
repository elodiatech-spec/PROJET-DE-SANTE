/* ==========================================================================
   app.js — Coque applicative : navigation, interactions, modales, graphiques
   ========================================================================== */

const App = {
  filtres: {},        // filtres de la vue courante
  charts: {},         // instances Chart.js
  map: null,          // instance Leaflet

  /* ---------------------------------------------------------------------- */
  async init() {
    // Repéré avant le premier rendu : sans quoi les profils de démonstration
    // apparaîtraient une fraction de seconde devant un client venu par lien.
    this.lienPresente = new URLSearchParams(window.location.search).has('c');

    Store.init();
    Store.subscribe(() => this.render());

    this.brancherEvenements();
    this.appliquerTheme();
    this.render();

    // Un lien client dans l'adresse ouvre directement la session.
    if (await this.connexionParLien()) return;

    // Session en cours sur source réelle : les données n'ont pas été
    // conservées localement, on les redemande au serveur.
    if (Store.state.chargement) {
      try {
        await Store.revalider();
      } catch (err) {
        Store.deconnecter();
        this.erreurConnexion(`Votre session a expiré (${err.message}). Reconnectez-vous.`);
      }
    }
  },

  /* ======================================================================
     RENDU
     ====================================================================== */
  render() {
    const projet = Store.projet();
    if (!projet) return;

    this.appliquerTheme();

    // Hors session, l'application n'est pas rendue du tout : rien à voir,
    // rien à inspecter dans le DOM. Idem pendant la revalidation, tant que
    // le serveur n'a pas confirmé les droits.
    const connecte = Store.estConnecte() && !Store.state.chargement;
    document.body.classList.toggle('non-connecte', !connecte);
    document.body.classList.toggle('en-chargement', !!Store.state.chargement);
    if (!connecte) { this.renderConnexion(); return; }

    this.renderTopbar();
    this.renderSidebar();
    this.renderBreadcrumb();
    this.renderVue();
    this.renderNotifications();
    this.planifierSuiviRedaction();
  },

  /**
   * Tant qu'un chapitre est en cours de rédaction et que l'expert regarde la
   * page du projet de santé, on demande au script où en est Claude, toutes
   * les 40 secondes. Un seul minuteur à la fois.
   */
  _minuteurRedaction: null,
  planifierSuiviRedaction() {
    if (this._minuteurRedaction) return;
    if (!Store.estExpert() || Store.state.route !== 'projet-sante' || !Store.ecritureActive()) return;
    const enCours = () => CHAPITRES_REDACTION.filter((c) => Store.redactionProjet()[c.id]?.statut === 'en_cours');
    const actesEnCours = () => ACTES_GENERES.filter((a) => Store.actesProjet()[a.id]?.statut === 'en_cours');
    if (!enCours().length && !actesEnCours().length) return;

    this._minuteurRedaction = setTimeout(async () => {
      const projetId = Store.state.projetActifId;
      try {
        for (const c of enCours()) {
          const etat = await Store.suivreRedaction(c.id, projetId);
          if (etat?.statut === 'pret') toast(`${c.titre} : brouillon prêt, à relire dans Google Docs.`, 'ok');
          if (etat?.statut === 'erreur') toast(`${c.titre} : ${etat.message}`, 'danger');
        }
        for (const a of actesEnCours()) {
          const etat = await Store.suivreActe(a.id, projetId);
          if (etat?.statut === 'pret') toast(`${a.titre} : projet prêt, à relire dans Google Docs.`, 'ok');
          if (etat?.statut === 'erreur') toast(`${a.titre} : ${etat.message}`, 'danger');
        }
      } catch (err) {
        toast(`Suivi de la rédaction impossible : ${err.message}`, 'warn');
      } finally {
        this._minuteurRedaction = null;
        this.planifierSuiviRedaction();
      }
    }, 40000);
  },

  /**
   * Liste des profils proposés sur l'écran de connexion.
   *
   * Cette liste nomme les porteurs de projet et leurs structures : elle ne doit
   * apparaître que sur le jeu de démonstration. Dès qu'une source Google Sheets
   * est branchée, les données sont réelles et la liste divulguerait le
   * portefeuille à quiconque ouvre la page. Seule la saisie de l'adresse reste
   * alors possible, et elle ne révèle rien.
   */
  renderConnexion() {
    const demo = Store.state.reglages.source !== 'sheets';

    // Le champ « code expert » n'a de sens qu'avec une source réelle.
    document.getElementById('connexion-champ-code').hidden = demo;

    // Les profils de démonstration nomment des clients : ils ne s'affichent
    // qu'en démonstration, et jamais devant quelqu'un venu par un lien.
    const bloc = document.getElementById('connexion-bloc-profils');
    bloc.hidden = !demo || this.lienPresente;
    if (bloc.hidden) return;

    const profils = [];

    // Un référent peut suivre plusieurs projets : on ne le propose qu'une fois.
    const referents = new Map();
    Store.state.projets.forEach((p) => {
      if (p.consultant?.nom && !referents.has(p.consultant.nom)) {
        referents.set(p.consultant.nom, { ...p.consultant, projetId: p.id });
      }
    });

    referents.forEach((c) => profils.push({
      role: 'expert', projetId: c.projetId, nom: c.nom,
      detail: 'Consultant ElodiaTech — espace expert', email: c.email || '',
    }));

    Store.state.projets.forEach((p) => profils.push({
      role: 'client', projetId: p.id, nom: p.client?.nom || p.nom,
      detail: `${p.nom} — espace client`, email: p.client?.email || '',
    }));

    document.getElementById('connexion-profils').innerHTML = profils.map((p) => `
      <button type="button" class="profil-connexion"
              data-action="connexion-profil"
              data-role="${esc(p.role)}" data-projet="${esc(p.projetId)}" data-email="${esc(p.email)}">
        <span class="avatar ${p.role === 'expert' ? 'avatar--admin' : ''}">${esc(initiales(p.nom))}</span>
        <span class="grow" style="min-width:0">
          <span class="profil-connexion__nom truncate">${esc(p.nom)}</span>
          <span class="profil-connexion__role truncate">${esc(p.detail)}</span>
        </span>
        <i class="fa-solid fa-chevron-right text-muted text-xs"></i>
      </button>`).join('');
  },

  renderTopbar() {
    const projet = Store.projet();
    const expert = Store.estExpert();
    const notifs = Store.notifications();

    // Sélecteur de projet : réservé à l'expert (le client n'a qu'un dossier).
    const selecteur = document.getElementById('project-selector-wrap');
    if (expert) {
      selecteur.hidden = false;
      const sel = document.getElementById('project-selector');
      sel.innerHTML = Store.state.projets
        .map((p) => `<option value="${esc(p.id)}" ${p.id === projet.id ? 'selected' : ''}>${esc(p.nom)} — ${esc(p.ville)}</option>`)
        .join('');
    } else {
      selecteur.hidden = true;
    }

    // Identité affichée — la fonction vient de la fiche de l'expert s'il est déclaré.
    const fiche = expert ? Store.expertParNom(projet.consultant?.nom) : null;
    const identite = expert
      ? {
          nom: projet.consultant?.nom || 'Expert ElodiaTech',
          role: fiche?.fonction || 'Consultant ElodiaTech',
        }
      : { nom: projet.client.nom, role: projet.client.fonction };

    document.getElementById('user-name').textContent = identite.nom;
    const av = document.getElementById('user-avatar');
    av.textContent = initiales(identite.nom);
    av.className = 'avatar' + (expert ? ' avatar--admin' : '');

    document.getElementById('sidebar-user-name').textContent = identite.nom;
    document.getElementById('sidebar-user-role').textContent = identite.role;
    const savatar = document.getElementById('sidebar-avatar');
    savatar.textContent = initiales(identite.nom);
    savatar.className = 'avatar avatar--lg' + (expert ? ' avatar--admin' : '');

    // Badge de rôle
    const badgeRole = document.getElementById('role-badge');
    // Bascule d'affichage : l'expert voit la plateforme comme son client, puis revient.
    badgeRole.hidden = Store.estClientReel();
    badgeRole.innerHTML = expert
      ? '<i class="fa-solid fa-eye"></i><span class="hide-sm">Voir comme le client</span>'
      : '<i class="fa-solid fa-user-gear"></i><span class="hide-sm">Revenir en expert</span>';
    badgeRole.className = 'btn btn--sm ' + (expert ? '' : 'btn--accent');

    // Avancement global
    const pct = Store.avancement();
    document.getElementById('topbar-progress-value').textContent = pct + ' %';
    document.getElementById('topbar-progress-fill').style.width = pct + '%';

    // Compteur de notifications
    const badge = document.getElementById('notif-count');
    if (notifs.length) {
      badge.textContent = notifs.length;
      badge.hidden = false;
    } else {
      badge.hidden = true;
    }

    // Thème
    const iTheme = document.querySelector('#btn-theme i');
    iTheme.className = Store.state.theme === 'dark' ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
    document.getElementById('btn-theme').setAttribute(
      'aria-label', Store.state.theme === 'dark' ? 'Passer en thème clair' : 'Passer en thème sombre');
  },

  renderSidebar() {
    const route = Store.resoudreRoute(Store.state.route);
    const active = Store.rubriqueDe(route)?.id;
    const projet = Store.projet();

    const compteurs = {
      feuille: Store.actionsClient().length,
      dossier: Store.signaturesEnAttente().length,
    };

    const rubriques = Store.rubriquesVisibles().filter((r) => r.groupe !== 'console');
    const html = GROUPES_MENU.map((g) => {
      const items = rubriques.filter((r) => r.groupe === g.id);
      if (!items.length) return '';
      return `
      <div class="nav-group">
        <div class="nav-group__title"><i class="${esc(g.icone)}"></i> ${esc(g.titre)}</div>
        ${items.map((r) => {
          const n = compteurs[r.id] || 0;
          return `<button class="nav-item ${r.id === active ? 'is-active' : ''}"
                    data-action="aller-rubrique" data-rubrique="${esc(r.id)}" ${r.id === active ? 'aria-current="page"' : ''}>
              <i class="${esc(r.icone)}"></i>
              <span>${esc(r.label)}</span>
              ${n ? `<span class="nav-item__count">${n}</span>` : ''}
            </button>`;
        }).join('')}
      </div>`;
    }).join('');

    document.getElementById('sidebar-nav').innerHTML = html;

    // Encart référent / client
    const expert = Store.estExpert();
    document.getElementById('sidebar-footer').innerHTML = expert
      ? `<div class="card card--flat" style="padding:12px">
           <div class="text-xs text-muted fw-800">Client suivi</div>
           <strong class="text-sm">${esc(projet.client.nom)}</strong>
           <div class="text-xs text-muted">${esc(projet.client.fonction)}</div>
           <button class="btn btn--sm btn--block" style="margin-top:10px" data-action="aller" data-route="messagerie">
             <i class="fa-solid fa-paper-plane"></i> Écrire au client
           </button>
         </div>`
      : `<div class="card card--flat" style="padding:12px">
           <div class="text-xs text-muted fw-800">Votre référent</div>
           <strong class="text-sm">${esc(projet.consultant.nom)}</strong>
           <div class="text-xs text-muted">Consultant ElodiaTech</div>
           <button class="btn btn--sm btn--block" style="margin-top:10px" data-action="aller" data-route="messagerie">
             <i class="fa-solid fa-paper-plane"></i> Envoyer un message
           </button>
         </div>`;
  },

  renderBreadcrumb() {
    const route = Store.resoudreRoute(Store.state.route);
    const mod = MODULES.find((m) => m.id === route);
    const rub = Store.rubriqueDe(route);
    const projet = Store.projet();
    const onglets = rub ? Store.pagesRubrique(rub.id) : [];

    document.getElementById('breadcrumb').innerHTML = `
      <span><i class="fa-solid fa-house"></i> ${Store.estExpert() ? 'Espace expert' : 'Espace client'}</span>
      ${route === 'accueil' ? '' : `<span class="sep">/</span>
      <span class="hide-sm">${esc(projet.nom)}</span>`}
      <span class="sep">/</span>
      <strong>${esc(rub?.label || mod?.label || '')}</strong>
      ${onglets.length > 1 ? `<span class="sep">/</span><span>${esc(mod?.onglet || mod?.label || '')}</span>` : ''}`;
  },

  /** Onglets d'une rubrique qui regroupe plusieurs pages. */
  ongletsRubrique(page) {
    const rub = Store.rubriqueDe(page);
    const pages = rub ? Store.pagesRubrique(rub.id) : [];
    if (pages.length < 2) return '';
    this.derniersOnglets[rub.id] = page;
    const statuts = statutsOnglets(rub.id);
    return `<nav class="onglets" role="tablist" aria-label="${esc(rub.label)}">
        ${pages.map((m) => `<button role="tab" class="onglets__item ${m.id === page ? 'is-active' : ''}"
            aria-selected="${m.id === page}" data-action="aller" data-route="${esc(m.id)}">
            <i class="${esc(m.icone)}"></i> <span>${esc(m.onglet || m.label)}${statuts[m.id]
              ? `<small class="onglets__statut">${esc(statuts[m.id])}</small>` : ''}</span></button>`).join('')}
      </nav>`;
  },

  /** Dernier onglet ouvert dans chaque rubrique, pour y revenir. */
  derniersOnglets: {},

  renderVue() {
    const route = Store.state.route;
    const racine = document.getElementById('view-root');

    // Garde-fou : le rendu ne doit jamais afficher un module hors périmètre
    // (formule non souscrite) ou réservé à l'expert.
    if (!Store.moduleAccessible(route) || !Views[Store.resoudreRoute(route)]) {
      racine.innerHTML = empty(
        'Module indisponible',
        "Ce module n'est pas accessible avec la formule souscrite ou avec votre profil.",
        'fa-solid fa-lock');
      return;
    }
    const page = Store.resoudreRoute(route);
    const vue = Views[page];
    // Fichiers déposés dans les dossiers de sources : relevés une fois par projet en ouvrant le projet de santé.
    if (['atelier-collecte', 'atelier-redaction'].includes(page) && Store.estExpert() && Store.ecritureActive()
        && !Store.state.inventaires?.[Store.state.projetActifId] && !this._inventaireEnCours) {
      this._inventaireEnCours = true;
      Store.inventaireSources().finally(() => { this._inventaireEnCours = false; });
    }

    racine.innerHTML = this.ongletsRubrique(page) + vue(this.filtres);
    const rub = Store.rubriqueDe(page);
    document.title = `${rub?.label || MODULES.find((m) => m.id === page)?.label || ''} · ${APP.nom} ${APP.produit}`;

    // Post-traitements dépendant du DOM fraîchement injecté
    this.detruireCharts();
    if (document.getElementById('chart-statuts')) this.chartStatuts();
    if (document.getElementById('map')) this.initCarte();
    const chat = document.getElementById('chat');
    if (chat) chat.scrollTop = chat.scrollHeight;

    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  },

  renderNotifications() {
    const notifs = Store.notifications();
    const corps = document.getElementById('drawer-body');
    corps.innerHTML = notifs.length
      ? notifs.map((n) => `
          <button class="notif notif--${esc(n.ton)}" ${n.action ? `data-action="${esc(n.action)}" data-id="${esc(Store.state.projetActifId)}"` : `data-action="aller" data-route="${esc(n.route)}"`} data-close-drawer="1">
            <i class="${esc(n.icone)}" style="margin-top:2px"></i>
            <span class="grow">
              <span class="notif__title">${esc(n.titre)}</span>
              <span class="notif__text">${esc(n.texte)}</span>
            </span>
          </button>`).join('')
      : empty('Aucune notification', 'Vous êtes à jour.', 'fa-solid fa-bell-slash');
  },

  /* ======================================================================
     THÈME
     ====================================================================== */
  appliquerTheme() {
    document.documentElement.setAttribute('data-theme', Store.state.theme);
  },

  /* ======================================================================
     GRAPHIQUES
     ====================================================================== */
  detruireCharts() {
    Object.values(this.charts).forEach((c) => { try { c.destroy(); } catch { /* ignore */ } });
    this.charts = {};
  },

  couleurCss(nom) {
    return getComputedStyle(document.documentElement).getPropertyValue(nom).trim();
  },

  chartStatuts() {
    if (typeof Chart === 'undefined') return;
    const rep = Store.repartitionStatuts();
    const cles = Object.keys(rep).filter((k) => rep[k] > 0);
    if (!cles.length) return;

    const couleurs = {
      a_faire: this.couleurCss('--border-strong') || '#94a3b8',
      en_cours: this.couleurCss('--info-500'),
      a_valider: this.couleurCss('--warn-500'),
      valide: this.couleurCss('--ok-500'),
      bloque: this.couleurCss('--danger-500'),
    };

    this.charts.statuts = new Chart(document.getElementById('chart-statuts'), {
      type: 'doughnut',
      data: {
        labels: cles.map((k) => STATUTS[k].label),
        datasets: [{
          data: cles.map((k) => rep[k]),
          backgroundColor: cles.map((k) => couleurs[k]),
          borderColor: this.couleurCss('--surface'),
          borderWidth: 3,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: this.couleurCss('--text-soft'),
              boxWidth: 10, boxHeight: 10, usePointStyle: true, pointStyle: 'circle',
              font: { size: 11, family: "'Plus Jakarta Sans', sans-serif" },
              padding: 14,
            },
          },
          tooltip: {
            callbacks: {
              label: (c) => ` ${c.label} : ${c.parsed} prestation${c.parsed > 1 ? 's' : ''}`,
            },
          },
        },
      },
    });
  },

  /* ======================================================================
     CARTE
     ====================================================================== */
  initCarte() {
    if (typeof L === 'undefined') return;
    const projet = Store.projet();
    const el = document.getElementById('map');
    if (!el) return;

    if (this.map) { try { this.map.remove(); } catch { /* ignore */ } this.map = null; }

    this.map = L.map(el, { scrollWheelZoom: false }).setView(projet.coords, 14);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(this.map);
    L.marker(projet.coords).addTo(this.map)
      .bindPopup(`<strong>${esc(projet.nom)}</strong><br>${esc(projet.adresse || projet.ville)}`)
      .openPopup();

    setTimeout(() => this.map && this.map.invalidateSize(), 120);
  },

  /* ======================================================================
     NAVIGATION
     ====================================================================== */
  aller(route) {
    route = Store.resoudreRoute(route);
    if (!Store.moduleAccessible(route)) {
      toast("Ce module n'est pas accessible avec la formule souscrite.", 'warn');
      return;
    }
    this.filtres = {};
    this.fermerSidebar();
    Store.setRoute(route);
  },

  ouvrirSidebar() {
    document.getElementById('sidebar').classList.add('is-open');
    document.getElementById('sidebar-backdrop').classList.add('is-open');
  },

  fermerSidebar() {
    document.getElementById('sidebar').classList.remove('is-open');
    document.getElementById('sidebar-backdrop').classList.remove('is-open');
  },

  basculerDrawer(forcer) {
    const d = document.getElementById('drawer');
    const ouvert = forcer !== undefined ? forcer : !d.classList.contains('is-open');
    d.classList.toggle('is-open', ouvert);
    d.setAttribute('aria-hidden', String(!ouvert));
  },

  /**
   * Lit les saisies d'une rubrique du questionnaire dans la page.
   * Les lignes de tableau entièrement vides sont écartées.
   */
  lireRubrique(rubId, { garderVides = false } = {}) {
    const r = QUESTIONNAIRE.find((x) => x.id === rubId);
    const donnees = { ...Store.reponsesRubrique(rubId) };
    if (!r) return donnees;
    r.champs.forEach((c) => {
      if (c.type === 'fichiers') return;
      if (c.type === 'tableau') {
        const lignes = [];
        document.querySelectorAll(`[data-q-cellule^="${rubId}.${c.id}."]`).forEach((el) => {
          const [, , i, col] = el.dataset.qCellule.split('.');
          if (!lignes[i]) lignes[i] = {};
          lignes[i][col] = el.value.trim();
        });
        const toutes = Array.from(lignes, (l) => l || {});
        donnees[c.id] = garderVides ? toutes : toutes.filter((l) => Object.values(l).some((v) => v));
        return;
      }
      const champ = document.querySelector(`[data-q-champ="${rubId}.${c.id}"]`);
      if (champ) donnees[c.id] = champ.value.trim();
    });
    return donnees;
  },

  /** Après un nouveau rendu, ramène l'écran sur la rubrique en cours. */
  revenirA(idElement) {
    setTimeout(() => document.getElementById(idElement)?.scrollIntoView({ block: 'start' }), 0);
  },

  /* ======================================================================
     ÉVÉNEMENTS
     ====================================================================== */
  brancherEvenements() {
    // --- Délégation des clics ---
    document.addEventListener('click', (e) => {
      const cible = e.target.closest('[data-action]');
      if (!cible || cible.tagName === 'SELECT') return;
      const action = cible.dataset.action;
      if (this.actions[action]) {
        e.preventDefault();
        this.actions[action].call(this, cible, e);
      }
      if (cible.dataset.closeDrawer) this.basculerDrawer(false);
    });

    // --- Délégation des changements (selects) ---
    document.addEventListener('change', (e) => {
      const cible = e.target.closest('[data-action]');
      if (cible && this.actions[cible.dataset.action]) {
        this.actions[cible.dataset.action].call(this, cible, e);
        return;
      }
      if (e.target.id === 'project-selector') Store.setProjet(e.target.value);
      if (['filtre-lot', 'filtre-statut'].includes(e.target.id)) this.majFiltres();
      if (['doc-cat'].includes(e.target.id)) this.majFiltresDocs();
      if (e.target.id === 'planning-projet') {
        this.filtres = { ...this.filtres, projet: e.target.value };
        this.renderVue();
      }
    });

    // --- Saisies filtrantes ---
    document.addEventListener('input', debounce((e) => {
      if (e.target.id === 'filtre-q') this.majFiltres();
      if (e.target.id === 'doc-q') this.majFiltresDocs();
      if (e.target.id === 'faq-q') this.majFiltresFaq();
      if (e.target.id === 'global-search') this.rechercheGlobale(e.target.value);
    }, 220));

    // --- Formulaires ---
    document.addEventListener('submit', (e) => {
      if (e.target.id === 'form-message') {
        e.preventDefault();
        this.envoyerMessage();
      }
      if (e.target.id === 'form-connexion') {
        e.preventDefault();
        this.connexionParEmail();
      }
    });

    // --- Bascule de thème depuis l'écran de connexion ---
    document.getElementById('connexion-theme')?.addEventListener('click', () => {
      Store.setTheme(Store.state.theme === 'dark' ? 'light' : 'dark');
    });

    // --- Clavier ---
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        Modal.close();
        this.basculerDrawer(false);
        this.fermerSidebar();
        this.fermerRecherche();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        document.getElementById('global-search')?.focus();
      }
    });

    // --- Fermeture de la recherche au clic extérieur ---
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.topbar__search')) this.fermerRecherche();
    });

    // --- Redimensionnement : la carte doit se recalculer ---
    window.addEventListener('resize', debounce(() => {
      if (this.map) this.map.invalidateSize();
      if (window.innerWidth > 1024) this.fermerSidebar();
    }, 200));
  },

  /* ---- Filtres ---- */
  majFiltres() {
    this.filtres = {
      q: document.getElementById('filtre-q')?.value || '',
      lot: document.getElementById('filtre-lot')?.value || '',
      statut: document.getElementById('filtre-statut')?.value || '',
    };
    this.renderVue();
    document.getElementById('filtre-q')?.focus();
  },

  majFiltresDocs() {
    this.filtres = {
      q: document.getElementById('doc-q')?.value || '',
      cat: document.getElementById('doc-cat')?.value || '',
    };
    this.renderVue();
    document.getElementById('doc-q')?.focus();
  },

  majFiltresFaq() {
    this.filtres = { q: document.getElementById('faq-q')?.value || '' };
    this.renderVue();
    const champ = document.getElementById('faq-q');
    if (champ) { champ.focus(); champ.setSelectionRange(champ.value.length, champ.value.length); }
  },

  /* ---- Recherche globale ---- */
  rechercheGlobale(terme) {
    const boite = document.getElementById('search-results');
    const res = Store.rechercher(terme);

    if (!terme || terme.trim().length < 2) {
      boite.hidden = true;
      return;
    }

    boite.hidden = false;
    boite.innerHTML = res.length
      ? res.map((r) => `
          <button class="search-result" data-action="aller" data-route="${esc(r.route)}">
            <span class="search-result__icon"><i class="${esc(r.icone)}"></i></span>
            <span class="grow" style="text-align:left">
              <span class="search-result__label">${esc(r.label)}</span>
              <span class="search-result__meta">${esc(r.type)} · ${esc(r.meta)}</span>
            </span>
          </button>`).join('')
      : `<div class="search-empty">Aucun résultat pour « ${esc(terme)} »</div>`;
  },

  fermerRecherche() {
    const boite = document.getElementById('search-results');
    if (boite) boite.hidden = true;
  },

  /* ---- Connexion ---- */

  erreurConnexion(message) {
    const zone = document.getElementById('connexion-erreur');
    zone.innerHTML = `<i class="fa-solid fa-circle-exclamation"></i> ${esc(message)}`;
    zone.hidden = false;
  },

  /**
   * Un client arrive par son lien personnel : …/?c=JETON
   * Le jeton est retiré de l'adresse aussitôt lu, pour qu'il ne traîne pas
   * dans l'historique ni dans une capture d'écran.
   */
  async connexionParLien() {
    const params = new URLSearchParams(window.location.search);
    const jeton = params.get('c');
    if (!jeton) return false;

    // L'adresse de la passerelle peut voyager dans le lien lui-même.
    const passerelle = params.get('s');
    if (passerelle && /^https:\/\/script\.google\.com\//.test(passerelle)) {
      Store.commit((s) => {
        s.reglages.webAppUrl = passerelle;
        s.reglages.source = 'sheets';
      });
    }

    // Le jeton quitte la barre d'adresse aussitôt lu.
    history.replaceState(null, '', window.location.pathname);

    // Un lien a été présenté : la liste des profils de démonstration n'a plus
    // lieu d'être, même si la suite échoue.
    this.lienPresente = true;

    if (!Store.state.reglages.webAppUrl) {
      this.erreurConnexion(
        "Votre espace n'a pas pu être ouvert : l'application n'est pas reliée à sa base. "
        + 'Signalez-le à votre référent ElodiaTech, il vous renverra un lien valide.');
      return false;
    }

    try {
      await Store.connecterAuServeur({ jeton });
      toast('Bienvenue sur votre espace de suivi.', 'ok');
      return true;
    } catch (err) {
      this.erreurConnexion(
        `Ce lien ne fonctionne plus (${err.message}). `
        + 'Demandez-en un nouveau à votre référent ElodiaTech.');
      return false;
    }
  },

  async connexionParEmail() {
    const champEmail = document.getElementById('connexion-email');
    const champCode = document.getElementById('connexion-code');
    const zone = document.getElementById('connexion-erreur');
    const bouton = document.querySelector('#form-connexion button[type="submit"]');
    const code = champCode?.value.trim() || '';
    const surSheets = Store.state.reglages.source === 'sheets';

    zone.hidden = true;

    // --- Source réelle : c'est le serveur qui décide ---
    if (surSheets) {
      if (!code) {
        this.erreurConnexion("Saisissez votre code expert. Un client accède à son espace par son lien personnel.");
        champCode?.focus();
        return;
      }

      const libelle = bouton.innerHTML;
      bouton.disabled = true;
      bouton.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Vérification…';

      try {
        const res = await Store.connecterAuServeur({ cle: code, identifiant: champEmail.value.trim() });
        toast(`Portefeuille chargé — ${res.projets} client${res.projets > 1 ? 's' : ''}.`, 'ok');
      } catch (err) {
        bouton.disabled = false;
        bouton.innerHTML = libelle;
        this.erreurConnexion(`Code refusé (${err.message}).`);
        champCode.value = '';
        champCode.focus();
      }
      return;
    }

    // --- Jeu de démonstration : identification locale, sans secret ---
    const profil = Store.identifier(champEmail.value);
    if (!profil) {
      this.erreurConnexion(this.lienPresente
        ? "L'application n'est pas reliée à sa base : votre dossier ne peut pas être ouvert "
          + 'depuis ce navigateur. Signalez-le à votre référent ElodiaTech.'
        : "Cette adresse n'est rattachée à aucun dossier. "
          + 'Choisissez un profil ci-dessous ou contactez votre référent ElodiaTech.');
      champEmail.focus();
      return;
    }

    Store.connecter({ role: profil.role, projetId: profil.projetId, identifiant: champEmail.value.trim() });
    toast(`Bienvenue, ${profil.nom}.`, 'ok');
  },

  /* ---- Invitation du client ---- */

  /** Lien personnel d'accès à l'espace du client. */
  lienAcces(projet) {
    const base = window.location.origin + window.location.pathname;
    // Tant que WEB_APP_URL n'est pas renseignée dans config.js, le lien
    // transporte l'adresse de la passerelle : sans quoi le navigateur du
    // client ne saurait pas où interroger la base.
    const passerelle = Store.state.reglages.webAppUrl || '';
    const complement = (!WEB_APP_URL && passerelle) ? `&s=${encodeURIComponent(passerelle)}` : '';
    return `${base}?c=${projet.jeton}${complement}`;
  },

  /**
   * Courriel de bienvenue, repris des modèles du kit (Google Docs) : livret
   * d'accueil de la formule, lien personnel, prochaines étapes, règlement.
   * Tant que le dossier contractuel n'est pas signé et l'acompte encaissé,
   * le courriel annonce seulement l'ouverture de l'espace.
   */
  courrielInvitation(projet, lien, { relance = false } = {}) {
    const f = FORMULES[projet.formule];
    const actif = Store.phaseMission(projet.id).faits.active;
    const em = Store.emetteur() || {};
    const signataire = projet.consultant?.nom || em.representant || 'ElodiaTech';
    const lancement = Store.liste('evenements', projet.id)
      .filter((e) => estUnEchange(e.type) && /lancement/i.test(e.titre || '') && e.date >= Dates.today())
      .sort((a, b) => a.date.localeCompare(b.date))[0];
    const visio = lancement
      ? `Visioconférence de lancement : le ${Dates.formatLong(lancement.date)}${lancement.heure ? ` à ${lancement.heure}` : ''}${lancement.lien ? ` (${lancement.lien})` : ''}.`
      : 'Visioconférence de lancement : je vous propose une date très prochainement.';
    const solde = projet.formule === 'F1'
      ? '3 mois après la remise du projet de santé finalisé'
      : "3 mois après le dépôt du dossier complet auprès de l'ARS";
    const bonjour = `Bonjour${projet.client?.nom ? ' ' + projet.client.nom : ''},`;

    if (relance) {
      return {
        objet: `Rappel — votre espace de suivi ElodiaTech : ${projet.nom}`,
        corps: `${bonjour}\n\n`
          + `Je me permets de revenir vers vous : votre espace de suivi en ligne pour ${projet.nom} est ouvert, `
          + `mais il n'a pas encore été consulté. C'est là que se trouvent la feuille de route, les documents à fournir `
          + `et la rubrique « Informations du projet », point de départ de notre travail.\n\n`
          + `Votre lien personnel :\n${lien}\n\n`
          + `Votre livret d'accueil :\n${LIVRETS_ACCUEIL[projet.formule] || ''}\n\n`
          + `Si le lien ne s'ouvre pas, répondez simplement à ce courriel : je vous en adresserai un nouveau.\n\n`
          + `Bien cordialement,\n\n${signataire}\nElodiaTech · Ingénierie médicale`
          + `${em.telephone ? '\n' + em.telephone : ''}${projet.consultant?.email ? '\n' + projet.consultant.email : ''}`,
      };
    }

    const ouverture = actif
      ? `Merci pour votre confiance. Votre dossier contractuel est signé et votre acompte encaissé : l'accompagnement Formule ${f.code} · ${f.nom} pour le projet ${projet.nom} démarre, votre projet est activé.`
      : `Votre espace de suivi en ligne pour le projet ${projet.nom} (Formule ${f.code} · ${f.nom}) est ouvert.`;

    const corps = `${bonjour}\n\n${ouverture}\n\n`
      + `${CONTENU_FORMULES[f.code] || ''} La durée indicative de l'accompagnement est de ${f.dureeMois} mois ; `
      + `elle dépend de la disponibilité de l'équipe et des délais d'instruction des administrations.\n\n`
      + `VOTRE LIVRET D'ACCUEIL\n`
      + `Pour bien démarrer, nous avons préparé un livret qui présente les maisons et centres de santé, l'intérêt de l'exercice coordonné `
      + `pour les praticiens, les patients et le territoire, les grandes étapes de la création jusqu'au lancement, les financements, `
      + `la télésanté et les règles de communication :\n${LIVRETS_ACCUEIL[f.code] || ''}\n\n`
      + `UN SUIVI ENTIÈREMENT EN LIGNE\n`
      + `Le suivi de votre projet se fait en ligne, dans un espace réservé à votre équipe, accessible sur ordinateur, tablette et téléphone :\n`
      + `${lien}\n\n`
      + `Vous y retrouvez la feuille de route et l'avancement, les documents et les pièces à fournir, les livrables à relire et à valider, `
      + `les signatures électroniques, nos échanges et les comptes rendus. Ce lien est personnel : merci de ne le partager qu'avec les membres `
      + `de votre équipe. L'accès est fermé à la clôture de la mission : pensez à télécharger les documents que vous souhaitez conserver. `
      + `Pour transmettre vos documents, privilégiez le dépôt dans votre espace plutôt que l'envoi par courriel.\n\n`
      + `VOS PROCHAINES ÉTAPES\n`
      + `1. Ouvrez votre espace avec le lien ci-dessus.\n`
      + `2. Complétez la rubrique « Informations du projet » de votre espace : c'est le seul formulaire à remplir.\n`
      + `3. ${visio}\n`
      + `4. Désignez un référent dans votre équipe : il sera notre interlocuteur principal.\n\n`
      + (actif
        ? `RÈGLEMENT\nVotre facture d'acompte (${ECHEANCIER[0].part} %), acquittée, est jointe à ce courriel. `
          + `Le solde de ${ECHEANCIER[1].part} % sera facturé à la validation du projet de santé par l'ARS ou, au plus tard, ${solde} `
          + `(conditions particulières, article 2).\n\n`
        : '')
      + `Je reste à votre disposition pour toute question et me réjouis de construire ce projet avec vous.\n\n`
      + `Bien cordialement,\n\n${signataire}\nElodiaTech · Ingénierie médicale\n${em.ville || 'Fort-de-France, Martinique'}`
      + `${projet.consultant?.email ? '\n' + projet.consultant.email : ''}${em.telephone ? '\n' + em.telephone : ''}`;

    return {
      objet: actif ? `Bienvenue chez ElodiaTech : votre accompagnement « ${f.nom} » démarre` : `Votre espace de suivi ElodiaTech — ${projet.nom}`,
      corps,
    };
  },

  /**
   * Fenêtre « Inviter le client ». Rien n'est envoyé d'ici : le courriel
   * s'ouvre dans Gmail ou votre messagerie, prêt à être relu puis expédié
   * par vous. Le moyen choisi est consigné avec la date.
   */
  afficherInvitation(projet) {
    const lien = this.lienAcces(projet);
    const acces = Store.etatInvitation(projet.id);
    const phase = Store.phaseMission(projet.id);
    const relance = acces.etat === 'a_relancer' || acces.etat === 'invite';
    const { objet, corps } = this.courrielInvitation(projet, lien, { relance });
    const destinataire = projet.client?.email || '';
    const expediteur = Store.expertParNom(projet.consultant?.nom)?.email || projet.consultant?.email || '';
    const gmail = 'https://mail.google.com/mail/'
      + (expediteur ? `?authuser=${encodeURIComponent(expediteur)}&` : '?')
      + `view=cm&fs=1&to=${encodeURIComponent(destinataire)}`
      + `&su=${encodeURIComponent(objet)}&body=${encodeURIComponent(corps)}`;
    const mailto = `mailto:${encodeURIComponent(destinataire)}?subject=${encodeURIComponent(objet)}&body=${encodeURIComponent(corps)}`;
    const numero = numeroInternational(projet.client?.tel, projet.client?.indicatif);
    const texteWa = `Bonjour, voici votre espace de suivi ElodiaTech pour ${projet.nom} : ${lien}\n`
      + `Votre livret d'accueil : ${LIVRETS_ACCUEIL[projet.formule] || ''}`;
    const whatsapp = numero ? `https://wa.me/${numero}?text=${encodeURIComponent(texteWa)}` : '';
    const facture = Store.factureAcompte(projet.id);

    const manques = [];
    if (!phase.faits.contrat) manques.push('dossier contractuel non signé');
    if (!phase.faits.acompte) manques.push('acompte non encaissé');
    if (!destinataire) manques.push('aucune adresse électronique dans la fiche client');

    const canal = (id, href, icone, couleur, titre, detail, cible = '_blank') => `
      <button type="button" class="file-row" style="width:100%;text-align:left" data-action="envoyer-invitation"
              data-id="${esc(projet.id)}" data-canal="${esc(id)}" data-href="${esc(href)}" data-cible="${esc(cible)}">
        <span class="file-icon" style="color:${couleur}"><i class="${icone}"></i></span>
        <span class="grow">
          <span class="text-sm fw-800" style="display:block">${titre}</span>
          <span class="text-xs text-muted">${detail}</span>
        </span>
        <i class="fa-solid fa-arrow-up-right-from-square text-muted text-xs"></i>
      </button>`;

    Modal.open({
      titre: `${relance ? 'Relancer' : 'Inviter'} ${projet.client?.nom || projet.nom}`,
      soustitre: `${projet.nom} · Formule ${projet.formule} — ${acces.label}`,
      corps: `
        ${manques.length ? `
        <div class="card card--flat" style="margin-bottom:14px;border-left:3px solid var(--warn-500)">
          <p class="text-sm"><strong>À vérifier avant l'envoi :</strong> ${esc(manques.join(' · '))}.</p>
          ${!phase.faits.active ? `<p class="text-xs text-muted" style="margin-top:6px">
            Le courriel se limite alors à l'ouverture de l'espace : il ne mentionne ni l'activation du projet ni la facture d'acompte.</p>` : ''}
        </div>` : ''}

        <div class="field">
          <label class="field__label" for="lien-client-champ">Lien personnel</label>
          <div class="input-group">
            <input type="text" id="lien-client-champ" class="input--mono" readonly value="${esc(lien)}">
            <button class="btn" data-action="copier-lien"><i class="fa-solid fa-copy"></i> Copier</button>
          </div>
        </div>

        <details style="margin:12px 0">
          <summary class="text-sm fw-800" style="cursor:pointer">Relire le courriel (${esc(relance ? 'relance' : 'bienvenue')})</summary>
          <p class="text-xs text-muted" style="margin:8px 0 4px">Objet : ${esc(objet)}</p>
          <pre class="text-xs" style="white-space:pre-wrap;max-height:260px;overflow:auto;background:var(--surface-2,#f5f7fa);padding:10px;border-radius:8px">${esc(corps)}</pre>
        </details>

        <h4 class="section-title" style="margin:14px 0 10px"><i class="fa-solid fa-paper-plane"></i> Envoyer l'invitation</h4>
        <div class="stack-xs">
          ${canal('gmail', gmail, 'fa-solid fa-envelope-open-text', 'var(--danger-500)', `Par Gmail${expediteur ? '' : ' (compte par défaut)'}`,
            `${expediteur ? `Depuis ${esc(expediteur)}` : 'Aucune adresse dans votre fiche expert'}${destinataire ? ` vers ${esc(destinataire)}` : ''}`)}
          ${canal('messagerie', mailto, 'fa-solid fa-envelope', 'var(--brand-500)', 'Par votre logiciel de messagerie',
            destinataire ? `Message pré-rédigé à ${esc(destinataire)}` : "Le message s'ouvrira sans destinataire", '_self')}
          ${whatsapp
            ? canal('whatsapp', whatsapp, 'fa-brands fa-whatsapp', 'var(--ok-500)', 'Par WhatsApp', `Lien et livret au +${esc(numero)}`)
            : `<div class="file-row" style="opacity:.7">
                <span class="file-icon" style="color:var(--text-muted)"><i class="fa-brands fa-whatsapp"></i></span>
                <span class="grow"><span class="text-sm fw-800" style="display:block">Par WhatsApp — indisponible</span>
                  <span class="text-xs text-muted">${projet.client?.tel ? "Numéro incomplet : vérifiez l'indicatif dans la fiche client." : 'Aucun téléphone dans la fiche client.'}</span></span>
                <button class="btn btn--sm" data-action="fiche-client" data-id="${esc(projet.id)}">Ouvrir la fiche</button>
              </div>`}
        </div>

        ${facture && !relance && phase.faits.active ? `
        <div class="card card--flat" style="margin-top:14px">
          <p class="text-sm"><i class="fa-solid fa-paperclip"></i> <strong>Pièce jointe :</strong> facture d'acompte ${esc(facture.numero)}, acquittée.</p>
          ${urlSure(facture.docUrl) ? `<a class="btn btn--sm" style="margin-top:8px" href="${esc(urlSure(facture.docUrl))}" target="_blank" rel="noopener noreferrer">
            <i class="fa-solid fa-file-invoice"></i> Ouvrir la facture (Fichier → Télécharger → PDF)</a>` : ''}
        </div>` : ''}

        <div class="card card--flat" style="margin-top:14px;border-left:3px solid var(--warn-500)">
          <p class="text-sm text-soft">Ce lien tient lieu de mot de passe : il ouvre ce dossier, et lui seul. Ne le mettez pas dans un message collectif.
            L'ouverture de l'espace par le client s'affiche ensuite dans la console d'accueil.</p>
          <p class="text-xs text-muted" style="margin-top:6px">Pour l'invalider : videz la cellule « jeton » de ce projet dans la feuille, puis rouvrez cette fenêtre.</p>
        </div>`,
      actions: `${acces.etat !== 'a_inviter' ? '' : `<button class="btn btn--ghost" data-action="noter-invitation" data-id="${esc(projet.id)}" data-canal="autre">Déjà invité autrement</button>`}
        <button class="btn" data-action="fermer-modal">Fermer</button>`,
    });
  },

  /* ---- Messagerie ---- */
  envoyerMessage() {
    const champ = document.getElementById('message-input');
    const texte = champ.value.trim();
    if (!texte) return;

    const projet = Store.projet();
    const expert = Store.estExpert();
    Store.ajouterMessage(texte, expert ? projet.consultant.nom : projet.client.nom, expert ? 'expert' : 'client');
    champ.value = '';
    setTimeout(() => document.getElementById('message-input')?.focus(), 30);
  },

  /* ======================================================================
     ACTIONS (data-action="…")
     ====================================================================== */
  actions: {

    /* --- Informations du projet (questionnaire) --- */
    'q-enregistrer'(el) {
      const rub = el.dataset.rub;
      App.filtres = { ...App.filtres, rub: el.dataset.aller || rub };
      Store.enregistrerRubrique(rub, App.lireRubrique(rub));
      if (el.dataset.aller) App.renderVue();
      else App.revenirA(`q-${rub}`);
      const r = QUESTIONNAIRE.find((x) => x.id === rub);
      toast(Store.ecritureActive()
        ? `« ${r ? r.titre : rub} » enregistré.`
        : `« ${r ? r.titre : rub} » enregistré dans ce navigateur (démonstration).`, 'ok');
    },

    /** Change de rubrique ; ce qui a été saisi dans la rubrique ouverte est enregistré d'abord. */
    'q-rubrique'(el) {
      const ouverte = document.querySelector('[data-action="q-enregistrer"]')?.dataset.rub;
      if (ouverte && ouverte !== el.dataset.rub) {
        const saisie = App.lireRubrique(ouverte);
        const avant = Store.reponsesRubrique(ouverte);
        if (JSON.stringify(saisie) !== JSON.stringify(avant)) Store.enregistrerRubrique(ouverte, saisie);
      }
      App.filtres = { ...App.filtres, rub: el.dataset.rub };
      App.renderVue();
    },

    'q-ajouter-ligne'(el) {
      const { rub, champ } = el.dataset;
      App.filtres = { ...App.filtres, rub };
      const donnees = App.lireRubrique(rub, { garderVides: true });
      donnees[champ] = (Array.isArray(donnees[champ]) ? donnees[champ] : []).concat([{}]);
      // Saisie gardée localement : l'envoi au serveur se fait à l'enregistrement.
      Store.enregistrerRubrique(rub, donnees, { pousser: false });
      App.revenirA(`q-${rub}`);
    },

    'q-retirer-ligne'(el) {
      const { rub, champ } = el.dataset;
      App.filtres = { ...App.filtres, rub };
      const donnees = App.lireRubrique(rub, { garderVides: true });
      const lignes = Array.isArray(donnees[champ]) ? donnees[champ] : [];
      const i = Number(el.dataset.ligne);
      const pleine = lignes[i] && Object.values(lignes[i]).some((v) => String(v || '').trim());
      const retirer = () => {
        lignes.splice(i, 1);
        donnees[champ] = lignes;
        Store.enregistrerRubrique(rub, donnees, { pousser: false });
        App.revenirA(`q-${rub}`);
        toast('Ligne retirée. Cliquez sur « Enregistrer » pour confirmer.', 'info');
      };
      if (!pleine) { retirer(); return; }
      Modal.confirmer({
        titre: 'Retirer cette ligne ?',
        texte: 'Elle disparaîtra de la rubrique dès que vous aurez enregistré.',
        libelle: 'Retirer',
        onConfirm: retirer,
      });
    },

    'q-deposer'(el) {
      const { rub, champ } = el.dataset;
      App.filtres = { ...App.filtres, rub };
      const r = QUESTIONNAIRE.find((x) => x.id === rub);
      const c = r && r.champs.find((x) => x.id === champ);
      if (!c) return;

      if (!Store.ecritureActive()) {
        toast('Le dépôt de fichiers demande la connexion à la base Google.', 'warn');
        return;
      }
      // Les saisies en cours de la rubrique sont gardées avant l'ouverture de la fenêtre.
      Store.enregistrerRubrique(rub, App.lireRubrique(rub), { pousser: false });
      const projet = Store.projet();

      Modal.televersement({
        categorie: c.categorie || 'Projet',
        titre: c.label,
        soustitre: `Le fichier est rangé dans le dossier « ${c.categorie || 'Projet'} » de votre projet. `
                 + `${formaterOctets(TAILLE_MAX_DEPOT)} au maximum par fichier.`,
        onFichier: (reference, categorieChoisie) => {
          Store.ajouterDocument({
            nom: reference.nom,
            cat: categorieChoisie,
            type: formatFichier(reference.nom),
            url: reference.url,
            taille: reference.taille,
            piece: `Q:${rub}.${champ}`,
            auteur: Store.estExpert() ? projet.consultant?.nom : projet.client?.nom,
          });
          App.revenirA(`q-${rub}`);
        },
      });
    },

    /* --- Navigation & coque --- */
    aller(el) { App.aller(el.dataset.route); },

    'toggle-sidebar'() {
      const ouvert = document.getElementById('sidebar').classList.contains('is-open');
      ouvert ? App.fermerSidebar() : App.ouvrirSidebar();
    },

    'fermer-sidebar'() { App.fermerSidebar(); },

    'toggle-theme'() {
      Store.setTheme(Store.state.theme === 'dark' ? 'light' : 'dark');
    },

    'toggle-drawer'() { App.basculerDrawer(); },

    imprimer() { window.print(); },

    /* --- Rôles --- */
    'changer-role'() {
      const projet = Store.projet();

      // Une session cliente réelle n'a qu'un espace : rien à choisir, pas de
      // bouton qui suggérerait le contraire. Juste son compte et la sortie.
      if (Store.estClientReel()) {
        Modal.open({
          titre: projet.client.nom,
          soustitre: projet.client.fonction || 'Votre espace de suivi',
          corps: `
            <div class="file-row">
              <div class="avatar avatar--lg">${esc(initiales(projet.client.nom))}</div>
              <div class="grow">
                <div class="text-sm fw-800">${esc(projet.nom)}</div>
                <div class="text-xs text-muted">${esc(projet.ville)}</div>
              </div>
            </div>`,
          actions: `<button class="btn btn--danger" data-action="se-deconnecter">
                      <i class="fa-solid fa-arrow-right-from-bracket"></i> Se déconnecter
                    </button>`,
        });
        return;
      }

      Modal.open({
        titre: 'Changer d\'espace',
        soustitre: 'Cette bascule permet de visualiser la plateforme telle que la voit chaque profil.',
        corps: `
          <div class="stack-xs">
            <button class="file-row" style="width:100%;text-align:left" data-action="definir-role" data-role="client">
              <div class="avatar avatar--lg">${esc(initiales(projet.client.nom))}</div>
              <div class="grow">
                <div class="text-sm fw-800">${esc(projet.client.nom)}</div>
                <div class="text-xs text-muted">${esc(projet.client.fonction)} — espace client</div>
              </div>
              ${Store.state.role === 'client' ? badge('Actif', 'ok', 'fa-solid fa-check') : '<i class="fa-solid fa-chevron-right text-muted"></i>'}
            </button>
            <button class="file-row" style="width:100%;text-align:left" data-action="definir-role" data-role="expert">
              <div class="avatar avatar--lg avatar--admin">${esc(initiales(projet.consultant.nom))}</div>
              <div class="grow">
                <div class="text-sm fw-800">${esc(projet.consultant.nom)}</div>
                <div class="text-xs text-muted">Consultant ElodiaTech — espace expert</div>
              </div>
              ${Store.state.role === 'expert' ? badge('Actif', 'ok', 'fa-solid fa-check') : '<i class="fa-solid fa-chevron-right text-muted"></i>'}
            </button>
          </div>
          <p class="text-xs text-muted" style="margin-top:14px">
            <i class="fa-solid fa-circle-info"></i>
            L'espace client masque la console de gestion, les champs d'administration et les autres dossiers du portefeuille.
          </p>`,
        actions: `<button class="btn btn--danger" data-action="se-deconnecter">
                    <i class="fa-solid fa-arrow-right-from-bracket"></i> Se déconnecter
                  </button>`,
      });
    },

    /** Ouvre l'endroit où compléter un élément manquant (rubrique du questionnaire, onglet Collecte…). */
    'aller-manque'(el) {
      App.aller(el.dataset.route);
      if (el.dataset.rub) { App.filtres = { rub: el.dataset.rub }; App.renderVue(); }
    },

    'aller-rubrique'(el) {
      const id = el.dataset.rubrique;
      const pages = Store.pagesRubrique(id).map((m) => m.id);
      const memo = App.derniersOnglets[id];
      App.aller(pages.includes(memo) ? memo : pages[0]);
      Modal.close(true);
    },

    'basculer-vue'() {
      App.filtres = {};
      Store.setRole(Store.estExpert() ? 'client' : 'expert');
      toast(Store.estExpert() ? 'Retour à l’espace expert.' : 'Affichage tel que le client le voit.', 'ok');
    },

    'menu-profil'() {
      if (!Store.estExpert() || Store.estClientReel()) { App.actions['changer-role'](); return; }
      const e = Store.emetteur();
      const ligne = (action, icone, titre, texte, attrs = '') => `
        <button class="file-row" style="width:100%;text-align:left" data-action="${action}" ${attrs}>
          <div class="file-icon"><i class="${icone}"></i></div>
          <div class="grow"><div class="text-sm fw-800">${esc(titre)}</div><div class="text-xs text-muted">${esc(texte)}</div></div>
          <i class="fa-solid fa-chevron-right text-muted"></i>
        </button>`;
      Modal.open({
        titre: e.representant || 'Mon espace',
        soustitre: `${e.qualite || ''} — ${e.nomCommercial || 'ElodiaTech'}`,
        corps: `<div class="stack-xs">
            ${ligne('aller-rubrique', 'fa-solid fa-address-card', 'Clients', 'Portefeuille, création d’un client, dossiers Drive', 'data-rubrique="clients"')}
            ${ligne('aller-rubrique', 'fa-solid fa-sliders', 'Réglages', 'Offres · Société & équipe · Données', 'data-rubrique="reglages"')}
            ${ligne('basculer-vue', 'fa-solid fa-eye', 'Voir comme le client', 'Affiche la plateforme telle que la voit le client suivi')}
            <a class="file-row" href="${esc(GUIDE_EXPERT_URL)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none">
              <span class="file-icon"><i class="fa-solid fa-book-open"></i></span>
              <div class="grow"><div class="text-sm fw-800">Guide utilisateur</div><div class="text-xs text-muted">Conduite d'une mission, écran par écran (Google Docs)</div></div>
              <i class="fa-solid fa-arrow-up-right-from-square text-muted"></i>
            </a>
          </div>`,
        actions: `<button class="btn btn--danger" data-action="se-deconnecter">
                    <i class="fa-solid fa-arrow-right-from-bracket"></i> Se déconnecter</button>`,
      });
    },

    aide() { App.aller('faq'); },

    'definir-role'(el) {
      Modal.close();
      App.filtres = {};
      Store.setRole(el.dataset.role);
      toast(el.dataset.role === 'expert' ? 'Espace expert activé.' : 'Espace client activé.', 'ok');
    },

    'connexion-profil'(el) {
      App.filtres = {};
      Store.connecter({
        role: el.dataset.role,
        projetId: el.dataset.projet,
        identifiant: el.dataset.email,
      });
    },

    'se-deconnecter'() {
      Modal.close();
      App.filtres = {};
      Store.deconnecter();
      const champ = document.getElementById('connexion-email');
      if (champ) champ.value = '';
      const erreur = document.getElementById('connexion-erreur');
      if (erreur) erreur.hidden = true;
    },

    /* --- Prestations --- */
    'changer-statut'(el) {
      // Un jalon non atteint retient les étapes qui en dépendent avant soumission.
      const manquants = ['a_valider', 'valide'].includes(el.value) ? Store.prerequisManquants(el.dataset.id) : [];
      if (manquants.length) {
        el.value = Store.prestations().find((x) => x.id === el.dataset.id)?.etat.statut || 'a_faire';
        toast(`Jalon non atteint : « ${manquants.map((m) => m.titre).join(' », « ')} ». Validez-le, ou passez-le « Non nécessaire ».`, 'warn');
        return;
      }
      const presta = Store.prestations().find((x) => x.id === el.dataset.id);
      if (el.value === 'a_valider' && presta?.cloture !== 'client') {
        el.value = presta?.etat.statut || 'en_cours';
        toast("Cette étape ne se valide pas par le client : marquez-la terminée quand elle l'est.", 'warn');
        return;
      }
      Store.majPrestation(el.dataset.id, { statut: el.value });
      toast(`Statut mis à jour : ${libelleStatut(el.value, presta)}.`, 'ok');
    },

    'valider-prestation'(el) {
      const manquants = Store.prerequisManquants(el.dataset.id);
      if (manquants.length) {
        toast(`Cette étape attend d'abord : « ${manquants.map((m) => m.titre).join(' », « ')} ».`, 'warn');
        return;
      }
      Store.majPrestation(el.dataset.id, { statut: 'valide' });
      const p = PRESTATIONS.find((x) => x.id === el.dataset.id);
      toast(`« ${p?.titre || 'Prestation'} » validée. Merci !`, 'ok');
    },

    'detail-prestation'(el) {
      const p = Store.prestations().find((x) => x.id === el.dataset.id);
      if (!p) return;
      const expert = Store.estExpert();
      const lot = LOTS[p.lot];

      Modal.open({
        titre: p.titre,
        soustitre: `${lot.nom} · livrable : ${p.livrable}`,
        corps: `
          <p class="text-sm text-soft">${esc(p.desc)}</p>
          ${p.etapes ? `<div class="card card--flat" style="margin-top:14px">
              <div class="text-xs text-muted fw-800">Circuit d'instruction</div>
              <ol class="etapes-liste">${p.etapes.map((e) => `<li>${esc(e)}</li>`).join('')}</ol>
              <p class="text-xs text-muted" style="margin-top:8px">La note de suivi indique l'étape en cours.</p>
            </div>` : ''}
          <div class="grid grid-2" style="margin-top:16px">
            <div><span class="text-xs text-muted">Statut</span><br>${badgeStatut(p.etat.statut, p)}</div>
            <div><span class="text-xs text-muted">Se termine par</span><br>${badge(MODES_CLOTURE[p.cloture].label, 'neutre', MODES_CLOTURE[p.cloture].icone)}</div>
            <div><span class="text-xs text-muted">Charge indicative</span><br><strong class="text-sm">${p.jours} jours</strong></div>
            <div><span class="text-xs text-muted">Intervenant</span><br><strong class="text-sm">${esc({ expert: 'ElodiaTech', client: 'Le client', mixte: 'Co-construction' }[p.acteur])}</strong></div>
            <div><span class="text-xs text-muted">Dernière mise à jour</span><br><strong class="text-sm">${esc(Dates.format(p.etat.majLe))}</strong></div>
          </div>
          ${expert ? `
            <div class="stack-sm" style="margin-top:18px">
              <div class="grid grid-2">
                <div class="field">
                  <label class="field__label" for="pd-echeance">Échéance prévisionnelle</label>
                  <input type="date" id="pd-echeance" value="${esc(p.etat.echeance || '')}">
                </div>
                <div class="field">
                  <label class="field__label" for="pd-realisation">Date de réalisation</label>
                  <input type="date" id="pd-realisation" value="${esc(p.etat.dateRealisation || '')}">
                  <span class="field__hint">La date où le travail a réellement été fait — distincte de l'échéance visée.</span>
                </div>
              </div>
              <!-- Le « Lien du livrable » a été retiré : les pièces se déposent
                   désormais depuis la prestation ou l’espace Documents, et le fichier
                   part dans le bon sous-dossier Drive. Coller une adresse à la
                   main ne rangeait rien. -->
              <div class="field">
                <label class="field__label" for="pd-note">Note de suivi</label>
                <textarea id="pd-note" placeholder="Point d'avancement, blocage, prochaine étape…">${esc(p.etat.note || '')}</textarea>
              </div>
            </div>` : `
            <div class="grid grid-2" style="margin-top:16px">
              ${p.etat.dateRealisation ? `<div><span class="text-xs text-muted">Réalisée le</span><br><strong class="text-sm">${esc(Dates.format(p.etat.dateRealisation))}</strong></div>` : ''}
            </div>
            ${p.etat.note ? `<div class="card card--flat" style="margin-top:16px">
                <div class="text-xs text-muted fw-800">Note de votre référent</div>
                <p class="text-sm">${esc(p.etat.note)}</p>
              </div>` : ''}
            ${urlSure(p.etat.livrableUrl) ? `<a class="btn btn--primary" style="margin-top:14px" href="${esc(urlSure(p.etat.livrableUrl))}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-arrow-up-right-from-square"></i> Consulter le livrable</a>` : ''}
          `}`,
        actions: expert
          ? `<button class="btn" data-action="fermer-modal">Annuler</button>
             <button class="btn btn--primary" data-action="enregistrer-prestation" data-id="${esc(p.id)}"><i class="fa-solid fa-floppy-disk"></i> Enregistrer</button>`
          : `<button class="btn" data-action="fermer-modal">Fermer</button>`,
      });
    },

    'enregistrer-prestation'(el) {
      // `livrableUrl` n'est plus saisissable ici, et n'est donc pas écrit :
      // l'envoyer à vide effacerait les adresses déjà enregistrées.
      Store.majPrestation(el.dataset.id, {
        echeance: document.getElementById('pd-echeance')?.value || '',
        dateRealisation: document.getElementById('pd-realisation')?.value || '',
        note: document.getElementById('pd-note')?.value.trim() || '',
      });
      Modal.close();
      toast('Prestation mise à jour.', 'ok');
    },

    'filtrer-lot'(el) {
      App.filtres = { ...App.filtres, lot: App.filtres.lot === el.dataset.lot ? '' : el.dataset.lot };
      App.renderVue();
    },

    'voir-lot'(el) {
      App.aller('feuille-route');
      App.filtres = { lot: el.dataset.lot };
      App.renderVue();
    },

    'reset-filtres'() { App.filtres = {}; App.renderVue(); },

    'planifier-echeances'() {
      const projet = Store.projet();
      Modal.confirmer({
        titre: 'Recalculer le rétroplanning',
        texte: `Les échéances de toutes les prestations non validées seront recalculées à partir d'aujourd'hui, en suivant la charge indicative de chaque prestation. Les prestations déjà validées ne sont pas modifiées.`,
        libelle: 'Recalculer',
        onConfirm: () => {
          let curseur = 0;
          Store.commit((s) => {
            const p = s.projets.find((x) => x.id === projet.id);
            Store.prestations(projet.id).forEach((presta) => {
              if (presta.etat.statut === 'valide') return;
              curseur += presta.jours;
              p.prestations[presta.id] = {
                ...p.prestations[presta.id],
                echeance: Dates.addDays(Dates.today(), curseur),
              };
            });
          });
          toast('Rétroplanning recalculé.', 'ok');
        },
      });
    },

    /* --- Projet de santé / identité --- */
    /* --- Rédaction avec Claude --- */

    'redac-rediger'(el) {
      const id = el.dataset.chapitre;
      const def = CHAPITRES_REDACTION.find((c) => c.id === id);
      const etat = Store.redactionProjet()[id] || {};
      if (!def) return;
      if (!Store.ecritureActive()) {
        toast('La rédaction passe par la base Google Sheets : connectez-la d\'abord.', 'warn');
        return;
      }

      // Éléments primordiaux manquants : l'expert les voit avant de lancer, et peut passer outre.
      const manques = Store.manquantsChapitre(id).bloquants;
      Modal.formulaire({
        titre: `Rédiger — ${def.titre}`,
        soustitre: (manques.length
          ? `Attention, il manque ${manques.length} élément(s) primordial(aux) : ${manques.map((x) => x.texte).join(' ; ')}. `
            + 'Claude signalera ces données [à compléter] au lieu de les rédiger. '
          : '')
          + (etat.docUrl
          ? 'Une nouvelle version sera créée à côté de la précédente, qui reste dans le dossier.'
          : 'Claude reprend tout le dossier du projet et les sources déposées à l’étape Collecte.'),
        champs: [
          { id: 'consignes', label: 'Consignes particulières (facultatif)', type: 'textarea', valeur: etat.consignes || '',
            placeholder: 'Exemples : insister sur le diabète et l\'obésité ; retenir trois axes ; le local ouvre en septembre 2027…' },
        ],
        libelle: manques.length ? 'Lancer quand même' : 'Lancer la rédaction',
        onSubmit: async (v) => {
          toast('Envoi du dossier à Claude…', 'info');
          try {
            const r = await Store.redigerChapitre(id, v.consignes);
            toast(`Rédaction lancée avec ${(r.sources || []).length} fichier(s) source.`
              + ((r.ignores || []).length ? ` ${r.ignores.length} fichier(s) non lu(s) : voir le détail.` : ''), 'ok');
          } catch (err) {
            toast(`Rédaction impossible : ${err.message}`, 'danger');
          }
        },
      });
    },

    'acte-rediger'(el) {
      const id = el.dataset.acte;
      const def = ACTES_GENERES.find((a) => a.id === id);
      const etat = Store.actesProjet()[id] || {};
      if (!def) return;
      if (!Store.ecritureActive()) {
        toast('La rédaction passe par la base Google Sheets : connectez-la d\'abord.', 'warn');
        return;
      }
      Modal.formulaire({
        titre: `Rédiger — ${def.titre}`,
        soustitre: etat.docUrl
          ? 'Une nouvelle version sera créée à côté de la précédente, qui reste dans le dossier.'
          : `Claude reprend le projet de santé et les sources du dossier « Sources officielles des actes / ${def.titre} ».`,
        champs: [
          { id: 'consignes', label: 'Consignes particulières (facultatif)', type: 'textarea', valeur: etat.consignes || '',
            placeholder: 'Exemples : partenaire concerné et son représentant ; capital de 1 500 € ; profession du salarié ; date d\'effet…' },
        ],
        libelle: 'Lancer la rédaction',
        onSubmit: async (v) => {
          toast('Envoi du dossier à Claude…', 'info');
          try {
            const r = await Store.redigerActe(id, v.consignes);
            toast(`Rédaction lancée avec ${(r.sources || []).length} fichier(s) source.`, 'ok');
          } catch (err) {
            toast(`Rédaction impossible : ${err.message}`, 'danger');
          }
        },
      });
    },

    async 'acte-suivre'(el) {
      el.disabled = true;
      try {
        const etat = await Store.suivreActe(el.dataset.acte);
        toast(etat?.statut === 'en_cours' ? 'Claude rédige toujours ce document.'
          : etat?.statut === 'pret' ? 'Projet de document prêt.' : (etat?.message || 'État mis à jour.'),
          etat?.statut === 'erreur' ? 'danger' : 'ok');
      } catch (err) {
        toast(`Vérification impossible : ${err.message}`, 'warn');
      } finally {
        el.disabled = false;
      }
    },

    'acte-valider'(el) {
      const def = ACTES_GENERES.find((a) => a.id === el.dataset.acte);
      if (!def) return;
      const signe = def.signature !== 'aucune';
      Modal.confirmer({
        titre: `Valider — ${def.titre}`,
        texte: 'Le document rejoindra les documents du client'
          + (signe ? `, et entrera dans ses actes à signer (${SIGNATURES_ACTE[def.signature].label.toLowerCase()}) : il vous restera à coller le lien de signature dans « Validation & signatures ».` : '.')
          + ' Vérifiez auparavant que toutes les mentions [à compléter] sont traitées.',
        libelle: signe ? 'Valider et mettre à la signature' : 'Valider (visible par le client)',
        onConfirm: () => {
          Store.validerActe(def.id);
          toast(`${def.titre} : transmis au client${signe ? ' et mis à la signature' : ''}.`, 'ok');
        },
      });
    },

    async 'redac-suivre'(el) {
      const id = el.dataset.chapitre;
      el.disabled = true;
      try {
        const etat = await Store.suivreRedaction(id);
        toast(etat?.statut === 'en_cours' ? 'Claude rédige toujours ce chapitre.'
          : etat?.statut === 'pret' ? 'Brouillon prêt.' : (etat?.message || 'État mis à jour.'),
          etat?.statut === 'erreur' ? 'danger' : 'ok');
      } catch (err) {
        toast(`Vérification impossible : ${err.message}`, 'warn');
      } finally {
        el.disabled = false;
      }
    },

    'redac-valider'(el) {
      const id = el.dataset.chapitre;
      const def = chapitreOuFinal(id);
      if (!def) return;
      Modal.confirmer({
        titre: `Valider — ${def.titre}`,
        texte: (id === DOCUMENT_FINAL.id
          ? 'Le document final deviendra le projet de santé du client et rejoindra ses documents'
          : 'Le chapitre rejoindra les documents du client')
          + (def.prestations.length ? ', et les étapes correspondantes de sa feuille de route lui seront soumises pour validation.' : '.')
          + ' Relisez-le et complétez les mentions [à compléter] avant de valider.',
        libelle: 'Valider (visible par le client)',
        onConfirm: () => {
          Store.validerChapitre(id);
          toast(`${def.titre} : transmis au client.`, 'ok');
        },
      });
    },

    'redac-importer'(el) {
      const id = el.dataset.chapitre;
      const def = CHAPITRES_REDACTION.find((c) => c.id === id);
      if (!def) return;
      Modal.formulaire({
        titre: `Importer — ${def.titre}`,
        soustitre: 'Pour un chapitre déjà rédigé hors de l\'application. Le Google Docs reste à sa place ; '
          + 'il entre dans l\'assemblage et sert de référence aux chapitres rédigés ensuite par Claude.',
        champs: [{ id: 'url', label: 'Lien du Google Docs', type: 'text', requis: true,
          placeholder: 'https://docs.google.com/document/d/…/edit' }],
        libelle: 'Importer',
        onSubmit: async (v) => {
          try {
            await Store.importerChapitre(id, v.url);
            toast(`${def.titre} : importé. Relisez-le puis validez-le.`, 'ok');
          } catch (err) {
            toast(`Import impossible : ${err.message}`, 'danger');
          }
        },
      });
    },

    async 'atelier-modele'(el) {
      el.disabled = true;
      try {
        const d = await Store.copierModele(el.dataset.modele);
        toast(`« ${d.nom} » préparé dans le dossier du client : relisez-le.`, 'ok');
        window.open(d.url, '_blank', 'noopener');
      } catch (err) { toast(`Préparation impossible : ${err.message}`, 'danger'); el.disabled = false; }
    },

    async 'atelier-lettres'(el) {
      const nommes = (Store.reponsesRubrique('equipe').pros || []).filter((x) => x.nom && !/^\[/.test(String(x.nom)));
      if (!nommes.length) { toast('Aucun professionnel nommé dans « Informations du projet » (rubrique Équipe).', 'warn'); return; }
      const libelle = el.innerHTML;
      el.disabled = true;
      el.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Génération…';
      try {
        const l = await Store.genererLettresEngagement();
        const sans = l.filter((x) => !x.email).length;
        toast(`${l.length} lettre(s) générée(s) dans « 06 — Équipe ».` + (sans ? ` ${sans} professionnel(s) sans courriel.` : ''), sans ? 'warn' : 'ok');
      } catch (err) { toast(`Génération impossible : ${err.message}`, 'danger'); }
      el.disabled = false;
      el.innerHTML = libelle;
    },

    'atelier-signer'() {
      const docs = Store.liste('documents').filter((d) => /docs\.google\.com\/document\//.test(String(d.url || '')));
      if (!docs.length) { toast('Aucun Google Docs dans Documents : préparez d\'abord le document (onglet À produire).', 'warn'); return; }
      const p = Store.projet();
      const pros = (Store.reponsesRubrique('equipe').pros || []).filter((x) => x.nom && !/^\[/.test(String(x.nom)));
      const candidats = [
        ...pros.map((x) => ({ nom: [x.prenom, x.nom].filter((v) => v && !/^\[/.test(v)).join(' '), email: x.email || '', qualite: x.profession || '' })),
        ...(p?.client?.nom ? [{ nom: p.client.nom, email: p.client.email || '', qualite: p.client.fonction || 'Porteur du projet' }] : []),
        { nom: Store.emetteur().representant, email: Store.emetteur().courrielRepresentant || Store.emetteur().courriel || '', qualite: `${Store.emetteur().qualite} — ${Store.emetteur().nomCommercial}` },
      ].filter((c, i, t) => c.nom && t.findIndex((y) => y.nom.toLowerCase() === c.nom.toLowerCase()) === i);
      Modal.formulaire({
        titre: 'Faire signer un document',
        soustitre: 'Signature interne : un lien personnel par signataire. Vous les envoyez ensuite depuis l\'onglet Signatures, qui garde la trace des envois et des relances.',
        champs: [
          { id: 'doc', label: 'Document', type: 'select', requis: true, options: docs.map((d) => ({ v: d.id, l: d.nom })) },
          { id: 'piece', label: 'Pièce du dépôt que ce document complète (le PDF signé la remplacera)', type: 'select', valeur: '',
            options: [{ v: '', l: 'Aucune' }, ...Store.pieces().map((pi) => ({ v: pi.id, l: pi.nom }))] },
          ...candidats.map((c, i) => ({ id: `s${i}`, label: `${c.nom}${c.qualite ? ` — ${c.qualite}` : ''}${c.email ? '' : ' (sans courriel)'}`, type: 'checkbox' })),
        ],
        libelle: 'Créer les liens de signature',
        onSubmit: async (v) => {
          const d = docs.find((x) => x.id === v.doc);
          const signataires = candidats.filter((c, i) => v[`s${i}`] === true || v[`s${i}`] === 'on');
          if (!signataires.length) { toast('Cochez au moins un signataire.', 'warn'); return; }
          try {
            await Store.preparerSignature({ titre: d.nom, docUrl: d.url, signataires, piece: v.piece || (/^[A-Z]\d+$/.test(d.piece || '') ? d.piece : ''), categorie: d.cat || '' });
            toast(`${signataires.length} lien(s) de signature créé(s). Envoyez-les depuis l\'onglet Signatures.`, 'ok');
          } catch (err) { toast(`Impossible : ${err.message}`, 'danger'); }
        },
      });
    },

    'fact-devis'() {
      const f = FORMULES[Store.projet()?.formule];
      if (!f) { toast('Formule du projet non reconnue.', 'warn'); return; }
      Modal.formulaire({
        titre: `Devis — Formule ${f.code}`,
        soustitre: `Copie de votre devis type « ${f.nom} », préremplie avec la fiche du client et l'échéancier ${ECHEANCIER[0].part} % / ${ECHEANCIER[1].part} %.`,
        champs: [{ id: 'montant', label: `Montant HT (prix de la formule : ${euros(f.prixHT)})`, type: 'number', requis: true, valeur: String(f.prixHT) }],
        libelle: 'Préparer le devis',
        onSubmit: async (v) => {
          try {
            const m = Number(v.montant);
            await Store.creerDevis(m === f.prixHT ? '' : m);
            toast('Devis préparé dans « 04 — Finances ». Relisez-le, puis marquez-le envoyé après l\'avoir transmis.', 'ok');
          } catch (err) { toast(`Impossible : ${err.message}`, 'danger'); }
        },
      });
    },

    async 'fact-statut'(el) {
      const statut = el.dataset.statut;
      const go = async () => {
        try { await Store.majFacturation({ id: el.dataset.id, statut }); toast(statut === 'accepte' ? 'Devis accepté : demandez l\'acompte.' : 'État mis à jour.', 'ok'); }
        catch (err) { toast(`Impossible : ${err.message}`, 'danger'); }
      };
      if (statut === 'refuse') {
        Modal.confirmer({ titre: 'Devis refusé', texte: 'Le devis sera marqué refusé. Vous pourrez en préparer un nouveau.', libelle: 'Marquer refusé', danger: true, onConfirm: go });
      } else await go();
    },

    'fact-ars'(el) {
      const d = Store.facturation().find((x) => x.id === el.dataset.id);
      if (!d) return;
      Modal.formulaire({
        titre: "Validation du projet de santé par l'ARS",
        soustitre: `Cette date déclenche la facture de solde (${ECHEANCIER[1].part} %). Reprenez-la du courrier ou du courriel de l'ARS.`,
        champs: [{ id: 'date', label: 'Date de validation', type: 'date', requis: true, valeur: d.arsValideLe || Dates.today() }],
        libelle: 'Enregistrer',
        onSubmit: async (v) => {
          try { await Store.majFacturation({ id: d.id, arsValideLe: v.date }); toast('Validation enregistrée : la facture de solde peut être émise.', 'ok'); }
          catch (err) { toast(`Impossible : ${err.message}`, 'danger'); }
        },
      });
    },

    /* Dossier contractuel unique (conditions particulières, devis, mandat d'accompagnement, confidentialité, mandat administratif),
       puis liens de signature pour le client et ElodiaTech. */
    async 'fact-contrat'(el) {
      const d = Store.facturation().find((x) => x.id === el.dataset.id);
      const p = Store.projet();
      if (!d || !p) return;
      const em = Store.emetteur();
      const signataires = [
        ...(p.client?.nom ? [{ nom: p.client.nom, email: p.client.email || '', qualite: p.client.fonction || 'Représentant du client' }] : []),
        { nom: em.representant, email: em.courrielRepresentant || em.courriel || '', qualite: `${em.qualite} — ${em.nomCommercial}` },
      ];
      Modal.confirmer({
        titre: `Dossier contractuel — devis ${d.numero}`,
        texte: `Un seul document à signer, créé dans « Juridique » : conditions particulières (échéancier ${ECHEANCIER[0].part} / ${ECHEANCIER[1].part}, solde exigible au plus tard ${DELAI_SOLDE_MOIS} mois après la remise ou le dépôt, accès fermé en fin de mission), `
          + `devis, mandat d'accompagnement, accord de confidentialité et mandat administratif. Signataires : ${signataires.map((x) => x.nom).join(' et ')}. `
          + `Relisez-le et cochez les domaines du mandat administratif avant d'envoyer les liens depuis l'onglet Signatures. Sa signature complète vaut acceptation du devis.`
          + (p.client?.email ? '' : ' Le client n\'a pas de courriel dans sa fiche : son lien sera à transmettre à la main.'),
        libelle: 'Créer le dossier et les liens',
        onConfirm: async () => {
          try {
            await Store.genererDossierContractuel(d.id, signataires);
            toast('Dossier contractuel créé et liens de signature prêts. Envoyez-les depuis l\'onglet Signatures.', 'ok');
          } catch (err) { toast(`Impossible : ${err.message}`, 'danger'); }
        },
      });
    },

    'fact-appel'(el) {
      const devis = Store.facturation().find((x) => x.id === el.dataset.id);
      const tr = Store.echeancier(devis)[0];
      if (!devis || !tr) return;
      Modal.confirmer({
        titre: "Demande de règlement de l'acompte",
        texte: `${tr.part} % du devis ${devis.numero} : ${eurosCts(tr.montantHt)} HT, ${eurosCts(tr.montantTtc)} TTC. Ce n'est pas une facture : la facture d'acompte, acquittée, sera créée quand vous noterez l'encaissement.`,
        libelle: 'Créer la demande',
        onConfirm: async () => {
          try { await Store.creerAppelAcompte(devis.id); toast('Demande de règlement créée dans « 04 — Finances ». Envoyez-la au client.', 'ok'); }
          catch (err) { toast(`Impossible : ${err.message}`, 'danger'); }
        },
      });
    },

    'fact-encaisser'(el) {
      const f = Store.facturation().find((x) => x.id === el.dataset.id);
      if (!f) return;
      Modal.formulaire({
        titre: `Acompte encaissé — ${f.numero}`,
        soustitre: `${eurosCts(f.montantTtc)} TTC. La facture d'acompte, acquittée, est créée automatiquement.`,
        champs: [
          { id: 'date', label: "Date d'encaissement", type: 'date', requis: true, valeur: Dates.today() },
          { id: 'mode', label: 'Mode de règlement', type: 'select', valeur: 'Virement', options: ['Virement', 'Prélèvement SEPA', 'Chèque', 'Autre'].map((v) => ({ v, l: v })) },
        ],
        libelle: "Enregistrer et émettre la facture d'acompte",
        onSubmit: async (v) => {
          try { await Store.majFacturation({ id: f.id, statut: 'regle', payeLe: v.date, modePaiement: v.mode }); toast("Acompte encaissé : facture d'acompte émise.", 'ok'); }
          catch (err) { toast(`Impossible : ${err.message}`, 'danger'); }
        },
      });
    },

    'fact-remis'(el) {
      const d = Store.facturation().find((x) => x.id === el.dataset.id);
      if (!d) return;
      const f1 = Store.projet()?.formule === 'F1';
      Modal.formulaire({
        titre: f1 ? 'Remise du projet de santé finalisé' : "Dépôt du dossier complet auprès de l'ARS",
        soustitre: `Le solde devient exigible ${DELAI_SOLDE_MOIS} mois après cette date, si l'ARS n'a pas validé avant (conditions particulières, article 2).`,
        champs: [{ id: 'date', label: f1 ? 'Date de remise au client' : 'Date de dépôt', type: 'date', requis: true, valeur: d.remisLe || Dates.today() }],
        libelle: 'Enregistrer',
        onSubmit: async (v) => {
          try { await Store.majFacturation({ id: d.id, remisLe: v.date }); toast(`Date enregistrée : solde exigible au plus tard le ${Dates.format(Store.soldeExigibleLe(Store.facturation().find((x) => x.id === d.id)))}.`, 'ok'); }
          catch (err) { toast(`Impossible : ${err.message}`, 'danger'); }
        },
      });
    },

    'mission-cloturer'() {
      const ph = Store.phaseMission();
      const go = async (force) => {
        try { await Store.cloturerMission(force); toast("Mission clôturée : procès-verbal créé, accès client fermé.", 'ok'); }
        catch (err) { toast(`Impossible : ${err.message}`, 'danger'); }
      };
      Modal.confirmer({
        titre: 'Clôturer la mission',
        texte: (ph.faits.solde ? '' : 'Le solde n\'est pas encaissé. ')
          + "Le procès-verbal de fin de mission est créé dans « Juridique » et le lien du client cesse de fonctionner. Avez-vous prévenu le client de télécharger ses documents ?",
        libelle: ph.faits.solde ? 'Clôturer' : 'Clôturer quand même', danger: !ph.faits.solde,
        onConfirm: () => go(!ph.faits.solde),
      });
    },

    'mission-rouvrir'() {
      Modal.confirmer({
        titre: 'Rouvrir la mission',
        texte: "La mission repasse en cours. Le client n'a plus de lien : créez-en un nouveau depuis sa fiche si vous lui rouvrez l'accès.",
        libelle: 'Rouvrir',
        onConfirm: async () => {
          try { await Store.rouvrirMission(); toast('Mission rouverte.', 'ok'); }
          catch (err) { toast(`Impossible : ${err.message}`, 'danger'); }
        },
      });
    },

    'fact-facturer'(el) {
      const devis = Store.facturation().find((x) => x.id === el.dataset.devis);
      const tr = Store.echeancier(devis).find((x) => x.tranche === el.dataset.tranche);
      if (!devis || !tr) return;
      Modal.confirmer({
        titre: `Émettre la facture — ${tr.libelle}`,
        texte: `${tr.part} % du devis ${devis.numero} : ${eurosCts(tr.montantHt)} HT, ${eurosCts(tr.montantTtc)} TTC. La facture reçoit le prochain numéro de la série et ne pourra plus être supprimée, seulement annulée.`,
        libelle: 'Émettre',
        onConfirm: async () => {
          try { await Store.creerFacture(devis.id, tr.tranche); toast('Facture créée dans « 04 — Finances ». Envoyez-la au client, avec vos coordonnées bancaires à jour.', 'ok'); }
          catch (err) { toast(`Impossible : ${err.message}`, 'danger'); }
        },
      });
    },

    'fact-payer'(el) {
      const f = Store.facturation().find((x) => x.id === el.dataset.id);
      if (!f) return;
      Modal.formulaire({
        titre: `Paiement reçu — facture ${f.numero}`,
        soustitre: `${eurosCts(f.montantTtc)} TTC.`,
        champs: [
          { id: 'date', label: 'Date de réception du paiement', type: 'date', requis: true, valeur: Dates.today() },
          { id: 'mode', label: 'Mode de règlement', type: 'select', valeur: 'Virement', options: ['Virement', 'Chèque', 'Espèces', 'Autre'].map((v) => ({ v, l: v })) },
        ],
        libelle: 'Enregistrer le paiement',
        onSubmit: async (v) => {
          try { await Store.majFacturation({ id: f.id, statut: 'payee', payeLe: v.date, modePaiement: v.mode }); toast('Paiement enregistré.', 'ok'); }
          catch (err) { toast(`Impossible : ${err.message}`, 'danger'); }
        },
      });
    },

    'fact-relance'(el) {
      const f = Store.facturation().find((x) => x.id === el.dataset.id);
      if (!f) return;
      if (f.type === 'devis') {
        const rang = Store.relanceDevisAFaire(f) || 1;
        Store.majFacturation({ id: f.id, relances: [...(f.relances || []), { date: Dates.today(), niveau: rang }] })
          .then(() => toast('Rappel du devis consigné.', 'ok'))
          .catch((err) => toast(`Impossible : ${err.message}`, 'danger'));
        return;
      }
      Modal.formulaire({
        titre: `Relance envoyée — facture ${f.numero}`,
        soustitre: "À consigner une fois le courriel envoyé : la date et le niveau servent à choisir la relance suivante.",
        champs: [
          { id: 'niveau', label: 'Niveau', type: 'select', valeur: String(Store.niveauRelanceConseille(f) || 1), options: Object.entries(NIVEAUX_RELANCE).map(([v, n]) => ({ v, l: n.label })) },
          { id: 'date', label: "Date d'envoi", type: 'date', requis: true, valeur: Dates.today() },
        ],
        libelle: 'Consigner la relance',
        onSubmit: async (v) => {
          try {
            await Store.majFacturation({ id: f.id, relances: [...(f.relances || []), { date: v.date, niveau: Number(v.niveau) }] });
            toast('Relance consignée.', 'ok');
          } catch (err) { toast(`Impossible : ${err.message}`, 'danger'); }
        },
      });
    },

    'fact-modifier'(el) {
      const f = Store.facturation().find((x) => x.id === el.dataset.id);
      if (!f) return;
      Modal.formulaire({
        titre: `Facture ${f.numero}`,
        soustitre: "Les montants d'une facture ne se modifient pas : annulez-la et émettez-en une nouvelle si nécessaire.",
        champs: [
          { id: 'echeance', label: 'Échéance', type: 'date', valeur: f.echeance },
          { id: 'notes', label: 'Notes', type: 'textarea', valeur: f.notes },
        ],
        libelle: 'Enregistrer',
        onSubmit: async (v) => {
          try { await Store.majFacturation({ id: f.id, echeance: v.echeance || '', notes: v.notes || '' }); toast('Facture mise à jour.', 'ok'); }
          catch (err) { toast(`Impossible : ${err.message}`, 'danger'); }
        },
      });
    },

    'fact-annuler'(el) {
      const f = Store.facturation().find((x) => x.id === el.dataset.id);
      if (!f) return;
      Modal.confirmer({
        titre: `Annuler la facture ${f.numero}`,
        texte: `La facture reste dans la numérotation, marquée annulée, et la tranche redevient à émettre. Si elle a été envoyée au client, informez-le.`,
        libelle: 'Annuler la facture', danger: true,
        onConfirm: async () => {
          try { await Store.majFacturation({ id: f.id, statut: 'annulee' }); toast('Facture annulée.', 'ok'); }
          catch (err) { toast(`Impossible : ${err.message}`, 'danger'); }
        },
      });
    },

    'fact-supprimer'(el) {
      const d = Store.facturation().find((x) => x.id === el.dataset.id);
      if (!d) return;
      Modal.confirmer({
        titre: `Supprimer le devis ${d.numero}`,
        texte: 'Le devis est retiré du suivi. Le document déjà créé reste dans le Drive du client.',
        libelle: 'Supprimer', danger: true,
        onConfirm: async () => {
          try { await Store.supprimerFacturation(d.id); toast('Devis supprimé.', 'ok'); }
          catch (err) { toast(`Impossible : ${err.message}`, 'danger'); }
        },
      });
    },

    'envoi-nouveau'(el) { formulaireEnvoi({ dest: el.dataset.dest, objet: el.dataset.objet }); },

    'envoi-modifier'(el) {
      const e = Store.envois().find((x) => x.id === el.dataset.id);
      if (e) formulaireEnvoi({ envoi: e });
    },

    'envoi-suivi'(el) {
      const e = Store.envois().find((x) => x.id === el.dataset.id);
      if (e) formulaireSuiviEnvoi(e);
    },

    async 'envoi-preparer'(el) {
      const e = Store.envois().find((x) => x.id === el.dataset.id);
      if (!e) return;
      if (!e.pieces.length) { toast("Aucune pièce cochée : modifiez l'envoi pour en choisir.", 'warn'); return; }
      const libelle = el.innerHTML;
      el.disabled = true;
      el.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Préparation…';
      try {
        const r = await Store.preparerEnvoi(e.id);
        toast(`Dossier d'envoi prêt : ${r.copiees} pièce(s) copiée(s), lettre et bordereau créés.`
          + (r.nonCopiees.length ? ` À joindre vous-même : ${r.nonCopiees.join(' ; ')}.` : ''), r.nonCopiees.length ? 'warn' : 'ok');
      } catch (err) {
        toast(`Préparation impossible : ${err.message}`, 'danger');
        el.disabled = false;
        el.innerHTML = libelle;
      }
    },

    'envoi-supprimer'(el) {
      const e = Store.envois().find((x) => x.id === el.dataset.id);
      if (!e) return;
      Modal.confirmer({
        titre: "Supprimer l'envoi",
        texte: `« ${e.objet} » (${e.destinataire}) sera retiré du suivi. Le dossier d'envoi déjà créé reste dans votre Drive.`,
        libelle: 'Supprimer', danger: true,
        onConfirm: async () => {
          try { await Store.supprimerEnvoi(e.id); toast('Envoi supprimé.', 'ok'); }
          catch (err) { toast(`Impossible : ${err.message}`, 'danger'); }
        },
      });
    },

    async 'atelier-annuler-signataire'(el) {
      try { await Store.annulerSignataire(el.dataset.id); toast('Signataire retiré.', 'ok'); }
      catch (err) { toast(`Impossible : ${err.message}`, 'danger'); }
    },

    /** Dépôt direct dans « Sources — … » ou « Visuels — … » du dossier 01. */
    'atelier-deposer'(el) {
      const dossier = el.dataset.dossier;
      const images = !!el.dataset.images;
      const champ = document.createElement('input');
      champ.type = 'file';
      champ.multiple = true;
      champ.accept = images ? 'image/png,image/jpeg,image/webp' : '.pdf,.txt,.csv,application/pdf,image/png,image/jpeg';
      champ.addEventListener('change', async () => {
        const fichiers = [...champ.files];
        if (!fichiers.length) return;
        const libelle = el.innerHTML;
        el.disabled = true;
        let ok = 0;
        for (const f of fichiers) {
          el.innerHTML = `<i class="fa-solid fa-circle-notch fa-spin"></i> ${ok + 1} / ${fichiers.length}`;
          try {
            await Store.televerserFichier({ nom: f.name, mimeType: f.type || 'application/octet-stream',
              base64: await lireEnBase64(f), sousDossier: dossier });
            ok += 1;
          } catch (err) {
            toast(`« ${f.name} » non déposé : ${err.message}`, 'danger');
          }
        }
        el.disabled = false;
        el.innerHTML = libelle;
        if (ok) Store.inventaireSources();
        if (ok) toast(`${ok} fichier${ok > 1 ? 's' : ''} déposé${ok > 1 ? 's' : ''} dans « ${dossier} ».`
          + (images ? '' : ' Les Google Docs et Sheets se déposent directement dans le Drive.'), 'ok');
      });
      champ.click();
    },

    async 'redac-sources'(el) {
      const libelle = el.innerHTML;
      el.disabled = true;
      try {
        const r = await Store.preparerSources();
        toast(r.crees ? `${r.crees} dossier(s) de sources créé(s) dans « 01 — Projet de santé ».`
          : 'Les dossiers de sources existent déjà.', 'ok');
        if (r.url) window.open(r.url, '_blank', 'noopener');
      } catch (err) {
        toast(`Création impossible : ${err.message}`, 'danger');
      } finally {
        el.disabled = false;
        el.innerHTML = libelle;
      }
    },

    async 'redac-assembler'(el) {
      if (!Store.ecritureActive()) {
        toast('L\'assemblage passe par la base Google Sheets : connectez-la d\'abord.', 'warn');
        return;
      }
      const libelle = el.innerHTML;
      el.disabled = true;
      el.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Assemblage…';
      try {
        const etat = await Store.assemblerProjet();
        toast(etat?.message || 'Document final assemblé.', 'ok');
      } catch (err) {
        toast(`Assemblage impossible : ${err.message}`, 'danger');
      } finally {
        el.disabled = false;
        el.innerHTML = libelle;
      }
    },

    'enregistrer-gdoc'() {
      const url = document.getElementById('gdoc-url').value.trim();
      Store.majProjet({ gdocProjetSante: url });
      toast(url ? 'Lien du projet de santé enregistré.' : 'Lien supprimé.', 'ok');
    },

    /**
     * Enregistre le lien du document et la date de livraison d'un chapitre.
     *
     * Le chapitre est porté par l'entité documents sous « CHAP01 », et sa date
     * de livraison par le champ `date` de cette ligne. Une date peut donc être
     * annoncée avant que le document n'existe. Vider les deux champs retire la
     * ligne : un chapitre sans lien ni date n'a rien à dire.
     */
    'enregistrer-chapitre'(el) {
      const num = el.dataset.num;
      const champUrl = document.querySelector(`[data-chapitre-url="${num}"]`);
      if (!champUrl) return;

      const url = champUrl.value.trim();
      const date = document.querySelector(`[data-chapitre-date="${num}"]`)?.value || '';
      const existant = documentDeChapitre(num);

      if (url && !urlSure(url)) {
        toast('Adresse invalide : elle doit commencer par http:// ou https://', 'warn');
        return;
      }

      if (!url && !date) {
        if (existant) {
          Store.supprimerDocument(existant.id);
          toast(`Chapitre ${num} : lien et date retirés.`, 'ok');
        }
        return;
      }

      const chapitre = CHAPITRES_PDS.find((c) => c.num === num);
      const nom = `Chapitre ${num} — ${chapitre?.titre || ''}`;

      if (existant) {
        Store.majDocument(existant.id, { url, nom, date, type: formatFichier(url) || 'doc' });
      } else {
        Store.ajouterDocument({
          nom, url, date, cat: 'Projet',
          type: formatFichier(url) || 'doc',
          taille: '—',
          piece: `CHAP${num}`,
          auteur: Store.projet().consultant?.nom || '',
        });
      }

      toast(`Chapitre ${num} enregistré${date ? ` — livraison le ${Dates.format(date)}` : ''}.`, 'ok');
    },

    'enregistrer-site'() {
      const url = document.getElementById('site-url').value.trim();
      Store.majProjet({ siteUrl: url });
      toast('Adresse du site enregistrée.', 'ok');
    },

    'modele-juridique'(el) {
      Store.majProjet({ modeleJuridique: el.dataset.modele });
      toast(`Modèle juridique : ${MODELES_JURIDIQUES[el.dataset.modele].nom}.`, 'ok');
    },

    'desactiver-immobilier'() {
      Modal.confirmer({
        titre: 'Désactiver le module immobilier',
        texte: "Le module disparaîtra de la navigation du client. Vous pourrez le réactiver depuis « Offres & périmètres ».",
        libelle: 'Désactiver',
        onConfirm: () => {
          const projet = Store.projet();
          Store.majProjet({ options: { ...projet.options, immobilier: false } });
          App.aller('dashboard');
          toast('Module immobilier désactivé.', 'ok');
        },
      });
    },

    /* --- Financements --- */
    'cycle-financement'(el) {
      const cycle = ['etude', 'depose', 'instruction', 'accorde'];
      const f = Store.liste('financements').find((x) => x.id === el.dataset.id);
      if (!f) return;
      Store.majFinancement(el.dataset.id, {
        statut: cycle[(cycle.indexOf(f.statut) + 1) % cycle.length],
      });
    },

    'ajouter-financement'(el) {
      Modal.formulaire({
        titre: el?.dataset.autre ? 'Autres sources de financements' : 'Nouvelle demande de financement',
        soustitre: el?.dataset.autre
          ? "Une source repérée en dehors des guichets habituels : elle rejoint le même suivi ci-dessous."
          : undefined,
        champs: [
          { id: 'source', label: 'Guichet / source', type: 'text', requis: true, placeholder: 'FIR — ARS Martinique' },
          { id: 'montant', label: 'Montant sollicité (€)', type: 'number', requis: true, placeholder: '120000' },
          { id: 'echeance', label: 'Échéance', type: 'date' },
          { id: 'statut', label: 'Statut', type: 'select', options: Object.entries(STATUTS_FINANCEMENT).map(([v, o]) => ({ v, l: o.label })) },
        ],
        onSubmit: (v) => {
          Store.ajouterFinancement(v);
          toast('Demande de financement ajoutée.', 'ok');
        },
      });
    },

    /* --- Partenaires --- */
    'cycle-partenaire'(el) {
      const cycle = ['a_faire', 'en_cours', 'a_signer', 'signe'];
      const p = Store.liste('partenaires').find((x) => x.id === el.dataset.id);
      if (!p) return;
      Store.majPartenaire(el.dataset.id, {
        statut: cycle[(cycle.indexOf(p.statut) + 1) % cycle.length],
      });
    },

    'ajouter-partenaire'() {
      Modal.formulaire({
        titre: 'Nouveau partenaire',
        champs: [
          { id: 'nom', label: 'Nom du partenaire', type: 'text', requis: true, placeholder: 'CCAS du Lamentin' },
          { id: 'type', label: 'Type', type: 'text', requis: true, placeholder: 'Collectivité, établissement hospitalier…' },
          { id: 'statut', label: 'Statut', type: 'select', options: Object.entries(STATUTS_PARTENAIRE).map(([v, o]) => ({ v, l: o.label })) },
        ],
        onSubmit: (v) => {
          Store.ajouterPartenaire(v);
          toast('Partenaire ajouté.', 'ok');
        },
      });
    },

    /* --- Documents --- */
    /**
     * Dépôt direct : le fichier choisi sur le poste part dans le sous-dossier
     * Drive de sa catégorie, et son nom, son format et sa taille sont lus sur
     * le fichier lui-même — plus rien à ressaisir à la main.
     */
    'televerser-documents'() {
      const projet = Store.projet();
      Modal.televersement({
        categorie: App.filtres.cat || 'Projet',
        onFichier: (reference, categorie) => {
          Store.ajouterDocument({
            nom: reference.nom,
            cat: categorie,
            type: formatFichier(reference.nom),
            url: reference.url,
            taille: reference.taille,
            auteur: Store.estExpert() ? projet.consultant?.nom : projet.client?.nom,
          });
        },
      });
    },

    'ajouter-document'() {
      Modal.formulaire({
        titre: 'Référencer un document',
        soustitre: "Le fichier reste hébergé sur votre Drive : seule sa référence est enregistrée ici.",
        champs: [
          { id: 'nom', label: 'Nom du fichier', type: 'text', requis: true, placeholder: 'Projet_de_sante_V1.pdf' },
          { id: 'cat', label: 'Catégorie', type: 'select', options: CATEGORIES_DOC.map((c) => ({ v: c, l: c })) },
          { id: 'type', label: 'Format', type: 'select', options: [
            { v: 'pdf', l: 'PDF' }, { v: 'doc', l: 'Document texte' }, { v: 'xls', l: 'Tableur' },
            { v: 'img', l: 'Image' }, { v: 'zip', l: 'Archive' }] },
          { id: 'url', label: 'Lien du fichier (facultatif)', type: 'url', placeholder: 'https://drive.google.com/…' },
          { id: 'taille', label: 'Taille (facultatif)', type: 'text', placeholder: '2,4 Mo' },
        ],
        onSubmit: (v) => {
          const projet = Store.projet();
          Store.ajouterDocument({
            nom: v.nom, cat: v.cat || 'Projet', type: v.type || 'pdf',
            url: v.url || '', taille: v.taille || '—',
            auteur: Store.estExpert() ? projet.consultant.nom : projet.client.nom,
          });
          toast('Document référencé.', 'ok');
        },
      });
    },

    /**
     * Rattache un document à une pièce du dossier.
     * Le fichier reste sur le Drive : on n'enregistre que sa référence, et
     * l'identifiant de la pièce qu'il satisfait.
     */
    /**
     * Téléverse une pièce du dossier depuis le poste, directement dans le
     * sous-dossier Drive de sa catégorie. C'est le chemin que suit le client :
     * il n'a rien à ranger lui-même, ni aucun droit Drive à recevoir.
     */
    'televerser-piece'(el) {
      const piece = Store.pieces().find((p) => p.id === el.dataset.piece);
      if (!piece) return;

      if (!Store.ecritureActive()) {
        toast('Le téléversement demande la connexion Google Sheets. '
          + 'Sans elle, utilisez « Référencer ».', 'warn');
        return;
      }

      const projet = Store.projet();

      Modal.televersement({
        categorie: piece.cat,
        titre: `Téléverser — ${piece.nom}`,
        soustitre: `${piece.aide ? piece.aide + ' ' : ''}Le fichier part dans le sous-dossier `
                 + `« ${piece.cat} » du Drive du projet. ${formaterOctets(TAILLE_MAX_DEPOT)} au maximum par fichier.`,
        onFichier: (reference, categorieChoisie) => {
          Store.ajouterDocument({
            nom: reference.nom,
            cat: categorieChoisie,
            type: formatFichier(reference.nom),
            url: reference.url,
            taille: reference.taille,
            piece: piece.id,
            auteur: Store.estExpert() ? projet.consultant?.nom : projet.client?.nom,
          });
        },
      });
    },

    /**
     * Demande de pièce propre à un dossier : création si aucun identifiant,
     * modification sinon. Le socle du catalogue n'est pas modifiable ici — il
     * vaut pour tous les clients.
     */
    'fiche-piece'(el) {
      const pieceId = el.dataset.piece;
      const piece = pieceId ? Store.pieces().find((p) => p.id === pieceId) : null;

      if (piece && !piece.sur_mesure) {
        toast('Cette pièce fait partie du socle commun : elle ne se modifie pas dossier par dossier.', 'warn');
        return;
      }

      Modal.formulaire({
        titre: piece ? `Modifier — ${piece.nom}` : 'Demander une pièce',
        soustitre: piece
          ? 'Cette demande ne concerne que ce dossier.'
          : "La pièce apparaîtra dans le dossier du client, qui pourra la téléverser directement.",
        champs: [
          { id: 'nom', label: 'Pièce demandée', type: 'text', requis: true,
            valeur: piece?.nom || '', placeholder: 'Attestation URSSAF de vigilance' },
          { id: 'aide', label: 'Précision pour le client', type: 'textarea',
            valeur: piece?.aide || '',
            placeholder: 'À demander sur votre espace URSSAF, datée de moins de six mois.' },
          { id: 'cat', label: 'Catégorie — décide du sous-dossier Drive', type: 'select',
            valeur: piece?.cat || 'Juridique',
            options: CATEGORIES_DOC.map((c) => ({ v: c, l: c })) },
          { id: 'par', label: 'Qui la fournit', type: 'select',
            valeur: piece?.par || 'client',
            options: [
              { v: 'client', l: 'Le client' },
              { v: 'expert', l: 'ElodiaTech' },
            ] },
          { id: 'pour', label: 'Dossiers concernés (facultatif)', type: 'text',
            valeur: (piece?.pour || []).join(', '),
            placeholder: 'ARS, FIR, FEDER' },
        ],
        libelle: piece ? 'Enregistrer' : 'Ajouter la demande',
        onSubmit: (v) => {
          const donnees = {
            ...v,
            pour: v.pour.split(',').map((x) => x.trim()).filter(Boolean),
          };
          if (piece) {
            Store.majPiece(piece.id, donnees);
            toast('Demande mise à jour.', 'ok');
          } else {
            Store.ajouterPiece(donnees);
            toast(`« ${donnees.nom} » demandée au dossier.`, 'ok');
          }
        },
      });
    },

    'supprimer-piece'(el) {
      const piece = Store.pieces().find((p) => p.id === el.dataset.piece);
      if (!piece || !piece.sur_mesure) return;

      Modal.confirmer({
        titre: 'Retirer la demande',
        texte: `« ${piece.nom} » ne sera plus demandée dans ce dossier.`
             + (piece.document
                 ? ` Le document déjà fourni reste dans l’espace Documents, simplement détaché.`
                 : ''),
        libelle: 'Retirer',
        danger: true,
        onConfirm: () => {
          Store.supprimerPiece(piece.id);
          toast('Demande retirée.', 'ok');
        },
      });
    },

    'deposer-piece'(el) {
      const piece = Store.pieces().find((p) => p.id === el.dataset.piece);
      if (!piece) return;

      const projet = Store.projet();
      const dejaLa = Store.liste('documents').filter((d) => !d.piece);

      Modal.formulaire({
        titre: `Déposer — ${piece.nom}`,
        soustitre: piece.aide,
        champs: [
          { id: 'existant', label: 'Un document déjà présent dans l’espace Documents ?', type: 'select',
            options: [{ v: '', l: '— Non, je référence un nouveau fichier —' }]
              .concat(dejaLa.map((d) => ({ v: d.id, l: d.nom }))) },
          { id: 'nom', label: 'Nom du fichier', type: 'text',
            placeholder: 'RIB_structure.pdf' },
          { id: 'url', label: 'Lien du fichier sur le Drive', type: 'url',
            placeholder: 'https://drive.google.com/…' },
          { id: 'type', label: 'Format', type: 'select', valeur: 'pdf', options: [
            { v: 'pdf', l: 'PDF' }, { v: 'doc', l: 'Document texte' }, { v: 'xls', l: 'Tableur' },
            { v: 'img', l: 'Image' }, { v: 'zip', l: 'Archive' }] },
        ],
        libelle: 'Rattacher',
        onSubmit: (v) => {
          // Soit on marque un document déjà référencé, soit on en crée un.
          if (v.existant) {
            Store.majDocument(v.existant, { piece: piece.id, cat: piece.cat });
          } else {
            if (!v.nom.trim()) { toast('Indiquez au moins le nom du fichier.', 'warn'); return; }
            Store.ajouterDocument({
              nom: v.nom, cat: piece.cat, type: v.type || 'pdf',
              url: v.url || '', taille: '—', piece: piece.id,
              auteur: Store.estExpert() ? projet.consultant?.nom : projet.client?.nom,
            });
          }
          toast(`« ${piece.nom} » enregistrée.`, 'ok');
        },
      });
    },

    'detacher-piece'(el) {
      const doc = Store.liste('documents').find((d) => d.piece === el.dataset.piece);
      if (!doc) return;
      Store.majDocument(doc.id, { piece: '' });
      toast('Document détaché — il reste dans l’espace Documents.', 'ok');
    },

    'supprimer-document'(el) {
      const doc = Store.liste('documents').find((d) => d.id === el.dataset.id);
      Modal.confirmer({
        titre: 'Supprimer la référence',
        texte: `« ${doc?.nom || 'Ce document'} » sera retiré de la liste. Le fichier d'origine sur le Drive n'est pas supprimé.`,
        libelle: 'Supprimer',
        danger: true,
        onConfirm: () => { Store.supprimerDocument(el.dataset.id); toast('Référence supprimée.', 'ok'); },
      });
    },

    /**
     * Dépose le justificatif d'une prestation dans le sous-dossier Drive de sa
     * catégorie, et le rattache à la prestation par le champ « piece » de
     * l'entité documents. La pièce apparaît alors sous la prestation et dans
     * l’espace Documents, sans double saisie.
     */
    'deposer-justificatif'(el) {
      const presta = Store.prestations().find((x) => x.id === el.dataset.id);
      if (!presta) return;

      if (!Store.ecritureActive()) {
        toast('Le dépôt direct demande la connexion Google Sheets. '
          + 'Sans elle, référencez le lien depuis l’espace Documents.', 'warn');
        return;
      }

      const projet = Store.projet();
      const categorie = categorieDePrestation(presta);

      Modal.televersement({
        categorie,
        titre: `Justificatif — ${presta.titre}`,
        soustitre: `Le fichier part dans le sous-dossier « ${categorie} » du Drive du projet `
                 + `et reste rattaché à cette prestation. ${formaterOctets(TAILLE_MAX_DEPOT)} au maximum par fichier.`,
        onFichier: (reference, categorieChoisie) => {
          Store.ajouterDocument({
            nom: reference.nom,
            cat: categorieChoisie,
            type: formatFichier(reference.nom),
            url: reference.url,
            taille: reference.taille,
            piece: presta.id,
            auteur: Store.estExpert() ? projet.consultant?.nom : projet.client?.nom,
          });
        },
      });
    },

    /**
     * Dépose un visuel — post réseaux sociaux, support, déclinaison — rattaché
     * à la prestation graphique dont il relève.
     */
    'deposer-declinaison'(el) {
      const presta = Store.prestations().find((x) => x.id === el.dataset.id);
      if (!presta) return;

      if (!Store.ecritureActive()) {
        toast('Le dépôt direct demande la connexion Google Sheets. '
          + 'Sans elle, référencez le lien depuis l’espace Documents.', 'warn');
        return;
      }

      const projet = Store.projet();

      Modal.televersement({
        categorie: categorieDePrestation(presta),
        titre: `Visuels — ${presta.titre}`,
        soustitre: `Posts réseaux sociaux, supports et déclinaisons. Les fichiers partent dans le `
                 + `sous-dossier « Identité » du Drive et restent rattachés à cette prestation. `
                 + `${formaterOctets(TAILLE_MAX_DEPOT)} au maximum par fichier.`,
        onFichier: (reference, categorieChoisie) => {
          Store.ajouterDocument({
            nom: reference.nom,
            cat: categorieChoisie,
            type: formatFichier(reference.nom),
            url: reference.url,
            taille: reference.taille,
            piece: presta.id,
            auteur: Store.estExpert() ? projet.consultant?.nom : projet.client?.nom,
          });
        },
      });
    },

    /**
     * Dépose la convention d'un partenaire dans le sous-dossier « Partenariats »
     * du Drive, rattachée au partenaire par « PART:<id> ».
     */
    'deposer-convention'(el) {
      const partenaire = Store.liste('partenaires').find((p) => p.id === el.dataset.id);
      if (!partenaire) return;

      if (!Store.ecritureActive()) {
        toast('Le dépôt direct demande la connexion Google Sheets. '
          + 'Sans elle, référencez le lien depuis l’espace Documents.', 'warn');
        return;
      }

      const projet = Store.projet();

      Modal.televersement({
        categorie: 'Partenariats',
        titre: `Convention — ${partenaire.nom}`,
        soustitre: `Le fichier part dans le sous-dossier « Partenariats » du Drive du projet `
                 + `et reste rattaché à ce partenaire. ${formaterOctets(TAILLE_MAX_DEPOT)} au maximum par fichier.`,
        onFichier: (reference, categorieChoisie) => {
          Store.ajouterDocument({
            nom: reference.nom,
            cat: categorieChoisie,
            type: formatFichier(reference.nom),
            url: reference.url,
            taille: reference.taille,
            piece: `PART:${partenaire.id}`,
            auteur: Store.estExpert() ? projet.consultant?.nom : projet.client?.nom,
          });
        },
      });
    },

    /**
     * Télécharge un fichier du dossier Drive du projet en passant par le script.
     * L'adresse Drive directe échouerait pour le client, qui n'a aucun droit sur
     * le fichier — ici, c'est la passerelle qui le lit et le navigateur qui
     * l'enregistre depuis sa propre mémoire.
     */
    async 'telecharger-fichier'(el) {
      const fileId = el.dataset.fichier;
      if (!fileId) return;

      const libelle = el.innerHTML;
      el.disabled = true;
      el.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Préparation…';

      try {
        const fichier = await Store.fichierDuDrive(fileId);
        const a = document.createElement('a');
        a.href = fichier.url;
        a.download = fichier.nom;
        a.click();
        toast(`« ${fichier.nom} » téléchargé.`, 'ok');
      } catch (err) {
        // Fichier hors du dossier du projet : la passerelle refuse d'en sortir,
        // mais l'adresse de téléchargement Drive fonctionne s'il est partagé.
        if (err.code === 'hors-projet') {
          window.open(`https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`,
            '_blank', 'noopener');
        } else {
          toast(`Téléchargement impossible : ${err.message}`, 'danger');
        }
      } finally {
        // L'élément peut avoir disparu si la modale a été fermée entre-temps.
        if (el.isConnected) { el.disabled = false; el.innerHTML = libelle; }
      }
    },

    /**
     * Enregistre le lien de consultation d'une prestation, dans `livrableUrl`.
     * Vider le champ retire le lien plutôt que d'enregistrer une adresse vide.
     */
    'enregistrer-lien-prestation'(el) {
      const id = el.dataset.id;
      const champ = document.querySelector(`[data-lien-presta="${CSS.escape(id)}"]`);
      if (!champ) return;

      const url = champ.value.trim();
      if (url && !urlSure(url)) {
        toast('Adresse invalide : elle doit commencer par http:// ou https://', 'warn');
        return;
      }

      Store.majPrestation(id, { livrableUrl: url });
      toast(url ? 'Lien enregistré — le client peut le consulter.' : 'Lien retiré.', 'ok');
    },

    /**
     * Enregistre le lien d'une convention de partenaire.
     * Porté par l'entité documents sous « PART:<id> », comme le fichier déposé :
     * le partenaire n'a donc pas de colonne supplémentaire, et les deux voies —
     * fichier ou lien — se retrouvent au même endroit.
     */
    'enregistrer-lien-partenaire'(el) {
      const partenaireId = el.dataset.id;
      const partenaire = Store.liste('partenaires').find((p) => p.id === partenaireId);
      if (!partenaire) return;

      const champ = document.querySelector(`[data-lien-partenaire="${CSS.escape(partenaireId)}"]`);
      if (!champ) return;

      const url = champ.value.trim();
      const existant = piecesDePrestation(`PART:${partenaireId}`)[0] || null;

      if (!url) {
        if (existant) {
          Store.supprimerDocument(existant.id);
          toast('Lien de la convention retiré.', 'ok');
        }
        return;
      }

      if (!urlSure(url)) {
        toast('Adresse invalide : elle doit commencer par http:// ou https://', 'warn');
        return;
      }

      const nom = `Convention — ${partenaire.nom}`;
      if (existant) {
        Store.majDocument(existant.id, { url, nom, type: formatFichier(url) || 'doc' });
        toast('Lien de la convention mis à jour.', 'ok');
        return;
      }

      Store.ajouterDocument({
        nom, url, cat: 'Partenariats',
        type: formatFichier(url) || 'doc',
        taille: '—',
        piece: `PART:${partenaireId}`,
        auteur: Store.projet().consultant?.nom || '',
      });
      toast('Lien de la convention enregistré.', 'ok');
    },

    /** Aperçu d'un lien dans l'application, sans ouvrir d'onglet. */
    'apercu-lien'(el) {
      Modal.apercuLien({
        titre: el.dataset.titre || 'Aperçu',
        url: el.dataset.url,
        soustitre: el.dataset.soustitre || '',
      });
    },

    'apercu-document'(el) {
      const doc = Store.liste('documents').find((d) => d.id === el.dataset.id);
      if (!doc) return;
      Modal.open({
        titre: doc.nom,
        soustitre: `${doc.cat} · déposé le ${Dates.format(doc.date)} par ${doc.auteur}`,
        corps: `<div class="empty" style="border-style:solid">
            <i class="fa-solid fa-file-pdf" style="color:var(--danger-500)"></i>
            <div class="empty__title">Aucun aperçu disponible</div>
            <div class="empty__text">Aucun lien de fichier n'est associé à ce document. Renseignez-le depuis l’espace Documents pour permettre sa consultation.</div>
          </div>`,
        actions: `<button class="btn" data-action="fermer-modal">Fermer</button>`,
      });
    },

    /* --- Signatures --- */
    'enregistrer-signature'(el) {
      const champ = document.querySelector(`[data-sig-url="${CSS.escape(el.dataset.id)}"]`);
      Store.majSignature(el.dataset.id, { url: champ?.value.trim() || '' });
      toast('Lien du parapheur enregistré.', 'ok');
    },

    /* Courriel au signataire : on ouvre le brouillon Gmail d'abord (le navigateur exige un clic direct), puis on garde la trace. */
    async 'sig-courriel'(el) {
      const x = Store.signataires().find((y) => y.id === el.dataset.id);
      if (!x) return;
      window.open(courrielSignature(x, !!x.envoyeLe), '_blank', 'noopener');
      try { await Store.suiviSignataire(x.id); toast(x.envoyeLe ? 'Relance notée.' : 'Envoi noté : pensez à cliquer sur Envoyer dans Gmail.', 'ok'); }
      catch (err) { toast(`Courriel ouvert, mais le suivi n'a pas pu être enregistré : ${err.message}`, 'warn'); }
    },

    'sig-parapheur-courriel'(el) {
      const sig = Store.liste('signatures').find((s) => s.id === el.dataset.id);
      if (!sig) return;
      window.open(courrielParapheur(sig, !!sig.envoye), '_blank', 'noopener');
      Store.suiviParapheur(sig.id);
      toast(sig.envoye ? 'Relance notée.' : 'Envoi noté : pensez à cliquer sur Envoyer dans Gmail.', 'ok');
    },

    'marquer-signe'(el) {
      const sig = Store.liste('signatures').find((s) => s.id === el.dataset.id);
      if (!sig) return;
      Modal.formulaire({
        titre: `Acte signé : ${sig.titre}`,
        soustitre: "Collez le lien de l'exemplaire signé (PDF dans le dossier du client) : il est rangé dans Documents et complète la pièce du dépôt choisie.",
        champs: [
          { id: 'url', label: "Lien de l'exemplaire signé (facultatif)", type: 'url', valeur: '' },
          { id: 'piece', label: 'Pièce du dépôt concernée', type: 'select', valeur: sig.piece || '',
            options: [{ v: '', l: 'Aucune' }, ...Store.pieces().map((pi) => ({ v: pi.id, l: pi.nom }))] },
        ],
        libelle: 'Marquer comme signé',
        onSubmit: (v) => {
          const url = String(v.url || '').trim();
          if (url && !urlSure(url)) { toast('Lien non reconnu (https:// attendu).', 'warn'); return; }
          Store.validerSignature(sig.id, { url, piece: v.piece || '' });
          toast(url && v.piece ? 'Acte signé, exemplaire rattaché à la pièce du dépôt.' : 'Acte marqué comme signé et archivé.', 'ok');
        },
      });
    },

    'apercu-signature'(el) {
      const sig = Store.liste('signatures').find((s) => s.id === el.dataset.id);
      if (!sig) return;
      Modal.open({
        titre: sig.titre,
        soustitre: sig.date ? `Signé le ${Dates.formatLong(sig.date)}` : '',
        corps: `<div class="empty" style="border-style:solid">
            <i class="fa-solid fa-file-shield" style="color:var(--ok-500)"></i>
            <div class="empty__title">Document signé et horodaté</div>
            <div class="empty__text">${esc(sig.desc)}<br><br>Aucun lien de consultation n'est encore renseigné pour cet acte.</div>
          </div>`,
        actions: `<button class="btn" data-action="fermer-modal">Fermer</button>`,
      });
    },

    /* « telecharger-livrable » et « deposer-livrable » ont été retirés avec la
       vue Livrables et le champ « Lien du livrable » : plus aucun bouton ne les
       appelait. Le dépôt passe désormais par la prestation ou l’espace Documents,
       qui rangent le fichier dans le bon sous-dossier Drive. */

    /* --- Planning --- */
    'portee-planning'(el) {
      App.filtres = { ...App.filtres, portee: el.dataset.portee, projet: '' };
      App.renderVue();
    },

    /**
     * Programmer un échange avec le client : visio, téléphone, WhatsApp ou
     * sur site. C'est le point d'entrée unique — le compte rendu se rédige
     * ensuite, une fois l'échange passé.
     */
    'programmer-echange'() {
      Modal.formulaire({
        titre: 'Programmer un échange',
        soustitre: "Le client verra le rendez-vous dans son planning et sera prévenu à l'approche.",
        champs: [
          { id: 'titre', label: 'Objet de l\'échange', type: 'text', requis: true, placeholder: 'Point d\'avancement mensuel' },
          { id: 'canal', label: 'Moyen', type: 'select', valeur: 'visio',
            options: Object.values(CANAUX).filter((c) => c.action)
              .map((c) => ({ v: c.id, l: c.label })) },
          { id: 'date', label: 'Date', type: 'date', requis: true, valeur: Dates.today() },
          { id: 'heure', label: 'Heure', type: 'text', placeholder: '14:30' },
          { id: 'lieu', label: 'Lieu ou précision', type: 'text', placeholder: 'Visioconférence, cabinet, …' },
          { id: 'lien', label: 'Lien ou numéro', type: 'text',
            placeholder: 'https://meet.google.com/… ou 0596 00 00 00' },
        ],
        libelle: 'Programmer',
        onSubmit: (v) => {
          Store.ajouterEvenement({ ...v, type: 'echange' });
          const canal = CANAUX[v.canal] || CANAUX.visio;
          toast(`${canal.label} programmée le ${Dates.format(v.date)}.`, 'ok');
        },
      });
    },

    'ajouter-evenement'() {
      Modal.formulaire({
        titre: 'Jalon ou livraison',
        soustitre: "Pour une échéance qui n'appelle pas de rendez-vous : commission, dépôt, livraison, formation.",
        champs: [
          { id: 'titre', label: 'Intitulé', type: 'text', requis: true, placeholder: 'Commission ARS' },
          { id: 'type', label: 'Nature', type: 'select', valeur: 'jalon',
            options: Object.values(TYPES_EVENEMENT)
              .filter((t) => !t.avecCanal && !t.ancien)
              .map((t) => ({ v: t.id, l: t.label })) },
          { id: 'date', label: 'Date', type: 'date', requis: true, valeur: Dates.today() },
          { id: 'heure', label: 'Heure', type: 'text', placeholder: '09:00' },
          { id: 'lieu', label: 'Lieu', type: 'text', placeholder: 'ARS Martinique' },
        ],
        onSubmit: (v) => { Store.ajouterEvenement({ ...v, canal: '' }); toast('Ajouté au planning.', 'ok'); },
      });
    },

    'supprimer-evenement'(el) {
      // `data-projet` n'est présent que depuis le planning général : l'événement
      // peut y appartenir à un autre projet que celui actuellement ouvert.
      const projetId = el.dataset.projet || undefined;
      const evt = Store.liste('evenements', projetId).find((e) => e.id === el.dataset.id);
      Modal.confirmer({
        titre: 'Retirer du planning',
        texte: `« ${evt?.titre || 'Cet événement'} » sera supprimé du planning du projet.`,
        libelle: 'Retirer',
        danger: true,
        onConfirm: () => {
          Store.supprimerEvenement(el.dataset.id, projetId);
          toast('Événement retiré.', 'ok');
        },
      });
    },

    /* --- Comptes rendus --- */

    /** Rédige le compte rendu d'un échange déjà programmé, pré-rempli. */
    'cr-depuis-evenement'(el) {
      const evt = Store.liste('evenements').find((e) => e.id === el.dataset.id);
      if (!evt) return;
      App.actions['ajouter-cr'].call(App, null, null, {
        date: evt.date,
        objet: evt.titre,
        type: evt.canal || 'visio',
        lienMeet: /^https?:\/\//i.test(evt.lien || '') ? evt.lien : '',
      });
    },

    'ajouter-cr'(el, e, prefill) {
      const v = prefill || {};
      Modal.formulaire({
        titre: prefill ? 'Compte rendu de réunion' : 'Nouveau compte rendu',
        soustitre: 'Pour une visio, un entretien téléphonique ou une réunion sur site.',
        champs: [
          { id: 'date', label: 'Date de l\'échange', type: 'date', requis: true, valeur: v.date || Dates.today() },
          { id: 'objet', label: 'Objet', type: 'text', requis: true, valeur: v.objet || '', placeholder: 'Comité de pilotage — septembre' },
          { id: 'type', label: 'Nature de l\'échange', type: 'select', valeur: v.type || 'visio',
            options: Object.values(TYPES_ECHANGE).map((t) => ({ v: t.id, l: t.label })) },
          { id: 'participants', label: 'Participants', type: 'text', placeholder: 'Dr Dubois, Jean-Philippe B.' },
          { id: 'decisions', label: 'Décisions et points retenus', type: 'textarea' },
          { id: 'lienMeet', label: 'Lien de la réunion (facultatif)', type: 'url', valeur: v.lienMeet || '', placeholder: 'https://meet.google.com/…' },
          { id: 'lienDoc', label: 'Google Doc du compte rendu (facultatif)', type: 'url', placeholder: 'https://docs.google.com/document/d/…' },
        ],
        onSubmit: (valeurs) => { Store.ajouterCompteRendu(valeurs); toast('Compte rendu enregistré.', 'ok'); },
      });
    },

    'modifier-cr'(el) {
      const cr = Store.liste('comptesRendus').find((c) => c.id === el.dataset.id);
      if (!cr) return;
      Modal.formulaire({
        titre: 'Modifier le compte rendu',
        champs: [
          { id: 'date', label: 'Date', type: 'date', requis: true, valeur: cr.date },
          { id: 'objet', label: 'Objet', type: 'text', requis: true, valeur: cr.objet },
          { id: 'type', label: 'Nature de l\'échange', type: 'select', valeur: cr.type || 'visio',
            options: Object.values(TYPES_ECHANGE).map((t) => ({ v: t.id, l: t.label })) },
          { id: 'participants', label: 'Participants', type: 'text', valeur: cr.participants || '' },
          { id: 'decisions', label: 'Décisions et points retenus', type: 'textarea', valeur: cr.decisions || '' },
          { id: 'lienMeet', label: 'Lien de la réunion', type: 'url', valeur: cr.lienMeet || '' },
          { id: 'lienDoc', label: 'Google Doc du compte rendu', type: 'url', valeur: cr.lienDoc || '' },
        ],
        libelle: 'Enregistrer',
        onSubmit: (v) => { Store.majCompteRendu(cr.id, v); toast('Compte rendu mis à jour.', 'ok'); },
      });
    },

    'supprimer-cr'(el) {
      const cr = Store.liste('comptesRendus').find((c) => c.id === el.dataset.id);
      Modal.confirmer({
        titre: 'Supprimer le compte rendu',
        texte: `« ${cr?.objet || 'Ce compte rendu'} » sera définitivement supprimé.`,
        libelle: 'Supprimer',
        danger: true,
        onConfirm: () => { Store.supprimerCompteRendu(el.dataset.id); toast('Compte rendu supprimé.', 'ok'); },
      });
    },

    /* --- FAQ --- */
    'toggle-accordion'(el) {
      const acc = el.closest('[data-accordion]');
      const ouvert = acc.classList.toggle('is-open');
      el.setAttribute('aria-expanded', String(ouvert));
    },

    /* --- Console : projets --- */
    /** « Inviter le client » : lien d'accès, courriel de bienvenue avec le livret, suivi de l'invitation. */
    'inviter-client'(el) { return this.actions['lien-client'].call(this, el); },

    /** Ouvre le moyen d'envoi choisi et consigne l'invitation. */
    'envoyer-invitation'(el) {
      const href = el.dataset.href;
      if (el.dataset.cible === '_self') window.location.href = href;
      else window.open(href, '_blank', 'noopener');
      const p = Store.projet(el.dataset.id);
      const premiere = !p.inviteLe;
      Store.noterInvitation(el.dataset.id, el.dataset.canal);
      Modal.close();
      toast(premiere ? 'Invitation consignée : relisez le courriel puis envoyez-le.' : 'Relance consignée.', 'ok');
    },

    'noter-invitation'(el) {
      Store.noterInvitation(el.dataset.id, el.dataset.canal || 'autre');
      Modal.close();
      toast('Invitation consignée.', 'ok');
    },

    async 'lien-client'(el) {
      const projet = Store.projet(el.dataset.id);
      if (!projet) return;
      if (projet.statutMission === 'terminee') {
        toast("Mission clôturée : l'accès du client est fermé. Rouvrez la mission pour l'inviter à nouveau.", 'warn');
        return;
      }

      if (!projet.jeton) {
        try {
          await Store.genererLienClient(projet.id);
        } catch (err) {
          Modal.open({
            titre: `Lien d'accès — ${projet.nom}`,
            corps: `<div class="empty" style="border-style:solid">
                <i class="fa-solid fa-link-slash"></i>
                <div class="empty__title">Lien impossible à créer</div>
                <div class="empty__text">${esc(err.message)}<br><br>
                  Depuis la feuille Google Sheets : <strong>ElodiaTech → Mettre à jour la structure</strong>,
                  puis <strong>Générer les liens clients</strong>.</div>
              </div>`,
            actions: '<button class="btn" data-action="fermer-modal">Fermer</button>',
          });
          return;
        }
      }

      App.afficherInvitation(Store.projet(el.dataset.id));
    },

    'copier-texte'(el) {
      navigator.clipboard?.writeText(el.dataset.texte || '')
        .then(() => toast('Lien copié.', 'ok'))
        .catch(() => toast('Copie impossible.', 'warn'));
    },

    'copier-lien'() {
      const champ = document.getElementById('lien-client-champ');
      champ.select();
      navigator.clipboard?.writeText(champ.value)
        .then(() => toast('Lien copié.', 'ok'))
        .catch(() => toast('Copie impossible — sélectionnez le lien et copiez-le à la main.', 'warn'));
    },

    /**
     * Crée l'arborescence Drive : un projet précis si un identifiant est
     * fourni, sinon tous ceux qui n'en ont pas encore.
     */
    async 'creer-dossiers-drive'(el) {
      const projetId = el.dataset.id || '';
      const projet = projetId ? Store.projet(projetId) : null;

      if (!Store.ecritureActive()) {
        toast("Connectez d'abord la source Google Sheets — la création se fait sur votre Drive.", 'warn');
        return;
      }

      const libelle = el.innerHTML;
      el.disabled = true;
      el.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Création…';

      try {
        const crees = await Store.creerDossiersDrive(projetId);
        if (!crees.length) {
          toast(projet
            ? `« ${projet.nom} » dispose déjà de son dossier.`
            : 'Tous les clients disposent déjà de leur dossier.', 'ok');
        } else {
          toast(`${crees.length} dossier${crees.length > 1 ? 's' : ''} créé${crees.length > 1 ? 's' : ''}, `
                + 'avec les huit sous-dossiers.', 'ok');
        }
      } catch (err) {
        toast(`Création impossible : ${err.message}`, 'danger');
      } finally {
        el.disabled = false;
        el.innerHTML = libelle;
      }
    },

    /* --- Équipe ElodiaTech --- */

    'fiche-expert'(el) {
      const expert = el.dataset.id ? Store.state.experts.find((e) => e.id === el.dataset.id) : null;

      Modal.formulaire({
        titre: expert ? `Modifier — ${expert.nom}` : 'Nouvel expert',
        soustitre: expert
          ? "Ces informations apparaissent dans l'espace des clients qu'il accompagne."
          : "Il pourra ensuite être désigné référent d'un projet depuis la fiche client.",
        champs: [
          { id: 'nom', label: 'Nom et prénom', type: 'text', requis: true,
            valeur: expert?.nom || '', placeholder: 'ARNOBE Frédéric' },
          { id: 'fonction', label: 'Fonction', type: 'text',
            valeur: expert?.fonction || '', placeholder: 'Expert projets de santé' },
          { id: 'email', label: 'Courriel', type: 'email',
            valeur: expert?.email || '', placeholder: 'prenom@elodiatech.com' },
          { id: 'tel', label: 'Téléphone', type: 'text', valeur: expert?.tel || '' },
          { id: 'principal', label: 'Rôle', type: 'select', valeur: expert?.principal || 'NON',
            options: [{ v: 'NON', l: 'Consultant' }, { v: 'OUI', l: 'Administrateur' }] },
        ],
        libelle: expert ? 'Enregistrer' : 'Ajouter',
        onSubmit: (v) => {
          if (expert) {
            const ancienNom = expert.nom;
            Store.majExpert(expert.id, v);
            // Le référent est stocké par son nom dans les projets : on suit le renommage.
            if (v.nom !== ancienNom) {
              Store.state.projets
                .filter((p) => p.consultant?.nom === ancienNom)
                .forEach((p) => Store.majProjet({ consultant: { nom: v.nom, email: v.email } }, p.id));
            }
            toast('Fiche enregistrée.', 'ok');
          } else {
            Store.ajouterExpert(v);
            toast(`${v.nom} rejoint l'équipe.`, 'ok');
          }
        },
      });
    },

    'supprimer-expert'(el) {
      const expert = Store.state.experts.find((e) => e.id === el.dataset.id);
      if (!expert) return;

      Modal.confirmer({
        titre: 'Retirer de l\'équipe',
        texte: `${expert.nom} sera retiré de l'équipe ElodiaTech. Les dossiers restent intacts.`,
        libelle: 'Retirer',
        danger: true,
        onConfirm: () => {
          const res = Store.supprimerExpert(el.dataset.id);
          if (res.ok) { toast('Expert retiré.', 'ok'); return; }
          if (res.raison === 'dernier') {
            toast("Impossible : il doit rester au moins un expert.", 'warn');
          } else if (res.raison === 'rattache') {
            toast(`Impossible : référent de ${res.projets.join(', ')}. Changez d'abord leur référent.`, 'warn');
          }
        },
      });
    },

    /* --- Société émettrice --- */

    'fiche-emetteur'() {
      // Aucun champ bloquant : la fiche se complète au fil de l'eau
      // (RCS et TVA connus seulement après immatriculation).
      const groupes = CHAMPS_EMETTEUR.map((g) => ({
        groupe: g.groupe,
        champs: g.champs.map((c) => ({
          chemin: c.id, label: c.requis ? `${c.label} ·` : c.label, type: c.type, placeholder: c.placeholder,
        })),
      }));

      Modal.fiche({
        titre: 'Société émettrice',
        soustitre: 'Reprise sur les devis, factures, mandats et accords générés. '
          + 'Les champs suivis de « · » sont des mentions obligatoires.',
        groupes,
        valeurs: Store.emetteur(),
        libelle: 'Enregistrer la fiche',
        onSubmit: (v) => {
          Store.majEmetteur(v);
          const manquants = Store.emetteurManquants();
          toast(manquants.length
            ? `Fiche enregistrée. Reste à compléter : ${manquants.join(', ')}.`
            : 'Fiche enregistrée : toutes les mentions obligatoires sont renseignées.',
          manquants.length ? 'warn' : 'ok');
        },
      });
    },

    /* --- Annuaire des prestataires --- */

    'fiche-prestataire'(el) {
      const presta = el.dataset.id
        ? Store.state.prestataires.find((v) => v.id === el.dataset.id)
        : null;

      Modal.formulaire({
        titre: presta ? `Modifier — ${presta.nom}` : 'Nouveau prestataire',
        soustitre: 'Cet annuaire est commun à tous vos dossiers et visible par vos clients.',
        champs: [
          { id: 'nom', label: 'Nom du prestataire', type: 'text', requis: true,
            valeur: presta?.nom || '', placeholder: 'ComptaSanté Antilles' },
          { id: 'metier', label: 'Métier', type: 'text', requis: true,
            valeur: presta?.metier || '', placeholder: 'Expert-comptable, logiciel médical, architecte…' },
          { id: 'specialite', label: 'Spécialité', type: 'text',
            valeur: presta?.specialite || '', placeholder: 'SISA, paie et fiscalité des structures de santé' },
          { id: 'contact', label: 'Courriel de contact', type: 'email',
            valeur: presta?.contact || '', placeholder: 'contact@exemple.fr' },
          { id: 'tel', label: 'Téléphone', type: 'text',
            valeur: presta?.tel || '', placeholder: '0596 00 00 00' },
          { id: 'lot', label: 'Rattachement', type: 'select', valeur: presta?.lot || 'LE',
            options: [
              { v: 'LE', l: LOTS.LE.nom },
              { v: 'LF', l: LOTS.LF.nom },
            ] },
        ],
        libelle: presta ? 'Enregistrer' : 'Ajouter',
        onSubmit: (v) => {
          if (presta) { Store.majPrestataire(presta.id, v); toast('Prestataire mis à jour.', 'ok'); }
          else { Store.ajouterPrestataire(v); toast(`« ${v.nom} » ajouté à l'annuaire.`, 'ok'); }
        },
      });
    },

    'supprimer-prestataire'(el) {
      const presta = Store.state.prestataires.find((v) => v.id === el.dataset.id);
      Modal.confirmer({
        titre: 'Retirer de l\'annuaire',
        texte: `« ${presta?.nom || 'Ce prestataire'} » sera retiré de l'annuaire, pour tous vos dossiers.`,
        libelle: 'Retirer',
        danger: true,
        onConfirm: () => { Store.supprimerPrestataire(el.dataset.id); toast('Prestataire retiré.', 'ok'); },
      });
    },

    /** Depuis la console d'accueil : ouvre le dossier du client à la page où traiter le point. */
    'traiter-client'(el) {
      Store.setProjet(el.dataset.id);
      App.aller(el.dataset.route || 'dashboard');
    },

    'ouvrir-projet'(el) {
      Store.setProjet(el.dataset.id);
      App.aller('dashboard');
      toast(`Projet « ${Store.projet(el.dataset.id).nom} » chargé.`, 'ok');
    },

    /**
     * Enregistre l'offre choisie par le client, en un clic.
     * Une confirmation n'est demandée que lorsque le changement *retire* des lots :
     * dans ce cas des modules disparaissent de l'espace du client.
     */
    'appliquer-formule'(el) {
      const projet = Store.projet(el.dataset.projet);
      const nouvelle = el.dataset.formule;
      if (!projet || !FORMULES[nouvelle] || projet.formule === nouvelle) return;

      const ancienne = projet.formule;
      const retires = FORMULES[ancienne].lots.filter((l) => !FORMULES[nouvelle].lots.includes(l));

      const appliquer = () => {
        Store.changerFormule(projet.id, nouvelle);
        const ajoutes = FORMULES[nouvelle].lots.length - FORMULES[ancienne].lots.length;
        toast(
          `« ${projet.nom} » : formule ${nouvelle} — ${FORMULES[nouvelle].nom}. `
          + (ajoutes > 0 ? `${ajoutes} lot${ajoutes > 1 ? 's' : ''} ouvert${ajoutes > 1 ? 's' : ''}.` : 'Périmètre réduit.'),
          'ok');
      };

      if (!retires.length) { appliquer(); return; }

      Modal.confirmer({
        titre: `Réduire le périmètre à la formule ${nouvelle} ?`,
        texte: `« ${projet.nom} » passerait de « ${FORMULES[ancienne].nom} » à « ${FORMULES[nouvelle].nom} ». `
             + `${retires.length} lot${retires.length > 1 ? 's' : ''} disparaîtrai${retires.length > 1 ? 'ent' : 't'} de l'espace du client : `
             + `${retires.map((l) => LOTS[l].nom).join(', ')}. L'historique des prestations concernées est conservé.`,
        libelle: 'Appliquer la formule',
        danger: true,
        onConfirm: appliquer,
      });
    },

    'option-immobilier'(el) {
      const projet = Store.projet();
      Store.majProjet({ options: { ...projet.options, immobilier: el.value === '1' } });
      toast(el.value === '1' ? 'Module immobilier activé.' : 'Module immobilier désactivé.', 'ok');
    },

    /**
     * Fiche client — création si aucun identifiant n'est fourni, modification sinon.
     * Les mêmes champs servent dans les deux cas.
     */
    'fiche-client'(el) {
      const projetId = el.dataset.id;
      const projet = projetId ? Store.projet(projetId) : null;

      // Formules du catalogue et experts déclarés : listes construites à
      // l'ouverture, pour rester en phase avec l'équipe du moment.
      const optionsExperts = Store.nomsExperts().map((nom) => ({ v: nom, l: nom }));

      const groupes = FICHE_CLIENT.map((g) => ({
        ...g,
        champs: g.champs.map((c) => {
          if (c.chemin === 'formule') {
            return { ...c, options: Object.values(FORMULES)
              .map((f) => ({ v: f.code, l: `${f.code} — ${f.nom} · ${f.prixLabel}` })) };
          }
          if (c.chemin === 'consultant.nom') {
            return { ...c, options: optionsExperts };
          }
          if (c.chemin === 'client.indicatif') {
            return { ...c, options: INDICATIFS.map((i) => ({ v: i.code, l: i.label })) };
          }
          return c;
        }),
      }));

      Modal.fiche({
        titre: projet ? `Fiche client — ${projet.nom}` : 'Nouveau client',
        soustitre: projet
          ? "Toute modification est enregistrée dans la feuille Google Sheets."
          : "La formule choisie détermine immédiatement le périmètre de l'accompagnement et les modules visibles par le client.",
        groupes,
        valeurs: projet || { dateDebut: Dates.today(), type: 'MSP', formule: 'F1' },
        libelle: projet ? 'Enregistrer la fiche' : 'Créer le client',
        onSubmit: (v) => {
          // Le courriel du référent suit son nom, pris dans l'équipe.
          const referent = Store.expertParNom(v['consultant.nom']);
          if (referent) v['consultant.email'] = referent.email || '';

          if (projet) {
            Store.majFicheClient(projet.id, v);
            toast('Fiche client enregistrée.', 'ok');
          } else {
            Store.ajouterProjet(v);
            toast(`Client « ${v.nom} » créé. Son espace est prêt.`, 'ok');
          }
        },
      });
    },

    'supprimer-projet'(el) {
      const projet = Store.projet(el.dataset.id);
      Modal.confirmer({
        titre: 'Supprimer le projet',
        texte: `« ${projet.nom} » et toutes ses données de suivi seront définitivement retirés de la plateforme.`,
        libelle: 'Supprimer définitivement',
        danger: true,
        onConfirm: () => { Store.supprimerProjet(el.dataset.id); toast('Projet supprimé.', 'ok'); },
      });
    },

    /* --- Console : paramètres --- */
    'enregistrer-sheets'() {
      const url = document.getElementById('sheets-url').value.trim();
      Store.commit((s) => { s.reglages.webAppUrl = url; });
      toast(url ? 'URL enregistrée. Lancez une synchronisation pour charger les données.' : 'URL effacée.', 'ok');
    },

    async synchroniser(el) {
      const label = el.innerHTML;
      el.disabled = true;
      el.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Synchronisation…';
      try {
        await Store.synchroniser();
        toast('Données synchronisées depuis Google Sheets.', 'ok');
      } catch (err) {
        el.disabled = false;
        el.innerHTML = label;
        toast(`Échec de la synchronisation : ${err.message}`, 'danger');
      }
    },

    'exporter-json'() {
      const blob = new Blob([JSON.stringify(Store.state, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `elodiatech-projets-${Dates.today()}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
      toast('Export JSON téléchargé.', 'ok');
    },

    reinitialiser() {
      Modal.confirmer({
        titre: 'Réinitialiser les données',
        texte: "Toutes vos modifications locales seront perdues et le jeu de démonstration sera restauré.",
        libelle: 'Réinitialiser',
        danger: true,
        onConfirm: () => { Store.reinitialiser(); App.filtres = {}; toast('Données réinitialisées.', 'ok'); },
      });
    },

    /* --- Modale --- */
    'fermer-modal'() { Modal.close(); },
  },
};

/* ==========================================================================
   Modales
   ========================================================================== */
const Modal = {
  _onCancel: null,

  open({ titre, soustitre, corps, actions, large, viewer }) {
    this.close(true);
    const racine = document.getElementById('modal-root');
    racine.innerHTML = `
      <div class="modal-backdrop" data-modal-backdrop>
        <div class="modal ${large ? 'modal--lg' : ''} ${viewer ? 'modal--viewer' : ''}" role="dialog" aria-modal="true" aria-label="${esc(titre)}">
          <button class="modal__close" data-action="fermer-modal" aria-label="Fermer"><i class="fa-solid fa-xmark"></i></button>
          <h3 class="modal__title">${esc(titre)}</h3>
          ${soustitre ? `<p class="modal__subtitle">${esc(soustitre)}</p>` : ''}
          <div style="margin-top:18px">${corps}</div>
          ${actions ? `<div class="modal__foot">${actions}</div>` : ''}
        </div>
      </div>`;

    racine.querySelector('[data-modal-backdrop]').addEventListener('click', (e) => {
      if (e.target.hasAttribute('data-modal-backdrop')) this.close();
    });

    const premier = racine.querySelector('input, textarea, select, button:not(.modal__close)');
    if (premier) setTimeout(() => premier.focus(), 60);
  },

  close(silencieux) {
    const racine = document.getElementById('modal-root');
    if (!racine.innerHTML) return;
    racine.innerHTML = '';
    if (!silencieux && this._onCancel) {
      const cb = this._onCancel;
      this._onCancel = null;
      cb();
    }
    this._onCancel = null;
  },

  confirmer({ titre, texte, libelle, danger, onConfirm, onCancel }) {
    this.open({
      titre,
      corps: `<p class="text-sm text-soft">${esc(texte)}</p>`,
      actions: `
        <button class="btn" data-action="fermer-modal">Annuler</button>
        <button class="btn ${danger ? 'btn--danger' : 'btn--primary'}" id="modal-confirm">${esc(libelle || 'Confirmer')}</button>`,
    });
    // Après open() : celui-ci réinitialise _onCancel en fermant la modale précédente.
    this._onCancel = onCancel || null;
    document.getElementById('modal-confirm').addEventListener('click', () => {
      this._onCancel = null;
      this.close(true);
      onConfirm && onConfirm();
    });
  },

  formulaire({ titre, soustitre, champs, libelle, onSubmit }) {
    const corps = `<form id="modal-form" class="stack-sm">
        ${champs.map((c) => {
          const id = `mf-${c.id}`;
          let controle;
          if (c.type === 'select') {
            controle = `<select id="${id}" name="${esc(c.id)}">${c.options.map((o) => `<option value="${esc(o.v)}" ${String(o.v) === String(c.valeur) ? 'selected' : ''}>${esc(o.l)}</option>`).join('')}</select>`;
          } else if (c.type === 'checkbox') {
            return `<label class="field field--check text-sm" style="display:flex;gap:8px;align-items:center">
                <input type="checkbox" id="${id}" name="${esc(c.id)}" ${c.valeur ? 'checked' : ''}> ${esc(c.label)}</label>`;
          } else if (c.type === 'textarea') {
            controle = `<textarea id="${id}" name="${esc(c.id)}" ${c.requis ? 'required' : ''} placeholder="${esc(c.placeholder || '')}">${esc(c.valeur || '')}</textarea>`;
          } else {
            controle = `<input type="${esc(c.type || 'text')}" id="${id}" name="${esc(c.id)}" ${c.requis ? 'required' : ''}
                          value="${esc(c.valeur || '')}" placeholder="${esc(c.placeholder || '')}">`;
          }
          return `<div class="field">
              <label class="field__label" for="${id}">${esc(c.label)}${c.requis ? ' *' : ''}</label>
              ${controle}
            </div>`;
        }).join('')}
      </form>`;

    this.open({
      titre, soustitre, corps,
      actions: `
        <button class="btn" data-action="fermer-modal">Annuler</button>
        <button class="btn btn--primary" id="modal-submit">${esc(libelle || 'Enregistrer')}</button>`,
    });

    const form = document.getElementById('modal-form');
    const valider = () => {
      if (!form.reportValidity()) return;
      const valeurs = Object.fromEntries(new FormData(form).entries());
      this.close(true);
      onSubmit(valeurs);
    };
    document.getElementById('modal-submit').addEventListener('click', valider);
    form.addEventListener('submit', (e) => { e.preventDefault(); valider(); });
  },

  /**
   * Visionneuse intégrée : affiche un lien dans l'application, sans ouvrir
   * d'onglet.
   *
   * Aucun navigateur ne permet de savoir de façon fiable si un site distant
   * refuse d'être affiché dans un cadre : `onload` se déclenche dans les deux
   * cas et le contenu est inaccessible depuis une autre origine. Plutôt que
   * de prétendre le détecter, la visionneuse annonce le repli d'emblée et
   * garde « Ouvrir dans un nouvel onglet » sous la main.
   */
  apercuLien({ titre, url, soustitre }) {
    const direct = urlSure(url);
    if (!direct) { toast('Aucune adresse exploitable pour ce lien.', 'warn'); return; }

    // Un fichier déposé dans le Drive du projet n'est partagé avec personne :
    // son adresse ne s'ouvre ni pour le client, ni dans un cadre. On en demande
    // donc les octets au script, qui les lit avec les droits du propriétaire.
    const fileId = idFichierDrive(direct);
    if (fileId && Store.ecritureActive()) {
      this._apercuFichierDrive({ titre, soustitre, direct, fileId });
      return;
    }

    this._apercuAdresse({ titre, soustitre, direct });
  },

  /** Aperçu d'une adresse distante, affichée telle quelle dans un cadre. */
  _apercuAdresse({ titre, soustitre, direct }) {
    this.open({
      titre: titre || 'Aperçu',
      soustitre,
      viewer: true,
      corps: `
        <div class="viewer">
          <div class="viewer__barre">
            <span class="viewer__url mono" title="${esc(direct)}">${esc(direct)}</span>
            <a class="btn btn--sm" href="${esc(direct)}" target="_blank" rel="noopener noreferrer">
              <i class="fa-solid fa-arrow-up-right-from-square"></i> Nouvel onglet
            </a>
          </div>
          <iframe class="viewer__cadre" src="${esc(lienIntegrable(direct))}" title="${esc(titre || 'Aperçu du lien')}"
                  referrerpolicy="no-referrer" loading="eager"></iframe>
          <p class="viewer__aide">
            <i class="fa-solid fa-circle-info"></i>
            Cadre vide ? Un document Google hors du dossier Drive du projet dépend du moteur
            d'affichage de Google, qui reste souvent muet dans un cadre. Rangez-le dans le
            dossier du projet pour un affichage fiable, ou utilisez « Nouvel onglet ».
          </p>
        </div>`,
      actions: `<button class="btn" data-action="fermer-modal">Fermer</button>`,
    });
  },

  /**
   * Aperçu d'un fichier du dossier Drive du projet, servi par le script.
   *
   * Le contenu est affiché depuis la mémoire du navigateur : aucune connexion
   * Google n'est requise, ni pour l'expert ni pour le client. Les formats que le
   * navigateur ne sait pas rendre (Word, Excel, archives) sont proposés au
   * téléchargement plutôt qu'affichés dans un cadre vide.
   */
  async _apercuFichierDrive({ titre, soustitre, direct, fileId }) {
    this.open({
      titre: titre || 'Aperçu',
      soustitre,
      viewer: true,
      corps: `
        <div class="viewer">
          <div class="viewer__cadre viewer__cadre--attente" id="apercu-etat">
            <i class="fa-solid fa-circle-notch fa-spin"></i>
            <span>Chargement du fichier…</span>
          </div>
        </div>`,
      actions: `<button class="btn" data-action="fermer-modal">Fermer</button>`,
    });

    let fichier;
    try {
      fichier = await Store.fichierDuDrive(fileId);
    } catch (err) {
      if (!document.getElementById('apercu-etat')) return;   // modale fermée entre-temps

      // Un fichier qui vit ailleurs dans le Drive — cas d'un lien collé — n'est
      // pas une erreur : la passerelle refuse d'en sortir, mais son adresse
      // s'affiche très bien s'il est partagé. On bascule sur cette voie.
      if (err.code === 'hors-projet') {
        this._apercuAdresse({ titre, soustitre, direct });
        return;
      }

      const etat = document.getElementById('apercu-etat');
      etat.classList.remove('viewer__cadre--attente');
      etat.outerHTML = `
        <div class="empty" style="border-style:solid">
          <i class="fa-solid fa-triangle-exclamation text-warn"></i>
          <div class="empty__title">Fichier illisible</div>
          <div class="empty__text">
            ${esc(err.message)}<br><br>
            <a class="btn btn--sm" href="${esc(direct)}" target="_blank" rel="noopener noreferrer">
              <i class="fa-brands fa-google-drive"></i> Ouvrir dans le Drive
            </a>
          </div>
        </div>`;
      return;
    }

    const etat = document.getElementById('apercu-etat');
    if (!etat) return;   // modale fermée pendant le chargement

    const barre = `
      <div class="viewer__barre">
        <span class="viewer__url mono" title="${esc(fichier.nom)}">${esc(fichier.nom)} · ${esc(fichier.taille)}</span>
        <button class="btn btn--sm" data-action="telecharger-fichier" data-fichier="${esc(fileId)}">
          <i class="fa-solid fa-download"></i> Télécharger
        </button>
        <a class="btn btn--sm" href="${esc(direct)}" target="_blank" rel="noopener noreferrer">
          <i class="fa-brands fa-google-drive"></i> Drive
        </a>
      </div>`;

    if (!formatAffichableEnLigne(fichier.mimeType)) {
      etat.outerHTML = `
        ${barre}
        <div class="empty" style="border-style:solid">
          <i class="fa-solid ${iconeFichier(formatFichier(fichier.nom))}"></i>
          <div class="empty__title">Ce format ne s'affiche pas dans le navigateur</div>
          <div class="empty__text">
            ${esc(fichier.mimeType)} — récupérez le fichier avec « Télécharger »,
            ou ouvrez-le dans le Drive.
          </div>
        </div>`;
      return;
    }

    etat.outerHTML = `
      ${barre}
      <iframe class="viewer__cadre" src="${esc(fichier.url)}" title="${esc(fichier.nom)}"></iframe>
      <p class="viewer__aide">
        <i class="fa-solid fa-lock"></i>
        Fichier lu par la passerelle ElodiaTech : il reste privé dans le Drive du projet,
        aucune connexion Google n'est nécessaire pour le consulter ici.
      </p>`;
  },

  /**
   * Dépôt de fichiers pris sur le poste — explorateur natif ou glisser-déposer —
   * vers le sous-dossier Drive de la catégorie choisie.
   *
   * Les envois sont séquentiels et chacun rend compte de son sort dans la liste :
   * l'échec de l'un n'empêche pas les suivants. `onFichier(reference, categorie)`
   * est appelé après chaque succès.
   */
  televersement({ categorie, onFichier, titre, soustitre }) {
    this.open({
      titre: titre || 'Déposer des fichiers',
      soustitre: soustitre
        || `Les fichiers partent dans le dossier Drive du projet, puis sont référencés `
         + `dans l’espace Documents. ${formaterOctets(TAILLE_MAX_DEPOT)} au maximum par fichier.`,
      corps: `
        <div class="stack-sm">
          <div class="field">
            <label class="field__label" for="tv-cat">Catégorie</label>
            <select id="tv-cat">
              ${CATEGORIES_DOC.map((c) => `<option value="${esc(c)}" ${c === categorie ? 'selected' : ''}>${esc(c)}</option>`).join('')}
            </select>
            <span class="field__hint">Détermine le sous-dossier Drive de destination.</span>
          </div>

          <input type="file" id="tv-champ" multiple hidden>
          <button type="button" class="dropzone" id="tv-zone">
            <i class="fa-solid fa-cloud-arrow-up"></i>
            <span class="dropzone__titre">Parcourir cet ordinateur</span>
            <span class="dropzone__aide">ou glissez vos fichiers dans ce cadre</span>
          </button>

          <div class="stack-xs" id="tv-liste"></div>
        </div>`,
      actions: `
        <button class="btn" data-action="fermer-modal" id="tv-fermer">Annuler</button>
        <button class="btn btn--primary" id="tv-envoyer" disabled>
          <i class="fa-solid fa-cloud-arrow-up"></i> Déposer
        </button>`,
    });

    const champ = document.getElementById('tv-champ');
    const zone = document.getElementById('tv-zone');
    const liste = document.getElementById('tv-liste');
    const envoyer = document.getElementById('tv-envoyer');
    const fermer = document.getElementById('tv-fermer');
    let fichiers = [];

    const rendre = () => {
      liste.innerHTML = fichiers.map((f, i) => {
        const format = formatFichier(f.name);
        return `
        <div class="file-row" data-ligne="${i}">
          <div class="file-icon ${CLASSES_FICHIER[format] || ''}"><i class="fa-solid ${iconeFichier(format)}"></i></div>
          <div class="grow" style="min-width:0">
            <div class="text-sm fw-800 truncate">${esc(f.name)}</div>
            <div class="text-xs text-muted" data-etat>${esc(formaterOctets(f.size))}</div>
          </div>
          <button class="btn btn--ghost btn--sm" data-retirer="${i}" aria-label="Retirer ${esc(f.name)}">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>`;
      }).join('');

      envoyer.disabled = !fichiers.length;
      envoyer.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i> Déposer'
        + (fichiers.length ? ` ${fichiers.length} fichier${fichiers.length > 1 ? 's' : ''}` : '');
    };

    // Le plafond est annoncé avant l'envoi plutôt que subi après : inutile de
    // faire monter treize méga-octets pour s'entendre dire non.
    const ajouter = (nouveaux) => {
      const trop = [];
      Array.from(nouveaux).forEach((f) => {
        if (f.size > TAILLE_MAX_DEPOT) { trop.push(f.name); return; }
        if (!fichiers.some((d) => d.name === f.name && d.size === f.size)) fichiers.push(f);
      });
      if (trop.length) {
        toast(`Trop volumineux pour le dépôt direct : ${trop.join(', ')}. `
          + 'À placer dans le Drive, puis à référencer par son lien.', 'warn');
      }
      rendre();
    };

    zone.addEventListener('click', () => champ.click());
    champ.addEventListener('change', () => { ajouter(champ.files); champ.value = ''; });

    ['dragenter', 'dragover'].forEach((nom) => zone.addEventListener(nom, (ev) => {
      ev.preventDefault();
      zone.classList.add('is-active');
    }));
    ['dragleave', 'drop'].forEach((nom) => zone.addEventListener(nom, (ev) => {
      ev.preventDefault();
      zone.classList.remove('is-active');
    }));
    zone.addEventListener('drop', (ev) => {
      if (ev.dataTransfer?.files?.length) ajouter(ev.dataTransfer.files);
    });

    liste.addEventListener('click', (ev) => {
      const bouton = ev.target.closest('[data-retirer]');
      if (!bouton) return;
      fichiers.splice(Number(bouton.dataset.retirer), 1);
      rendre();
    });

    envoyer.addEventListener('click', async () => {
      const categorieChoisie = document.getElementById('tv-cat').value;
      [envoyer, fermer, zone, champ].forEach((el) => { el.disabled = true; });
      envoyer.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Dépôt en cours…';

      let reussis = 0;
      const echecs = [];

      for (let i = 0; i < fichiers.length; i++) {
        const f = fichiers[i];
        // La modale a pu être fermée entre-temps : on n'écrit que si la ligne est là.
        const etat = liste.querySelector(`[data-ligne="${i}"] [data-etat]`);
        const marquer = (html) => { if (etat) etat.innerHTML = html; };

        marquer('<i class="fa-solid fa-circle-notch fa-spin"></i> envoi…');
        try {
          const reference = await Store.televerserFichier({
            nom: f.name,
            mimeType: f.type || 'application/octet-stream',
            categorie: categorieChoisie,
            base64: await lireEnBase64(f),
          });
          marquer(`<span class="text-ok"><i class="fa-solid fa-circle-check"></i> déposé dans ${esc(reference.dossier)}</span>`);
          onFichier(reference, categorieChoisie);
          reussis += 1;
        } catch (err) {
          marquer(`<span class="text-danger"><i class="fa-solid fa-circle-xmark"></i> ${esc(err.message)}</span>`);
          echecs.push(f.name);
        }
      }

      if (echecs.length) {
        // La modale reste ouverte : le motif de chaque échec doit rester lisible.
        fermer.disabled = false;
        fermer.textContent = 'Fermer';
        envoyer.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i> Déposer';
        toast(`${echecs.length} fichier${echecs.length > 1 ? 's' : ''} non déposé${echecs.length > 1 ? 's' : ''}`
          + (reussis ? `, ${reussis} réussi${reussis > 1 ? 's' : ''}.` : '.'), 'warn');
        return;
      }

      this.close(true);
      toast(`${reussis} fichier${reussis > 1 ? 's' : ''} déposé${reussis > 1 ? 's' : ''} dans le Drive `
        + `et référencé${reussis > 1 ? 's' : ''} dans l’espace Documents.`, 'ok');
    });
  },

  /**
   * Formulaire structuré en sections, alimenté par des chemins pointés
   * (« client.nom »). Sert à la fiche client, en création comme en modification.
   */
  fiche({ titre, soustitre, groupes, valeurs, libelle, onSubmit }) {
    const lire = (chemin) => chemin.split('.')
      .reduce((noeud, seg) => (noeud == null ? undefined : noeud[seg]), valeurs);

    const corps = `<form id="modal-form" class="stack">
        ${groupes.map((g) => `
          <fieldset style="border:0">
            <legend class="section-title" style="margin-bottom:10px">
              <i class="fa-solid fa-circle-dot"></i> ${esc(g.groupe)}
            </legend>
            <div class="grid grid-2">
              ${g.champs.map((c) => {
                const id = `fc-${c.chemin.replace(/\./g, '-')}`;
                const val = lire(c.chemin);
                let controle;

                if (c.type === 'select') {
                  controle = `<select id="${id}" name="${esc(c.chemin)}">
                      ${(c.options || []).map((o) => `<option value="${esc(o.v)}" ${String(o.v) === String(val ?? '') ? 'selected' : ''}>${esc(o.l)}</option>`).join('')}
                    </select>`;
                } else if (c.type === 'textarea') {
                  controle = `<textarea id="${id}" name="${esc(c.chemin)}" placeholder="${esc(c.placeholder || '')}">${esc(val || '')}</textarea>`;
                } else {
                  controle = `<input type="${esc(c.type || 'text')}" id="${id}" name="${esc(c.chemin)}"
                                ${c.requis ? 'required' : ''} value="${esc(val ?? '')}"
                                placeholder="${esc(c.placeholder || '')}">`;
                }

                return `<div class="field" ${c.type === 'textarea' ? 'style="grid-column:1 / -1"' : ''}>
                    <label class="field__label" for="${id}">${esc(c.label)}${c.requis ? ' *' : ''}</label>
                    ${controle}
                  </div>`;
              }).join('')}
            </div>
          </fieldset>`).join('')}
      </form>`;

    this.open({
      titre, soustitre, corps, large: true,
      actions: `
        <button class="btn" data-action="fermer-modal">Annuler</button>
        <button class="btn btn--primary" id="modal-submit">${esc(libelle || 'Enregistrer')}</button>`,
    });

    const form = document.getElementById('modal-form');
    const valider = () => {
      if (!form.reportValidity()) return;
      const saisies = Object.fromEntries(new FormData(form).entries());
      this.close(true);
      onSubmit(saisies);
    };
    document.getElementById('modal-submit').addEventListener('click', valider);
    form.addEventListener('submit', (e) => { e.preventDefault(); valider(); });
  },
};

/**
 * Fenêtre de création ou de modification d'un envoi (expert). Les documents du dossier
 * sont proposés avec une présélection d'après le destinataire ; l'expert coche ce qu'il transmet.
 */
function formulaireEnvoi({ dest, objet, envoi } = {}) {
  const type = Store.projet()?.type || 'MSP';
  const dests = DESTINATAIRES_ENVOIS.filter((d) => d.types.includes(type));
  const courant = envoi ? (defDestinataire(envoi.destinataire) || null) : (dests.find((d) => d.id === dest) || dests[0]);
  const docs = Store.liste('documents');
  const suggeres = new Set(envoi ? [] : Store.documentsSuggeres(courant?.id));
  const deja = new Set((envoi?.pieces || []).map((x) => x.nom));
  const champs = [
    { id: 'destinataire', label: 'Destinataire', type: 'select', requis: true,
      valeur: envoi ? (courant?.label || envoi.destinataire) : courant?.label,
      options: [...dests.map((d) => ({ v: d.label, l: `${d.label} — ${d.long}` })),
                ...(envoi && !courant ? [{ v: envoi.destinataire, l: envoi.destinataire }] : [])] },
    { id: 'objet', label: 'Objet', requis: true, valeur: envoi?.objet || objet || '', placeholder: 'Ex. : Transmission du projet de santé' },
    { id: 'canal', label: 'Canal', type: 'select', valeur: envoi?.canal || courant?.canal || 'courriel',
      options: Object.entries(CANAUX_ENVOI).map(([v, c]) => ({ v, l: c.label })) },
    { id: 'courrielDest', label: 'Courriel du destinataire', type: 'email', valeur: envoi?.courrielDest || '', placeholder: 'À renseigner pour le courriel prêt à envoyer' },
    { id: 'reference', label: 'Référence ou numéro de dossier', valeur: envoi?.reference || '' },
    ...docs.map((d, i) => ({
      id: `d${i}`, type: 'checkbox', valeur: envoi ? deja.has(d.nom) : suggeres.has(d.id),
      label: `${d.nom}${d.cat ? ` (${d.cat})` : ''}${/^https:\/\//.test(String(d.url || '')) ? '' : ' — sans lien Drive : à joindre vous-même'}`,
    })),
  ];
  Modal.formulaire({
    titre: envoi ? "Modifier l'envoi" : 'Nouvel envoi',
    soustitre: docs.length ? 'Cochez les pièces transmises. Elles seront copiées dans un dossier d\'envoi daté de votre Drive.' : 'Aucun document dans le dossier : ajoutez-en depuis l\'onglet Documents.',
    champs, libelle: envoi ? 'Enregistrer' : "Créer l'envoi",
    onSubmit: async (v) => {
      const pieces = docs.filter((d, i) => v[`d${i}`] === 'on' || v[`d${i}`] === true)
        .map((d) => ({ nom: d.nom, url: /^https:\/\//.test(String(d.url || '')) ? d.url : '' }));
      try {
        const e = await Store.enregistrerEnvoi({
          ...(envoi || {}), destinataire: v.destinataire, objet: v.objet.trim(), canal: v.canal,
          courrielDest: v.courrielDest || '', reference: v.reference || '', pieces,
        });
        toast(envoi ? 'Envoi mis à jour.' : `Envoi créé${e ? '' : ''}. Cliquez sur « Préparer l'envoi » pour constituer le dossier.`, 'ok');
      } catch (err) { toast(`Impossible : ${err.message}`, 'danger'); }
    },
  });
}

/** Fenêtre de suivi : état, dates, référence, réponse. */
function formulaireSuiviEnvoi(e) {
  Modal.formulaire({
    titre: `Suivi — ${e.objet}`,
    soustitre: `${e.destinataire}. Consignez ici l'envoi, l'accusé de réception, les compléments demandés et la réponse.`,
    champs: [
      { id: 'statut', label: 'État', type: 'select', valeur: e.statut, options: Object.entries(STATUTS_ENVOI).map(([v, c]) => ({ v, l: c.label })) },
      { id: 'envoyeLe', label: 'Envoyé le', type: 'date', valeur: e.envoyeLe },
      { id: 'arLe', label: "Accusé de réception le", type: 'date', valeur: e.arLe },
      { id: 'relanceLe', label: 'Relancer le', type: 'date', valeur: e.relanceLe || (e.envoyeLe ? Dates.addDays(e.envoyeLe, DELAI_RELANCE_JOURS) : '') },
      { id: 'reference', label: 'Référence ou numéro de dossier', valeur: e.reference },
      { id: 'reponse', label: 'Réponse, compléments demandés', type: 'textarea', valeur: e.reponse },
      { id: 'notes', label: 'Notes internes', type: 'textarea', valeur: e.notes },
    ],
    libelle: 'Enregistrer le suivi',
    onSubmit: async (v) => {
      try {
        await Store.enregistrerEnvoi({ ...e, statut: v.statut, envoyeLe: v.envoyeLe || '', arLe: v.arLe || '', relanceLe: v.relanceLe || '',
          reference: v.reference || '', reponse: v.reponse || '', notes: v.notes || '' });
        toast('Suivi enregistré.', 'ok');
      } catch (err) { toast(`Impossible : ${err.message}`, 'danger'); }
    },
  });
}

/* ==========================================================================
   Notifications éphémères
   ========================================================================== */
function toast(message, ton = 'info') {
  const racine = document.getElementById('toast-root');
  const icones = { ok: 'fa-circle-check', warn: 'fa-triangle-exclamation', danger: 'fa-circle-xmark', info: 'fa-circle-info' };

  const el = document.createElement('div');
  el.className = `toast toast--${ton}`;
  el.setAttribute('role', 'status');
  el.innerHTML = `<i class="fa-solid ${icones[ton] || icones.info}"></i><span>${esc(message)}</span>`;
  racine.appendChild(el);

  setTimeout(() => {
    el.classList.add('is-leaving');
    setTimeout(() => el.remove(), 220);
  }, 3600);
}

/* ==========================================================================
   Utilitaires
   ========================================================================== */

/**
 * Lit un fichier du poste et renvoie son contenu encodé en base64, débarrassé
 * du préfixe « data:…;base64, » que le script Google n'attend pas.
 */
function lireEnBase64(fichier) {
  return new Promise((resoudre, rejeter) => {
    const lecteur = new FileReader();
    lecteur.onload = () => resoudre(String(lecteur.result).split(',')[1] || '');
    lecteur.onerror = () => rejeter(new Error('fichier illisible'));
    lecteur.readAsDataURL(fichier);
  });
}

function debounce(fn, delai) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), delai);
  };
}

/* ========================================================================== */
document.addEventListener('DOMContentLoaded', () => App.init());
