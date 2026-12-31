# Horangi Karten

Koreanische Vokabeln auf dem Niveau TOPIK I mit Karteikarten üben: Bild und deutsches Wort ansehen, das koreanische Wort sprechen oder tippen, oder die Karte umdrehen.

- 2006 Wörter in 27 Themen, dazu eigene Wörter und Sätze von Hand oder aus einem Foto. Was die App nicht kennt, übersetzt sie selbst.
- Ein Lernplan in Etappen zu 100 Wörtern bringt die wichtigsten und leichtesten zuerst. Ein Schnellcheck überspringt, was schon bekannt ist.
- Richtige Wörter kommen nach 1, 3, 7, 14, 30 und 60 Tagen wieder, schwierige öfter.
- Verben und Adjektive stehen in der höflichen Alltagsform, die Grundform darunter. Beide gelten als richtig.
- Alles in Hangul, ohne lateinische Umschrift. Weicht die Aussprache ab, steht sie in Klammern: 한국말 [한궁말].
- Der Hangul-Modus zeigt nur das koreanische Wort, der Hör-Modus spielt es nur vor. Beide haben einen eigenen Lernstand.
- Spracherkennung, Vorlesen, Texterkennung und Übersetzung laufen auf dem Gerät. Der Übersetzer (65 MB) wird erst geladen, wenn er gebraucht wird. Stimme, Fotos, eigene Wörter und Lernstand werden nicht übertragen.
- Funktioniert nach dem ersten Laden ohne Internet und lässt sich in Chrome als App installieren.

**Powered by Moonshine AI**

## Technik

Eine statische Seite ohne Bauschritt: `index.html`, `stil.css` und die Module in `js/`. Zum Ausprobieren reicht ein beliebiger lokaler Webserver.

- Bei jeder Änderung `VERSION` in `sw.js` erhöhen, sonst bekommen installierte Apps sie nicht.
- Ändern sich `data/bilder-alle.json`, `data/woerterbuch.tsv` oder Dateien in `vendor/`, dort auch den Namen `horangi-teile-…` erhöhen.
- Neue Aufnahmen bekommen einen neuen Dateinamen (`stimme/worte-3.bin` …), der in `js/sprache.js` steht. So bleibt der Rest des Speichers erhalten. `stimme/liste.json` und die Aufnahmen gehören immer zusammen.
- Ändern sich die Dateien `modelle/uebersetzer-…`, die Prüfsummen in `js/uebersetzer-worker.js` und den Namen `horangi-teile-…` anpassen.
- Ändern sich andere Dateien in `modelle/`, die Prüfsummen und den Namen `horangi-modelle-…` in `js/asr-worker.js` anpassen.
- Die Reihenfolge in `data/woerter.json` ist der Lernplan. Die Kennung `id` eines Wortes nie ändern, daran hängt der Lernstand. Neue Stufen hinten anhängen.
- Die Texterkennung kennt rund 450 koreanische Silben nicht. `js/silben.js` ergänzt sie über Wörterbuch und Schriftbild; die Liste dort gehört zu `vendor/tesseract/kor.traineddata.gz`.
- Felder in `data/woerter.json`: `ko` Anzeige, `g` Grundform, `s` Aussprache, `a` weitere gültige Formen, `h` Hinweis, `p` Bild, `t` Thema.
- Der Lernstand liegt in der IndexedDB `horangi-karten` im Browser, nie in diesem Repository.

Quellen und Lizenzen stehen in [lizenzen/QUELLEN.md](lizenzen/QUELLEN.md).
