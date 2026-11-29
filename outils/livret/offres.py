"""Adaptations du livret à chaque formule : couverture, étapes couvertes, diapositive « Votre formule »."""
import gen
from gen import T, R, BLUE, GREEN, GREEN_D, INK, SOFT, MUTED, CARD, LINE, BLUE_T, GREEN_T, NAVY2

LOTS = [
    ('L0', 'Cadrage & démarrage', "Questionnaire, cadrage, ouverture de votre espace", '#1E95CB'),
    ('LA', 'Projet de santé', "Diagnostic, besoins, projet de santé prêt pour l'ARS", '#7FA21C'),
    ('LB', 'Juridique & dossier ARS', "Statuts, immatriculation, dossier ARS", '#7C6BD4'),
    ('LC', 'Financements', "ACI ou accord national, aides ARS, France Santé", '#C98417'),
    ('LD', 'Conventions & partenariats', "CCAS, partenaires médicaux, prévention", '#D24F6E'),
    ('LE', 'Prestataires & outils', "Expert-comptable, logiciels Ségur, démonstrations", '#1E8F84'),
    ('LF', 'Identité visuelle & digital', "Logo, charte, supports, site internet", '#B254BD'),
    ('LG', 'Déploiement & coordination', "Installation, formation, pilotage", '#D0651C'),
]

FORMULES = {
    'F1': {'nom': 'Projet de santé', 'lots': ['L0', 'LA'], 'mois': 4, 'etapes': [0, 1, 2],
           'titre': "Votre formule F1 : un projet de santé solide, prêt pour l'ARS",
           'note': "La structuration juridique, le dépôt du dossier et les financements ne sont pas compris dans cette formule : ils restent à votre charge."},
    'F2': {'nom': 'Création complète', 'lots': ['L0', 'LA', 'LB', 'LC', 'LD', 'LE'], 'mois': 8, 'etapes': [0, 1, 2, 3, 4, 5],
           'titre': 'Votre formule F2 : nous structurons avec vous toute la création',
           'note': "L'identité visuelle, le site internet et l'accompagnement au déploiement ne sont pas compris dans cette formule."},
    'F3': {'nom': 'Création & déploiement Premium', 'lots': [l[0] for l in LOTS], 'mois': 12, 'etapes': list(range(7)),
           'titre': "Votre formule F3 : un accompagnement complet, de l'idée à l'ouverture",
           'note': "Votre formule couvre l'ensemble du parcours, jusqu'à l'ouverture et la mise en route de la coordination."},
}

GRIS = '#C3D1DE'


def adapter(pages, imgs, fonds, code):
    f = FORMULES[code]
    par_id = {p['id']: p for p in pages}

    # Couverture
    for e in par_id['s01_pg']['elements']:
        if e.get('text') == '{{FORMULE}}':
            e['text'] = f"Formule {code} · {f['nom']}"

    # Étapes couvertes par la formule
    for e in par_id['s10_pg']['elements']:
        i = e['id']
        if i.startswith('s10_n') and i[5:].isdigit():
            n = int(i[5:])
            if n not in f['etapes']:
                e['fill'] = GRIS
        if i.startswith('s10_t') and i[5:].isdigit() and int(i[5:]) not in f['etapes']:
            e['color'] = MUTED
        if i == 's10_bas':
            e['text'] = ("Les étapes en couleur font partie de votre formule. Chacune se suit dans votre espace en ligne : "
                         "ce qui est fait, ce qui reste à faire, ce que nous attendons de vous.")

    # Diapositive « Votre formule », placée avant « Votre suivi en ligne »
    s = 'svf'
    els = gen.entete(s, f'Votre accompagnement · {f["nom"]}', f['titre'])
    for e in els:
        e.pop('footer_ok', None)
    inclus = [l for l in LOTS if l[0] in f['lots']]
    n = len(inclus)
    n_col = 4 if n > 6 else 3 if n > 4 else n
    n_lig = (n - 1) // n_col + 1
    larg = (9.0 - (n_col - 1) * 0.2) / n_col
    haut = (4.25 - 1.72 - (n_lig - 1) * 0.15) / n_lig
    for k, (lid, nom, desc, coul) in enumerate(inclus):
        col, lig = k % n_col, k // n_col
        x, y = 0.5 + col * (larg + 0.2), 1.72 + lig * (haut + 0.15)
        grand = n <= 2
        els += [R(f'svf_c{k}', x, y, larg, haut, CARD),
                R(f'svf_p{k}', x + 0.15, y + 0.2, 0.18, 0.18, coul, 'ellipse'),
                T(f'svf_t{k}', x + 0.4, y + 0.1, larg - 0.5, 0.35, nom, 16 if grand else 13, INK, True),
                T(f'svf_l{k}', x + 0.15, y + (0.7 if grand else 0.62 if n > 6 else 0.55), larg - 0.3, 0.6, desc, 14 if grand else 11, SOFT)]
    y_bas = 4.42
    els += [R('svf_duree', 0.5, y_bas, 2.6, 0.55, NAVY2, 'round_rect', f"Durée indicative : {f['mois']} mois",
              size=13, bold=True, color='#FFFFFF', align='CENTER'),
            R('svf_note', 3.3, y_bas, 6.2, 0.55, BLUE_T if code != 'F3' else GREEN_T, 'round_rect', f['note'], size=11, color=INK)]
    els.append(T('svf_src', 0.5, 5.05, 8.1, 0.3,
                 "Durée indicative : elle dépend de la disponibilité de l'équipe et des délais d'instruction des administrations.", 9, MUTED))
    imgs.append((s, 'svf_logo', gen.LOGO, 8.85, 5.07, 0.72, 0.39))
    page = {'id': 'svf_pg', 'layout': 'BLANK', 'elements': els}
    fonds['svf_pg'] = gen.BG
    idx = [p['id'] for p in pages].index('s16_pg')
    pages.insert(idx, page)
