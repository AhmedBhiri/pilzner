# Pilzner

A mushroom guide for Germany, in German and English. Take a photo and Pilzner shows which species it could be, **and which poisonous ones look the same**. 75 species come with a description, season, toxicity and things to know.

> **Never eat a mushroom because an app recognised it.** This one is wrong for about one photo in seven. Ask a mushroom expert: [dgfm-ev.de](https://www.dgfm-ev.de). Suspected poisoning in Germany: call 112 or a [poison centre](https://www.bfr.bund.de/deutsches-produktregister-de-pro/giftinformationszentren-in-deutschland/).

- Photos stay on the phone. Three small recognition models run in the browser.
- No account, no API key, no tracking, no build step for the app itself.
- Works offline after the first photo, once it is served over HTTPS.

## Fungus Folio

A book with one page per species. Every page starts grey but readable, and turns to colour once a photo matches it.

- A page unlocks when at least two of the three models name the same species (all three for an edible one), the first match reaches 70% with one photo or 60% with two or more, no other deadly species is still among the matches, and you have not reported a feature of a dangerous lookalike. In our tests, unlocks were right for 547 of 550 photos (99%), and for 344 of 345 finds with two photos. The rules are in `public/js/folio.js`. Measure them again when the model changes.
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

1. **Three models** look at every photo, two of them also at a closer crop. If fewer than two name the first match, the app says so and treats the result as unsure. An edible species needs all three. With a single photo, the month counts too. Species in this guide get a little extra weight, except edible ones.
2. **More photos.** The app asks for the underside, then the stem and its base.
3. **Questions** about features of the dangerous species that came up. A yes adds a warning. A no never removes one. They are in `public/js/signs.js`.
4. **Google Lens**, if you want it. The app only links to Google and helps you save the photo. It never sends the photo itself.

None of this replaces a person who knows mushrooms.

## How good is the recognition?

Tested on photos from 2023. The models were trained on photos up to 2021, and the settings were chosen on separate photos from 2022.

| | Two models (before) | Three models (now) |
| --- | --- | --- |
| One photo, 1176 finds: first match right | 83.9% | 86.7% |
| Two photos, 704 finds: first match right | 87.5% | 89.6% |
| Deadly species, 221 single photos: poison warning shown | 216 | 220 |
| Deadly species, 134 finds with two photos: poison warning shown | 133 | 134 |
| Not in this guide, 389 single photos: named as an edible species | 5 | 3 |
| Deadly or poisonous, 324 single photos: named as an edible species | 7 | 6 |

The other deadly photo was shown as an unknown species with the advice not to eat it. The single photos of deadly, poisonous and unlisted species were run through the app in a browser, the rest through the same rules outside it.

With one photo the app calls 79% of its answers sure, and 96% of those are right. The others are right about half the time. The test photos come from the Danish fungi atlas, so quick phone photos may do worse. The questions in step 3 have not been measured.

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

- **Recognition models: no commercial use.** They are not in this repository; `tools/build_model.py` downloads them (57 MB after conversion to 8-bit ONNX). Two are by Lukáš Picek and others, [FungiTastic](https://github.com/BohemianVRA/FungiTastic), CC BY-NC 4.0, trained on the Atlas of Danish Fungi. The third is by [Paul Bauriegel](https://huggingface.co/paulbauriegel/fungitastic-dinov3-vits16-384), trained on the same photos (CC BY-NC-SA 4.0) and derived from Meta's DINOv3, so the [DINOv3 License](tools/LICENSE-DINOv3.md) applies too. `tools/labels.json` and `tools/months.json` (how often each species is found per month) are derived from the same dataset.
- ONNX Runtime Web (MIT) in `public/vendor`, fonts Figtree and Grenze Gotisch (SIL Open Font License) in `public/fonts`.
