# Avvisi ed errori: revisione (v565 → v581)

Mappa rifatta dal codice di v565 (331 voci: 309 messaggi con testo, 3 flash, 4 solo tooltip, 15 casi muti). Sostituisce la revisione di v540: delle sue 79 proposte 73 valevano ancora, sono riprese qui sotto. I testi dell'interfaccia restano in inglese.

## Regole

**R1. Tipo: dice che cosa è successo ai dati.**

| Tipo | Quando |
|---|---|
| error ✕ | L'azione non ha prodotto nulla (file non caricato, raffinamento, export o integrazione falliti, valore rifiutato) oppure il risultato è sbagliato |
| warn ⚠ | Il risultato c'è, ma può essere sbagliato o incompleto e l'utente può controllare o correggere |
| info ⓘ | Scelta automatica o lettura corretta nel caso normale: da sapere, niente da fare |
| grigio | Stato, avanzamento, stato vuoto, come procedere. Mai un problema |

Solo questi quattro aspetti: via le righe ambra senza box, il testo rosso senza box, il "⚠" in una riga grigia, `alert()`. Nelle card il box compatto (stessa icona e colori, padding ridotto: `.alert.compact`; markup `boxHtml` in `alerts.js`, senza ×).

**R2. Posto.** Avvisi su un file: sotto la drop zone che lo ha ricevuto, un box per tipo, nell'ordine error → warn → info. Avvisi su un'analisi: nella card, sotto ciò di cui parlano, box compatti. Valore rifiutato: flash e, dove la regola non è ovvia, una riga rossa sotto il campo. Progetto, memoria del browser, altre finestre: banner in alto; domande: banner (finestra centrale solo prima di un lavoro lungo).

**R3. Durata.** Box dei file calcolati dai file presenti; la × marca quel file come visto e regge undo e redo. Rifiuti e "già caricato" valgono fino alla drop successiva, che li sostituisce anche quando fallisce. Box nelle card ricalcolati col risultato, senza ×. Banner: OK o ×.

**R4. Testo.**

| Caso | Intestazione | Riga |
|---|---|---|
| Rifiuto (error) | `Not loaded:` | `{file}: {reason}.` col motivo scritto dall'app, mai il messaggio grezzo del browser |
| Caricato, da controllare (warn) | `Loaded, to check:` | `{file}: {what happened}: {consequence}.` |
| Lettura neutra (info) | `How these files were read:` | `{file}: {how}.` |
| Doppione (info) | `Already loaded, not loaded again:` | `{file}.` |
| Riapertura con perdite o letture cambiate (warn) | `Opened, to check:` | `{file}: {what}.` / `{n} files left out: {why}.` |

Due punti tra nome e motivo, niente parentesi intorno al motivo, niente "—" né "!", niente numeri di versione, ogni riga col punto. Una cosa ha un nome solo (es. "the GC software's scale (k)"). In codice: `utils.js` FILE ALERTS (`fileAlertHtml`, `fileLine`, `NOT_READ`, `bytesOf`).

**Liste** (v643, richiesta dell'utente). In ogni box, di ogni tipo, le righe che dicono la stessa cosa di due o più file o serie sono una riga sola, chiusa: la cosa e quanti (`Raw chromatograms with no table: … (14 files).`), apribile con la lista, ognuno col suo dettaglio (righe tolte, k, dove); un file solo resta la sua riga. Aperta resta aperta ridisegnando il box, chiusa resta chiusa (per scheda, box e cosa, in memoria). In codice: `alerts.js` groupedLines (`lineItem`, `{ line, issue, item, detail }`).

## Decisioni (U1–U8)

| U | Decisione |
|---|---|
| U1 | "Già caricato": ogni modulo tiene il suo criterio (nome, file sorgente, radice, contenuto); si unifica solo il testo |
| U2 | Mezza coppia: il file aspetta l'altra metà, nella Calibration GC e (da v581, decisione dell'utente: "la lista dei file EPR come quella GC") in EPR, dove resta nella lista, non disegnato, detto in `Loaded, to check:` finché la sua metà non arriva o non gli viene trascinata sopra; fino a v580 in EPR era rifiutato, nel box `Not loaded:` (`its .DSC is missing: drop the two together.`) |
| U3 | Avvisi di lettura calcolati dai file presenti in tutti i moduli, × per file che regge undo/redo (X04, S04, D02) |
| U4 | Classificazione info/warn degli avvisi di Rietveld e CIF come in X11/X12; risultati salvati senza tipo letti come warn (superata in v590: un risultato salvato da un'altra versione è ricalcolato, i suoi messaggi quelli del motore attuale; parole sole, anche dello strumento di un file senza byte, non dette) |
| U5 | Tassi negativi in GC: nessun avviso; chiusa (v628): il tasso medio è la media integrale di %mol × flusso, negativa solo con %mol negativi, e le aree di H₂ e O₂ non sono mai negative dalla v623 |
| U6 | Assunzioni dello strumento: riga grigia coi soli fatti, sotto un box compatto info (neutre) e uno warn (possono essere sbagliate) |
| U7 | Vocabolario approvato: `Not loaded:`, `Loaded, to check:`, `How these files were read:`, `Already loaded, not loaded again:`, `Opened, to check:` |
| U8 | File persi alla riapertura: warn (il progetto si apre) |

## Modifiche

ID della mappa tra parentesi. Fase: 1 file illeggibile, 2 drop zone e testi, 3 card e righe di stato, 4 persistenza e risultati salvati.

### Condiviso

| ID | Modifica | Stato |
|---|---|---|
| C01 | Rifiuti (SH01 e motivi di tutti i moduli, GI27) → `Not loaded:` + `{file}: {reason}.` | fatto in v567 |
| C02 | Rifiuti senza motivo → GC `not a GC table: no injection date and H₂ or O₂ column under a header`, EPR `not a .DTA or .DSC file`, lettore che lancia `could not be read: {message}` | fatto in v567 |
| C03 | File illeggibile (sparito dal disco, permessi; SH06 IO02 SE18 GI41 XR13 EP02) → `{file}: could not be read from the disk (moved, deleted or not accessible).`, gli altri file della drop caricati | fatto in v567 (tutti i moduli, finestre Calibration e standard comprese) |
| C04 | Ogni drop sostituisce rifiuti e doppioni della drop precedente, anche quando fallisce | fatto in v567 |
| C05 | "Already loaded" (SH03 XR24 SE10 GI31) → info `Already loaded, not loaded again:` | fatto in v567 |
| C06 | Intestazione di default mai usata (SH02) → via (con `buildAlertsHtml`) | fatto in v567 |
| C07 | File persi alla riapertura (SH05 XR29 SE14) → warn `Opened, to check:` + `{n} files left out: {no data in the project \| their stored bytes no longer read}.` | fatto in v567 |
| C08 | `alert()` del download (SH08 SH09) → banner | fatto in v567 |
| C09 | Byte non più salvati (SH15 SH19 SH27 SH30, GI07) → una frase: `“{title}”: {n} of its files are not stored in this browser any more: {it opens \| it comes back \| the file holds them} without their bytes.` | fatto in v567 |
| C10 | `Project file list is empty.` → `No data loaded in {Module}.` | fatto in v567 |
| C11 | CSV dalla lista progetti, byte illeggibili → `“{title}” could not be exported: …` | fatto in v567 |
| C12 | `“{file}” is not a DataTreat project.` → `…: it cannot be read as one.` | fatto in v567 |
| C13 | `Are you sure to delete…` → `Delete project “{title}”? This cannot be undone.` | fatto in v567 |
| C14 | Salvataggio rifiutato da IndexedDB (muto) → banner `“{title}” could not be saved ({reason}): your work is still in its tab.` | fatto in v567 |
| C15 | Rinomina su un nome esistente, palette con nome esistente (muti) → domanda | fatto in v567 |
| C16 | Copy image fallito, compositore che non si carica (muti) → `Copy failed` accanto al bottone; banner | fatto in v567 |
| C17 | Testo rosso senza box (compositore, GI02, IO09) → error compatto | fatto in v571 (IO09: la retta che non è una retta; il campo senza numero va in C19) |
| C18 | `v603` nei testi (XR26–XR28 XS05 GI35 SH33 XE26) → `an older version` | fatto in v567 |
| C19 | Campo rifiutato: flash + riga rossa sotto il campo (GC10 GI14 XV32 IO09) | fatto in v571; flash generico (`guardNumericInput`, compositore, SEM): la regola in rosso sotto il campo, fluttuante (`flashFieldInvalid(el, rule)`, `numRule`) |

### XRPD

| ID | Modifica | Stato |
|---|---|---|
| X01 | `Loaded, with a caveat:` → info `How these files were read:` (più scansioni, tempi diversi, tempo stimato) + warn `Loaded, to check:` (scansione non letta, punti tolti, fattori o tempi mancanti) | fatto in v567 |
| X02 | Finestra dello standard: più file, più scansioni → info | fatto in v567; v573: calcolati dal file dello standard, × per file (sotto) |
| X03 | `Restored, with a caveat:` → `Opened, to check:`, senza v603 | fatto in v567 |
| X04 | Avvisi di lettura calcolati dai file, × per file | fatto in v572 (dai byte letti: scansioni, note, scansioni non lette; `Opened, to check:` dal record, `oldData`; la riga dei file lasciati fuori resta della riapertura) |
| X05 | Riga dello strumento "— ⚠ …" → fatti in grigio + box compatti info/warn | fatto in v571 (`instrNoteKind`: info XI03–XI06 XI08 XI09 XI14, warn il resto) |
| X06 | Assunzione dello strumento detta subito (XE04) | fatto in v571 (tolto dai risultati alla vista, il motore lo scrive ancora); v572: non per un pattern riaperto senza i suoi byte (già detto dal banner) |
| X07 | Fallimenti nella riga di stato → error compatto | fatto in v571 (anche XV10: gave no profile e failed; stopped resta grigio) |
| X08 | `No phase ticked…` un testo solo | fatto in v571 |
| X09 | XV02 XV03 → info compatto | fatto in v571 |
| X10 | Profilo strumentale mancante detto una volta, warn | fatto in v571 (XE07 XE15 nel box; profilo rifiutato: solo l'elenco; tabella: titolo `(not corrected for the instrument)`); v572: riconosciuti dalla chiave del motore, le parole solo per i risultati salvati prima |
| X11 | Avvisi del raffinamento → box info/warn (tipo dato dal motore) | fatto in v572 (`{ kind, text }`, `xrd-math.js` MSG: info XE01 XE05 XE06 XE10 XE16–XE18 XE23–XE27, error XE21, warn il resto; salvati così; risultati senza tipo letti come warn; XV20 nel box warn, XV22 nei box; anche il lettore dei CIF e dello strumento danno il tipo, `instrNoteKind` resta per gli strumenti salvati prima, `cifNoteKind` tolto) |
| X12 | Avvisi dei CIF → box compatti per fase | fatto in v571 (`cifNoteKind`); v572: il tipo dal lettore dei CIF |
| X13 | XV37 → warn | fatto in v571 (nel box Structure) |
| X14 | Curva persa in silenzio (XV39) → warn | fatto in v571 |
| X15 | XS07 → warn | fatto in v571 |
| X16 | XS01 stile inline → txt-meta | fatto in v571 |
| X17 | XV32 → riga rossa sotto il campo (C19) | fatto in v571 |

### SEM, DRS

| ID | Modifica | Stato |
|---|---|---|
| S01 | `{file} — {reason}` → `{file}: {reason}.` | fatto in v567 |
| S02 | `Loaded, but check:` → `Loaded, to check:` | fatto in v567 |
| S03 | `⚠ narrowed to fit` → ⓘ, info | fatto in v567 |
| S04 | Avvisi calcolati dai file (non legati alla linea della storia) | fatto in v572 (l'avviso dell'immagine; rifiuti e doppioni restano della drop, per linea) |
| D01 | `Verify how these files were read:` → info `How these files were read:` (formati) + warn `Loaded, to check:` (punti tolti) | fatto in v567 |
| D02 | × per file che regge undo/redo | fatto in v572 |
| D03 | `…for the regression!` → `…for the regression.` | fatto in v567 |
| D04 | E_g o E_U negativi: warn → error | fatto in v567 |

### GC

| ID | Modifica | Stato |
|---|---|---|
| G01 | Date: info `{file}: dates read as day/month.` + warn `{file}: {n} rows left out: their injection date does not exist.` | fatto in v567 |
| G02 | Righe senza gas → riga a parte `{file}: {n} rows with no gas value left out.` | fatto in v567 |
| G03 | Export alternativo → `How these files were read:` + `{file}: the alternative export (Inject Time, Amount in ppm).` | fatto in v567 |
| G04 | Coppie da controllare: warn alla drop zone e tooltip; nella card Integration solo `{label}: shown here, no injection times.` in grigio | fatto in v567; v645: nella card un warn, raggruppato (sotto) |
| G05 | Sempre `{n} injections in the table, {m} chromatograms`; GC12 rimanda alla card Integration | fatto in v567 |
| G06 | Un nome: `the GC software's scale (k)`; GI13 via, i rischi nominati nelle righe di GC11 | fatto in v567 |
| G07–G12 | × che non regge (GI07 GI08), righe ambra → warn compatto, "Suspicious" in un colore, "Method changed" una volta, campi rifiutati (C19) | fatto in v571 (G07: ogni box della card Integration compatto, senza ×) |
| G13 | `Light-on time is before first injection` → `Light-on at or before the first injection: no point before light-on.` | fatto in v567 (vedi nota) |
| G14 | GI35 → `Opened, to check:` + `{file}: saved by an older version without its GC table: …`, con la sua × | fatto in v567; v573: la × marca il file e regge (sotto); v588: tolto, con la calibrazione senza tabella che non si apre più (compatibilità, CLAUDE.md) |
| G15 | Results nascosta senza motivo → grigio `No rate to show: no sample's interval overlaps its injections.` sotto la card | fatto in v567 |

Nota G13: la proposta diceva "at or after"; la condizione del codice (nessuna iniezione prima dell'accensione) è "at or before", ed è quella scritta.

Trovati dopo la mappa, fatti in v571: (i) tabella GC con date ma nessun valore di gas → `no injection to read: {n} rows with an injection date and no gas value` (era "not a GC table…"; nella Calibration senza "neither… nor a GC table"); (ii) SE19 compositore SEM che non si carica → banner come C16; (iii) Calibration GC dopo un'integrazione fallita → error compatto col motivo (era "Stopped…").

### EPR, Iodometria

| ID | Modifica | Stato |
|---|---|---|
| E01 | Coppia che non si legge nominata dai file: `{stem}.DTA + {stem}.DSC: {reason}.` | fatto in v567 (nel box `Not loaded:`); da v581 la coppia resta nella lista, non disegnata, warn `Loaded, to check:` `{file}.DTA + {file}.DSC: {reason}: not plotted.` (una coppia fatta a mano che non si legge è detta allo stesso modo) |
| E02 | Mezza coppia: `{file}: its .DSC is missing: …` (e simmetrico) | fatto in v567 (nel box `Not loaded:`, `…: drop the two together.`); da v581 (U2) aspetta nella lista, warn `Loaded, to check:` `{file}: its .DSC is missing: not plotted until it is paired; drop it, or drag one onto it by its own grip.`, la nota con la sua chiave (`alone`) come quelle delle coppie GC (v573) |
| E03 | Senza MWFQ (muto) → info `{file}: no microwave frequency (MWFQ): plotted on the field measured, not at 9.5 GHz; no g axis.` | fatto in v567 |
| I01 | Coppie di colonne scartate (muto) → warn `{file}: {n} pairs of columns left out: fewer than 3 points.` | fatto in v567 |
| I02 | `none: click the plot` → `none` | fatto in v567 |
| I03 | Lettura oltre la fine della traccia, calibrazione incompleta: grigio → warn compatto | fatto in v567 |
| I04 | Meno di due standard: grigio → error compatto | fatto in v567 |

Custom non ha modifiche proprie: le prende da C01–C05.

## Fase 4 (v572): fatta

Persistenza (U3, R3): in ogni modulo gli avvisi di lettura sono note calcolate dai file presenti (`alerts.js`: `{ what, line, files }`, `notesFor`, `markSeen`; `utils.js` `notesHtml`; modkit `o.notes`); la × marca i file della sua box (`seen` nel record), in tutti gli stati della storia (`UndoStack.patch`, nessun passo), quindi regge undo e redo e si salva col progetto (una modifica da salvare, come un'etichetta). GC: i segni in memoria (`S.seen`) sostituiti dal record. Iodometria: le coppie di colonne lasciate fuori dalla tabella letta (`pairsOut`). EPR e DRS: niente più flag del modulo. X11 come sopra.

Restavano fuori, fatti in v573 (sotto): la box della finestra Calibration GC per le calibrazioni di v544–v548, gli avvisi della finestra dello standard XRPD, tre testi del motore con "—" (XE14, XE30, XE39).

## Residui della fase 4 (v573): fatti

| Cosa | Fatto |
|---|---|
| XE14 XE30 XE39 col "—" | `{fase}: where it is alone it shows n % of the intensity the fit gives it: its fraction rests mostly on peaks it shares.`; `{fase}: not detected: {perché}.` (i due punti in cui il motore lo scrive); `Not determined by the data (no esd): {parametri}: the pattern sees only a combination of {…}.` Trovato nello stesso giro e cambiato allo stesso modo: l'occupanza oltre 1 (`…alone can: a heavier species on it, …`). Golden: autorefine e stages cambiano solo in quelle stringhe (i loro dump, v572 con le stringhe sostituite, sono quelli di v573 byte per byte); gli altri tre testi non compaiono nei golden |
| Finestra dello standard XRPD (X02, R3) | Avvisi calcolati dal file dello standard presente (`xrd-html.js` `stdNotes`: scansioni, quella presa, note della sua scansione), nelle due finestre; × per file (`seen` nel record `std`, `inKeys(['std'])`), regge undo/redo e la riapertura; tolto lo standard, tolti gli avvisi. Restano della drop, nella finestra che l'ha ricevuta, il rifiuto e la riga `{n} files dropped: …` (nella box info), fino alla drop successiva, allo standard tolto o a un ripristino |
| Box della Calibration GC per v544–v548 (G14) | La × marca il file della calibrazione (`seen`, `gc-integ-model.js` `inCal`: la calibrazione della card in ogni stato della storia), senza passo; regge undo/redo, la finestra riaperta e il progetto riaperto. Golden integmodel: cambia solo la × di quella box (`data-action` al posto di `data-dismiss-alert`) |
| `seen` letto da un progetto | Tenuti solo i segni che lo sono (`alerts.js` `seenIn`, `keepSeen`: stringhe `check`, `read`, `opened`, sole o seguite da `:` e una chiave), una volta; il resto tolto. In tutti i ripristini: modkit (DRS, GC, EPR, Iodometria, Custom; in GC anche il file in coppia), XRPD (file e standard), SEM, la calibrazione GC |
| Segno legato al problema | Ogni nota può avere una `key`, il problema che nomina dove questo cambia restando il file (`alerts.js` `markOf`: `{box}:{key}`; senza key il nome della box, come in v572). La riga di una coppia GC ha `pair:{file in coppia}` o `alone`: rifatta male con un altro file, o lasciati soli i cromatogrammi, si dice di nuovo; la stessa coppia rifatta resta vista. Un segno di v572 (`check`) non nasconde più una coppia. Altri casi non ce ne sono: le altre note sono fissate dai byte del file (date, celle vuote, formati, scansioni, punti tolti, MWFQ, coppie di colonne, barra delle info SEM, ciò che ha trovato una riapertura) |

## Residui di v573 (v574): fatti

| Cosa | Fatto |
|---|---|
| Segno su un file in coppia in uno stato vecchio | GC: la × marca il file anche negli stati dove è il secondo di una coppia (`gc-model.js` `inRows`, modkit `markIn`); fino a v573 solo dove era in testa alla riga, e tornati con undo a quello stato e sciolta la coppia la sua nota tornava |
| Ordine nella box info della finestra dello standard XRPD | La riga della drop (`{n} files dropped: …`) di nuovo prima, poi le note del file (`utils.js` `notesHtml`, `lead`); in v573 dopo |
| "—" nei tooltip e nelle istruzioni | ":" o "," al suo posto: titoli delle righe del worker Rietveld, `T_TITLE` e `P_TITLE` e istruzioni GC, `RV_INFO`, `RV_STD_INFO`, `STD_INFO`, titoli delle impostazioni Rietveld, miniature SEM, chip dei grafici, composer. Golden: gcmodel, integmodel, rvmodel e stages cambiano solo in quelle stringhe (i dump di v573 con le stringhe sostituite sono quelli di v574 byte per byte). Restano il "—" che sta per un valore assente (celle, placeholder, l'opzione "—" dei ruoli di colonna), il footer e i meta della pagina |
| Maniglie dei file GC con sole tabelle | Non cambiato: voluto da v544 ("as to v543", test "tables alone: no grip"); in BACKLOG la proposta |

## Integrazione GC su richiesta (v578)

Bug 20 (risultati del "metodo precedente" mostrati dopo un cambio delle finestre): non c'è più quello stato. Una finestra cambiata resta in attesa finché si preme **Integrate** (sotto Peaks e nella finestra Calibration, una sola esecuzione); i risultati, i grafici, la calibrazione e i CSV restano quelli delle finestre applicate. Le parole della riga di stato stanno ora dove stanno quelle del Rietveld (R2): sopra la barra e il bottone, in fondo alla colonna di destra; nella finestra Calibration sotto la tabella degli standard.

| Prima (v577) | Dopo (v578) | Tipo |
|---|---|---|
| Box warn sopra il cromatogramma: `Method changed: the model and the values shown are the previous method's until this file is integrated again.` (G10) | tolto | — |
| Grigio: `Method changed: integrating again in a moment…` | tolto | — |
| — | Grigio: `The results shown come from H₂-O₂ fit 268–326 s, not from these windows.` (finestre in attesa; solo fatti, R4) | grigio |
| Grigio: `Stopped: {n} chromatograms not integrated with this method.` | `Stopped: {n} chromatograms not integrated.`, e se ci sono finestre in attesa `…; the results shown come from {finestre}, not from these windows.` | grigio |
| Grigio: `Integrating… {i} / {n} chromatograms · {file}` con la barra nella riga | la stessa frase; la barra è quella del Rietveld (`.rv-prog`) sotto la riga | grigio |
| Calibration: `Stopped: {n} chromatograms of the standards not integrated (↻ Re-integrate on the card).` | `Stopped: {n} chromatograms of the standards not integrated.` (Integrate è anche nella finestra) | grigio |
| Calibration: `Integrating the standards… ({n} left)` | in corsa la riga del lavoro (`Integrating… {i} / {n} chromatograms · {file}`); ferma `{n} chromatograms of the standards to integrate.` | grigio |
| Calibration senza standard: `No standards: each pair takes the GC software's scale (k).` | tolto: la finestra vuota mostra solo la drop zone e ciò che una drop ha detto | — |

I nomi nel box Windows hanno i pedici (`H₂-O₂ fit`, `H₂`, `O₂`; S310 com'è), anche nelle aria-label e nella riga delle finestre in attesa. Restano col nome della chiave la riga rossa di una finestra troppo corta (`The H2O2 window must start at least 5 s before it ends.`) e l'avviso di un bordo dentro un picco vicino (BACKLOG): fatti in v581, sotto.

## Decisioni dell'utente (v581)

| Cosa | Prima | Dopo (v581) | Tipo |
|---|---|---|---|
| Mezza coppia EPR (U2, E02) | error `Not loaded:` `{file}: its .DSC is missing: drop the two together.` | warn `Loaded, to check:` `{file}: its .DSC is missing: not plotted until it is paired; drop it, or drag one onto it by its own grip.` (e simmetrico); la riga resta nella lista con la sua maniglia | warn |
| Coppia EPR che non si legge (E01) | error `Not loaded:` `{stem}.DTA + {stem}.DSC: {reason}.` | warn `Loaded, to check:` `{a}.DTA + {b}.DSC: {reason}: not plotted.` (anche fatta a mano, coi nomi diversi) | warn |
| Due file EPR dello stesso tipo appaiati a mano | — | warn `{a}.DTA + {b}.DTA: two .DTA files paired: not plotted; drag a file by its own grip to pair it.` (come le due tabelle GC) | warn |
| Le note delle righe EPR | — | con la loro chiave (`alone`, `pair:{file}`): la × marca quel problema; una riga rifatta (file cambiati) riparte senza segni | — |
| Riga rossa di una finestra GC troppo corta | `The H2O2 window must start at least 5 s before it ends.` | `The H₂-O₂ window must start at least 5 s before it ends.` | riga rossa |
| Bordo di una finestra GC dentro un picco vicino | `The H2O2 window (…) reaches S264 (…), which its model has no peak for: the fit degrades there.` | `The H₂-O₂ window (…) reaches …` | warn compatto |
| GC, rate non normalizzate (m o A nell'intestazione della colonna; un valore vuoto è nessuno) | — | info compatto sotto i parametri: `No {m\|A} for {campioni}: the rates are not normalised, in µmol h⁻¹ and µmol.` | info (tolto in v585, sotto) |
| Regola del campo m o A rifiutato (0, sotto, non un numero) | `A number, at least 0.001.` | `A number, at least 0.001, or none (empty).` (vuoto è un valore; tornata com'era in v585, sotto) | riga rossa |

## Dopo (v584)

| Cosa | Prima | Dopo (v584) | Tipo |
|---|---|---|---|
| Production Rate sotto un'integrazione GC fallita (R1–R4, come (iii) per la Calibration) | warn `The GC software's table used instead of the re-integration ({card}):` `{campione}: its integration is not done yet` fino alla fine (la card non era avvisata) | subito, error compatto in testa alla card: `The GC software's table used instead of the re-integration ({card}):` + `{campione}: the integration failed: {motivo}.` (il motivo del lavoro, come nello stato della card Integration); dopo uno Stop resta il warn `…: its integration was stopped before its end` | error compatto |

## Dopo (v585)

| Cosa | Prima (v584) | Dopo (v585) | Tipo |
|---|---|---|---|
| Da dove vengono i valori di una Production Rate GC (`gc-html.js` `srcAlertsHtml`): ri-integrati, tabella tenuta e perché | info e warn con la ×, come le box dei file sotto la drop zone; la × durava fino al disegno successivo | box compatti senza ×, come gli altri avvisi nelle card (R1–R3): parlano dell'analisi della card e sono ricalcolati con lei, non di un file letto, quindi restano in testa alla card (R2) e non vanno sotto la drop zone; testi uguali | info, warn compatti |
| GC, m o A vuoto (decisione dell'utente: un campione incluso ha sempre il suo valore) | vuoto = nessuno, rate non normalizzate, info compatto `No {m\|A} for {campioni}: …` | vuoto, 0, sotto 0.001 o non un numero rifiutato: flash, `A number, at least 0.001.` in rosso sotto il campo, valore di prima, nessun passo; un campione senza valore prende 15 mg o 1 cm² (anche un progetto con null o senza il valore); l'info tolto | riga rossa |
| Integrazione GC fallita senza motivo (promessa rifiutata con nulla o un errore senza messaggio) | `The integration failed: undefined.` | `The integration failed: its workers gave no reason.` (stato della card, finestra Calibration, Production Rate) | error compatto |

## Dopo (v590)

Compatibilità, fase 4 (Rietveld): un risultato di un altro motore, o salvato prima di v590, è ricalcolato dal motore attuale ai suoi parametri salvati all'apertura del progetto (README, XRPD, punto 10).

| Cosa | Prima (v589) | Dopo (v590) | Tipo |
|---|---|---|---|
| Risultato in ricalcolo, nel box dei risultati del suo pattern | il risultato com'era salvato | `Being recomputed at its saved parameters by the current engine…` (poi il risultato ricalcolato) | grigio |
| Stato della card mentre si ricalcola (R2: dove stanno le parole di Refine) | — | `Recomputing {n} saved results at their saved parameters by the current engine: {k} of {n} done…` (uno: `Recomputing a saved result at its saved parameters by the current engine…`); tolto alla fine | grigio |
| Risultato ricalcolato, sotto i suoi valori (solo fatti, R4) | — | `Recomputed at its saved parameters by the current engine: refine again to see the run's stages and checks.` (le fasi della corsa, i suoi messaggi, il keep test, il ΔBIC e gli intervalli della forma libera non ci sono più) | grigio |
| Risultato non ricalcolabile (fasi o celle cambiate, un parametro che il modello attuale non ha, come l'ellissoide di v420) | mostrato com'era | scartato, il pattern non raffinato (`Not refined yet.`), nessun avviso (decisione del coordinatore) | — |
| Messaggi salvati come parole sole (≤ v571): di un risultato, di uno strumento di un file senza byte | warn (U4), lo strumento per le parole (INSTR_INFO) | il risultato è ricalcolato coi messaggi del motore; dello strumento non detti | — |
| Raffinamento dall'ultimo risultato con l'altra divergenza assiale | info `… (by an older version, or for another standard) …` | info `… (for another standard) …` | info |

## Dopo (v591)

| Cosa | Prima (v590) | Dopo (v591) | Tipo |
|---|---|---|---|
| Calibrazione GC di un progetto senza i suoi dati (v544–v548, senza tabella; byte non salvati): ancora tolta, non si può rifare | tolta in silenzio (v588) | sotto la drop zone del modulo, `Opened, to check:` `Calibration of {card}, {file}: its data are not in the project, so it could not be computed again: calibrate again.` (più file: `{a}, {b}: their data … so they …`; U8) | warn |
| Box `Opened, to check:` dei moduli del kit (DRS, GC, EPR, Iodometria, Custom) | i file lasciati fuori in un box a sé, la stessa intestazione due volte accanto alle note della riapertura | un box solo (R2): le note dei file, poi i file lasciati fuori e le calibrazioni, come XRPD; la × li toglie insieme | warn |
| Risultato Rietveld il cui worker fallisce (non il rifiuto del motore) nel ricalcolo all'apertura | `Being recomputed at its saved parameters by the current engine…` fino alla riapertura | riprovato una volta su un altro worker; fallito ancora, nel box dei risultati del pattern `Its saved result could not be computed again: {why}. Refine again.` (senza motivo: `its workers gave no reason`); il risultato resta nello stato, la riapertura lo ricalcola | warn compatto |
| Scansione XRPD di un pattern oltre quelle che i byte del file hanno (file letto in meno scansioni, progetto modificato a mano) | `{file}: its bytes no longer read: no such scan: its data are those the project holds.` | `…: its bytes no longer read: the file holds {n} scans, not scan {k}: its data are those the project holds.` (`one scan` per una) | warn |
| CSV di un progetto dalla lista Projects, un progetto di una versione precedente | letti subito, senza i risultati Rietveld da ricalcolare e le integrazioni GC da rifare | dopo il ricalcolo, nei worker; il bottone CSV della riga una rotella intanto | grigio (stato) |

## Dopo (v597)

| Cosa | Prima (v596) | Dopo (v597) | Tipo |
|---|---|---|---|
| Cancellazione di un progetto rifiutata dalla memoria del browser (dalla lista, dalla barra, Delete selected) | muta, una promessa rifiutata senza gestione; la scheda chiusa, le sue modifiche non salvate perse, il progetto rimasto | banner `“{project}” was not deleted: this browser's storage refused it.` (piena: `this browser's storage is full`), la scheda di nuovo al suo posto com'era: `… Its tab is back as it was.` | error (banner) |
| Rinomina dalla lista Projects rifiutata | muta, una promessa rifiutata senza gestione | banner `“{project}” was not renamed: {why}.`, la scheda col nome di prima | error (banner) |
| Import di un progetto rifiutato | muto, una promessa rifiutata senza gestione | banner `“{file}” was not imported: {why}.` | error (banner) |

## Dopo (v598)

Due finestre sullo stesso database che scrivono lo stesso record (scheda aperta o progetto salvato): vince la versione più nuova dell'app, poi la modifica più recente (decisione dell'utente). La finestra che perde tiene le sue modifiche, non salvate; nessun avviso quando perde un salvataggio automatico, uno al Save, alla chiusura della scheda e della finestra (decisione dell'utente).

| Cosa | Prima (v597) | Dopo (v598) | Tipo |
|---|---|---|---|
| Scheda in conflitto (un suo salvataggio automatico, o il Save del suo progetto, ha perso) | muta: l'ultima finestra a scrivere copriva l'altra | un punto nel colore degli avvisi accanto al nome sulla scheda; nel tooltip della scheda `… · not saved: changed in another window` (per versione: `… · not saved: saved by a newer version of DataTreat`); nessun banner | warn (segno) |
| Save di una scheda in conflitto, per tempo (ogni Save la ridice: solo Save as o Discard chiudono il conflitto) | — | banner `“{title}”: the changes made here are not saved: it was changed in another window after them. Save them as a new project to keep them.`, bottoni `Discard and load most recent save`, `Save as`, × (le tiene qui, non salvate) | warn (banner, domanda) |
| Save di una scheda in conflitto, per versione | — | banner `“{title}”: the changes made here are not saved: it was saved by a newer version of DataTreat. Save them as a new project to keep them.`, bottoni `Discard, update, and load most recent save`, `Save as and update` (l'app ricaricata nella versione nuova dopo la scelta), × | warn (banner, domanda) |
| Chiusura di una scheda in conflitto con modifiche non salvate | `Save “{title}” before closing?` | il banner del Save, per tempo o per versione; la scheda si chiude dopo l'una o l'altra scelta, × la lascia aperta | warn (banner, domanda) |
| Chiusura o ricarica della finestra con una scheda in conflitto | nessuna domanda | la domanda del browser (`beforeunload`, solo con un conflitto); restando, un banner per scheda `“{title}”: the changes made here are not saved: {it was changed in another window after them \| it was saved by a newer version of DataTreat}. Save them as a new project, or discard them, to close this window.`, bottoni `Discard and close anyway`, `Save as and close`, ×; se il browser non lascia chiudere la finestra: `Nothing is left unsaved here: this window can now be closed.` | warn (banner, domanda); info |
| Cancellazione di un progetto cambiato dopo in un'altra finestra | il progetto cancellato | `“{project}” was not deleted: it was changed in another window since.` (e `Its tab is back as it was.` se la sua scheda era aperta) | error (banner) |
| Rinomina dalla lista Projects di un progetto cambiato dopo in un'altra finestra | il nome scritto sopra | `“{project}” was not renamed: it was changed in another window since.`, la scheda col nome di prima | error (banner) |

## Dopo (v599)

Due finestre: vince il primo salvataggio, non più la modifica più recente (decisione dell'utente). Ogni finestra ricorda la revisione da cui è partita; una scrittura su una copia superata da un salvataggio dell'altra va in conflitto. I banner del conflitto restano quelli di v598, con due motivi: versione più nuova, o modifica in un'altra finestra.

| Cosa | Prima (v598) | Dopo (v599) | Tipo |
|---|---|---|---|
| Motivo "tempo" dei banner del conflitto (Save, chiusura della scheda, chiusura della finestra) | `… it was changed in another window after them.` | `… it was changed in another window since this one opened it.` (stessi bottoni: `Discard and load most recent save`, `Save as`; alla chiusura della finestra `Discard and close anyway`, `Save as and close`) | warn (banner, domanda) |
| Rinomina dalla lista di un progetto rinominato intanto in un'altra finestra | fatta se più recente | `“{project}” was not renamed: it was changed in another window since.` (solo se il nome stesso è cambiato; un salvataggio dell'altra finestra non la blocca e non la disfa) | error (banner) |
| Uscita dalla pagina con la memoria del browser chiusa (WebKit in background) e una scheda troppo grande per sessionStorage | modifiche perse in silenzio | al caricamento seguente: `“{title}”: its latest changes were lost as the page went: too large to keep while this browser's storage was closed.` | warn (banner) |
| Nuova versione dell'app all'apertura o al reload di una finestra | banner "nuova versione" qualche secondo dopo il caricamento | controllata per prima cosa, prima di leggere o scrivere: se è pronta (e nessun'altra finestra dell'app è aperta), presa e la pagina ricaricata subito, niente detto; altrimenti il banner di sempre | — |

## Dopo (v600)

La finestra delle card XRPD (Scherrer e Rietveld, e le loro finestre dello standard): il selettore `Whole` / `Partial` e, con Partial, le due linee sul grafico e i due campi (richiesta dell'utente).

| Cosa | Prima (v599) | Dopo (v600) | Tipo |
|---|---|---|---|
| Estremo della finestra battuto oltre il pattern, o a meno di 1° dall'altro estremo | — | preso al limite, il campo scosso e sotto in rosso `Within the pattern's {a}–{b}°, at least {s}° from the other end: {v} taken.`; un valore che non è un numero: scosso e rimesso com'era, nessuna riga (come gli altri campi senza limiti) | riga rossa |
| Raffinamento Rietveld su una finestra che non tocca il pattern (finestra della card, pattern di un altro intervallo) | — | nello stato della card `Refinement failed: the window, 2θ {lo}–{hi}°, lies outside {pattern}, from {a} to {b}°.`; i pattern non ancora presi non raffinati, come per ogni errore | error (stato) |
| Risultato Rietveld raffinato su una finestra | — | nel titolo dei risultati, dopo i modelli e prima delle impostazioni non di default, `window 2θ {lo}–{hi}°` (tooltip `The window this result was refined on, and the Refinement settings (Settings…) it was refined with that are not the defaults`); in rietveld_results.csv `window_from_deg` e `window_to_deg` | grigio |
| Tooltip del termine 1/2θ automatico (Settings…, Refinement) con la finestra Partial | `Here automatic gives {on\|off}: {pattern} starts at {x}°.` | `… {pattern}'s window starts at {x}°.` (nessun punto del pattern nella finestra: `… {pattern}'s window holds none of its points.`); Whole come prima | tooltip |
| Picco aggiunto a mano fuori dalla finestra (Scherrer) | — | rifiutato senza parole: fuori dalla finestra la guida non c'è e il clic non aggiunge nulla, la modalità resta attiva; un picco aggiunto prima e ora fuori è lasciato fuori finché lo è | muto |
| Pattern fuori dalla finestra sul grafico | — | banda grigia su ciascun lato, le due linee magenta trascinabili (fisse durante un raffinamento), `window` nella leggenda | — |

## Dopo (v602)

Le forme libere dette col loro nome, mai con la chiave dello stato (richiesta dell'utente); la finestra delle card XRPD scelta in un menu, i suoi due campi sempre presenti (richiesta dell'utente); le linee della finestra Rietveld su un pattern raffinato (bug segnalato dall'utente). Le parole del motore restano le sue (il suo id, rv-2, e il suo hash invariati): la card le dice col nome della forma.

| Cosa | Prima (v601) | Dopo (v602) | Tipo |
|---|---|---|---|
| Forma libera nei messaggi di un risultato Rietveld (non sostenuta dai dati, non raffinata, presa dall'ultimo risultato, tenuta isotropa dall'ultimo risultato) | `{phase}: the free shape (sqbox) …`, `(ellcyl)`, `(rhombdod)`: la chiave interna | `{phase}: the free shape (square-based box) …`, `(elliptic cylinder)`, `(rhombic dodecahedron)`: il nome, come nella lista delle impostazioni e nella riga dei modelli; anche nei risultati salvati da v601 | info, warn compatti |
| Nota sotto il grafico delle dimensioni (Results, per campione) con una forma libera | `Free shape: its dimensions, each measured one with its esd (dimensions not told apart, their mean): …` | `… (dimensions not told apart, their mean; a cube, an octahedron or a rhombic dodecahedron, its edge): …`; il grafico mostra lo spigolo solo, le dimensioni derivate (vertex to vertex, long diagonal, face to face) restano nei risultati e in rietveld_results.csv | grigio |
| Finestra delle card Scherrer e Rietveld e delle finestre dello standard: il controllo | due chip `Whole` e `Partial`; i due campi solo con Partial | un menu `Whole` / `Partial` (tooltip `Whole: the whole pattern, its range in the fields below. Partial: the part between two 2θ, set by dragging its two lines on the plot or typed in the fields below`); sotto, i due campi sempre presenti, disabilitati con Whole e con l'intervallo del pattern, con Partial gli estremi della finestra (tooltip `The window's {low\|high} end (°2θ), typed while it is Partial; while Whole, the pattern's`); linee e bande sul grafico solo con Partial | — |
| Linee della finestra sul grafico Rietveld di un pattern raffinato (larghezze dei picchi misurate) | non disegnate: i segni dei picchi della tabella le toglievano dal grafico (passando a un altro pattern e tornando, scegliendo Partial su un risultato, riaprendo il progetto) | disegnate in ogni caso, accanto al segno del picco scelto | — |

## Dopo (v603)

Scherrer con CIF: tolta la regola Kα2 di v576–v577 (decisione dell'utente: i picchi li sceglie l'utente; ogni picco della lista prende le riflessioni a λ entro la sua tolleranza, un Kα2 risolto come ogni altro, e la × lo toglie).

| Cosa | Prima (v602) | Dopo (v603) | Tipo |
|---|---|---|---|
| Regola sotto la tabella dei picchi | `hkl: the reflections of {species} at λ {λ} Å within 0.5 FWHM of a peak's 2θ, 0.1° at least[; {u} of {n} peaks unassigned, left out of its sizes]; {k} of {n} peaks at a reflection's Kα2 (λ {λ2} Å), the nearest line within {its\|their} tolerance, with a taller peak below at that reflection's λ: named so and left out of its sizes, as {it\|each} repeats its Kα1 peak.` | senza la parte Kα2: `hkl: … 0.1° at least[; {u} of {n} peaks unassigned, left out of its sizes].` | grigio |
| Colonna hkl della tabella, `Peak_hkl_` di peaks.csv | `(hkl) Kα2`, tooltip `Calculated 2θ at Kα2: {2θ}°` | mai; `(hkl)` col tooltip `Calculated 2θ: {2θ}°`, o `unassigned` | — |
| Info della card (i) | il paragrafo sulla Kα2 (`Where λ is a tube's Kα1 or Kα mean … is named (hkl) Kα2 …`) | tolto; al suo posto `Every peak of the table is named so, a resolved Kα2 peak too: its × takes it out of the table and the sizes.` | testo |

## Dopo (v604)

File i cui byte il browser non conserva più, caricati di nuovo (richiesta dell'utente): lo stesso file riprende i suoi byte, la sua analisi resta com'era (nessun passo della cronologia, nessun calcolo rifatto, la scheda non diventa non salvata, i record della scheda e del progetto nella loro revisione); fino a v603 era rifiutato come `Already loaded, not loaded again:`. Lo stesso file: il nome, e i byte che il lettore del modulo legge come i dati che il progetto conserva (il pattern XRPD, lo spettro DRS ed EPR, le iniezioni della tabella GC); le immagini SEM e i cromatogrammi grezzi GC, di cui il progetto non conserva i dati, per un hash dei byte che il progetto tiene accanto (l'id dell'immagine; la chiave dei risultati dell'integrazione: senza risultati non si possono dire gli stessi, e restano rifiutati). Iodometria e Custom non conservano di un file che i byte: senza byte il file è lasciato fuori all'apertura come prima, e caricato di nuovo è un file nuovo.

Nessuna riga informativa nuova nel box della drop: basta l'avviso che si aggiorna (la riga del file esce da `Opened, to check:`, il box va via quando non ne resta nessuna; in SEM l'immagine torna nella lista, al suo posto), e un'intestazione nuova uscirebbe dal vocabolario approvato (U7).

| Cosa | Prima (v603) | Dopo (v604) | Tipo |
|---|---|---|---|
| Banner dei file non più salvati (C09): progetto aperto, scheda risvegliata, export dalla lista | `“{title}”: {n} of its files are not stored in this browser any more: {it opens \| it comes back \| the file holds them} without their bytes.` | `… without their bytes; load them again to take their bytes back.` (uno: `… without its bytes; load it again to take its bytes back.`) | banner |
| Banner delle schede all'avvio | `Your open tabs: {n} of their files are not stored in this browser any more: they come back without their bytes.` | `…; load them again to take their bytes back.` (uno: `…; load it again to take its bytes back.`) | banner |
| Download di un file senza byte | `“{file}”: its original bytes are not stored in this browser any more: it cannot be downloaded.` | `…: it cannot be downloaded; load it again to take its bytes back.` | banner |
| `Opened, to check:` di un file senza byte (U8: XRPD, standard compreso, DRS, GC, EPR) | `{file}: its bytes are not stored: its data are those the project holds.` | `{file}: its bytes are not stored: its data are those the project holds; load it again to take its bytes back.` (byte che non si leggono più: com'era) | warn |
| `Opened, to check:` delle immagini SEM senza byte (C07) | `{n} files left out: their stored bytes no longer read.` | `…; load them again to take them back.` (una: `…; load it again to take it back.`), dove tutte quelle lasciate fuori sono senza byte; tenute nello stato al loro posto, nella lista e nel gruppo | warn |
| Lo stesso file caricato di nuovo | `Already loaded, not loaded again:` `{file}.` | nessun avviso: riprende i byte, la sua riga esce da `Opened, to check:` | — |
| Un file con lo stesso nome e altro contenuto | `Already loaded, not loaded again:` `{file}.` | com'era, senza motivo (R4: il doppione si dice col nome solo) | info |
| Drop misto (file da riprendere, doppioni, file nuovi) | tutti i nomi già caricati rifiutati | ognuno a modo suo: ripresi, rifiutati, caricati (solo i nuovi sono un passo e una modifica) | — |

## Dopo (v605)

Perché una forma libera non è tenuta, detto in parole che il lettore può pesare (richiesta dell'utente): le frasi sono del motore (`xrd-rietveld.js` `shapeRejected`, `SHAPE_NAME`), il suo id rv-3; i numeri dei risultati invariati, un risultato di rv-2 ricalcolato all'apertura (i messaggi quelli nuovi). La card non riscrive più le chiavi (il rimedio di v602 tolto: il motore dice il nome).

| Cosa | Prima (v604 e precedenti) | Dopo (v605) | Tipo |
|---|---|---|---|
| Forma libera non sostenuta, decisa sulle prove brevi, nessuna migliore dell'isotropa (es. un box su una sfera) | `{phase}: the free shape (box) is not supported by the data (its gain over the isotropic size, about -3204.1 χ²_ν from the trial shapes, needs over 13.2 for its Laue class): the isotropic size is kept.` | `{phase}: the free shape (box) is not supported by the data: refined briefly, none of its trial shapes fits the pattern as well as the isotropic size. The isotropic size is kept.` (nessun numero) | info compatto |
| Idem, guadagno positivo sotto metà della soglia | `… (its gain over the isotropic size, about 2.2 χ²_ν from the trial shapes, needs over 13.2 for its Laue class): …` | `…: refined briefly, its trial shapes lower χ² by at most 2.2 times the isotropic fit's χ²_ν, under half the 13.2 its Laue class needs to stand above noise, so none was refined further. The isotropic size is kept.` (`by at most 2.2` senza `times …` quando il χ²_ν dell'isotropa è 1 o meno) | info compatto |
| Forma raffinata fino in fondo, guadagno sotto la soglia | `… (its gain over the isotropic size, 9.8 χ²_ν, needs over 16.1 for its Laue class): …` | `…: it lowers χ² by 9.8 times the isotropic fit's χ²_ν, where its Laue class needs over 16.1 to stand above noise. The isotropic size is kept.`; guadagno nullo o negativo: `…: it fits the pattern no better than the isotropic size. …` | info compatto |
| Guadagno sopra la soglia, controllo per riga scattato, ΔBIC non sotto −10 | `… (its gain over the isotropic size, 20.0 χ²_ν, passes the 16.1 its Laue class needs, but the fit misses some lines (the per-line check) and its ΔBIC, -4, is not under −10): …` | `…: it lowers χ² by 20.0 times the isotropic fit's χ²_ν, over the 16.1 its Laue class needs to stand above noise, but the fit misses some lines (the per-line check), so its ΔBIC must be under −10 as well, and it is −4. The isotropic size is kept.` | info compatto |
| Forma tenuta isotropa dall'ultimo risultato (gruppo Free shape tenuto) | `… which kept the isotropic size: held so (the shape ticked), not searched again.` | `… which kept the isotropic size: kept so and not searched again, as Free shape is held (Settings…, Start).` | info compatto |
| Forma non raffinabile | `{phase}: the free shape (…) could not be refined; the isotropic size is kept.` | `{phase}: the free shape (…) could not be refined: the isotropic size is kept.` | warn compatto |
| Nome della forma in tutti questi messaggi | la chiave del motore, sostituita dalla card col nome (v602) | il nome scritto dal motore (`SHAPE_NAME`, lo stesso della pagina, del worker e della vista 3D) | — |

## Dopo (v606)

La selezione dei CIF della card Scherrer come la lista Phases della card Rietveld, con lo stesso codice (richiesta dell'utente: `xrd-phases.js`). Al posto del selettore (none, i CIF della scheda, `Add CIF…`): la lista dei CIF della card, un pulsante tondo per il campione mostrato.

| Cosa | Prima (v605) | Dopo (v606) | Tipo |
|---|---|---|---|
| CIF che non si legge (Scherrer) | sotto il selettore `Not added: {file}: {why}.` | sotto la lista Phases, stesso testo (più file: `Not added:` e una riga ciascuno, come la Rietveld) | error (box compatto) |
| Scelta del CIF del campione | selettore, tooltip `The sample's CIF, one or none: its species, whose reflections name its peaks and by which the Results chart its sizes` | pulsante tondo di ogni riga, nome `This sample's CIF: {phase}`, tooltip `… by which the Results chart its sizes. The one chosen, clicked again: none` | tooltip |
| × di un CIF (Scherrer) | — | nome `Remove {phase}`, tooltip `Remove the CIF: the samples that have it are left with none`; i campioni che lo avevano restano senza | tooltip |
| + CIF (Scherrer) | — | tooltip `Add phases from CIF files: a click selects them (where the tab's other cards have CIFs, a menu offers them first), or drop them anywhere on Phases`; il menu: `CIF files…` e i CIF delle altre card che la lista non ha | tooltip |
| Card senza CIF (Scherrer) | `none` nel selettore | la drop zone della lista, `Drag here CIF files, or click to select them.` (come la Rietveld) | grigio |

## Dopo (v607)

Scherrer con CIF e λ alla media Kα di un tubo (Cu Kα, scelta dell'utente): ogni riflessione prende i picchi dal suo 2θ a Kα1 al suo 2θ a λ, con la tolleranza del picco a ciascun estremo. A ogni altra λ come prima.

| Cosa | Prima (v606) | Dopo (v607) | Tipo |
|---|---|---|---|
| Regola sotto la tabella dei picchi, λ alla media Kα | `hkl: the reflections of {species} at λ {λ} Å within 0.5 FWHM of a peak's 2θ, 0.1° at least[; …].` | `hkl: the reflections of {species} between Kα1 {λ1} Å and λ {λ} Å (the Kα mean) within 0.5 FWHM of a peak's 2θ, 0.1° at least[; {u} of {n} peaks unassigned, left out of its sizes].` | grigio |
| Tooltip della colonna hkl, λ alla media Kα | `Calculated 2θ: {2θ}°` | `Calculated 2θ, Kα1 to Kα mean: {2θ a Kα1}–{2θ a λ}°` (più riflessioni separate da virgola) | tooltip |
| Info della card (i) | — | aggiunta `Where λ is a tube's Kα mean (Cu Kα), each reflection takes the peaks from its 2θ at Kα1 to its 2θ at λ, within that tolerance at either end, as a resolved Kα1 peak sits at the first and an unresolved doublet's top between the two.` | testo |

## Dopo (v608)

Scherrer: smoothing e SNIP di nuovo in punti, accanto il °2θ che coprono (richiesta dell'utente); un pulsante **Settings…** che apre una finestra con i parametri usati di rado, Window, K e λ, ognuno col suo chip all / one. Rietveld: la Window nella finestra **Settings…**, sua prima sezione (richiesta dell'utente). La finestra è lo stesso codice nelle due card (`xrd-setmodal.js`).

| Cosa | Prima (v607) | Dopo (v608) | Tipo |
|---|---|---|---|
| Etichette delle larghezze Scherrer (campioni e standard) | `Smoothing width (°2θ)`, `Baseline SNIP width (°2θ)` | `Smoothing width (pts)`, `Baseline SNIP width (pts)` (predefiniti 20 e 400; lo standard 0 e 400) | — |
| Accanto al valore, nel campo | i punti, `≈ 19 pts`, `≈ 385 pts` | il °2θ al passo del pattern mostrato, `≈ 0.26°`, `≈ 5.2°` (due cifre); `off` con 0 | grigio |
| Tooltip di quel testo | `{n} steps at the step of {pattern}, {step}°`; `{n} steps across, {K} points on each side at …` | `{w}° across at the step of {pattern}, {step}°`; `{w}° across, {K} points on each side at …` | tooltip |
| Tooltip dei campi | `The smoothing box's width, in °2θ (0: none); beside it, the points it spans …`; `The SNIP baseline's width, in °2θ: …` | `… in points of the pattern (0: none); beside it, the °2θ it spans at the step of the pattern on show`; `The SNIP baseline's width, in points of the pattern: each point is compared with the curve up to half as many points on either side; …` | tooltip |
| Intestazioni di diffractograms.csv e standard.csv | `Smoothed_{s} (w=0.25°)`, `SNIP_background_{s} (W=5°)` | `Smoothed_{s} (w=20 pts)`, `SNIP_background_{s} (W=400 pts)` | — |
| Progetto salvato da v511 a v607 (larghezze in °2θ) | lette | non lette (un'altra impostazione), i punti predefiniti, nessun avviso | — |
| Pulsanti della card Scherrer | `+ Add peak` e `Instrumental standard…` affiancati | `+ Add peak` largo quanto la colonna, sotto `Settings…` (tooltip `The settings used less often: the window the peaks are searched in, the shape factor K and the wavelength λ`) e `Instrumental standard…`, metà ciascuno | — |
| Finestra Settings della card Scherrer | — | titolo `Settings`; sotto, `Under one, the values are the sample on show's: {sample} ({k} of {n}). Under all, every sample's.` (senza file: `No sample yet: the values every sample loaded starts from.`); Window, K, λ col loro chip; `Done` | grigio |
| Finestra Settings della card Rietveld (campioni e standard) | `What Refine refines, on each phase. A change applies to the next refinement.` (lo standard: `… on each phase of the standard. …`) | `What Refine refines: the patterns' window, each phase. …` (lo standard: `… the standard's window, its phase. …`); la Window la sua prima sezione | grigio |
| Tooltip di `Settings…` (Rietveld) | `What Refine refines, for each phase, and where it starts` (lo standard: `… on the standard's phase, …`) | `What Refine refines: the patterns' window, each phase, and where it starts` (lo standard: `… the standard's window, its phase, …`) | tooltip |

## Dopo (v609)

La finestra dello standard della card Scherrer fatta come la card, dove si applica (richiesta dell'utente): lo stesso markup, gli stessi parametri senza i chip all / one (un solo file), il fit di Caglioti al posto dei CIF, **+ Add peak** a tutta larghezza e sotto **Settings…** con la sola Window (niente K, λ, CIF: lo standard non dà dimensioni).

| Cosa | Prima (v608) | Dopo (v609) | Tipo |
|---|---|---|---|
| Window della finestra dello standard Scherrer | tra i suoi parametri | nella sua finestra `Settings: instrumental standard`, sola, senza chip; il pulsante `Settings…` (tooltip `The settings used less often: the window the peaks are searched in`) sotto `+ Add peak` | — |
| Info della finestra dello standard (i) | `… with parameters of its own. Its peaks' FWHM are fitted with the Caglioti function, … Its smoothing and SNIP widths, as a card's, are points of its pattern. Its Window, among its parameters (a card's is in its Settings…), …` | `… laid out as a card is, with parameters of its own: the card's smoothing and SNIP widths (points of its pattern) and peak search, with no all / one (one file); under them, where a card has its CIFs, its peaks' FWHM fitted with the Caglioti function, … + Add peak places a peak by hand, as on a card. Settings… under it opens, as a card's, its Window: … No shape factor K, wavelength or CIF: it sizes nothing, its widths are the instrument's. …` | testo |

## Dopo (v610)

Lo standard Scherrer non dà dimensioni (richiesta dell'utente): da standard.csv tolta la dimensione di Scherrer delle sue larghezze, calcolata con K 0.9 e Cu Kα1 fissi qualunque fosse il suo tubo; con lei, nelle sue impostazioni, K e λ (in uno stato salvato fino a v609 non letti).

| Cosa | Prima (v609) | Dopo (v610) | Tipo |
|---|---|---|---|
| Colonne dei picchi di standard.csv | `Peak_2Theta_{s}`, `Peak_RelIntensity_{s}`, `Peak_FWHM_deg_{s}`, `Peak_FWHM_sigma_deg_{s}`, `Peak_Size_nm_{s}` | le stesse senza `Peak_Size_nm_{s}`; le altre celle come prima | — |

## Dopo (v611)

La finestra dello standard della card Rietveld fatta come la card, dove si applica (richiesta dell'utente): era già lo stesso markup (grafico, fasi e struttura accanto, risultati, finestra Settings con ciò che vale per uno standard); restavano i pulsanti, ora quelli della card che valgono per un solo file, uno per riga.

| Cosa | Prima (v610) | Dopo (v611) | Tipo |
|---|---|---|---|
| Pulsanti della finestra dello standard Rietveld | `Refine`, `Settings…`, `Clear` in una riga di tre | gli stessi, uno per riga, larghi quanto la colonna (i primi di ciascuna riga della card: `Refine all`, `Instrumental standard…`, `Clear all` non vi si applicano) | — |
| Info della finestra dello standard Rietveld (i) | `The instrumental standard's own Rietveld refinement: one file …` | `The instrumental standard's own Rietveld refinement, laid out as a sample card is: one file …`; dopo la lista delle fasi: `Under the phases and the structure, the card's buttons that apply to one file, one to a row: Refine, Settings… and Clear.` | testo |

## Dopo (v612)

Il lotto del LaB₆ incorporato dello standard Rietveld si sceglie (richiesta dell'utente): SRM 660a, 660b o 660c, predefinito 660b (fino a v611 solo 660c). Un progetto salvato prima apre con 660b; un risultato raffinato su un altro lotto resta, disegnato sulla cella del suo lotto, e la sua riga lo dice.

| Cosa | Prima (v611) | Dopo (v612) | Tipo |
|---|---|---|---|
| Nome della fase incorporata (lista, struttura, Settings, CSV) | `LaB₆ (NIST SRM 660c)` | `LaB₆ (NIST SRM {lotto})`, predefinito `LaB₆ (NIST SRM 660b)` | — |
| CIF scaricato della fase incorporata | `LaB6_NIST-SRM-660c.cif` | `LaB6_NIST-SRM-{lotto}.cif` | — |
| Settings dello standard, sezione del LaB₆: nuova prima riga | — | `LaB₆ lot` con `SRM 660a`, `SRM 660b`, `SRM 660c`; tooltip `The NIST SRM 660 lot of the standard's LaB₆, its certified cell held in its refinement (a at 22.5 °C): 660a, 4.1569162(97) Å; 660b, 4.15691(8) Å; 660c, 4.156826(80) Å. A result refined on another lot keeps it, and says it` | tooltip |
| Dettagli della struttura del LaB₆ | `built in, the standard's certified cell` | `built in, the certified cell of its lot: a = 4.15691(8) Å at 22.5 °C` (la cella del lotto scelto) | grigio |
| Riga sopra i risultati dello standard (cosa raffina / con cosa è stato raffinato) | i modelli della fase, senza nome | preceduti da `LaB₆ (NIST SRM {lotto}): `, il lotto del risultato o, senza risultato, quello scelto | grigio |
| Info della card Rietveld (i) | `… against the built-in LaB₆ (NIST SRM 660c, a = 4.156826 Å, held fixed) …` | `… against the built-in LaB₆ (NIST SRM 660b, or the lot 660a or 660c chosen in its window's Settings…: its certified a held fixed) …` | testo |
| Info della finestra dello standard (i) | `the built-in LaB₆ (NIST SRM 660c)`; `LaB6_NIST-SRM-660c.cif`; `Its cell is held at the CIF's (a certified standard's)` | `the built-in LaB₆ (NIST SRM 660, in the lot its Settings… choose: 660b, 660a or 660c)`; `LaB6_NIST-SRM-660b.cif for 660b`; `… (a certified standard's: the built-in LaB₆'s at its lot's certified a, which its structure gives)`; tra le Settings `the built-in LaB₆'s lot, first in its section (SRM 660a, 660b or 660c; 660b by default)`; poi `A result refined on another lot than the one chosen keeps it, as a result keeps its settings: drawn on that lot's cell, its line naming it, its profile still the samples'; the next Refine refines on the lot chosen. A project saved before the lots were offered opens with 660b, its result refined on 660c kept so.` | testo |

## Dopo (v613)

Scherrer con CIF: la tolleranza dell'assegnazione da metà a 1,5 volte la FWHM del picco, 0,1° almeno (richiesta dell'utente); alla media Kα l'intervallo di v607 allargato di altrettanto.

| Cosa | Prima (v612) | Dopo (v613) | Tipo |
|---|---|---|---|
| Regola sotto la tabella dei picchi | `hkl: the reflections of {species} {at λ {λ} Å \| between Kα1 {λ1} Å and λ {λ} Å (the Kα mean)} within 0.5 FWHM of a peak's 2θ, 0.1° at least[; {u} of {n} peaks unassigned, left out of its sizes].` | `… within 1.5 FWHM of a peak's 2θ, 0.1° at least[; …].` | grigio |
| Info della card (i) | `… those within half a peak's FWHM of its 2θ (0.1° at least) …` | `… those within 1.5 times a peak's FWHM of its 2θ (0.1° at least) …` | testo |

## Dopo (v615)

Cromatogrammi grezzi GC (`_TCD.csv` di Soprane): l'asse dei tempi ricostruito dal file con le regole concordate con l'utente (`gc-tcd-read.js`, fuori dal motore, il suo id tcd-2). L'export scrive la colonna dei tempi del primo cromatogramma per tante righe quante ne ha il più lungo: oltre la fine del primo il tempo è sbagliato (da 0 di nuovo, o zeri e poi da 0,2), i dati giusti. Ciò che la lettura dice va in `Loaded, to check:` (warn, R4: `{file}: {cosa}: {conseguenza}.`), righe come le conta il file (da 1), colonne come le conta il file (il tempo la 1), intervalli raggruppati, le migliaia separate da uno spazio stretto: sotto la drop zone del modulo (la × marca il file), nella box `Raw chromatograms to check:` della card Integration (compatta, senza ×, come gli errori dei file che non si leggono, lì in `Raw chromatograms that could not be read:`) e sotto la drop della finestra Calibration che li carica, nel suo box `Loaded, to check:` tra `Not loaded:` e `Already loaded, not loaded again:`.

| Cosa | Prima (v614) | Dopo (v615) | Tipo |
|---|---|---|---|
| Tempo da 0 di nuovo (o zeri) dopo la fine del primo cromatogramma, senza 3 righe coerenti fino alla fine | rifiutato, `Not loaded:` `{file}: raw chromatograms that cannot be read: The time does not increase at line {n} ({t} s).` | caricato, il tempo ricostruito (l'ultimo affidabile + n passi), niente detto (il difetto dell'export) | — |
| Righe col tempo fuori passo, non un numero, vuoto, o righe vuote, seguite da 3 righe coerenti (anche prima dell'inizio, se il tempo è un numero; un'intestazione no) | tempo non un numero: saltate in silenzio; un numero fuori passo: il file rifiutato | lasciate fuori (tutte le colonne): `{file}: lines {a}–{b}, their time out of step: left out.` (una: `line {a}, its time out of step: left out.`; `their time not a number`, `their time blank`, `empty`) | warn |
| Salto in avanti di un numero intero di passi seguito da 3 righe coerenti | caricato in silenzio | preso, un buco nel tempo: `{file}: line {n}, the time jumps from {a} to {b} s: a gap of {k} points in every chromatogram.` (non detto dove i punti che mancano sono le righe lasciate fuori) | warn |
| Punto non un numero, o vuoto con un valore dopo, in una colonna | NaN in silenzio | NaN: `{file}: column {c}, line {n}: "{testo}", not a number: the point left out.` (vuoto: `blank`; più righe: `lines {a}–{b}: not numbers: the points left out.` / `…: blank: the points left out.`); una colonna che finisce prima (vuota fino in fondo) niente | warn |
| Più di 8 note in un file | — | le prime 7, poi `{file}: further on, from line {n}: {k} more lines left out, {m} more points left out, {g} more gaps in the time.` (solo le parti che ci sono) | warn |
| Rifiuti del lettore (`Not loaded:` `{file}: raw chromatograms that cannot be read: {motivo}`, nella card Integration `{file}: {motivo}`) | `Not a text.`, `The file is empty.`, `No numeric data: time in the first column, one column per chromatogram.`, `Only one column: no chromatogram after the time.`, `The time does not increase at line {n} ({t} s).`, `No chromatogram: the columns after the time are blank.` | minuscoli, con cosa e dove: `not a text.`, `the file is empty.`, `no numeric data: no line has a number in its first column, the time.`, `no regular time: only line {n} has a number in its first column, the time.`, `no regular time: in the first column (lines {a}–{b}) the time never increases from one line to the next.`, `no regular time: no 3 lines in a row whose times, in the first column (lines {a}–{b}), are a step apart ({dt} s, the median step).`, `no chromatogram: only one column, the time.`, `no chromatogram: columns 2–{n}, after the time, hold no number.` | error |

## Dopo (v616)

Cromatogrammi grezzi GC, decisioni dell'utente sulle domande di v615. La ripartenza di Soprane riconosciuta dalla sua firma: sulla riga dopo l'ultimo valore del primo cromatogramma (la sua ultima cella non vuota) un tempo che non va avanti; da lì alla fine la coda, ricostruita (l'ultimo affidabile + n passi), senza parole e senza mai cercare un ritorno (fino a v615 un primo cromatogramma più corto della metà del più lungo vedeva il tempo ripartito risalire alla griglia: le righe in mezzo lasciate fuori e dette, quelle dopo ai tempi sbagliati; uno di 1 o 2 punti, le sue righe lasciate fuori e tutti i tempi spostati). Una seconda sequenza di tempi regolare altrove è un rifiuto che nomina la sua riga. Ciò che la lettura lascia fuori è detto in una riga sola per file (`Loaded, to check:`, R4, nei tre posti di v615), per tipo i primi 3 posti e quanti altri; i cromatogrammi col numero della card Integration e la colonna del file. Id del motore tcd-3: un file già accettato col primo cromatogramma corto si legge ora diverso (README, GC).

| Cosa | Prima (v615) | Dopo (v616) | Tipo |
|---|---|---|---|
| Ripartenza dopo un primo cromatogramma più corto della metà del più lungo, o di 1–2 punti | `{file}: lines {a}–{b}, their time out of step: left out.` e i tempi dopo spostati | caricato, i tempi sulla griglia, niente detto | — |
| Righe lasciate fuori, salti, punti non numeri o vuoti prima dell'ultimo valore di una colonna | una riga per caso (`{file}: lines {a}–{b}, their time out of step: left out.`, `{file}: line {n}, the time jumps from {a} to {b} s: a gap of {k} points in every chromatogram.`, `{file}: column {c}, line {n}: "{testo}", not a number: the point left out.`…), oltre 8 le prime 7 e `{file}: further on, from line {n}: …` | una riga per file: `{file}: {n} lines left out ({a}–{b}, {c}, {d}, and {k} more), {g} gaps in the time (line {n}, {p} points; …), {m} points left out (chromatogram {N} (column {M}): lines {a}–{b}, {c}; chromatogram …; and {k} more).` (solo le parti che ci sono; singolari `1 line`, `1 gap`, `1 point`, `line {n}`) | warn |
| Seconda sequenza di tempi regolare (3 righe a un passo fuori dalla griglia) lontano dalla fine del primo cromatogramma, seguita o no da un ritorno | lasciata fuori e detta, o coda ricostruita in silenzio | rifiutato, `Not loaded:` `{file}: raw chromatograms that cannot be read: a second time sequence from line {n} ({a} s after {b} s), not where the first chromatogram ends: an export this reader does not know.` (nella card Integration `{file}: a second time sequence…`) | error |

## Dopo (v617)

I CIF della card Scherrer (richiesta dell'utente): in una lista vuota il primo CIF aggiunto (da solo o il primo di più) va a ogni campione, gli altri a nessuno; un CIF aggiunto a una lista che ne ha già va a nessuno. Una riga None in cima alla lista, col suo pulsante tondo: una sola scelta per campione, un CIF o None (fino a v616 il CIF scelto, cliccato di nuovo o con Spazio, lasciava il campione senza).

| Cosa | Prima (v616) | Dopo (v617) | Tipo |
|---|---|---|---|
| Pulsante tondo di un CIF (Scherrer), tooltip | `The sample's CIF, one or none: its species, whose reflections name its peaks and by which the Results chart its sizes. The one chosen, clicked again: none` | `The sample's CIF: its species, whose reflections name its peaks and by which the Results chart its sizes; None, no species` | tooltip |
| Riga None (Scherrer) | — | in cima alla lista, `None`, nome del pulsante `This sample's CIF: None`, tooltip della riga `None: the sample has no species; its peaks are listed, not named, and the Results do not chart it`; niente download né × | tooltip |
| × di un CIF (Scherrer), tooltip | `Remove the CIF: the samples that have it are left with none` | `Remove the CIF: the samples that have it are left with None` | tooltip |

## Dopo (v618)

GC, richiesta dell'utente: i file si guardano prima di dare un errore, l'errore riguarda il formato e non il nome; nella finestra Calibration la stessa lista dei file della scheda GC, più file, accoppiamento automatico e a mano. Ogni file è una tabella GC o cromatogrammi grezzi per ciò che contiene; le coppie si fanno per nome (la convenzione `_TCD`), altrimenti per conteggio (tante iniezioni quanti cromatogrammi, i soli due di quel conteggio), con la stessa funzione nella scheda e nella finestra (`gc-pair.js` pairUp); a mano trascinando un file per la sua maniglia (la stessa della scheda): i cromatogrammi su una tabella di un altro conteggio sono rifiutati con un banner, e un file accoppiato o separato a mano non è più accoppiato da una drop. Ciò che la drop non accoppia si dice nel box `Loaded, to check:` (R4) fino alla drop successiva o alla sua ×, prima delle note dei file (modkit.js `said`, `check`); nella finestra nel suo box `Loaded, to check:` tra `Not loaded:` e `Already loaded, not loaded again:`.

| Cosa | Prima (v617) | Dopo (v618) | Tipo |
|---|---|---|---|
| File né tabella GC né cromatogrammi | scheda: `Not loaded:` `{file}: not a GC table: no injection date and H₂ or O₂ column under a header.`; finestra: `{file}: neither raw chromatograms nor a GC table: no injection date and H₂ or O₂ column under a header.` | in entrambe `{file}: neither a GC table (no injection date and H₂ or O₂ column under a header) nor raw chromatograms (its first lines not all numbers).` | error |
| Tabella e cromatogrammi di nomi non legati, tanti quanti | scheda: due righe, i cromatogrammi `raw chromatograms with no table`; finestra: ognuno `{file}: … waits here for it.` | accoppiati, niente detto | — |
| Un conteggio che più tabelle o più file di cromatogrammi hanno | — | nessuno accoppiato: `{a}, {b}, {c}: {n} injections or chromatograms each, which table goes with which raw chromatograms cannot be told: not paired; drop one pair at a time, or drag a file by its own grip onto its partner.` | warn |
| La sola tabella e i soli cromatogrammi rimasti, di due conteggi | — | non accoppiati: `{tabella} + {cromatogrammi}: {n} injections in the table, {m} chromatograms: not paired; drag a file by its own grip onto its partner.` | warn |
| File che aspetta il suo compagno nella finestra Calibration | `Not loaded:` `{file}: raw chromatograms without their GC table: drop the table too, the same name without _TCD (.csv or .txt); this file waits here for it.` (e `{file}: a GC table without its raw chromatograms: drop them too, the same name with _TCD; this file waits here for them.`), in attesa nella finestra, lasciato alla chiusura | caricato, nella lista, segnato in attesa (titolo `raw chromatograms waiting for their GC table: left out of the standards until paired`, `a GC table waiting for its raw chromatograms: …`), salvato con la calibrazione; alla drop `Loaded, to check:` `{file}: raw chromatograms ({n} chromatograms) without their GC table: waiting for it, left out of the standards; drop it too, or drag a file by its own grip onto its partner.` (e la tabella: `{file}: a GC table ({n} injections) without its raw chromatograms: waiting for them, …`) | warn |
| Coppia a mano di due conteggi (scheda e finestra) | scheda: accoppiati, detto nella card Integration | rifiutata, niente cambia, banner `“{tabella}” + “{cromatogrammi}”: {n} injections in the table, {m} chromatograms: not paired; they must be as many.` | error (banner) |
| Due tabelle, o due file di cromatogrammi, accoppiati a mano nella finestra | — | rifiutati, banner `“{a}” + “{b}”: two GC tables: not paired; a GC table pairs with raw chromatograms.` (`two files of raw chromatograms`); nella scheda come prima | error (banner) |
| Calibrazione di v544–v548 (cromatogrammi senza tabella) alla riapertura | `Opened, to check:` `Calibration of {card}, {file}: its data are not in the project, so it could not be computed again: calibrate again.` | i cromatogrammi in attesa della tabella, i livelli tenuti; niente detto | — |

## Dopo (v619)

I campi numerici di tutta l'app uguali (richiesta dell'utente, CLAUDE.md): un solo lettore (`textdata.js` fieldNum: `.` o `,` decimale, nessun separatore delle migliaia, un intero senza punto né virgola) e un solo modo di prenderli (`utils.js` takeNum: su Invio o uscendo dal campo, il valore preso riscritto nel formato dell'app, `.2` → `0.2`, `1,5` → `1.5`; un valore rifiutato: il campo scosso, la sua regola in rosso sotto dove ne ha una, il valore di prima). Tutti campi di testo (le frecce dei number input non ci sono più). Le parole dei rifiuti restano quelle di C19 (`numRule`), dove già c'erano.

| Cosa | Prima (v618) | Dopo (v619) | Tipo |
|---|---|---|---|
| Numero con separatore delle migliaia (`1.234,5`, `1,234.5`) o con altro dopo (`12abc`), in un campo qualsiasi | preso in parte da alcuni moduli (`12abc` 12 nelle finestre XRPD e nel compositore, `1,234.5` 1.234 nel compositore e in SEM), rifiutato da altri | rifiutato ovunque, come un valore che non è un numero (scosso, la regola del campo sotto se ne ha una, il valore di prima) | riga rossa |
| Livello di uno standard (Calibration GC) rifiutato | scosso, il valore di prima, nessuna riga | scosso, `A number, at least 0.` in rosso sotto, il valore di prima | riga rossa |
| Tempo di lettura e prominenza (Iodometria) rifiutati | scossi, il valore di prima, nessuna riga | scossi, `A number, above 0.` / `A number, at least 0.` in rosso sotto, il valore di prima | riga rossa |
| Campo di un intero (finestre DRS, schede sveglie, ritaglio SEM, righe e colonne e posto dei pannelli dei compositori, decimali delle etichette, canali del colore, conteggi del raffinamento) con decimali o un separatore (`2.5`, `25.0`, `1.000`) | arrotondato (ritaglio SEM, righe e colonne e pannelli del compositore: `parseInt`, `x` la prima riga), preso se intero (`25.0` in DRS e Impostazioni), rifiutato (Rietveld) | rifiutato ovunque: `A whole number, at least {a}[ and at most {b}].` (ritaglio SEM `A whole number.`; Rietveld come prima, `…, without a point or comma: “1.000” not taken; {v} kept.` sotto la riga) | riga rossa |
| Selettore di colore, numero fuori da 0–255 (RGB), 0–360 (H), 0–100 (S, L) o non intero | riportato al limite in silenzio (decimali presi) | rifiutato: `A whole number, at least 0 and at most 255.` (360, 100) in rosso sotto | riga rossa |
| Ritaglio SEM battuto oltre l'immagine o sotto il lato minimo (preso al limite) | preso al limite, il campo scosso, nessuna riga | preso al limite, scosso, sotto in rosso `Inside the image, its sides at least 64 px or the image's[, at its ratio]: {v} taken.` (come la finestra XRPD) | riga rossa |
| Calibrazione di Iodometria, campo senza numero | scosso, il testo lasciato da correggere, detto sotto il suo gruppo | invariato; un numero preso ora riscritto (`.5` → `0.5`) | riga rossa |
| Compositore, numero rifiutato per i tick o per l'ordine dei limiti | `{typed} not taken; {kept} kept.` | invariato: cita il testo battuto (`1e11 not taken; 19.95 kept.`), il campo poi rimesso com'era | riga rossa |

## Dopo (v620)

GC, decisioni dell'utente sui dubbi di v618, le stesse nella lista della scheda e nella finestra Calibration: una coppia che non può esserlo (le iniezioni della tabella non tante quanti i cromatogrammi, per nome o per conteggio; due file dello stesso tipo) è rifiutata, ma i suoi file sono caricati, separati, e lo si dice coi due conteggi; a mano, trascinando un file sull'altro, non succede nulla e il file su cui lo si lascia trema in rosso con il perché sotto, come un campo numerico rifiutato (C19: `utils.js` flashFieldInvalid, la stessa classe e la stessa riga fluttuante; nessuno stile nuovo), niente nella cronologia.

| Cosa | Prima (v619) | Dopo (v620) | Tipo |
|---|---|---|---|
| Tabella e cromatogrammi dello stesso nome, di due conteggi, nella scheda | accoppiati; la card Integration `{label}: {n} injections in the table, {m} chromatograms: not aligned: …` | caricati separati: `Loaded, to check:` `{tabella} + {cromatogrammi}: {n} injections in the table, {m} chromatograms: not paired; they must be as many.` (un progetto di prima li tiene accoppiati, detto come prima) | warn |
| Gli stessi nella finestra Calibration | `Not loaded:` `{tabella} + {cromatogrammi}: {n} injections in the table, {m} chromatograms: they must be as many, a name for each chromatogram: nothing integrated.` | caricati in attesa, separati, detto come nella scheda | warn |
| La sola tabella e i soli cromatogrammi rimasti, di due conteggi | `…: not paired; drag a file by its own grip onto its partner.` | `…: not paired; they must be as many.` | warn |
| A mano, cromatogrammi su una tabella di altro conteggio | banner `“{tabella}” + “{cromatogrammi}”: {n} injections in the table, {m} chromatograms: not paired; they must be as many.` | il file su cui lo si lascia trema in rosso, sotto la stessa frase (riga fluttuante, `role="alert"`), niente cambia | error (riga rossa) |
| A mano, due tabelle o due file di cromatogrammi | scheda: accoppiati (`two tables paired …: the first is used`); finestra: banner | in entrambe come sopra: `“{a}” + “{b}”: two GC tables: not paired; a GC table pairs with raw chromatograms.` (`two raw-chromatogram files`) | error (riga rossa) |
| Tabella GC con le iniezioni non in ordine di tempo (scheda e finestra Calibration; richiesta dell'utente: "non imporlo, ma avvisa") | niente detto | letta così, nell'ordine del file; `Loaded, to check:` `{file}: its injections are not in time order (line {n}, {hh:mm} after {hh:mm} on {d Mmm}): kept in the file's order.` (più volte: `({k} times, the first at line {n}, …)`; un altro giorno: `{hh:mm} on {d Mmm} after …`), nella scheda una nota del file con la sua ×, nella finestra sotto la drop | warn |

## Dopo (v621)

GC, decisione dell'utente su un dubbio di v620: un progetto salvato prima di v620 con coppie che oggi non possono esserlo (due tabelle, due file di cromatogrammi, una tabella e cromatogrammi di due conteggi, per nome o a mano) si apre con la regola di oggi, nella scheda e nella calibrazione di ogni card Integration: i file restano caricati, separati, ciascuno una riga al suo posto (nella finestra in attesa, i cromatogrammi coi loro livelli), e lo si dice nel box `Opened, to check:` con le parole di una drop. Nessun codice per versione: le coppie salvate si leggono e si controllano come ogni parametro (CLAUDE.md). Una coppia possibile fatta a mano resta com'è. Le note di prima su due tabelle o due file di cromatogrammi accoppiati non hanno più nulla da dire e non ci sono più.

| Cosa | Prima (v620) | Dopo (v621) | Tipo |
|---|---|---|---|
| Progetto con una tabella e cromatogrammi di due conteggi accoppiati, nella scheda | aperto accoppiato; la card Integration `{label}: {n} injections in the table, {m} chromatograms: not aligned: …` | aperto separato: `Opened, to check:` `{tabella} + {cromatogrammi}: {n} injections in the table, {m} chromatograms: not paired; they must be as many.` (la card Integration dice ancora `not aligned` di una coppia i cui cromatogrammi letti oggi non sono tanti quanti il progetto ne registrava) | warn |
| Progetto con due tabelle accoppiate, nella scheda | aperto accoppiato: `Loaded, to check:` `{label}: two tables paired ({a}, {b}): the first is used, as it is alone; {b} is ignored. Drag a file by its own grip to pair it.`, il secondo segnato in FILE | aperto separato, la seconda un campione suo: `Opened, to check:` `{a} + {b}: two GC tables: not paired; a GC table pairs with raw chromatograms.` | warn |
| Progetto con due file di cromatogrammi accoppiati, nella scheda | aperto accoppiato: `Loaded, to check:` `{label}: two files of raw chromatograms paired ({a}, {b}): shown in Integration, left out of Analysis, with no injection times. …`, la card Integration `{label} · {b}: shown here, no injection times.` | aperto separato, ognuno solo in Integration (`{file}: raw chromatograms with no table: …`, come ogni file solo): `Opened, to check:` `{a} + {b}: two raw-chromatogram files: not paired; a GC table pairs with raw chromatograms.` | warn |
| Calibrazione di un progetto con una coppia di due conteggi o di due file dello stesso tipo | aperta com'era salvata, niente detto | i file in attesa nella finestra, al loro posto: `Opened, to check:` `Calibration of {card}, {tabella} + {cromatogrammi}: {n} injections in the table, {m} chromatograms: not paired; they must be as many.` (`…, {a} + {b}: two raw-chromatogram files: not paired; a GC table pairs with raw chromatograms.`, `two GC tables`) | warn |

## Dopo (v622)

GC, decisione dell'utente sul dubbio di v621 (CLAUDE.md, compatibilità: si ricalcola dai dati originali): all'apertura i cromatogrammi grezzi si contano rileggendo i loro byte col lettore di oggi, non col conteggio che il progetto registrava. Una coppia che così non torna si separa con l'avviso di v621. Dove i byte non sono salvati (v604) resta il conteggio registrato finché il file non si ricarica: ripresi i byte, si contano e la coppia si ricontrolla. Per questo caso non resta più nessun "not aligned": le frasi che servivano solo a quello sono tolte.

| Cosa | Prima (v621) | Dopo (v622) | Tipo |
|---|---|---|---|
| Progetto con tabella e cromatogrammi tanti quanti per il conteggio registrato, i cui byte oggi leggono un altro numero | aperto accoppiato; card Integration `{label}: {n} injections in the table, {m} chromatograms: not aligned: integrated all the same; Analysis uses the table alone.`; Production Rate `{label}: {n} injections in the table, {m} chromatograms: see the Integration card` | aperto separato: `Opened, to check:` `{tabella} + {cromatogrammi}: {n} injections in the table, {m} chromatograms: not paired; they must be as many.`; le due frasi di prima non ci sono più | warn |
| Cromatogrammi senza byte (v604) ricaricati, i cui byte leggono un altro numero di quello registrato | non ripresi: `Already loaded, not loaded again:` `{file}.`, la coppia tenuta | ripresi (per la chiave dei loro byte), contati come leggono; la coppia che non torna separata: `Loaded, to check:` `{tabella} + {cromatogrammi}: …: not paired; they must be as many.`, nessun passo nella cronologia, niente da salvare | warn |

## Dopo (v623)

GC, regola dell'utente (research/gc-negpeaks, round 1–5): le aree di H₂ e O₂ non sono mai negative. Il valore resta l'area del fit libero; il gas è "rilevato" solo sopra la soglia T che il rumore del cromatogramma stesso dà con lo stesso fit (per file, 499 fit di rumore al più per gas); altrimenti 0, "not detected", col limite superiore U; sotto −2T − 2s, 0 e sospetto. Nessun box nuovo: le parole nuove sono stato (grigio, nei valori e nei tooltip) e una riga in più nel warn "Suspicious:" che c'era già.

| Cosa | Prima (v622) | Dopo (v623) | Tipo |
|---|---|---|---|
| Peaks, area di un gas non rilevato | `{area} ± {sd}` (anche negativa) | `0 · not detected · < {U}`; tooltip `Not detected: the fit's area {A}, not above the threshold T = {T} that its noise gives; upper limit U = {U}` | grigio |
| Peaks, concentrazione di un gas non rilevato | `{c}` (anche negativa) | `0 · < {c(U)}` | grigio |
| Peaks, area di un gas rilevato | niente tooltip | tooltip `Detected: above the threshold T = {T} that its noise gives` | grigio |
| Peaks, file senza tratti puliti abbastanza lunghi | — | tooltip `Detected: above 0 (no clean noise to set a threshold by)` / `Not detected: not above 0 (no clean noise to set a threshold by)` | grigio |
| Area negativa oltre il rumore (Peaks, finestra Calibration, colonna Flags del CSV) | niente detto | nel warn `Suspicious:` `{gas}: area {A}, negative beyond its noise (threshold {T}): reported as 0`; il punto rosso nella panoramica, il nome rosso nel selettore e nella tabella degli standard | warn |
| Panoramica della corsa, punto non rilevato | punto pieno al valore del fit | anello a 0; legenda `not detected (0)`; al passaggio del puntatore `fit: 0, not detected`, `threshold T: {T}`, `upper limit U: {U}` (anche per i rilevati `threshold T`) | grigio |
| Finestra Calibration, tabella degli standard | `{area}` | `0 · n.d.` col tooltip di Peaks | grigio |
| Finestra Calibration, riga del fit sotto il grafico | `{gas}: area {A} ± {sd}, χ²r {x}` | per un gas non rilevato `{gas}: area 0 · not detected · < {U}, χ²r {x}` | grigio |
| integration.csv | `H2 area`, … | `H2 area` (0 se non rilevato), `H2 detected` (yes/no), `H2 threshold (area)`, `H2 upper limit (area)`, …, `H2 (%mol)` (0 se non rilevato), `H2 upper limit (%mol)`; lo stesso per O2 | — |

## Dopo (v644)

GC, richiesta dell'utente: l'info in testa a una Production Rate che diceva, campione per campione, come ogni gas ri-integrato diventa una concentrazione descriveva il caso normale (ri-integrati dai cromatogrammi grezzi, calibrati dagli standard), quindi è tolta. Resta solo il ripiego, la scala del software GC (k): la card Integration lo dice solo per un metodo senza standard quando un altro ne ha (`Standards count only for the files of their own injection method: …`), non quando non c'è nessuno standard né per un gas senza standard in un metodo che ne ha; Peaks dà il k del solo file mostrato. Error e warn della card come prima.

| Cosa | Prima (v643) | Dopo (v644) | Tipo |
|---|---|---|---|
| Production Rate, campioni calibrati dagli standard | `H₂ and O₂ re-integrated from the raw chromatograms ({card}), the times from the tables:` + `{campione}: H₂ calibrated by the standards; O₂ calibrated by the standards` | niente detto | — |
| Production Rate, campioni sulla scala del software GC | nella stessa info `{campione}: H₂ by the GC software's scale (k = {k}); …`, poi `The GC software's scale (k): its risks are in the instructions of {card}.` | `Concentrations from the GC software's scale (k), no standards:` + `{campione}: H₂ k = {k}, O₂ k = {k}.` (più campioni sugli stessi gas: una riga chiusa, `H₂ and O₂ ({n} samples).`, aperta coi k di ognuno), poi la riga dei rischi com'era | info |

## Dopo (v645)

GC, richiesta dell'utente: le righe grigie della card Integration, una per ogni cromatogramma grezzo senza tabella (14 file, 14 righe), diventano warn e si raggruppano. Warn, non info: un file così resta fuori dall'analisi, ed è da controllare come sotto la drop zone. Vanno nel box warn che la card ha già, con le parole della drop zone, senza ripetere quelle del titolo del box.

| Cosa | Prima (v644) | Dopo (v645) | Tipo |
|---|---|---|---|
| Card Integration, un cromatogramma grezzo senza tabella | grigio `{label}: shown here, no injection times.` | nel warn `Raw chromatograms to check:` `{label}: no GC table: shown here, left out of Analysis, with no injection times.` | warn |
| Card Integration, due o più | una riga grigia ognuno | nello stesso warn una riga chiusa `No GC table: shown here, left out of Analysis, with no injection times ({n} files).`, aperta coi nomi (le etichette dei file) | warn |
