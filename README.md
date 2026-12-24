# Pilzner

A mushroom guide for Germany, in German and English. Take a photo and Pilzner shows which species it could be, **and which poisonous ones look the same**. 75 species come with a description, season, toxicity and things to know.

> **Never eat a mushroom because an app recognised it.** This one is wrong for about one photo in five. Ask a mushroom expert: [dgfm-ev.de](https://www.dgfm-ev.de). Suspected poisoning in Germany: call 112 or a [poison centre](https://www.bfr.bund.de/deutsches-produktregister-de-pro/giftinformationszentren-in-deutschland/).

- Photos stay on the phone. Two small recognition models run in the browser.
- No account, no API key, no tracking, no build step for the app itself.
- Works offline after the first photo, once it is served over HTTPS.

## Fungus Folio

A book with one page per species. Every page starts grey but readable, and turns to colour once a photo matches it.

- A page unlocks when both models name the same species, the first match reaches 70% with one photo or 60% with two or more, no other deadly species is still among the matches, and you have not reported a feature of a dangerous lookalike. In our tests, unlocks were right for 387 of 395 photos (98%), and for 261 of 265 finds with two photos (98%). The rules are in `public/js/folio.js`. Measure them again when the model changes.
- Colour is not proof of a species and says nothing about eating it. Warnings and lookalikes look the same on grey and coloured pages.
- Every unlock can be undone. Species the model cannot name do not count towards the total.
- Progress and small copies of the photos stay in the browser's storage on the phone. Safari may delete them after about a week without a visit unless the app is on the Home Screen.

## Run it on a server

You need Docker with Compose.

```sh
git clone <this repository> pilzner && cd pilzner
echo "SITE=pilze.example.com" > .env   # your domain, pointing at the server
docker compose up -d --build
```

Caddy fetches the HTTPS certificate itself. Without a `SITE` it serves plain HTTP on port 80. If ports 80 and 443 are taken, set `SITE=:80` and `HTTP_PORT=8080` and point your existing web server at it.

The first build downloads PyTorch and the models, so give it a few minutes and about 3 GB of disk.

Without Docker, build the model once and serve the `public` folder with any web server:

```sh
pip install -r tools/requirements.txt
python tools/build_model.py
npm start            # http://localhost:8080
```

### Small server

If the server is short on memory, build the model on another computer and copy the whole folder over. The server then only runs a small nginx container, locked down and reachable from the server itself only:

```sh
pip install -r tools/requirements.txt && python tools/build_model.py   # on the other computer
HTTP_PORT=8080 docker compose -f light/compose.yaml up -d --build      # on the server
```

Put your own HTTPS proxy in front of it. Phones only allow offline use over HTTPS.

## How a match is checked

1. **Two models** look at every photo. If they name different species, the app says so and treats the result as unsure. With a single photo, the month counts too.
2. **More photos.** The app asks for the underside, then the stem and its base.
3. **Questions** about features of the dangerous species that came up. A yes adds a warning. A no never removes one. They are in `public/js/signs.js`.
4. **Google Lens**, if you want it. The app only links to Google and helps you save the photo. It never sends the photo itself.

None of this replaces a person who knows mushrooms.

## How good is the recognition?

Tested on photos from 2023. The models were trained on photos up to 2021.

| | Tested | First match right |
| --- | --- | --- |
| One photo | 797 photos | 79% |
| One photo, both models agree | 610 of them | 90% |
| One photo, models disagree | 187 of them | 43% |
| One photo, finds with several photos | 516 finds | 74% |
| Two photos, the same finds | 516 finds | 84% |

On 64 single photos of deadly species, the app warned of a poisonous or deadly species 62 times. It marked the other two as not clearly recognised and unknown. With two photos it warned for all 46 deadly finds. The questions in step 3 have not been measured.

The models cannot name three species in this guide: *Cortinarius orellanus* (deadly), *Mycena pura* and *Tricholoma pardinum*. They have no "not a mushroom" answer either.

## Where the facts come from

- Edible, disputed and poisonous species: lists of the German Mycological Society (DGfM), [edible](https://www.dgfm-ev.de/files/dokumente/PSV/2026-05-01_positivliste-speisepilze.pdf), [disputed](https://www.dgfm-ev.de/files/dokumente/PSV/2026-05-01_pilze-uneinheitl-speisewert.pdf), [poisonous](https://www.dgfm-ev.de/files/dokumente/PSV/2026-06-01_giftpilze-nach-taxa.pdf)
- Poisoning, first steps and lookalikes: Federal Institute for Risk Assessment (BfR)
- The descriptions are written for this app and **have not been checked by a mushroom expert yet**. Corrections are welcome: everything is in `public/js/species.js`.

## Tests

```sh
npm test
```

They check, among other things, that every edible species names a lookalike and that a confident field mushroom match still warns of the death cap.

## Licences

The code is MIT, see [LICENSE](LICENSE). Other parts keep their own terms:

- **Recognition models: CC BY-NC 4.0, so no commercial use.** They are not in this repository; `tools/build_model.py` downloads them (34 MB after conversion to 8-bit ONNX). By Lukáš Picek and others, [FungiTastic](https://github.com/BohemianVRA/FungiTastic), trained on the Atlas of Danish Fungi. `tools/labels.json` and `tools/months.json` (how often each species is found per month) are derived from the same dataset.
- ONNX Runtime Web (MIT) in `public/vendor`, fonts Figtree and Grenze Gotisch (SIL Open Font License) in `public/fonts`.
