// Alle spelinhoud staat in dit bestand. Pas hier gebieden, opdrachten, punten en power-ups aan.

export const COLORS = ['#1f5fd1','#d6322b','#b88a00','#7b3fc4','#e2650f','#0f8f85','#d63384','#2f8a3a','#8a5a2b','#5d6670','#1b2f6b','#9c1d4f','#4a7d00','#00749c','#6b4fa0'];
export const NAMES  = ['Blauw','Rood','Geel','Paars','Oranje','Turquoise','Roze','Groen','Bruin','Grijs','Marine','Bordeaux','Olijf','Petrol','Lila'];
export const SYMS   = ['●','▲','■','◆','★','✚','✱','◐','▼','✦','⬢','✖','⬟','◒','✪'];

// Ringen: [naam, punten per gebied, binnenstraal, buitenstraal, aantal gebieden, draaiing] (straal/draaiing alleen voor de tekening)
export const RING = [['Binnenring',1,20,98,6,0],['Middenring',2,98,178,8,22.5],['Buitenring',3,178,262,8,0]];

// Gebieden: naam, korte naam op de kaart (| = nieuwe regel), ring (0 = centrum, 1 = midden, 2 = buiten),
// eerste opdracht, en voor de GPS-controle: breedtegraad, lengtegraad en straal in meters.
// LET OP: de coördinaten zijn globale middelpunten van de wijken. Controleer ze in Google Maps
// (rechtsklik op een punt > coördinaten kopiëren) voordat je de GPS-controle gebruikt.
export const AREAS = [
 ['Centraal Station','Centraal',0,'Tel hoeveel tramlijnen er op het tramplatform boven het station staan aangegeven.',52.0809,4.3248,350],
 ['Binnenhof','Binnenhof',0,'Maak een teamfoto bij de Hofvijver met het Torentje op de achtergrond.',52.0799,4.3131,300],
 ['Lange Voorhout','Voorhout',0,'Zoek een standbeeld en doe als team zijn houding na (foto).',52.0838,4.3110,300],
 ['Zeeheldenkwartier','Zeehelden',0,'Vind een straat vernoemd naar een zeeheld en schrijf op wat hij deed.',52.0826,4.2990,450],
 ['Chinatown','Chinatown',0,'Fotografeer de Chinese poort in de Wagenstraat met het hele team erbij.',52.0747,4.3085,300],
 ['Grote Markt','Grote|Markt',0,'Maak een foto van jullie team terwijl jullie samen een Haags woord uitbeelden, en schrijf het woord op.',52.0760,4.3105,250],
 ['Benoordenhout','Benoorden-|hout',1,'Maak een teamfoto bij een ingang van het Haagse Bos.',52.0950,4.3320,900],
 ['Bezuidenhout','Bezuiden-|hout',1,'Zoek het monument voor het bombardement van 1945 en maak er een foto van.',52.0850,4.3380,700],
 ['Laakkwartier','Laak',1,'Maak een teamfoto met een HTM-tram op de achtergrond.',52.0660,4.3270,700],
 ['Moerwijk','Moerwijk',1,'Ga naar het Zuiderpark en bouw een teampiramide op het gras (foto).',52.0530,4.2960,800],
 ['Transvaal','Transvaal',1,'Zoek op of bij de Haagse Markt het meest bijzondere fruit en fotografeer het.',52.0650,4.2950,600],
 ['Vogelwijk','Vogelwijk',1,'Noteer vijf vogelnamen die je op straatnaamborden ziet.',52.0780,4.2620,800],
 ['Segbroek','Segbroek',1,'Maak een foto van jullie team op een bankje met uitzicht op een plein.',52.0750,4.2800,700],
 ['Statenkwartier','Staten-|kwartier',1,'Fotografeer een gevel met jugendstil-tegels.',52.0910,4.2850,600],
 ['Scheveningen Bad','Scheveningen|Bad',2,'Maak een teamfoto waarop de Pier en het Kurhaus allebei te zien zijn.',52.1120,4.2810,800],
 ['Mariahoeve','Mariahoeve',2,'Vind een kunstwerk in de openbare ruimte en bedenk er een nieuwe titel voor.',52.0880,4.3640,900],
 ['Leidschenveen','Leidschen-|veen',2,'Maak bij het water een teamfoto en schrijf jullie teamyell op.',52.0700,4.4000,1000],
 ['Ypenburg','Ypenburg',2,'Maak een foto van iets wat laat zien dat hier vroeger een vliegveld lag.',52.0430,4.3700,1100],
 ['Loosduinen','Loosduinen',2,'Zoek de Abdijkerk en tel hoeveel ramen de voorgevel heeft.',52.0500,4.2400,1000],
 ['Kijkduin','Kijkduin',2,'Klim naar een duinovergang en maak een panoramafoto van het strand.',52.0680,4.2180,800],
 ['Duindorp','Duindorp',2,'Zoek een straatnaambord met een visserijterm en fotografeer het.',52.0960,4.2550,600],
 ['Scheveningen Haven','Scheveningen|Haven',2,'Maak een teamfoto met een vissersschip op de achtergrond.',52.1000,4.2650,700]
];

// Moeilijkere opdrachten: [opdracht, hint]. L2 bij de tweede verovering, L3 vanaf de derde.
export const L2 = [
 ['Vorm met jullie lichamen de eerste letter van dit gebied en fotografeer dat van een afstand.','Zoek een open plek; één teamlid maakt de foto.'],
 ['Zet drie verschillend gekleurde voordeuren samen op één foto.','Kijk in een smalle woonstraat.'],
 ['Vraag een voorbijganger (alleen als die wil!) naar het mooiste plekje in deze buurt en noteer het antwoord.','Vertel er even bij dat het voor een spel is.'],
 ['Zoek een gebouw met een jaartal op de gevel en noteer het jaartal.','Kijk boven deuren en bij de dakrand.'],
 ['Speel met jullie team een bekend schilderij na, met de buurt als decor.','Het meisje met de parel hangt in het Mauritshuis.']
];
export const L3 = [
 ['Schrijf van ieder teamlid één weetje over dit gebied op en maak een teamfoto op de plek van één weetje.','Op informatieborden staat vaak een korte uitleg.'],
 ['Maak één foto waarop minstens vijf verschillende vervoermiddelen staan.','Een kruispunt bij een tramhalte werkt het best.'],
 ['Zoek een ooievaar, het symbool van Den Haag: op een gevel, paal, bord of kunstwerk.','Kijk naar lantaarnpalen, putdeksels en gemeenteborden.'],
 ['Schrijf een gedichtje van vier regels over deze buurt.','Laat het rijmen op de naam van het gebied.'],
 ['Fotografeer hetzelfde punt vanuit drie kanten en beschrijf welke kant noord is.','Gebruik het kompas op je telefoon.']
];

export const BONUS = ['Maak een foto van een gele auto.','Maak een foto van een hond met een jasje aan.','Fotografeer een ooievaar: het symbool van Den Haag.','Maak een teamfoto met iets dat oranje is.','Fotografeer een fiets met een mand voorop.'];

// Power-ups: [naam, uitleg, doel] — doel 'team' = kies een tegenstander, 'area' = kies een eigen gebied.
export const PU = {
 freeze:['Freeze','Een ander team mag vijf minuten geen gebied claimen.','team'],
 lock:['Lock','Een eigen gebied kan tien minuten niet worden afgepakt.','area'],
 plus:['Bonuspunt','Jullie krijgen één extra vast punt.',''],
 sabotage:['Sabotage','Een tegenstander moet eerst een extra opdracht doen voordat het weer een gebied mag claimen.','team'],
 ghost:['Ghost','Jullie locatie is tien minuten onzichtbaar voor anderen (als locatieweergave aanstaat).',''],
 shield:['Shield','Blokkeert de volgende power-up die een ander team op jullie inzet.',''],
 hint:['Hint','Jullie krijgen een aanwijzing bij de opdracht.',''],
 double:['Double Points','Bij de volgende verovering krijgen jullie de gebiedswaarde nog eens als bonus.','']
};

// Speltijd en sluitingsschema (in speelminuten).
export const GAME_MINUTES = 180;
export const OUTER_CLOSE = {start:60, step:5};   // buitenring sluit tussen minuut 60 en 100
export const MIDDLE_CLOSE = {start:100, step:6}; // middenring sluit tussen minuut 100 en 150
export const FIRST_BONUS = 25, BONUS_EVERY = 45;
