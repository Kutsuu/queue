# CueDeck

CueDeck on kooliürituste tehnilise tiimi ühine tööruum. Kasutajaliides on eesti keeles. Tootmiskeskkond töötab GitHub Pagesis, sisselogimine ja sündmuste andmed Firebase’is.

## Ligipääsu mudel

- Sisselogimine toimub e-posti ja parooliga. Google’i, Microsofti ja avaliku registreerimise nuppe pole.
- Projekti omanik lisab kasutajad Firebase Authenticationisse. Esimesel sisselogimisel küsib CueDecki nime ning loob kasutaja enda `members/{UID}` dokumendi automaatselt.
- CueDeck avab Firestore’i andmed ainult siis, kui kasutajal on aktiivne `members/{UID}` kirje.
- Avalik registreerimine peab Firebase Authenticationis olema välja lülitatud. Kui see on sisse lülitatud, saab igaüks konto luua ja CueDecki liikmeks registreeruda.
- Administraatoriroll kuulub ainult UID-le `VhZEoH20u5M6mzf6cEi6ZI3HgkR2`. Selle aktiveerimiseks lisa Firebase Console’is tema `members/{UID}` dokumendile käsitsi boolean-väli `admin: true`. Rakendus ei paku Admini määramist ega muutmist. Firestore Rules kontrollivad nii UID-d kui ka käsitsi määratud välja.
- Ainult Admin saab sündmusi luua või kustutada. Sündmuse kustutamine eemaldab enne põhikirjet ka etteasted, märkmed ja vestluse.
- Kasutaja nimi on vabatekst (kuni 120 märki) ja kuvatakse vestluses sõnumi autorina.
- Märkmete osakonnad kuvatakse `KÕIK`, `HELI`, `VALGUS`, `VIDEO`, `MUU` (andmebaasis salvestatakse `KÕIK` tehnilise väärtusena `ALL`). Kõik liikmed näevad kõiki märkmeid ja võivad neid filtriga sortida.

## Firebase’i seadistamine

CueDeck ei kasuta Cloud Functionse ega serveri saladusi. Firestore’i turvareeglid on andmetele ligipääsu peamine kontroll.

1. **Authentication:** Firebase Console → Authentication → Sign-in method → jäta aktiivseks ainult **Email/Password**. Firebase Authenticationi seadetest lülita **Enable create (sign-up)** välja enne Firestore Rules’i kasutamist; keela ka anonüümne ja muud sisselogimise pakkujad, kui need on aktiveeritud. Hoia **Email enumeration protection** sees. Lisa Authorized domains loendisse `localhost`, `127.0.0.1` ja GitHub Pagesi domeen, näiteks `my-school.github.io`.

2. **Firestorе:** olemasolev Euroopa Firestore’i andmebaas sobib. CueDeck kasutab sündmuste, esinemiste, märkmete ja vestluse jaoks Firestore’i.

3. **Realtime Database kella sünkroonimiseks:** loo Firebase Console’is Realtime Database Euroopa regioonis. Kopeeri andmebaasi URL kujul `https://PROJECT-default-rtdb.europe-west1.firebasedatabase.app`. CueDeck kasutab sealt ainult serverikella nihke väärtust; sündmuste andmed jäävad Firestore’i. Realtime Database’i turvareeglid keelavad rakendusel seal andmeid lugeda või muuta.

4. **Lokaalne seadistus:** kopeeri näidisfail ja lisa Firebase Web Appi väärtused:

   ```powershell
   Copy-Item .env.example .env.local
   ```

Firebase API key on avalik projektiseade koodis. Lisa .env.local faili Firebase Web Appi seaded: VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_STORAGE_BUCKET, VITE_FIREBASE_MESSAGING_SENDER_ID, VITE_FIREBASE_APP_ID ja VITE_FIREBASE_DATABASE_URL.

5. **CLI ja reeglid:** projekti juurkaustas käivita PowerShellis:

   ```powershell
   firebase.cmd login
   firebase.cmd use queue-8d556
   firebase.cmd deploy --only firestore:rules,firestore:indexes,database --project queue-8d556
   ```

6. **Lisa kasutaja:**
   - Firebase Console → Authentication → Users → Add user. Kasuta kasutaja e-posti ja ajutist juhuslikku parooli; ära jaga seda parooli.
   - Palu kasutajal CueDecki sisselogimislehel valida **Esimene kord või unustasid parooli?**. Firebase saadab lingi parooli seadistamiseks. Sama toiming sobib hiljem parooli taastamiseks.
   - Esimesel sisselogimisel sisestab kasutaja nime, mida tiim tunneb. CueDeck loob tema UID alla Firestore’i `members/{UID}` dokumendi väljadega `email`, `fullName` ja `enabled: true`. Firestore’i dokumenti pole vaja käsitsi luua.

   Ligipääsu sulgemiseks määra olemasolevas `members/{UID}` dokumendis `enabled` väärtuseks `false` ja peata konto Firebase Authenticationis. Kui eemaldad liikme dokumendi, loo enne seda Firebase Console’is `memberRevocations/{UID}` dokument, näiteks väljaga `revokedAt` (timestamp). Selle UID-ga kasutaja ei saa enam profiili ise uuesti luua. Rakendus ei luba klientidel seda loendit lugeda ega muuta.

7. **GitHub Pages:** loo Actions secrets väärtustele VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_STORAGE_BUCKET, VITE_FIREBASE_MESSAGING_SENDER_ID, VITE_FIREBASE_APP_ID ja VITE_FIREBASE_DATABASE_URL. API key on koodis. GitHub Settings → Pages peab kasutama GitHub Actionsit.

8. **Adminiõigused ja reeglite uuendamine:** lisa ainult UID `VhZEoH20u5M6mzf6cEi6ZI3HgkR2` dokumendile `members/{UID}` Firebase Console’is väli `admin` tüübiga **boolean** ja väärtusega `true`. Ära loo `admin` välja rakenduse kaudu. Seejärel avalda uued Firestore Rules käsuga `firebase.cmd deploy --only firestore:rules --project queue-8d556`. Ürituste loomine ja kustutamine on pärast Rules’i uuendamist ainult Adminile lubatud.

   Admini väljalogimise käsk logib teised kasutajad CueDecki rakendusest välja kõigis avatud või uuesti ühenduvates CueDecki seanssides. See ei tühista Firebase Authenticationi refresh tokeneid ega logi kasutajat teistest rakendustest välja; selleks oleks vaja usaldatud serverit Firebase Admin SDK-ga.

9. **Versioonid:** rakenduse semantiline versioon on `package.json` failis ja avaldatud muudatuste ajalugu `CHANGELOG.md` failis. Uue versiooni jaoks uuenda mõlemat; CueDeck kuvab versiooni Sätted lehel.

## Kohalik käivitamine

Vaja on Node.js-i ja Python 3-e. Projekti kaustas kasuta üht neist:

```powershell
npm ci
npm run dev
```

või käivita `python run_local.py` või Windowsis `start_cuedeck.bat`. Ava Vite’i näidatud aadress, tavaliselt `http://127.0.0.1:5173/`.

## Režiimid

- **Production** jälgib aktiivset esinemist, ajatelge, viit järgnevat etteastet, märkmeid ja üldvestlust.
- **Host** lisab valitud cue juurde liikumise, esituse ja pausi käsud. Käsk kinnitatakse Firestore’i tehinguna; samaaegsetest käskudest jääb kehtima viimasena salvestunu.
- **Edit** muudab järjekorda. Algus- ja lõpuajad arvutatakse kestustest ning neid ei saa otse muuta. Esinemise kestus ja värv on muudetavad. Esinemiste vahele saab lisada või sealt eemaldada üheminutilise lava vahetuse.

Ajatelg algab `00:00:00` juurest. Paus peatab ajatelje, edasi- ja tagasiliikumine viib sihtcue planeeritud algusaega. Host’i kõrvalekalle võrdleb praegust serveriaega sündmuse planeeritud algusaja ja ajatelje positsiooniga; see muutub ka pausi ajal.

Firebase web configuration is public. Firestore Rules and the member UID list control access to data. Do not put server secrets or service account files in the web app.

## Kontrollid ja avaldamise eelsed sammud

Käivita tavapärased loogika- ja tootmiskontrollid:

```powershell
npm ci
npm test
npm run build
```

Firestore Rules testid kasutavad ainult kohalikke Auth ja Firestore Emulator'eid. Paigalda JDK 21 või uuem ning käivita:

```powershell
firebase.cmd emulators:exec --project demo-queue-rules --only firestore,auth "npm run test:rules"
```

Enne GitHub Pages'is avaldamist:

- Ava GitHubis Settings → Pages ja vali Build and deployment → Source → GitHub Actions. Vite'i lähtefailide otse Pagesi harust avaldamine jätab rakenduse tühjaks; avaldada tuleb Actionsi loodud `dist`.
- Firebase Console -> Security -> App Check -> APIs: vali Cloud Firestore ja Realtime Database ning lülita enforcement välja. Hoia Firestore Rules ja Realtime Database Rules aktiivsena.
- Veendu, et avalik Firebase Authenticationi registreerimine oleks välja lülitatud. Kontrolli, et Authenticationisse lisataks ainult kutsutud inimesed. Kui liikmeprofiil eemaldatakse ligipääsu lõpetamiseks, lisa ka `memberRevocations/{UID}` dokument.
- Asenda `public/privacy.html` kõik nurksulgudes väljad (vastutav töötleja, kontakt, õiguslik alus, säilitustähtaeg ja võimalikud rahvusvahelised edastused); kinnita tekst kooli andmekaitse eest vastutava inimesega. GitHub Actions blokeerib avaldamise, kuni väljad on täidetud.
- Kontrolli GitHub Pages'i Actions deploy'i ja Firebase Rules'i pärast muudatusi. CueDeck kasutab `npm run deploy` asemel GitHub Actions workflow'd.

## Tehnoloogiad
