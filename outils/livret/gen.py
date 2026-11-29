"""Génère les requêtes Google Slides du livret d'accueil ElodiaTech (socle commun)."""
import json, subprocess, sys, os

SK = [d for d in __import__('glob').glob('/root/.claude/skills/synced/*/google-workspace')][0]
ICI = os.path.dirname(os.path.abspath(__file__))

FONT = 'Plus Jakarta Sans'
NAVY = '#06192A'; NAVY2 = '#0F2B42'
INK = '#0C2032'; SOFT = '#34506A'; MUTED = '#647D94'
BG = '#F6F9FB'; CARD = '#FFFFFF'; LINE = '#DBE4EC'
BLUE = '#1E95CB'; BLUE_T = '#E3F2FA'; GREEN = '#A5C836'; GREEN_D = '#6F8A1A'; GREEN_T = '#F1F7DF'
LOGO = 'https://elodiatech-spec.github.io/PROJET-DE-SANTE/assets/img/logo-complet.png'
MARQUE = 'https://elodiatech-spec.github.io/PROJET-DE-SANTE/assets/img/marque.png'

sys.path.insert(0, SK + '/scripts')
import slides_helper as SH
slides, extra = [], []
fonds = {}      # slide -> couleur
images = []     # (slide, id, url, x, y, w, h)
milieu = []     # formes à centrer verticalement
liens = []      # (objectId, url)


def T(i, x, y, w, h, text, size=16, color=INK, bold=False, align=None, **k):
    e = {'id': i, 'type': 'text', 'x': x, 'y': y, 'w': w, 'h': h, 'text': text, 'size': size,
         'color': color, 'bold': bold, 'font': FONT}
    if align: e['align'] = align
    e.update(k)
    need = SH.needed_height_in(text, w - (SH.BULLET_INDENT_IN if k.get('bullets') else 0), size, bold, k.get('space_below', 0))
    e['h'] = round(max(h, need), 2)
    return e


def R(i, x, y, w, h, fill, kind='round_rect', text=None, **k):
    e = {'id': i, 'type': kind, 'x': x, 'y': y, 'w': w, 'h': h, 'fill': fill}
    if text is not None:
        e.update({'text': text, 'font': FONT})
        e.update(k)
        milieu.append(i)
    return e


def entete(s, kicker, titre, couleur=BLUE):
    """Surtitre de section et titre-message, communs à toutes les diapositives de contenu."""
    return [T(f'{s}_k', 0.5, 0.3, 7.6, 0.32, kicker.upper(), 12, couleur, True, footer_ok=True),
            T(f'{s}_t', 0.5, 0.58, 8.0, 1.0, titre, 26, INK, True)]


def pied(s, source=None):
    el = []
    if source:
        el.append(T(f'{s}_src', 0.5, 5.05, 8.1, 0.3, source, 9, MUTED))
    images.append((s, f'{s}_logo', LOGO, 8.85, 5.07, 0.72, 0.39))
    return el


def slide(s, elements, fond=BG):
    for e in elements:
        e.pop('footer_ok', None)
    slides.append({'id': s + '_pg', 'layout': 'BLANK', 'elements': elements})
    fonds[s + '_pg'] = fond


# 1. Couverture ---------------------------------------------------------------
s = 's01'
slide(s, [
    R('s01_carte', 0.5, 0.5, 2.3, 1.25, '#FFFFFF'),
    T('s01_k', 0.5, 2.05, 8.0, 0.35, "LIVRET D'ACCUEIL  ·  MSP & CENTRES DE SANTÉ", 13, GREEN, True),
    T('s01_t', 0.5, 2.4, 8.6, 1.35, 'Bienvenue dans votre projet de structure de santé coordonnée', 34, '#FFFFFF', True),
    T('s01_f', 0.5, 3.85, 8.6, 0.45, '{{FORMULE}}', 18, '#7CC6E5', True),
    T('s01_b', 0.5, 4.75, 8.6, 0.4, 'ElodiaTech · Ingénierie médicale · Fort-de-France, Martinique', 12, '#93A4BB'),
], NAVY)
images.append((s, 's01_logo', LOGO, 0.62, 0.55, 2.06, 1.1))

# 2. Sommaire -----------------------------------------------------------------
s = 's02'
items = [('01', "Comprendre l'exercice coordonné", 'Seul ou en équipe : ce qui change'),
         ('02', 'MSP et centre de santé', 'Deux modèles, un même projet de santé'),
         ('03', 'De la création au lancement', 'Les grandes étapes et votre accompagnement'),
         ('04', 'Financer et développer', 'Pérennité, équipements, télésanté'),
         ('05', 'Communiquer et suivre en ligne', 'Règles, outils et votre espace client')]
els = entete(s, 'Sommaire', 'Ce livret vous donne les repères pour démarrer')
for n, (num, tit, sous) in enumerate(items):
    y = 1.62 + n * 0.68
    els += [R(f's02_n{n}', 0.5, y, 0.52, 0.52, BLUE if n % 2 == 0 else GREEN, 'ellipse', num, size=14, bold=True, color='#FFFFFF', align='CENTER'),
            T(f's02_a{n}', 1.2, y - 0.02, 4.2, 0.34, tit, 16, INK, True),
            T(f's02_b{n}', 1.2, y + 0.27, 4.2, 0.3, sous, 12, MUTED)]
els += [R('s02_enc', 5.9, 1.62, 3.6, 3.24, NAVY2),
        T('s02_e1', 6.15, 1.82, 3.1, 0.4, 'À garder sous la main', 16, GREEN, True),
        T('s02_e2', 6.15, 2.25, 3.15, 2.4,
          "Ce livret présente le cadre général des maisons et centres de santé. Il ne remplace pas le projet de santé que nous construirons ensemble, adapté à votre équipe et à votre territoire.",
          14, '#E2E8F0')]
slide(s, els + pied(s))

# 3. Chiffres clés ------------------------------------------------------------
s = 's03'
els = entete(s, "L'exercice coordonné en France", "L'exercice coordonné devient la référence des soins de proximité")
cartes = [('≈ 3 000', 'maisons de santé (MSP) en activité en France¹', BLUE),
          ('4 000', "MSP visées d'ici fin 2027 par le plan national¹", GREEN_D),
          ('≈ 2 900', 'centres de santé en 2024, deux fois plus qu\'en 2016²', BLUE),
          ('80 000 €', "versés en moyenne en 2024 par l'Assurance Maladie à chaque MSP conventionnée¹", GREEN_D)]
for n, (gros, txt, c) in enumerate(cartes):
    x = 0.5 + n * 2.27
    els += [R(f's03_c{n}', x, 1.75, 2.07, 2.75, CARD),
            T(f's03_g{n}', x + 0.1, 1.95, 1.9, 0.7, gros, 24, c, True),
            T(f's03_l{n}', x + 0.1, 2.7, 1.9, 1.6, txt, 13, SOFT)]
els += pied(s, "1. Réponse du ministère à la question écrite n° 2971, JO Assemblée nationale du 17 mars 2026 (≈ 80 % des MSP conventionnées en 2024).  2. DREES, Les dépenses de santé en 2024, fiche 10, décembre 2025.")
slide(s, els)

# 4. Seul vs coordonné --------------------------------------------------------
s = 's04'
els = entete(s, "Comprendre l'exercice coordonné", "En équipe, la prise en charge s'organise au lieu de reposer sur un seul praticien")
rows = [['', 'Exercice isolé', 'Exercice coordonné'],
        ['Continuité des soins', 'Dépend de la présence du praticien', "Organisée par l'équipe : horaires, soins non programmés"],
        ['Patients complexes', 'Adressages au cas par cas', 'Concertation pluriprofessionnelle et protocoles partagés'],
        ['Prévention', 'Actions individuelles', "Programmes collectifs, éducation thérapeutique"],
        ['Coordination', 'Non financée', "Rémunérée par l'Assurance Maladie (ACI ou accord national)"],
        ["Système d'information", 'Logiciel individuel', 'Dossier partagé et messagerie sécurisée']]
els.append({'id': 's04_tab', 'type': 'table', 'x': 0.5, 'y': 1.72, 'w': 9.0, 'size': 13, 'rows': rows,
            'header': True, 'col_widths': [2.2, 2.9, 3.9], 'font': FONT, 'color': INK})
slide(s, els + pied(s))

# 5. MSP ----------------------------------------------------------------------
s = 's05'
els = entete(s, 'La maison de santé pluriprofessionnelle', 'La MSP réunit des professionnels libéraux autour d\'un projet de santé commun')
els += [T('s05_b', 0.5, 1.75, 5.3, 3.2,
          "Personne morale constituée de médecins, d'auxiliaires médicaux et/ou de pharmaciens (art. L6323-3 CSP)\n"
          "Soins de premier recours, et de second recours le cas échéant, sans hébergement\n"
          "Projet de santé signé par chaque professionnel et transmis à l'ARS\n"
          "Société interprofessionnelle de soins ambulatoires (SISA) pour percevoir les rémunérations collectives\n"
          "Contrat tripartite de cinq ans avec la caisse et l'ARS : l'accord conventionnel interprofessionnel (ACI)",
          13, SOFT, bullets=True, space_below=5),
        R('s05_c', 6.15, 1.75, 3.35, 3.05, BLUE_T),
        T('s05_c1', 6.35, 1.92, 3.0, 0.35, 'Pour qui ?', 16, BLUE, True),
        T('s05_c2', 6.35, 2.32, 3.0, 2.35,
          "Des professionnels libéraux qui veulent garder leur exercice et leurs honoraires, tout en partageant une organisation, des locaux ou non, et des financements collectifs.",
          14, INK)]
slide(s, els + pied(s, 'Sources : Code de la santé publique, art. L6323-3 et L4041-1 ; arrêté du 24 juillet 2017 portant approbation de l\'ACI.'))

# 6. Centre de santé -----------------------------------------------------------
s = 's06'
els = entete(s, 'Le centre de santé', 'Le centre de santé salarie ses professionnels au service de l\'accès aux soins')
els += [T('s06_b', 0.5, 1.75, 5.3, 3.2,
          "Structure sanitaire de proximité dispensant principalement des soins de premier recours (art. L6323-1 CSP)\n"
          "Gestion non lucrative : association, mutuelle, collectivité, établissement de santé\n"
          "Professionnels salariés, tarifs du secteur 1 et tiers payant\n"
          "Projet de santé intégrant l'accessibilité sociale, la coordination et la santé publique\n"
          "Relations avec l'Assurance Maladie régies par l'accord national des centres de santé",
          14, SOFT, bullets=True, space_below=5),
        R('s06_c', 6.15, 1.75, 3.35, 3.05, GREEN_T),
        T('s06_c1', 6.35, 1.92, 3.0, 0.35, 'Pour qui ?', 16, GREEN_D, True),
        T('s06_c2', 6.35, 2.32, 3.0, 2.35,
          "Des collectivités, associations ou mutuelles qui portent une offre de soins, et des professionnels qui préfèrent le salariat à l'installation libérale.",
          14, INK)]
slide(s, els + pied(s, 'Sources : Code de la santé publique, art. L6323-1 et suivants ; accord national des centres de santé.'))

# 7. Comparatif ---------------------------------------------------------------
s = 's07'
els = entete(s, 'MSP ou centre de santé', 'Les deux modèles diffèrent surtout par le statut des professionnels')
rows = [['', 'Maison de santé (MSP)', 'Centre de santé'],
        ['Professionnels', 'Libéraux', 'Salariés'],
        ['Structure', 'SISA (ou association pour démarrer)', 'Organisme non lucratif ou public'],
        ['Rémunération', "À l'acte et forfaits, par professionnel", 'Salaire versé par le gestionnaire'],
        ['Financement collectif', 'ACI : contrat tripartite de 5 ans', 'Accord national des centres de santé'],
        ['Point commun', 'Projet de santé validé par l\'ARS', 'Projet de santé validé par l\'ARS']]
els.append({'id': 's07_tab', 'type': 'table', 'x': 0.5, 'y': 1.72, 'w': 9.0, 'size': 13, 'rows': rows,
            'header': True, 'col_widths': [2.2, 3.4, 3.4], 'font': FONT, 'color': INK})
slide(s, els + pied(s))

# 8. Intérêt praticien ----------------------------------------------------------
s = 's08'
els = entete(s, 'Pour chaque praticien', 'Exercer en équipe libère du temps médical et sécurise l\'activité')
cartes = [('1', 'Moins d\'isolement', 'Concertation, avis entre collègues, continuité partagée'),
          ('2', 'Temps médical', 'Coordination et tâches administratives mutualisées'),
          ('3', 'Revenus', 'Revenus des généralistes en MSP en hausse plus rapide¹'),
          ('4', 'Qualité des pratiques', 'Meilleur suivi du diabète et de la prévention²'),
          ('5', 'Attractivité', 'Accueil d\'étudiants, recrutement et installation facilités'),
          ('6', 'Formation', 'Protocoles, analyse de pratiques, montée en compétences')]
for n, (num, tit, txt) in enumerate(cartes):
    col, lig = n % 3, n // 3
    x, y = 0.5 + col * 3.05, 1.72 + lig * 1.62
    els += [R(f's08_c{n}', x, y, 2.85, 1.5, CARD),
            R(f's08_n{n}', x + 0.18, y + 0.2, 0.46, 0.46, BLUE if n % 2 == 0 else GREEN, 'ellipse', num, size=14, bold=True, color='#FFFFFF', align='CENTER'),
            T(f's08_t{n}', x + 0.75, y + 0.18, 2.0, 0.5, tit, 15, INK, True),
            T(f's08_l{n}', x + 0.18, y + 0.72, 2.55, 0.65, txt, 12, SOFT)]
els += pied(s, "1. DREES, Études et Résultats n° 1193, mai 2021 (période 2008-2014).  2. IRDES, Questions d'économie de la santé n° 211, 2015.")
slide(s, els)

# 9. Patients et territoire ------------------------------------------------------
s = 's09'
els = entete(s, 'Pour les patients et le territoire', 'Les patients gagnent un accès plus simple et un suivi mieux coordonné')
els += [R('s09_g', 0.5, 1.75, 4.35, 3.1, CARD),
        T('s09_g1', 0.7, 1.9, 4.0, 0.35, 'Pour les patients', 16, BLUE, True),
        T('s09_g2', 0.7, 2.3, 4.0, 2.5,
          "Un médecin traitant et une équipe identifiée\nPlusieurs professions au même endroit\nUn suivi organisé des maladies chroniques\nDes actions de prévention et de dépistage\nDes tarifs maîtrisés et des locaux accessibles",
          13, SOFT, bullets=True, space_below=4),
        R('s09_d', 5.15, 1.75, 4.35, 3.1, CARD),
        T('s09_d1', 5.35, 1.9, 4.0, 0.35, 'Pour le territoire', 16, GREEN_D, True),
        T('s09_d2', 5.35, 2.3, 4.0, 2.5,
          "Une offre de soins qui attire et retient les professionnels\nDes réponses aux besoins identifiés par l'ARS\nUne participation aux soins non programmés\nDes partenariats avec la commune, le CCAS et l'hôpital",
          13, SOFT, bullets=True, space_below=4)]
slide(s, els + pied(s, "Source : France Assos Santé, fiche B.7.2 « Les exercices coordonnés en soins primaires », 2024."))

# 10. Parcours ---------------------------------------------------------------------
s = 's10'
els = entete(s, 'De la création au lancement', "Sept grandes étapes mènent de l'idée à l'ouverture de la structure")
etapes = [('Équipe', 'Réunir les professionnels'),
          ('Territoire', 'Mesurer les besoins de santé'),
          ('Projet de santé', 'Écrire l\'organisation et les actions'),
          ('Statuts', 'Créer la SISA ou le gestionnaire'),
          ('Dossier ARS', 'Déposer et faire valider le projet'),
          ('Financements', 'Contrats et aides mobilisés'),
          ('Ouverture', 'Lancer et coordonner')]
for n, (tit, txt) in enumerate(etapes):
    x = 0.5 + n * 1.3
    c = BLUE if n < 5 else GREEN
    els += [R(f's10_n{n}', x + 0.32, 1.95, 0.56, 0.56, c, 'ellipse', str(n + 1), size=16, bold=True, color='#FFFFFF', align='CENTER'),
            T(f's10_t{n}', x - 0.02, 2.65, 1.26, 0.6, tit, 12, INK, True, align='CENTER', marge=0),
            T(f's10_l{n}', x - 0.02, 3.2, 1.26, 1.1, txt, 11, SOFT, align='CENTER', marge=0)]
    if n < 6:
        els.append(R(f's10_f{n}', x + 0.95, 2.205, 0.6, 0.05, LINE, 'rect'))
els += [R('s10_bas', 0.5, 4.45, 9.0, 0.55, BLUE_T, 'round_rect',
          'Chaque étape se suit dans votre espace en ligne : vous voyez ce qui est fait, ce qui reste à faire et ce que nous attendons de vous.',
          size=12, color=INK)]
slide(s, els + pied(s))

# 11. Projet de santé -----------------------------------------------------------
s = 's11'
els = entete(s, 'Le projet de santé', 'Le projet de santé est la pièce centrale que valide l\'ARS')
blocs = [('Diagnostic', 'Territoire, population, offre de soins, besoins'),
         ('Organisation', 'Équipe, gouvernance, exercice coordonné'),
         ('Accès aux soins', 'Horaires, continuité, soins non programmés'),
         ('Santé publique', 'Prévention, dépistage, éducation thérapeutique'),
         ('Travail en équipe', 'Protocoles, concertation, qualité'),
         ("Partage d'information", 'Dossier partagé, messagerie sécurisée')]
for n, (tit, txt) in enumerate(blocs):
    col, lig = n % 2, n // 2
    x, y = 0.5 + col * 2.75, 1.72 + lig * 1.05
    els += [R(f's11_c{n}', x, y, 2.6, 0.9, CARD),
            T(f's11_t{n}', x + 0.15, y + 0.08, 2.35, 0.35, tit, 14, BLUE if col == 0 else GREEN_D, True),
            T(f's11_l{n}', x + 0.15, y + 0.42, 2.35, 0.45, txt, 12, SOFT)]
els += [R('s11_d', 6.1, 1.72, 3.4, 3.0, NAVY2),
        T('s11_d1', 6.3, 1.9, 3.0, 0.4, 'Un document engageant', 16, GREEN, True),
        T('s11_d2', 6.3, 2.35, 3.05, 2.3,
          "Signé par chaque professionnel, compatible avec le projet régional de santé, il fonde la contractualisation avec l'Assurance Maladie et la plupart des aides publiques.",
          14, '#E2E8F0')]
slide(s, els + pied(s))

# 12. Financements ----------------------------------------------------------------
s = 's12'
els = entete(s, 'Financer et développer', 'Les financements assurent la pérennité de la structure et son développement')
els += [R('s12_g', 0.5, 1.72, 4.35, 1.75, CARD),
        T('s12_g1', 0.7, 1.85, 4.0, 0.35, 'Fonctionnement, chaque année', 15, BLUE, True),
        T('s12_g2', 0.7, 2.22, 4.0, 1.2,
          "ACI pour les MSP, accord national pour les centres de santé : rémunération de la coordination, de l'accès aux soins et du système d'information",
          13, SOFT),
        R('s12_d', 5.15, 1.72, 4.35, 1.75, CARD),
        T('s12_d1', 5.35, 1.85, 4.0, 0.35, 'Lancement et investissement', 15, GREEN_D, True),
        T('s12_d2', 5.35, 2.22, 4.0, 1.2,
          "Aides de l'ARS (fonds d'intervention régional), collectivités, fonds européens en outre-mer, label France Santé selon les critères",
          13, SOFT),
        T('s12_u', 0.5, 3.62, 9.0, 0.35, 'Ce que ces financements permettent de payer', 14, INK, True)]
usages = ['Coordinateur', 'Matériel médical', 'Télémédecine connectée', 'Actions de prévention', "Système d'information"]
for n, u in enumerate(usages):
    x = 0.5 + n * 1.83
    els.append(R(f's12_p{n}', x, 4.02, 1.7, 0.6, BLUE_T if n % 2 == 0 else GREEN_T, 'round_rect', u, size=12, bold=True, color=INK, align='CENTER'))
els += pied(s, "Montants et conditions d'éligibilité propres à chaque financeur, à vérifier au moment du dépôt. Label France Santé : ARS, 2025.")
slide(s, els)

# 13. Télésanté ---------------------------------------------------------------------
s = 's13'
els = entete(s, 'Télésanté', 'La télésanté étend l\'offre de la structure au-delà de ses murs')
cartes = [('Téléconsultation', "Remboursée par l'Assurance Maladie depuis le 15 septembre 2018¹"),
          ('Téléexpertise', 'Avis à distance d\'un spécialiste sur le dossier d\'un patient'),
          ('Télésoin', 'Accompagnement à distance par les pharmaciens et auxiliaires médicaux'),
          ('Équipements connectés', 'Cabine ou chariot, tensiomètre, ECG, otoscope, dermatoscope')]
for n, (tit, txt) in enumerate(cartes):
    x = 0.5 + n * 2.27
    els += [R(f's13_c{n}', x, 1.75, 2.07, 1.9, CARD),
            T(f's13_t{n}', x + 0.1, 1.9, 1.9, 0.6, tit, 13, BLUE if n % 2 == 0 else GREEN_D, True),
            T(f's13_l{n}', x + 0.1, 2.5, 1.9, 1.1, txt, 12, SOFT)]
els += [R('s13_bas', 0.5, 3.9, 9.0, 0.95, NAVY2, 'round_rect',
          "Intérêt : répondre plus vite aux patients éloignés ou peu mobiles, obtenir des avis spécialisés rares sur le territoire, et valoriser ces équipements dans les demandes de financement.",
          size=13, color='#E2E8F0')]
els += pied(s, "1. Avenant 6 à la convention médicale ; conditions de prise en charge sur ameli.fr.")
slide(s, els)

# 14. Communication réglementée -------------------------------------------------------
s = 's14'
els = entete(s, 'Communiquer', 'Informer le public est permis, dans un cadre déontologique précis')
els += [R('s14_g', 0.5, 1.72, 4.35, 3.1, GREEN_T),
        T('s14_g1', 0.7, 1.85, 4.0, 0.35, 'Ce qui est permis', 16, GREEN_D, True),
        T('s14_g2', 0.7, 2.25, 4.0, 2.5,
          "Présenter compétences, pratiques, parcours et conditions d'exercice\nDiffuser une information de santé publique scientifiquement étayée\nAfficher honoraires, moyens de paiement et horaires\nUtiliser tout support, site internet compris",
          13, INK, bullets=True, space_below=5),
        R('s14_d', 5.15, 1.72, 4.35, 3.1, '#FCE9EC'),
        T('s14_d1', 5.35, 1.85, 4.0, 0.35, 'Ce qui reste interdit', 16, '#B23A52', True),
        T('s14_d2', 5.35, 2.25, 4.0, 2.5,
          "Les témoignages de patients\nLa comparaison avec d'autres professionnels ou structures\nL'incitation à des soins ou examens inutiles\nLes procédés commerciaux et l'achat de visibilité dans les annuaires",
          13, INK, bullets=True, space_below=5)]
els += pied(s, "Source : décret n° 2020-1662 du 22 décembre 2020 (médecins, art. R4127-19-1 CSP). Chaque Ordre publie ses propres recommandations.")
slide(s, els)

# 15. Supports ---------------------------------------------------------------------------
s = 's15'
els = entete(s, 'Communiquer', 'Site, réseaux sociaux et écrans d\'accueil informent sans faire de publicité')
cartes = [('Site internet', "Équipe, spécialités, horaires, honoraires, accès, prise de rendez-vous, mentions légales et RGPD."),
          ('Réseaux sociaux', "Prévention, campagnes nationales, vie de la structure. Pas de témoignages, ni de données de patients."),
          ("Écrans d'accueil", "Horaires, parcours, campagnes de prévention et de dépistage. Contenus validés par l'équipe.")]
for n, (tit, txt) in enumerate(cartes):
    x = 0.5 + n * 3.05
    els += [R(f's15_c{n}', x, 1.75, 2.85, 2.55, CARD),
            R(f's15_n{n}', x + 0.2, 1.95, 0.5, 0.5, BLUE if n != 1 else GREEN, 'ellipse', str(n + 1), size=14, bold=True, color='#FFFFFF', align='CENTER'),
            T(f's15_t{n}', x + 0.85, 1.98, 1.9, 0.45, tit, 15, INK, True),
            T(f's15_l{n}', x + 0.2, 2.6, 2.5, 1.6, txt, 13, SOFT)]
els += [R('s15_bas', 0.5, 4.45, 9.0, 0.55, BLUE_T, 'round_rect',
          'Une ligne éditoriale commune, validée en équipe, garde la communication cohérente et conforme.',
          size=12, color=INK)]
slide(s, els + pied(s))

# 16. Suivi en ligne -------------------------------------------------------------------
s = 's16'
els = entete(s, 'Votre suivi en ligne', 'Votre projet se suit en ligne, à chaque étape, depuis votre espace')
fonctions = [('Feuille de route', 'Étapes, échéances et avancement en temps réel'),
             ('Documents', 'Dépôt sécurisé et pièces à fournir'),
             ('Validation', 'Relecture et validation des livrables'),
             ('Signatures', 'Signature électronique des documents'),
             ('Échanges', 'Messages, rendez-vous, comptes rendus'),
             ('Alertes', 'Ce qui attend votre action, au bon moment')]
for n, (tit, txt) in enumerate(fonctions):
    col, lig = n % 2, n // 2
    x, y = 0.5 + col * 2.75, 1.72 + lig * 1.05
    els += [R(f's16_c{n}', x, y, 2.6, 0.9, CARD),
            T(f's16_t{n}', x + 0.15, y + 0.08, 2.35, 0.35, tit, 14, BLUE if col == 0 else GREEN_D, True),
            T(f's16_l{n}', x + 0.15, y + 0.42, 2.35, 0.45, txt, 12, SOFT)]
els += [R('s16_d', 6.1, 1.72, 3.4, 3.0, NAVY2),
        T('s16_d1', 6.3, 1.9, 3.0, 0.4, 'Comment y accéder', 16, GREEN, True),
        T('s16_d2', 6.3, 2.35, 3.05, 2.3,
          "Un lien personnel vous est transmis par courriel. Il ouvre l'espace réservé à votre équipe, consultable sur ordinateur, tablette et téléphone. Vos documents sont hébergés dans un Drive dédié. L'accès ferme à la fin de la mission.",
          13, '#E2E8F0')]
slide(s, els + pied(s))

# 17. Prochaines étapes ------------------------------------------------------------------
s = 's17'
els = entete(s, 'Pour démarrer', 'Prochaines étapes')
etapes = [('Ouvrez votre espace', 'Avec le lien personnel reçu par courriel'),
          ('Complétez vos informations', 'Rubrique « Informations du projet », un seul formulaire'),
          ('Visio de lancement', "Premier point d'étape avec votre expert"),
          ('Déposez vos documents', 'Dans la rubrique Documents de votre espace')]
for n, (tit, txt) in enumerate(etapes):
    x = 0.5 + n * 2.27
    els += [R(f's17_c{n}', x, 1.72, 2.07, 2.6, CARD),
            T(f's17_g{n}', x + 0.15, 1.85, 1.0, 0.7, f'0{n + 1}', 30, BLUE if n % 2 == 0 else GREEN_D, True),
            T(f's17_t{n}', x + 0.15, 2.6, 1.8, 0.7, tit, 15, INK, True),
            T(f's17_l{n}', x + 0.15, 3.3, 1.8, 0.9, txt, 12, SOFT)]
els += [R('s17_bas', 0.5, 4.45, 9.0, 0.55, GREEN_T, 'round_rect',
          'Désignez un référent dans votre équipe : il sera notre interlocuteur principal tout au long du projet.',
          size=12, color=INK)]
slide(s, els + pied(s))

# 18. Clôture --------------------------------------------------------------------------------
s = 's18'
slide(s, [
    R('s18_carte', 3.85, 0.8, 2.3, 1.25, '#FFFFFF'),
    T('s18_t', 0.5, 2.35, 9.0, 0.7, 'Bienvenue dans l\'aventure', 32, '#FFFFFF', True, align='CENTER'),
    T('s18_s', 1.0, 3.1, 8.0, 0.75, 'Nous construisons avec vous une structure utile à vos patients et durable pour votre équipe.', 16, '#CBD5E1', align='CENTER'),
    T('s18_c', 1.0, 4.15, 8.0, 0.4, 'frederic.arnobe@elodiatech.fr', 16, GREEN, True, align='CENTER'),
    T('s18_n', 1.0, 4.85, 8.0, 0.35, "Document d'information générale, remis aux clients d'ElodiaTech.", 10, '#93A4BB', align='CENTER'),
], NAVY)
images.append((s, 's18_logo', LOGO, 3.97, 0.85, 2.06, 1.1))


if __name__ == '__main__':
    lot = sys.argv[1]        # 'a' (diapositives 1-9) ou 'b' (10-18)
    rev = sys.argv[2]
    choix = slides[:9] if lot == 'a' else slides[9:]
    ids = {x['id'] for x in choix}
    for n, x in enumerate(slides):
        x['index'] = n
    spec = {'slides': choix}
    p = os.path.join(ICI, f'spec_{lot}.json')
    json.dump(spec, open(p, 'w'), ensure_ascii=False)
    r = subprocess.run(['python3', f'{SK}/scripts/slides_helper.py', 'build', p, '--revision', rev], capture_output=True, text=True)
    if r.returncode:
        sys.exit(r.stderr)
    out = json.loads(r.stdout)
    sys.stderr.write(r.stderr)
    req = out['requests']

    def rgb(h):
        h = h.lstrip('#'); return {'red': int(h[:2], 16) / 255, 'green': int(h[2:4], 16) / 255, 'blue': int(h[4:], 16) / 255}
    E = 914400
    for sid in ids:
        req.append({'updatePageProperties': {'objectId': sid, 'pageProperties': {'pageBackgroundFill': {'solidFill': {'color': {'rgbColor': rgb(fonds[sid])}}}}, 'fields': 'pageBackgroundFill.solidFill.color'}})
    # Police des tableaux, alignement vertical des formes, liens.
    for x in choix:
        for e in x['elements']:
            if e['type'] == 'table':
                for r_, row in enumerate(e['rows']):
                    for c_, cell in enumerate(row):
                        if cell:
                            req.append({'updateTextStyle': {'objectId': e['id'], 'cellLocation': {'rowIndex': r_, 'columnIndex': c_}, 'textRange': {'type': 'ALL'},
                                        'style': {'fontFamily': FONT, 'bold': r_ == 0 or c_ == 0, 'foregroundColor': {'opaqueColor': {'rgbColor': rgb(BLUE if r_ == 0 and c_ == 1 else GREEN_D if r_ == 0 else INK)}}},
                                        'fields': 'fontFamily,bold,foregroundColor'}})
                req.append({'updateTableCellProperties': {'objectId': e['id'], 'tableCellProperties': {'tableCellBackgroundFill': {'solidFill': {'color': {'rgbColor': rgb(CARD)}}}, 'contentAlignment': 'MIDDLE'}, 'fields': 'tableCellBackgroundFill.solidFill.color,contentAlignment'}})
            if e['id'] in milieu:
                req.append({'updateShapeProperties': {'objectId': e['id'], 'shapeProperties': {'contentAlignment': 'MIDDLE'}, 'fields': 'contentAlignment'}})
    for oid, url in liens:
        if any(i.startswith(oid.split('_')[0]) for i in ids):
            req.append({'updateTextStyle': {'objectId': oid, 'textRange': {'type': 'ALL'}, 'style': {'link': {'url': url}}, 'fields': 'link'}})
    for (sid, oid, url, x, y, w, h) in images:
        sid = sid + '_pg'
        if sid in ids:
            req.append({'createImage': {'objectId': oid, 'url': url, 'elementProperties': {'pageObjectId': sid,
                        'size': {'width': {'magnitude': int(w * E), 'unit': 'EMU'}, 'height': {'magnitude': int(h * E), 'unit': 'EMU'}},
                        'transform': {'scaleX': 1, 'scaleY': 1, 'translateX': int(x * E), 'translateY': int(y * E), 'unit': 'EMU'}}}})
    if lot == 'a':
        req.append({'deleteObject': {'objectId': 'p'}})
    out['requests'] = req
    json.dump(out, open(os.path.join(ICI, f'req_{lot}.json'), 'w'), ensure_ascii=False)
    print(len(req), 'requêtes')
