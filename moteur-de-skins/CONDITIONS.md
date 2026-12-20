# Conditions de KPlayer : « quand… alors… » (v1 du 12/12/2026)

[English version](BUTTON-STATES.md)

Relevé de ce qui a été construit et validé avec l'utilisateur, complété par le code. Chaque ligne = un déclencheur, une
condition, l'effet, et ce qui se passe **si on refait le même geste** (règle d'or : chaque bouton a ses états complets).
Les mentions « à confirmer » ont été vérifiées dans le code le 12/12/2026 ; il en reste quelques-unes, marquées comme telles.
Les codes renvoient à `CARTOGRAPHIE.md`.

## A. Lecture et file
| Déclencheur | Condition | Effet | Si on refait / inverse |
|---|---|---|---|
| L1 lecture | file vide | propose d'importer (menu au-dessus du bouton) | — |
| L1 lecture | musique ou film en pause | lecture | pause |
| L1 lecture | en lecture | pause | lecture |
| Espace (vidéo en plein écran) | toujours | lecture / pause | idem |
| L3 suivant | aléatoire éteint | morceau suivant de la file | — |
| L3 / L2 | aléatoire allumé | morceau tiré au hasard ; précédent suit l'historique | — |
| L3 suivant | dernier morceau et répéter éteint | arrêt ; répéter « toute la playlist » : retour au début | — |
| A1 aléatoire | toujours | allume, vide l'historique | éteint |
| A2 répéter | clic | rien -> toute la playlist -> ce morceau (badge « 1 ») -> rien | cycle de 3 |
| Fin d'un morceau | répéter « ce morceau » | relance le même | — |
| Double-clic sur un fichier (Explorateur) ou fichier glissé sur la cassette | toujours | **remplace la file** et démarre aussitôt | — |
| Fichier lâché dans la liste du tiroir playlist ouvert | tiroir ouvert | **ajoute** à l'endroit visé, sans interrompre | — |
| Film lancé pendant une musique | toujours | la musique se met en pause (une seule piste audio à la fois) | — |
| Titre Spotify lancé pendant un film ou un fichier local | toujours | le local se met en pause, le son passe par le lecteur Spotify | — |
| Double-clic sur un titre Spotify | album ou playlist | la file devient ce projet à partir du titre | — |
| Double-clic sur un titre Spotify | résultat de recherche, récent, page artiste | joue ce titre seul | — |
| S14 « + » | toujours | ajoute le titre ou le projet à la playlist (seul moyen de mélanger local et Spotify) | — |

## B. Volume
| Déclencheur | Condition | Effet | Si on refait |
|---|---|---|---|
| L7 muet | son actif | coupe, le curseur tombe à 0 | remet le niveau d'avant |
| L6 glisser | volume à 0 | le muet est conservé tel quel | — |
| L6 glisser | volume > 0 | enlève le muet | — |
| Molette sur la cassette | pointeur sur la cassette | volume ±5 % | — |
| Molette sur la bibliothèque Spotify | pointeur sur la liste | fait défiler la liste (**ne touche pas** au volume) | — |
| Flèches haut / bas (vidéo) | plein écran | volume ±5 % | — |
| Volume | changement de sortie (casque, Bluetooth, carte son) | le son suit la sortie du système | — |

## C. Tiroirs et panneaux
| Déclencheur | Condition | Effet | Si on refait |
|---|---|---|---|
| T1 / T3 | tiroir pochette fermé | glisse hors de la cassette, bouton TAG allumé | se referme, TAG éteint |
| T2 / T4 | tiroir playlist fermé | glisse, PL allumé | se referme, PL éteint |
| T5 / T6 languette | tiroir ouvert | referme | — |
| T7 écran | fermé | l'écran du haut sort (afficheur ou vidéo) | rentre |
| T8 encoche, bouton Spotify (S1) | déconnecté | ouvre le tiroir du bas (connexion) | referme |
| S1 bouton Spotify | connecté | ouvre la bibliothèque dans le haut ; **le bouton est vert** | referme (ne rouvre pas l'afficheur tout seul) |
| S1 bouton Spotify | un film est en cours | **bascule du haut vers la bibliothèque** ; l'icône du haut devient « vidéo » pour revenir | S10 ramène à la vidéo |
| S10 | mode musique | revient à l'afficheur (VU) | — |
| Lancer un film | la bibliothèque est affichée en haut | **bascule en mode vidéo** | — |
| P2 pochette | recto | se retourne, infos au verso | recto |
| Clic sur une ligne Spotify | toujours | sélectionne : pochette et infos dans le tiroir gauche, sans lancer | double-clic lance |

## D. Fenêtre
| Déclencheur | Condition | Effet | Si on refait |
|---|---|---|---|
| V2 fermer | 1er clic | **arme** : la vis change d'état et **V3 « réduire » apparaît** | 2e clic **dans les 3 s** : met en pause, sauvegarde, ferme ; sans 2e clic : se désarme et V3 disparaît |
| V3 réduire | visible seulement quand V2 est armé | cassette miniature, déplaçable (dans l'appli Windows : réduction dans la barre des tâches si le mode miniature n'est pas chargé) | double-clic dessus ou Échap : revient, **avec les panneaux dans l'état où ils étaient** |
| V6 premier plan | **éteint au premier lancement** | fenêtre toujours au-dessus | éteint |
| V4 / V5 | toujours | skin précédent / suivant (fondu doux) | — |
| V7 langue | toujours | langue suivante, mémorisée | cycle |
| Glisser la cassette | pointeur sur un endroit sans bouton | déplace la fenêtre (curseur « main ») | — |
| Premier lancement | toujours | cassette **centrée** à l'écran ; skin n° 1 = Lueur | — |
| Redimensionnement de la cassette | à la souris | zoom proportionnel et fluide ; **taille minimale imposée** | — |

## E. Vidéo
| Déclencheur | Condition | Effet | Si on refait |
|---|---|---|---|
| E2 agrandir | écran de la cassette | plein écran | — |
| Double-clic sur l'image | écran de la cassette -> plein écran ; plein écran -> fenêtre | — | fenêtre -> plein écran |
| E3 / E8 détacher | plein écran ou cassette | fenêtre, format du film respecté | E9 : retour plein écran |
| E9 | plein écran | réduit | — |
| E9 | fenêtre | revient au plein écran | — |
| E12 croix | fenêtre | renvoie la vidéo dans la cassette | — |
| E12 croix | plein écran | quitte le plein écran | — |
| Échap | plein écran | quitte ; s'il y a un menu CC ouvert, **ferme d'abord le menu** ; en miniature : revient | — |
| E4 « i » | plein écran **seulement** | la boîte d'infos entre ; clic dessus : se retourne ; | re-clic sur « i » : elle repart |
| Passage plein écran -> fenêtre | boîte d'infos ouverte | la boîte se **referme toute seule** | — |
| E4 | fenêtre | le bouton n'existe pas | — |
| Plein écran | quelques secondes sans mouvement | barre de commandes, croix et logo Spotify s'effacent | un mouvement les ramène |
| Plein écran | pointeur sur le bas / sur la barre | barre visible | — |
| Boîte d'infos ouverte | toujours | **la barre reste visible**, elle ne se rétracte pas | — |
| E13 poignées | fenêtre | redimensionne **en gardant le format**, coin opposé fixe | — |
| Nouveau film en fenêtre | toujours | la fenêtre prend le format du nouveau film, même centre | — |
| Fenêtre étroite (9/16 au minimum) | toujours | pas de « Détacher », volume en bas à gauche, boutons de lecture réduits | — |
| E10 / A1 | **un film est chargé** | le bouton aléatoire de la cassette **devient** « sous-titres et audio » et ouvre deux étiquettes : Sous-titres (Aucun, pistes, *Ouvrir un fichier…*) et Audio (langues, ou « Une seule piste audio ») | clic ailleurs ou Échap : ferme ; l'entrée choisie est cochée et un message éphémère la confirme |

## F. Spotify
| Déclencheur | Condition | Effet | Si on refait |
|---|---|---|---|
| S5 se connecter | Client ID saisi | autorisation puis état « connecté » (le bouton passe au vert) | S7 déconnecte, retour au noir |
| Bibliothèque ouverte | toujours | onglets ; le premier est Playlists | — |
| Onglet Playlists | toujours | tri par **dernière écoute** | — |
| Onglet Nouveautés | puces de genre | liste des sorties du genre ; défilement infini | — |
| Recherche (S9) | texte saisi | résultats : artistes d'abord, puis albums, EP, singles | — |
| Clic sur un nom d'artiste | partout dans la bibliothèque, le tiroir de gauche et la cassette | ouvre sa page (titres populaires, puis discographie) | S17 retour |
| Ligne de résultat | titre seul | badge **SG** ; EP, album : badge de leur type ; playlist : **PL** | — |
| Survol de la pochette d'une ligne | toujours | cœur discret (contour) | clic : plein ; reclic : contour |
| Cœur d'un **titre** | toujours | **rouge** ; lié au cœur de la cassette et à celui du tiroir de gauche | inverse |
| Cœur d'un **projet** (album, EP) | toujours | **vert** (couleur Spotify) | inverse |

## G. Aides et menus
| Déclencheur | Condition | Effet | Si on refait |
|---|---|---|---|
| Survol d'un bouton | toujours | infobulle « étiquette adhésive » avec le nom de la fonction (jamais d'infobulle système) | disparaît |
| Clic sur un bouton | avec la souris | **aucun contour de focus** ; l'effet passe par la couleur | — |
| V1 importer, ou L1 lecture avec la file vide | toujours | menu à quatre entrées : *Des fichiers…*, *Un dossier…*, *Un design…* (importe un skin), *Spotify…* |  clic ailleurs : se ferme |
| Menu étiquette (tous) | toujours | l'entrée choisie passe en couleur d'accent (pas de soulignement) | clic ailleurs : se ferme |
| Clic droit sur la cassette | toujours | rien : le menu système est volontairement supprimé | — |
| Fichier glissé sur la cassette | toujours | message « Lâche pour ajouter » | — |

## Règle de rédaction pour les créateurs de skins
Pour chaque bouton, décrire au minimum : ce que fait le **premier clic**, ce que fait le **deuxième**, l'état visible
(allumé / éteint / couleur), et la condition où le bouton n'existe pas.
