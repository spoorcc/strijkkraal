# Strijkkraal

Maak van een plaatje een voorbeeld voor strijkkralen: <https://spoorcc.github.io/strijkkraal/>

1. **Plaatje**: kies een foto of tekening, of neem een van de voorbeelden. Schuif en knijp tot het goed ligt.
2. **Bord**: kies een bord, of tel de pinnen.
3. **Kleuren**: tik op de kleuren die je hebt.
4. **Maken**: zie hoeveel kralen je nodig hebt en waar elke kleur komt. Daarna strijken, printen of opslaan.

Handig om te weten:

- Plaatjes blijven op het apparaat. Er wordt niets verstuurd en er zijn geen cookies of advertenties.
- Het scherm blijft aan zolang er een plaatje op het bord ligt, tot twee uur na de laatste aanraking. Dat werkt op iPads vanaf iPadOS 16.4 en in recente Android-browsers.
- Borden tot 35 pinnen breed en 39 hoog komen op ware grootte uit de printer (5 mm per kraal, gewone midi-kralen), als je op 100% print.
- De kleuren zijn gemeten in een echte pot kralen. Aanpassen kan bovenaan [kraal.js](kraal.js).

## Zelf draaien

Er is geen bouwstap en er zijn geen afhankelijkheden.

```sh
python3 -m http.server   # open http://localhost:8000
node --test              # test het rekenwerk
```

| Bestand     | Wat het doet                                      |
|-------------|---------------------------------------------------|
| `kraal.js`  | rekent een plaatje om naar kralen, tekent niets   |
| `app.js`    | scherm, knoppen, tekenen, printen en opslaan      |
| `stijl.css` | vormgeving, ook voor papier                       |

Het lettertype is [Andika](https://software.sil.org/andika/), gemaakt voor kinderen die leren lezen ([OFL](fonts/OFL.txt)).
