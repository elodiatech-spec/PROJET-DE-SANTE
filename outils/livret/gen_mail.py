import json
LIVRETS = {'F1': '1Zc9zUtXYl-6BbK4ipDbT4G445TCfHl7YH6q67GTwE2s', 'F2': '17vm0NLyIvt9WG0D9gzWWPOuoaHgiks0dXhXmlzuGg3g', 'F3': '1gz0X-jHMFGicCDy2PCvl90MNXlzH-Jkso6umo6jMQ6M'}
F = {
 'F1': ('Projet de santé', 4, "Votre formule comprend le cadrage du projet et la construction complète de votre projet de santé, jusqu'au document finalisé, prêt à être transmis à l'ARS. La structuration juridique, le dépôt du dossier et les demandes de financement restent à votre charge."),
 'F2': ('Création complète', 8, "Votre formule comprend le projet de santé, la structuration juridique et le dossier ARS, les financements (ACI ou accord national, aides de l'ARS, label France Santé selon les critères), les conventions avec vos partenaires et le choix de vos prestataires et outils."),
 'F3': ('Création & déploiement Premium', 12, "Votre formule couvre l'ensemble du parcours : projet de santé, structuration juridique et dossier ARS, financements, conventions et partenariats, prestataires et outils, identité visuelle et site internet, puis l'accompagnement au déploiement et la coordination jusqu'à l'ouverture."),
}
J = 'background-color:#FFF2B3;'
def champ(t): return f'<span style="{J}">[{t}]</span>'
P = 'font-family:Arial,sans-serif;font-size:11pt;color:#0C2032;line-height:1.5;'
for code, (nom, mois, perim) in F.items():
    url = f'https://docs.google.com/presentation/d/{LIVRETS[code]}/view'
    h = f'''<html><head><meta charset="utf-8"></head><body>
<p style="font-family:Arial;font-size:16pt;font-weight:bold;color:#1E95CB;">Courriel de bienvenue — Formule {code} · {nom}</p>
<p style="font-family:Arial;font-size:9.5pt;color:#647D94;">Mode d'emploi : copiez le texte à partir de l'objet et collez-le dans votre messagerie. Remplacez les champs surlignés en jaune. Le livret est partagé en lecture seule : vérifiez avant l'envoi que son lien s'ouvre bien depuis un navigateur non connecté.</p>
<hr>
<p style="{P}"><b>Objet :</b> Bienvenue chez ElodiaTech : votre accompagnement « {nom} » démarre</p>
<p style="{P}">Bonjour {champ("Docteur / Madame / Monsieur NOM")},</p>
<p style="{P}">Merci pour votre confiance. Nous avons bien reçu votre accord sur la proposition d'accompagnement <b>Formule {code} · {nom}</b> pour le projet {champ("nom de la MSP ou du centre de santé")}. Votre accompagnement démarre aujourd'hui.</p>
<p style="{P}">{perim} La durée indicative de l'accompagnement est de {mois} mois ; elle dépend de la disponibilité de l'équipe et des délais d'instruction des administrations.</p>
<p style="{P}"><b>Votre livret d'accueil</b><br>Pour bien démarrer, nous avons préparé un livret qui présente les maisons et centres de santé, l'intérêt de l'exercice coordonné pour les praticiens, les patients et le territoire, les grandes étapes de la création jusqu'au lancement, les financements, la télésanté et les règles de communication :<br><a href="{url}">Consulter votre livret d'accueil</a></p>
<p style="{P}"><b>Un suivi entièrement en ligne</b><br>Le suivi de votre projet se fait en ligne, dans un espace réservé à votre équipe, accessible sur ordinateur, tablette et téléphone :<br>{champ("lien personnel d'accès à votre espace")}<br>Vous y retrouvez la feuille de route et l'avancement, les documents et les pièces à fournir, les livrables à relire et à valider, les signatures électroniques, nos échanges et les comptes rendus. Ce lien est personnel : merci de ne le partager qu'avec les membres de votre équipe. Pour transmettre vos documents, privilégiez le dépôt dans votre espace plutôt que l'envoi par courriel.</p>
<p style="{P}"><b>Vos prochaines étapes</b></p>
<ol style="{P}">
<li>Ouvrez votre espace avec le lien ci-dessus.</li>
<li>Répondez au questionnaire de faisabilité (équipe, territoire, maturité du projet).</li>
<li>Rendez-vous de cadrage en visio : {champ("date et heure proposées")}.</li>
<li>Désignez un référent dans votre équipe : il sera notre interlocuteur principal.</li>
</ol>
<p style="{P}"><b>Règlement</b><br>Conformément au devis accepté, la facture d'acompte de 60 % vous sera adressée à la commande ; le solde de 40 % sera facturé à la validation du projet de santé par l'ARS.</p>
<p style="{P}">Je reste à votre disposition pour toute question et me réjouis de construire ce projet avec vous.</p>
<p style="{P}">Bien cordialement,</p>
<p style="{P}"><b>Frédéric ARNOBE</b><br>ElodiaTech · Ingénierie médicale<br>Fort-de-France, Martinique<br>frederic.arnobe@elodiatech.fr<br>{champ("téléphone")}</p>
</body></html>'''
    open(f'mail_{code}.html', 'w').write(h)
print('ok')
