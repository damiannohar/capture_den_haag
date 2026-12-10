# Capture Den Haag

Website voor het stadsspel **Capture Den Haag**. Instructeurs loggen in, maken een spel aan en krijgen een spelcode. Deelnemers vullen die code in op hun telefoon, kiezen een team en veroveren gebieden op een gedeelde, live kaart.

De site bestaat uit gewone bestanden (HTML, CSS en JavaScript) en draait gratis op **GitHub Pages**. Voor het opslaan van spellen en het inloggen gebruikt de site **Firebase** van Google. Het gratis abonnement (Spark) is ruim genoeg.

## Wat zit er in deze map?

| Bestand | Waarvoor |
|---|---|
| `index.html` | De pagina zelf |
| `style.css` | De vormgeving |
| `js/app.js` | De spellogica en de schermen |
| `js/data.js` | **Alle spelinhoud**: gebieden, opdrachten, punten, power-ups, GPS-coördinaten en het sluitingsschema |
| `js/backend.js` | De koppeling met Firebase |
| `js/firebase-config.js` | **Hier vul je de gegevens van je eigen Firebase-project in** |
| `firestore.rules` | Beveiligingsregels voor de database |

---

## Stap 1: Firebase instellen (ongeveer 15 minuten)

1. Ga naar <https://console.firebase.google.com> en log in met een Google-account.
2. Klik op **Project toevoegen** (Add project), geef het een naam (bijvoorbeeld `capture-den-haag`) en maak het project aan. Google Analytics heb je niet nodig.
3. **Web-app toevoegen:** klik op de projectpagina op het `</>`-icoon. Geef de app een naam en klik op *Registreren*. Je ziet nu een blok `const firebaseConfig = { … }`. Kopieer de waarden naar `js/firebase-config.js`.
4. **Inloggen aanzetten:** ga naar *Build > Authentication > Get started > Sign-in method* en zet twee methoden aan:
   - **Anonymous** (voor deelnemers, zodat zij geen account nodig hebben)
   - **Email/Password** (voor instructeurs)
5. **Database aanmaken:** ga naar *Build > Firestore Database > Create database*. Kies een locatie in Europa (bijvoorbeeld `eur3` of `europe-west4`) en start in *production mode*.
6. **Beveiligingsregels:** open in Firestore het tabblad *Rules*, vervang alle tekst door de inhoud van `firestore.rules` en klik op **Publish**.

## Stap 2: Een instructeur toevoegen

Niet iedereen mag spellen aanmaken. Alleen accounts die op de instructeurslijst staan.

1. Ga naar *Authentication > Users > Add user*. Vul een e-mailadres en wachtwoord in voor de instructeur.
2. Kopieer de **User UID** van die gebruiker (de lange code in de lijst).
3. Ga naar *Firestore Database > Data*:
   - klik op **Start collection** en noem de collectie `instructors`;
   - gebruik als **Document ID** de User UID uit stap 2;
   - voeg één veld toe, bijvoorbeeld `naam` (string) met de naam van de instructeur, en sla op.

Herhaal dit voor iedere instructeur.

## Stap 3: De site op GitHub zetten

1. Maak een (gratis) account op <https://github.com> en klik op **New repository**. Geef hem een naam, bijvoorbeeld `capture-den-haag`, en kies **Public**.
2. Klik op **uploading an existing file** en sleep **alle bestanden en mappen** uit deze map erin (dus `index.html`, `style.css`, de map `js`, enzovoort). Klik op **Commit changes**.
3. Ga naar **Settings > Pages**. Kies bij *Source* voor **Deploy from a branch**, selecteer branch `main` en map `/ (root)`, en klik op **Save**.
4. Na een minuut staat je site op `https://JOUW-GEBRUIKERSNAAM.github.io/capture-den-haag/`.
5. **Belangrijk:** voeg dit adres toe in Firebase onder *Authentication > Settings > Authorized domains > Add domain*: `JOUW-GEBRUIKERSNAAM.github.io`. Zonder deze stap werkt inloggen niet.

## Stap 4: Testen

1. Open de site op je laptop en log in als instructeur.
2. Maak een spel aan met de speelklok **Testronde (6 minuten)**.
3. Open de site op je telefoon, vul de code en je naam in en kies een team.
4. Geef op de laptop het startsignaal, verover op je telefoon een gebied en keur het bewijs goed op de laptop.

---

## Zo werkt het spel op de site

- **Instructeur:** maakt een spel aan (2 tot 15 teams, speelklok, automatische bonusopdrachten, GPS-controle aan/uit), deelt de code, geeft het startsignaal, keurt foto's goed of af, stuurt bonusopdrachten, pauzeert en geeft het eindsignaal.
- **Deelnemer:** vult code en voornaam in, kiest een team, tikt op het gebied waar het team is, voert de opdracht uit en stuurt een foto en/of antwoord in. Ook kan hij power-ups inzetten en het klassement volgen.
- **Punten:** 1 vast punt voor wie een neutraal gebied als eerste verovert (blijft behouden), gebiedspunten (1, 2 of 3) zolang je het gebied bezit, en bonuspunten. Bij sluiting van een gebied worden de gebiedspunten definitief.
- **Speelveld:** de buitenring sluit tussen minuut 60 en 100, de middenring tussen 100 en 150, het centrum blijft open tot het einde. Teams krijgen 5 minuten van tevoren een waarschuwing op de kaart.

**Houd het scherm van de instructeur open tijdens het spel.** Die pagina is de "spelleider": ze regelt de klok, het sluiten van gebieden, bonusopdrachten en power-ups. Laat per spel maar één instructeur het spel leiden.

## GPS-controle

Als de instructeur **GPS-controle** aanzet, kan een team de opdracht van een gebied alleen openen als de telefoon binnen de straal van dat gebied is. De coördinaten en stralen staan in `js/data.js`. Het zijn **globale middelpunten van de wijken: controleer ze in Google Maps** voordat je ermee speelt (rechtsklik op een plek > klik op de coördinaten om ze te kopiëren). Deelnemers moeten de site toestemming geven om hun locatie te gebruiken. Dat kan alleen op een `https://`-adres, en GitHub Pages is dat.

## Spelinhoud aanpassen

Alles wat met de inhoud te maken heeft staat in `js/data.js`:

- gebieden, de eerste opdracht per gebied en de GPS-coördinaten (`AREAS`);
- moeilijkere opdrachten bij het afpakken (`L2`, `L3`);
- bonusopdrachten (`BONUS`) en power-ups (`PU`);
- punten per ring (`RING`) en het sluitingsschema (`OUTER_CLOSE`, `MIDDLE_CLOSE`).

Na een wijziging upload je het bestand opnieuw naar GitHub. De site wordt binnen een minuut bijgewerkt.

## Goed om te weten

- Foto's worden verkleind en in de database opgeslagen, zodat je geen betaalde opslag nodig hebt. Video's kunnen niet worden ingestuurd.
- Met het gratis Firebase-abonnement kun je per dag 50.000 keer gegevens lezen en 20.000 keer schrijven. Voor een paar spellen per dag is dat ruim voldoende.
- De gegevens in `firebase-config.js` zijn niet geheim en mogen op GitHub staan. De beveiliging zit in de regels uit `firestore.rules`.
