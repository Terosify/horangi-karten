# Quellen und Lizenzen

Powered by Moonshine AI

| Teil | Herkunft | Lizenz |
|---|---|---|
| `modelle/encoder_model.ort`, `modelle/decoder_model_merged.ort`, `modelle/tokens.txt` | Spracherkennung Moonshine tiny-ko von [Moonshine AI](https://github.com/moonshine-ai/moonshine), unverändert | Moonshine AI Community License, siehe `moonshine-LICENSE.txt` und `moonshine-NOTICE.txt` |
| `modelle/silero_vad.int8.onnx` | [Silero VAD](https://github.com/snakers4/silero-vad), Erkennung von Sprechpausen | MIT, siehe `silero-vad-LICENSE.txt` |
| `vendor/ort/` | [ONNX Runtime](https://github.com/microsoft/onnxruntime) Web 1.31.1 von Microsoft | MIT, siehe `onnxruntime-LICENSE.txt` |
| `vendor/tesseract/` | tesseract.js 6.0.1, tesseract.js-core 6.0.0, Sprachdaten `kor` und `deu` | Apache 2.0, siehe dort |
| `vendor/bergamot/` | [bergamot-translator](https://github.com/browsermt/bergamot-translator) 0.4.9, unverändert | MPL 2.0, siehe `vendor/bergamot/LICENSE` |
| `modelle/uebersetzer-*` | Übersetzungsmodelle Koreanisch–Englisch und Englisch–Deutsch (base-memory) von [Firefox Translations](https://github.com/mozilla/translations), Mozilla, unverändert | MPL 2.0, siehe `vendor/bergamot/LICENSE` |
| `stimme/` | künstlich erzeugte Aufnahmen, vorab erstellt mit [Supertonic 2](https://github.com/supertone-inc/supertonic) von Supertone; das Modell selbst ist nicht enthalten | Modell unter OpenRAIL-M, Programm unter MIT |
| Auswahl der Wörter in `data/woerter.json` | Wortliste für Koreanischlernende des Nationalen Instituts für koreanische Sprache (국립국어원) und die Wortliste zu TOPIK I | KOGL Typ 1 (Namensnennung) |
| Reihenfolge der Wörter in `data/woerter.json` | Häufigkeiten aus [wordfreq](https://github.com/rspeer/wordfreq) von Robyn Speer | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Aussprache in `data/woerter.json`, `data/woerterbuch.tsv` | [Koreanisches Lernwörterbuch](https://krdict.korean.go.kr/) (한국어기초사전) des Nationalen Instituts für koreanische Sprache, gekürzt und umgeformt | [CC BY-SA 2.0 KR](https://creativecommons.org/licenses/by-sa/2.0/kr/). Beide Dateien stehen unter derselben Lizenz. Die deutschen Bedeutungen sind selbst verfasst. |
| `data/bilder.json`, `data/bilder-alle.json` | [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) (Flat) von Microsoft, zum Teil zusammengesetzt | MIT, siehe `fluent-emoji-LICENSE.txt` |
| Flaggen in `data/bilder.json` | [circle-flags](https://github.com/HatScripts/circle-flags) von HatScripts | MIT, siehe `circle-flags-LICENSE.txt` |
| Deutsche Suchwörter in `data/bilder-alle.json` | emojibase-data | MIT, siehe `emojibase-LICENSE.txt` |
| `fonts/nunito-*` | Nunito | SIL OFL 1.1, siehe `nunito-OFL.txt` |
| `fonts/hangul-700.woff2` | „Horangi Hangul“, eine gekürzte und umbenannte Fassung von Nanum Gothic Bold | SIL OFL 1.1, siehe `hangul-schrift-OFL.txt` |

Tiger, Elster und Landschaft sind für diese App gezeichnet.
