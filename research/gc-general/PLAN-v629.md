# Piano GC "qualsiasi setup": revisione dopo tcd-9 e i nuovi modali

Questo è solo un piano: non ho toccato nessun file. Si basa sulla v628 (motore tcd-9), sullo stato attuale delle Import Options (worktree `agent-a6fc29c5c729e0a04`, a metà lavoro) e sul modale Options… della card Integration, che è in coda. Le versioni vanno assegnate al rilascio.

> **Aggiornamento dopo la stesura (tua decisione):** i metodi d'iniezione non si leggono dai file. Li crei tu nel modale Options… della card ("Standard", cioè quello di oggi, più i tuoi) e li associ ai file nello stesso modale. Questa parte è già nel lavoro P2 in coda, quindi la fase 7 qui sotto si riduce a ciò che resta dopo P2: gli standard per metodo nella Calibration. Le parti della fase 7, del flusso D e della domanda 7 che leggono il nome dai file ("Reprocessing method", split precompilato dal nome) sono superate.

## In breve

- **Il motore è più generale di quanto il piano supponeva a v622.**
  - Con tcd-8/9 l'avvio dei picchi forti non dipende più dalla scala.
  - Tutti i prior di forma sono relativi a σ, tranne σ stesso.
  - τ₁ dei gas viene dall'iniezione, quindi dallo strumento e non dalla colonna.
  - La regola di rilevazione (v623) vale già per ogni picco che nomina un gas.
- **Il setup dichiarato va nella card Integration, non nella scheda.**
  - Le posizioni dei picchi stanno sul grafico della card e nel suo riquadro Windows.
  - I dettagli e i preset stanno nel modale Options….
  - Il pannello Setup in cima alla scheda, con un suo cromatogramma, sparisce.
- **I gas delle tabelle vanno nelle Import Options del GC**, in una parte "Gases". Production Rate mostra quei gas più quelli integrati dalla card sopra.
- **La fase 6 è assorbita.** Nel motore è già generale; resta solo il segno dei picchi, che va nella fase 5.
- **La fase 5 si riduce** a σ, tolleranze, segno e larghezze in secondi: un solo nuovo `ENGINE_ID`.
- **Nuova fase 7: iniezione per metodo e per file**, con gli standard che valgono per il loro metodo.
- **Ordine consigliato:** 1 → 2 → 7 → 3 → 5 → 4. Si parte dalla 1.

## 1. Cosa è cambiato da v622

| Cambio | Effetto sul piano |
|---|---|
| tcd-8: ogni picco è l'impulso dell'iniezione (p2d), con 9 parametri | Il modello di picco è uguale per gas e picchi di sistema. Il campo `shape` del piano (libera o presa da un altro picco) non serve più. |
| Avvio analitico per i picchi ≥ 20 × rumore: σ dalla larghezza a metà altezza, τ₁ dall'asimmetria, μ dall'apice | L'avvio dei picchi forti vale per ogni larghezza: metà del lavoro previsto in fase 5 è fatto. |
| Prior di forma relativi a σ (W/σ, u, τ₁/σ, τ₂/σ, w₂, q₀); σ ha prior 0,5 s × e^±0,5, limiti 0,05–1,2 s | In secondi resta solo σ: la fase 5 scala lui, i limiti diventano 0,1–2,4 × la larghezza dichiarata. |
| Prior su τ₁ di ogni gas a V/F, da `DEFAULT_METHOD.injection` (loop 0,25 mL, colonna 14 mL/min, split 1, purge 0) | τ₁ è fisica dell'iniezione e si adatta allo strumento tramite i numeri del modale Options…. I picchi di sistema non hanno prior. |
| Rimbalzo: un picco di sistema fittato negativo viene rifittato con area ≥ 0 | Vale per ogni picco di sistema dichiarato. Un picco di sistema davvero negativo va fittato male finché la fase 5 non porta il segno. |
| Risolutore sulle equazioni normali; fit di rumore con un passaggio robusto più leggero | Il gate di gc-fast è tarato sulla sola finestra dell'utente (FINAL.md §5, "Other methods"): è un rischio per la fase 5. |
| v623–v624: aree mai negative, rilevato o no contro i fit di rumore del cromatogramma (soglie T e U), rifit con il gas tenuto a 0 | `noisePlan`, `decideSeries` e `heldFits` girano su ogni finestra e ogni gas: un N₂ dichiarato ha la regola senza codice nuovo. La variante R4b non è stata adottata. |
| Import Options… (in corso): formato del testo più una parte per modulo, con campi per file | Diventa la sede naturale della lettura delle colonne gas (fase 1) e del nome del metodo (fase 7). |
| Options… sulla card Integration (in coda): iniezione, V/F, gas dichiarato e gas reale; i bordi restano sulla card | Diventa la sede di preset, picchi e gradini (fase 2) e dei metodi per nome (fase 7). |
| Iniezione per file (proposta) | Diventa la fase 7. |

**Una regola trasversale: le chiavi dei risultati.**
- La chiave di ogni risultato contiene il JSON del metodo del motore (`methodKey`).
- Un campo nuovo dentro quel metodo re-integra ogni progetto una volta, anche se non cambia nessun numero.
- Perciò ogni fase emette un campo nuovo solo quando differisce dal default, e tiene fuori dal metodo quello che il motore non legge (setup, nomi dei preset, gas dichiarato e reale).
- Vale anche per il modale Options… in coda: con N₂ dichiarato e Ar reale il fattore è 1. Se il motore riceve gli stessi numeri di oggi, nessun progetto si re-integra e non serve un nuovo id.

## 2. Cosa dicono le tabelle dell'utente (solo nomi e conteggi)

- **I file:** 17 tabelle, 14 delle quali con il loro `_TCD.csv`. Sono UTF-16 con separatore `;`.
- **11 colonne gas per tabella:**
  - 6 in `[%Mol]`: `CH4 (A)`, `C2H4 (A)`, `C2H6 (A)`, `H2 (B)`, `O2 (B)`, `N2 (B)`;
  - 5 in `[%]`: `CH4 (B)`, `CO2 (B)`, `C2H4 (B)`, `C2H6 (B)`, `CO (B)`.
- **Tre formule stanno in due canali:** CH₄, C₂H₄ e C₂H₆, in `%Mol` sul canale A e in `%` sul B.
- **`Total (%)` non è un gas.**
- **`Reprocessing method`** c'è in 4 tabelle su 17, quelle di dicembre.
  - Dove c'è è sempre piena, con un solo nome per file.
  - Nelle altre 13 la colonna manca.
  - In questi file non ci sono sfasamenti; il caso "sfasato" va gestito per altre esportazioni.
- **Oggi il lettore** legge solo H₂ e O₂: la formula come parola e `%mol` nell'intestazione. Le colonne in `[%]` non sarebbero lette comunque.

**Cosa ne segue per il design:**
- la chiave di un gas deve poter includere il canale;
- l'unità `[%]` va decisa (domanda 3);
- leggere tutto per default porterebbe 11 serie in Production Rate, tra cui un N₂ che non si può usare come scala.

## 3. Principi di design

1. **Un solo grafico.** Tutto ciò che riguarda il cromatogramma si fa sul grafico della card Integration, dove già si trascinano i bordi. Nessun secondo grafico di riferimento.
2. **Ogni cosa nella sede che le corrisponde:**
   - sulla card ciò che si guarda e si tocca spesso: finestre, picchi, Integrate, Calibration…;
   - nel modale Options… ciò che descrive lo strumento e si imposta una volta;
   - nelle Import Options ciò che descrive come si leggono i file.
3. **I default riproducono oggi al bit.** Nulla cambia finché l'utente non sceglie.
4. **Ogni modifica al metodo resta in sospeso fino a Integrate** (il modello di v578): picchi, finestre, iniezione, gas. Un solo passo di undo.
5. **Nulla si applica in silenzio.** Le proposte mostrano l'evidenza e si accettano riga per riga.

## 4. Dove vive ogni pezzo

| Cosa | Dove | Perché |
|---|---|---|
| Quali colonne delle tabelle sono gas, con nome e unità | Import Options del GC, parte **Gases** | È come si legge una tabella e vale per la scheda. Ogni cambio rilegge i file dai loro byte, un passo di undo. |
| Il nome del metodo di ogni file | Import Options, riga del file (solo mostrato) | È una lettura. |
| Quali gas mostra una card | Production Rate: i chip, più un chip **+ gas…** che apre Import Options su Gases | È lì che si guardano i gas. |
| Posizioni dei picchi e bordi delle finestre | Card Integration: riquadro Windows e grafico | Si trascinano sul grafico. |
| Tipo di picco (gas, sistema, marcato), concentrazione da, tol, σ, segno; i gradini | Options…, sezioni **Peaks** e **Steps**; il tipo anche nel menu del chip sulla card | Si impostano una volta per strumento. |
| Preset (scegli, salva, esporta, importa) | Options…, riga **Setup** in testa | Descrive lo strumento. |
| Iniezione, gas dichiarato e reale, metodi per nome, override per file | Options…, sezione **Injection** | Sono dati di strumento e metodo ed entrano nella chiave dei risultati. |
| Suggest from data | Card: pulsante, proposte sul grafico, riquadro **Suggested** | Serve vedere il cromatogramma. |
| Livelli degli standard per gas e per metodo | Calibration window | Come oggi. |
| Regola di rilevazione | Motore; parole in Peaks | Decisa a v623: nulla da impostare. |

**Card Integration, colonna destra** (cima di "Windows" allineata alla cornice del grafico, come oggi):

```
Windows                                         [Default] [Suggest]
H₂-O₂ fit  from [268] to [326] s   (H₂ 287.3) (O₂ 302.3) (S310 310.2)
Not fitted: (S264 264.7) (N₂ 333.0) (S340 340.2)
Peaks   Gas | Area ± sd | Apex | χ²r | Conc. | GC table
[Integrate]
[Calibration…] [Options…]
```

I chip si cliccano e aprono un menu: Gas ▸ / System peak / Not fitted / Remove.

**Modale Options…:**

```
Options · Integration                                              ×
Setup [Default: TCD B, molecular sieve ▾]  Save as…  Export  Import
Peaks   Peak | Kind | t (s) | tol | σ | sign | Concentration from   (+ Add a peak)
Steps   303–309 s · h −13 ± 3 · t₀ 305.6 ± 0.6 · width 0.8
Injection   declared gas ▾  real gas ▾
  Method                          loop  column  split  purge   V/F
  No method name (default)        0.25  14      1      0       0.536 s
  TCD Solo NoMet split 1:1, …     …
  Files: name · method read · Injection [as its method ▾]
                                                             [Done]
```

Le colonne tol, σ e sign e la larghezza del gradino compaiono con la fase 5.

**Import Options del GC, parte Gases:**

```
Gases (the tables' columns)     Use  Gas       Unit
H2 (B) [%Mol]                   ☑    H₂        %mol
O2 (B) [%Mol]                   ☑    O₂        %mol
N2 (B) [%Mol]                   ☐    N₂        %mol
CO (B) [%]                      ☐    CO        % read as %mol
CH4 (A) [%Mol]                  ☐    CH₄       %mol
CH4 (B) [%]                     ☐    CH₄ (B)   % read as %mol
… 11 gas columns in 17 tables · Total (%) is not a gas
```

## 5. Le fasi riviste

### Quadro

| Fase | Stato | Vive in | `ENGINE_ID` | Costo | Dipende da |
|---|---|---|---|---|---|
| P1 Import Options | in corso (altro agente) | lista dei file, modale | no | — | — |
| P2 Options… della card | in coda | card, modale | no, se il motore riceve gli stessi numeri per N₂/Ar | S–M | — |
| 1 Gas dalle tabelle | da fare, rivista | Import Options (Gases), Production Rate | no | M | P1 |
| 2 Setup dichiarato | da fare, rivista | card (Windows, grafico), Options…, Calibration | no | L | 1, P2 |
| 3 Modifica sul grafico | da fare | grafico della card | no | M | 2 |
| 4 Suggest from data | da fare, rivista | card (pulsante, grafico, riquadro) | no, se viene dopo la 5 | M–L | 2, 3, 5 |
| 5 Il motore per ogni larghezza, più il segno | ridotta | `gc-tcd.js`; colonne nel modale | **sì** | S–M codice, L validazione | 2 |
| 6 Regola per ogni gas | **assorbita** | — | — | — | — |
| 7 Iniezione per metodo e per file | nuova | Import Options (nome), Options… (valori), Calibration (per metodo) | no | M | P2 |

Costi: S circa un rilascio piccolo, M uno o due rilasci, L due o tre.

**Cosa serve dai prerequisiti:**
- **Da P1:**
  - un modo per salvare nel `mod` del GC un valore strutturato, la mappa dei gas, validato dal modulo. In alternativa la parte `extra` del modulo, come le colonne di Custom;
  - le righe dei file (`importRows`) che dicono quali gas sono stati letti e quale metodo.
- **Da P2:**
  - un modale a sezioni (come la finestra delle impostazioni di XRPD), con spazio per Peaks, Steps e Methods/Files;
  - il pulsante accanto a Calibration…;
  - con N₂ dichiarato e Ar reale, il metodo passato al motore uguale al byte a quello di oggi.

### Fase 1: gas dalle tabelle

**Cosa resta valido:**
- un registro dei gas noti: formula, etichetta con pedici, nome CSV, colore e tratteggio fissi (H₂ blu e O₂ arancio come oggi, poi N₂, CO, CO₂, CH₄, C₂H₄, C₂H₆, Ar, He…);
- colonne trovate per formula;
- Production Rate, CSV e avvisi sulla lista;
- `ovGas` sul primo gas.

**Cosa è già fatto:**
- quasi tutto il codice gira già su `GASES` / `S.GAS`;
- restano pochi punti cablati: `C_FIT: GAS.h2.color`, `ovGas: 'h2'`, `ALT_GAS`, `gasTxt` (mette il pedice solo al primo "2": C₂H4), le frasi di `NOT_GC` e `NEITHER`.

**Cosa cambia:**
- **Sede:** le Import Options del GC, parte Gases. Una riga per ogni colonna gas trovata nelle tabelle della scheda: intestazione, Use, gas (dal registro, modificabile; "Other…" per una formula ignota), unità.
- **Automatic** = H₂ e O₂ come oggi, più i gas che una card Integration della scheda integra (fase 2).
  - Se una tabella non ha nessuno di questi, si legge ogni sua colonna gas: la tabella di uno strumento senza H₂ né O₂ non viene più rifiutata.
  - Nulla si salva finché resta Automatic, come vuole il modello delle Import Options.
- **Chiavi:**
  - la formula (`h2`, `o2`, `n2`, `co`, `ch4`…);
  - la stessa formula in un secondo canale prende il canale nella chiave (`ch4-b`, etichetta "CH₄ (B)");
  - `h2` e `o2` restano invariate, quindi stati, livelli e risultati salvati non cambiano chiave.
- **Unità:** `[%Mol]` e ppm come oggi; `[%]` letto come %mol, detto nella riga del file e modificabile per colonna.
- **Production Rate:**
  - chip sui gas della scheda più quelli integrati dalla card sorgente;
  - la scelta della card diventa "gas nascosti" (`gasOff`), così un gas aggiunto appare subito;
  - un chip finale **+ gas…** apre le Import Options su Gases.
- **Le colonne della Calibration non sono di questa fase:** seguono i gas dichiarati della card (fase 2), perché un gas preso solo dalla tabella non ha standard.

**Cosa non serve più:** il default "ogni colonna con formula in %mol o ppm".

**File toccati:**
- nuovo `gc-gases.js`: registro puro e riconoscimento delle intestazioni; va aggiunto a `sw.js`;
- `gc-model.js`: `gcColumns` e `altColumns` dal registro, `readGc` con la mappa dei gas, `tableIn` con le chiavi del registro, `shownGases` e `paramsIn` con `gasOff`, i CSV;
- `gc.js`: spec delle Import Options, `integCtx.gases`, chip;
- `gc-html.js`: righe delle celle vuote, fonti, chip;
- `gc-integ-model.js` e `gc-integ.js`: colore del fit, `ovGas`;
- `importopts-model.js` e `importopts-html.js`: solo se serve un campo strutturato;
- `style.css`, README (sezione GC).

**`ENGINE_ID`:** no. Il motore non cambia; le tabelle si rileggono dai byte come a ogni apertura.

**Test:**
- `gcmodel`: intestazioni sintetiche con la forma di quelle dell'utente (11 colonne, due canali, `%Mol` e `%`, `Total (%)` ignorato, `Reprocessing method` non preso per un gas);
- `gcalt`: colonne Amount di Nitrogen e delle altre;
- `importopts`: andata e ritorno della mappa, Automatic salvato come nulla;
- `csv`: intestazioni con N₂, CO, CH₄ (B);
- `plots`: golden con 3–4 gas;
- `oldprojects`: H₂ e O₂, gli stessi CSV al byte;
- `roundtrip`;
- un test nel browser: spunto N₂, Production Rate lo mostra, undo.

**Costo:** M.

**Rischi:**
- un gas con due colonne in tabelle diverse (CH₄ (A) in una, solo CH₄ in un'altra);
- il significato di `[%]`;
- colori distinti e stabili;
- l'ingombro se l'utente spunta tutto;
- gli stati salvati senza byte (`tableIn`), che devono accettare le chiavi del registro.

### Fase 2: setup dichiarato, per card

**Cosa resta valido:**
- il modello: picchi di gas o di sistema con t, finestre derivate, bordi tenuti a mano che vincono;
- `deriveMethod`, da portare da `research/gc-general/scripts/method.mjs`;
- preset il cui metodo è uguale al JSON di `DEFAULT_METHOD`;
- `NEIGHBOURS` sostituiti dai picchi dichiarati;
- livelli e transfer per gas;
- ri-integrazione tramite `methodKey`.

**Cosa è già fatto:**
- la regola di rilevazione vale per ogni picco con un gas;
- il prior su τ₁ vale per ogni gas e il rimbalzo per ogni picco di sistema;
- il modello "in sospeso fino a Integrate" (v578) e i nomi delle finestre presi dai gas (v578–v584): i cambi di setup li riusano.

**Cosa cambia:**
- **Per card, non per scheda.** Ogni card ha già il suo metodo e integra tutti i file della scheda; ogni Production Rate segue la card sopra; la Calibration è della card; la lista gas della scheda ora viene dalle tabelle (fase 1). Niente pannello Setup in cima alla scheda.
- **Tre tipi di picco:**
  - gas;
  - picco di sistema, fittato ma non un risultato;
  - marcato, disegnato ma non fittato (sostituisce `NEIGHBOURS`).
- **Il preset di default** (quello dell'utente):
  - H₂, O₂, S310 e il gradino fittati;
  - S264, N₂ e S340 marcati;
  - bordi H₂-O₂ 268–326 tenuti;
  - l'iniezione del modale.
  - Il metodo derivato è uguale al byte a quello di oggi: stesse chiavi, nessuna ri-integrazione.
- **Campi tolti:** `detect` (c'è una sola regola, quella di v623) e `shape: held` (parcheggiato con la forma fissa degli standard).
- **`width`, `tol` e il segno** servono solo a raggruppare le finestre fino alla fase 5. Nel modale compaiono con la fase 5, perché prima non avrebbero effetto sul fit.
- **Per gas:**
  - "Concentration from": standards, else the GC table's scale / standards only / none;
  - la soglia del transfer (oggi 0,02 e 0,012 %mol per H₂ e O₂).
- **Calibration:** una colonna di area e una di livello per gas dichiarato. Oltre 3 gas, dei chip scelgono quali colonne mostrare.
- **Avviso:** se la finestra di un gas raggiunge un picco marcato, un clic propone "Fit S340 as a system peak too".
- **Production Rate** include i gas integrati dalla card sorgente anche se la tabella non li ha.
- **Preset utente:** salvati nel browser (come le palette dell'utente), con Export e Import in JSON. Il progetto tiene comunque il setup della sua card.

**Cosa non serve più:** il pannello Setup di scheda, le regole R4b / R1 / none per gas, il campo `shape`.

**File toccati:**
- nuovo `gc-setup.js`: modello, `setupIn`, `deriveMethod`, preset, lettura del JSON con i default; va aggiunto a `sw.js`;
- `gc-integ-model.js`: `methodIn` dal setup, picchi marcati al posto di `NEIGHBOURS`, `range`, `intrusions`, `blankLevel` e `calIn` per gas, transfer per gas, snapshot;
- `gc-integ.js`: sezioni del modale, chip, Calibration;
- `gc-integ-html.js`: Windows, `levelRowsHtml` e `calHtml` per gas, istruzioni senza "H₂ e O₂";
- i file del modale Options;
- `gc.js` e `gc-model.js`: gas della sorgente in Production Rate;
- `utils.js`: preset nel browser;
- README.

**`ENGINE_ID`:** no. Un setup cambiato re-integra tramite `methodKey`, come un bordo spostato.

**Test:**
- nuovo `tests/gcsetup.test.mjs`:
  - raggruppamento e bordi tenuti;
  - JSON del preset uguale a quello di `DEFAULT_METHOD`, come guardia che fallisce se uno dei due cambia;
  - un preset importato letto con i default;
- `integmodel`: Calibration per gas, transfer per gas, picchi marcati, intrusioni;
- `oldprojects`: un progetto vecchio si apre col preset e non fitta nulla (`kept.made['gc-tcd']` resta 0);
- `roundtrip`;
- `gctcd-ui`: N₂ fittato dal menu, Integrate, undo.

**Costo:** L, in due rilasci:
- a) modello, preset, picchi marcati, Calibration per gas;
- b) tabelle Peaks e Steps nel modale e menu dei chip.

**Rischi:**
- **Misure vecchie.** Le misure della ricerca su finestre extra e N₂ (§5) erano a tcd-3: vanno rifatte a tcd-9 sui dati nel container prima di proporre N₂.
- **Generatore del rumore condiviso.** In `integrateChromatogram` le finestre si servono dallo stesso generatore, in ordine di tempo. Fittare una finestra prima di H₂-O₂ (S264) sposta i pezzi di rumore di H₂ e O₂: soglie statisticamente uguali ma non al bit. N₂ viene dopo e non tocca nulla. La correzione è nella fase 5.
- **Hosting del rumore.** `noisePlan` dà fit di rumore a un cromatogramma solo se *ogni* finestra entra in un tratto pulito: una finestra lunga toglie la soglia a tutti i gas. Correzione in fase 5; fino ad allora un avviso.
- **Picchi di sistema negativi.** Fino alla fase 5 ogni picco di sistema è trattato come positivo (rimbalzo ≥ 0).
- **Tempo.** Ogni gas fittato aggiunge i suoi fit di rumore, fino a 499 a file: N₂ costa circa la metà in più sui fit di rumore (da misurare). `heldFits` fa 2^g − 1 rifit per finestra: con più di 3 gas in una finestra il costo esplode, va avvisato.

### Fase 3: modifica sul grafico

**Cosa resta valido:** marcatori, bande di tolleranza e gradini trascinati; il raggruppamento disegnato dal vivo.

**Cosa è già fatto:**
- i bordi si trascinano già sul grafico della card, agganciati al passo dei dati e scritti nei campi;
- la modifica resta in sospeso fino a Integrate;
- `plot.js` ha già `vline` trascinabile e `vband`.

**Cosa cambia:**
- si lavora sul grafico della card, non su un cromatogramma di riferimento a parte;
- **menu col tasto destro**, come quello delle righe:
  - sul grafico: Add a peak here ▸ gas / system / marked;
  - su un marcatore: tipo, rimuovi;
- il doppio clic resta lo zoom;
- l'aggancio usa il passo del file, non 0,2 s fisso (`SNAP`);
- le bande di tolleranza e larghezza arrivano solo dopo la fase 5;
- la Calibration window resta in sola lettura.

**File toccati:** `plot.js` (banda con bordi trascinabili, etichette), `gc-integ.js` (`overlayOn`, trascinamenti, menu), `gc-integ-model.js` (modifiche al setup, passo del file), `gc-integ-html.js` (legenda), `style.css`.

**`ENGINE_ID`:** no.

**Test:** `gctcd-ui` (trascinamento → t agganciato, in sospeso, Integrate, undo; menu add / remove / tipo) e golden dei grafici.

**Costo:** M.

**Rischi:** conflitto con pan e zoom; schermi touch; marcatori sopra un bordo (vince il bordo).

### Fase 4: Suggest from data

**Cosa resta valido:**
- rilevazione, allineamento e Spearman con le colonne;
- pool tra file con Fisher z e assegnazione ungherese;
- un picco che non segue nessuna colonna è di sistema;
- evidenze, accettazione per riga, secondo passaggio sulle aree fittate.

**Cosa è già fatto:** il rilevatore dei tratti puliti del round 3 è nel motore (`cleanStretches`) da v623.

**Cosa cambia:**
- **Usa `cleanStretches` del motore.** Va esportato nella fase 5: farlo prima cambierebbe `gc-tcd.js` e quindi `ENGINE_ID`.
- **Rilevazione a più scale** (1, 3, 9 s): lo scenario con σ 2–6 s era corretto solo nel 47 % dei casi.
- **Segno proposto** per i picchi negativi (fase 5).
- **Correla con tutte le colonne numeriche** delle tabelle, non solo i gas letti; il canale fa da indizio, perché il TCD è un solo canale.
- **Sede:**
  - pulsante Suggest nella testa di Windows, più un invito quando il setup è vuoto;
  - proposte tratteggiate sul grafico;
  - un riquadro "Suggested" a destra (al posto di Peaks finché è aperto) con evidenza, Accept / × e Accept all;
  - dopo Integrate, "Check against the fit" per il secondo passaggio.
- **Gira in un worker suo**, non in `gc-tcd.worker.js`, che entra nell'hash del motore.

**File toccati:** nuovi `gc-suggest.js` (puro, porta di `scripts/suggest.mjs`) e `gc-suggest.worker.js`; `gc-integ.js`, `gc-integ-html.js`; `gc-model.js` (tutte le colonne per la correlazione); `sw.js`; README.

**`ENGINE_ID`:** no, se viene dopo la fase 5.

**Test:** nuovo `tests/gcsuggest.test.mjs` sulle sei serie sintetiche (fixture sintetiche), ungherese, testo delle evidenze, scale multiple, picchi negativi; `gctcd-ui` (accetta / rifiuta).

**Costo:** M–L.

**Rischi:**
- aria: O₂ e N₂ salgono insieme e su un file solo restano ambigui, perciò sempre evidenza, mai applicato;
- picchi a 1,5 σ l'uno dall'altro;
- colonne inaffidabili;
- tempo sui file grandi (per questo il worker).

### Fase 5: il motore per ogni larghezza, più il segno

**Cosa è già fatto da tcd-8/9:**
- l'avvio analitico;
- i prior relativi a σ;
- τ₁ dei gas a V/F, che dipende dallo strumento e non dalla colonna;
- il rimbalzo per ogni picco di sistema.

**Cosa resta**, tutto in `gc-tcd.js`, con s = larghezza dichiarata / 0,5:

| Cosa | Oggi | Con la larghezza dichiarata | Al bit per il preset? |
|---|---|---|---|
| Prior e limiti di σ | 0,5 s × e^±0,5; 0,05–1,2 s | × s | sì (s = 1) |
| Avvio generico: σ, scarto di μ, `x_scale` di μ | 0,4 s, −0,3 s, 0,1 s | × s | sì |
| Raggio di μ e ricerca dell'apice | 1,5 s per tutti | `tol` del picco | sì (assente = 1,5) |
| Glitch: `maxWidth`, `near`, `pad` | 1,4 / 1,0 / 0,6 s | × s del picco più stretto della finestra | sì |
| Gradino | larghezza 0,8 s (0,15–3) per tutti | larghezza del gradino, default 0,8 | sì |
| `apexGrid` | 0,02 s | min(0,02, w/25) | sì |
| Segno del picco | solo positivo | il gas si decide su segno · A; il rimbalzo di sistema segue il segno | sì (assente = +) |
| Rumore | generatore condiviso; hosting su tutte le finestre insieme; blocchi di 10 s | un generatore per finestra, seminato come oggi; hosting per finestra; blocchi max(10 s, 20 w) | sì, se H₂-O₂ resta la prima finestra |
| `cleanStretches` | interno | esportato (per la fase 4) | sì |

**Cosa cambia rispetto al piano:**
- il limite basso di σ è ora 0,05 s, cioè 0,1 × la larghezza;
- il gradino ha una larghezza sua: è la rampa del forno, non un picco;
- niente `shape: held`;
- con σ molto più grande di V/F (colonne impaccate), il prior relativo τ₁/σ (≈ 1 ± 0,7 in log) e quello a V/F (± 0,1) tirano in direzioni opposte. Vince V/F, ma va verificato sui sintetici.

**`ENGINE_ID`:** sì, tcd-10, perché il test dell'hash lo impone a ogni modifica di `gc-tcd.js`.
- Ogni progetto GC si re-integra una volta all'apertura.
- Per il preset i risultati sono al bit.
- `gc-setup.js` emette `width`, `tol` e il segno solo quando non sono il default, così il JSON del preset non cambia.
- Se P2 avesse portato la correzione dei gas dentro `loopTime`, conviene unirla a questa fase: un solo id nuovo.

**File toccati:** `gc-tcd.js`, `tests/gctcd-engine.test.mjs`, `tests/golden/tcdengine.json`, `gc-setup.js`, modale Options (colonne tol, σ, sign, larghezza del gradino), README, BACKLOG.

**Test:**
- hash e id;
- metodo di default identico al bit: sui golden e, nel container, sui 442 cromatogrammi dell'utente contro tcd-9;
- picchi sintetici con σ da 0,1 a 5 s: area, μ, convergenza;
- falsi rilevati circa al 5 % su bianchi sintetici con picchi larghi;
- un gas negativo non viene mai riportato negativo;
- un picco di sistema negativo con segno −;
- una finestra aggiunta prima di H₂-O₂ non cambia il suo rumore.

**Costo:** S–M di codice, L di validazione.

**Rischi:**
- il gate di gc-fast è tarato sulla sola finestra dell'utente;
- la classe di avvio CS è tarata su W/σ = 3;
- i tratti puliti con picchi larghi;
- finestre più lunghe di ogni tratto pulito restano senza soglia;
- le peggiori finestre di rimbalzo (FINAL.md §5) restano aperte come oggi.

### Fase 6: assorbita

- **Già fatto (v623–v624, generale nel motore):** fit di rumore, T, U, "not detected · < U", sospetto, rifit col gas a 0, per ogni gas dichiarato.
  - Scelta: R1 sul pool della serie; ogni standard con i suoi 19 fit.
  - R4b non è stata adottata.
- **Cosa resta:** il segno (fase 5), le parole delle istruzioni (fase 2), il costo per gas (detto nella card).
- **Come fase separata non serve più.**

### Fase 7 (nuova): iniezione per metodo e per file — in gran parte assorbita in P2 (metodi creati da te, non letti dai file)

**Perché:** oggi l'iniezione della card vale per ogni file, quindi marzo (split 2:1) e novembre (1:1) stanno in schede separate.

**Dove vive:**
- **Il nome del metodo è una lettura.** `readGc` legge `Reprocessing method` come legge Analysis: deve essere testo, non un numero né una data. Se è vuoto o non plausibile, il file non ha nome. Le Import Options lo mostrano nella riga del file: "method: …".
- **I valori stanno nel modale Options…, sezione Injection:**
  - una riga per ogni nome di metodo trovato nei file della card, più "No method name", che è l'iniezione di default di oggi;
  - per ogni riga loop, column, split, purge e il V/F che ne viene;
  - sotto, la lista Files: ogni file, il metodo letto, e "Injection: as its method ▾ / as method X / own values".
- **Una riga nuova** parte dai valori di default, con lo split preso dal nome se c'è ("split 2:1" → 2, segnato "from the name").
- **Perché non le Import Options per file:** ripeterebbero quattro numeri per ogni file, dove basta una riga per metodo. E i valori sono input del fit: stanno nella chiave dei risultati e restano in sospeso fino a Integrate, come il resto del metodo della card.

**Calibrazione:**
- Una risposta vale per lo split e il makeup con cui è stata misurata (gc-pulse-physics §5). Per marzo, il fattore fisico e quello delle sue tabelle non coincidono.
- Quindi gli standard valgono solo per i file del loro metodo.
- Un metodo senza standard prende il k della sua tabella (come oggi senza standard), detto in un avviso. Mai il fattore fisico in silenzio.
- Con più metodi, la Calibration window mostra chip per metodo sopra le rette.

**Motore:** nulla da cambiare.
- Il lavoro è già per coppia (file, metodo): `wanted`, e `integrateMany` porta il metodo di ogni gruppo.
- La chiave di un file usa il metodo con la sua iniezione.
- La serie del rumore è il file, che ha un solo metodo.

**`ENGINE_ID`:** no. Si re-integra solo un file assegnato a un altro metodo.

**File toccati:**
- `gc-model.js`: colonna del metodo, `importRows`;
- `gc-integ-model.js`: `methodFor(C, rec)`, `keyOf`, `wanted`, `usedKeys`, calibrazione per metodo, righe dei CSV;
- `gc-integ.js` e il modale: metodi e file;
- `gc-integ-html.js`: Calibration per metodo, parole;
- README.

**Test:**
- lettura della colonna: presente, assente, vuota, numerica o sfasata (ignorata);
- due metodi nella stessa scheda danno due V/F e due chiavi;
- override per file;
- gli standard di un metodo non si applicano all'altro;
- un progetto vecchio usa il default per ogni file, senza ri-integrazione;
- i CSV portano l'iniezione del file.

**Costo:** M.

**Rischi:**
- 13 tabelle su 17 non hanno la colonna: per marzo l'assegnazione si fa a mano, una scelta per file;
- lo stesso metodo scritto in modi diversi (spazi, maiuscole): i nomi vanno normalizzati per il confronto;
- una tabella con più nomi (mai nei dati dell'utente): si prende il più frequente, detto.

## 6. I flussi dell'utente

### A. Uno strumento nuovo (altro laboratorio, He, CO, CO₂, CH₄)

1. Nuova scheda GC: si trascinano tabelle e `_TCD`. Senza H₂ né O₂ nelle tabelle, Automatic legge ogni colonna gas. Altrimenti: Import Options… → Gases, spuntare CO, CO₂ e CH₄ e controllare le unità. Production Rate li mostra dai valori delle tabelle.
2. La card Integration nasce col preset di default, che non corrisponde allo strumento. Options… → Setup ▾ → **Empty**. Il grafico mostra il cromatogramma intero e a destra compare l'invito: *No peaks declared: Suggest from data, or right-click the plot to add one.*
3. **Suggest from data:** proposte tratteggiate sul grafico, ognuna con la sua evidenza; si accettano tutte o una per una. Si correggono gas e sistema dal menu del chip e si trascinano i marcatori se serve.
4. Options… → Injection: loop, column, split, purge; gas dichiarato e gas reale (He/He). Con He, H₂ esce spesso invertito: il segno nella tabella Peaks, proposto dal Suggest.
5. Integrate. Poi Calibration…, con colonne per CO, CO₂ e CH₄, oppure il k delle tabelle.
6. Options… → **Save as…** "Lab X, Porapak/MS5A, He"; Export per i colleghi.
7. In Production Rate il ritardo d'iniezione va messo a mano: Auto è il 60,6 s del metodo dell'utente.

Per picchi molto più larghi o più stretti di 0,5 s serve la fase 5.

### B. Il setup dell'utente (preset identico al bit)

1. Si apre un progetto vecchio e non cambia nulla. Setup = "Default: TCD B, molecular sieve". Il metodo è identico al byte: stesse chiavi, nessuna ri-integrazione, risultati al bit.
2. Il grafico è quello di oggi: S264, N₂ e S340 grigi, ora picchi marcati del setup.
3. Una card nuova su file nuovi prende lo stesso preset.

### C. Aggiungere N₂

1. Sul grafico N₂ è grigio, "not fitted". Si clicca il suo chip in Windows (o tasto destro sul grafico) → **Fit as gas: N₂**.
2. La card deriva la finestra di N₂ (circa 327–350 s). La finestra raggiunge S340, e la card propone *Fit S340 as a system peak too?* → sì.
3. La riga grigia dice che la modifica è in sospeso. Integrate re-integra i file della card. H₂ e O₂ restano al bit, perché la loro finestra non cambia e viene prima.
4. N₂ ha aree, "not detected · < U", run overview e CSV.
5. **Concentrazione:** la colonna N₂ delle tabelle non si può usare come scala (research/gc-general §7). Si sceglie "Concentration from: standards only". Senza standard di N₂ restano le aree, e Production Rate dice perché.
6. La colonna `N2 (B)` viene letta da sola (Automatic segue i gas integrati) e serve per il confronto.

### D. Una corsa di un altro split (marzo 2:1 con novembre 1:1) — con la tua decisione: Options… → nuovo metodo "split 2:1", assegnato ai file di marzo

1. Si trascinano tabelle e `_TCD` di marzo nella stessa scheda.
2. Le Import Options mostrano per ogni file il metodo letto, oppure "no method name" per le esportazioni vecchie.
3. Options… → Injection: compare la riga del metodo nuovo, oppure si assegnano i file di marzo a un nuovo metodo "split 2:1" dalla lista Files. Split 2, precompilato se il nome lo dice: V/F 0,357 s.
4. Integrate re-integra solo i file di marzo.
5. Gli standard (fatti come novembre) valgono per novembre. Marzo prende il k delle sue tabelle, con un avviso, oppure standard suoi.
6. Production Rate mostra le due corse nella stessa scheda.

## 7. Compatibilità con i progetti vecchi (CLAUDE.md)

- **Card senza setup:** preset di default.
  - I bordi salvati diventano bordi tenuti a mano.
  - L'iniezione salvata diventa il default di ogni file.
  - Senza metodi per nome, ogni file usa il default.
- **Import Options senza mappa dei gas:** Automatic (H₂ e O₂).
- **Livelli e intercette:** `{h2, o2, on}` e `zero {h2, o2}` sono già mappe per chiave di gas e si leggono così.
- **Chip di Production Rate:** `gasSel` (gas mostrati) è sostituito da `gasOff`.
  - Il parametro vecchio si ignora, come vuole la regola.
  - Un gas nascosto in una card vecchia ricompare una volta.
- **`ovGas`:** si tiene se il gas c'è, altrimenti il primo.
- **Preset importati:** si leggono come lo stato di un progetto. I campi che esistono si prendono, gli altri vanno ai default.
- **Fase 5:** nuovo id, ogni progetto si re-integra una volta. Nessun codice per tcd-9, nessun caso per versione.

## 8. Layout e campi numerici

- **Card Integration:**
  - "Windows" resta il primo titolo della colonna destra, con la cima sulla cornice del grafico (`cap-title`, già così);
  - il riquadro Suggested va sotto Windows;
  - Options… va accanto a Calibration…, in fondo.
- **Calibration window:** grafico a sinistra e Standards a destra, cime allineate (già così). Colonne per gas; chip per gas e per metodo quando sono più di uno.
- **Modali** (Options…, Import Options): a sezioni, come la finestra delle impostazioni di XRPD. La regola delle cime non si applica.
- **Campi numerici:** passano tutti da `utils.js` `takeNum` / `numField`: t, tol, σ, i prior del gradino, loop / column / split / purge per metodo, le soglie del transfer. Quelli delle Import Options lo fanno già (`importopts.js`).
- **Selettori snav:** invariati.

## 9. Ordine consigliato e prima fase

**P1 → P2 → 1 → 2 → 7 → 3 → 5 → 4**

1. **Fase 1** dopo l'arrivo delle Import Options: è la loro parte GC.
2. **Fase 2** dopo la 1 (registro dei gas) e P2 (il modale in cui vive).
3. **Fase 7** dopo P2. È indipendente da gas e motore: può salire subito dopo P2 se l'utente vuole prima marzo e novembre nella stessa scheda.
4. **Fase 3** dopo la 2: modifica picchi che devono già esistere nel modello.
5. **Fase 5** dopo la 2: dà effetto a tol, σ e segno, porta il generatore per finestra ed esporta il rilevatore.
6. **Fase 4** per ultima: usa il rilevatore esportato dalla 5 e la modifica sul grafico della 3 per correggere le proposte.

**Si parte dalla fase 1, perché:**
- è la base di tutte le altre: un N₂ dichiarato ha bisogno di etichetta, colore e nome CSV dal registro;
- va nelle Import Options che si stanno costruendo ora, quindi è la sede più naturale;
- non tocca il motore e non re-integra nulla; i progetti vecchi restano identici (Automatic = H₂, O₂);
- è a basso rischio e si prova quasi tutta in Node;
- rende disponibili, a richiesta, le 11 colonne gas che le tabelle già portano.

Condizioni per partire:
- che le Import Options siano sul branch;
- che l'utente risponda alle domande 2, 3 e 4.

## 10. Domande aperte

1. **Il setup per card o per scheda?** Consiglio: per card. Ogni card ha già il suo metodo; Production Rate segue la card sopra e la Calibration è della card. La lista gas della scheda viene ora dalle tabelle.
2. **Quali gas leggere per default dalle tabelle?** Consiglio: Automatic = H₂, O₂ e i gas che una card integra; gli altri si spuntano a mano, con "+ gas…" in Production Rate. Leggere tutte e 11 le colonne riempirebbe le card, N₂ compreso.
3. **Colonne in `[%]` e stessa formula in due canali?** Consiglio: `[%]` letto come %mol e detto nella riga del file. La colonna in `%Mol` prende il nome semplice (CH₄); l'altra diventa "CH₄ (B)", non letta per default.
4. **I chip di Production Rate come "gas nascosti"?** Consiglio: sì. Effetto unico: un gas nascosto in una card vecchia ricompare una volta.
5. **Nel preset S264, N₂ e S340 marcati e non fittati?** Consiglio: sì. N₂ si fitta solo a richiesta, con circa metà in più di fit di rumore.
6. **Da dove prende la concentrazione N₂?** Consiglio: solo dagli standard. Hai standard di N₂? L'aria (N₂ 78,08 %mol, O₂ 20,95 %mol) fa da standard a un punto, ma lontano dai livelli delle corse.
7. **[Decisa: metodi creati da te nel modale, nessun nome dai file]** **L'iniezione per metodo:** valori nel modale Options…, uno per nome di metodo, con override per file; le Import Options mostrano solo il nome letto? E lo split si precompila dal nome? Consiglio: sì a tutte e due, con il valore segnato "from the name" e in sospeso fino a Integrate.
8. **Standard e metodi:** gli standard valgono solo per il loro metodo e gli altri prendono il k delle loro tabelle o standard propri? Consiglio: sì, non il fattore fisico di split e makeup, che non coincide con quello delle tabelle di marzo.
9. **Segno dei picchi:** per picco, default +, proposto dal Suggest? Consiglio: sì. Il gas reale serve solo per un avviso ("con He, H₂ esce spesso invertito").
10. **Fasi 4 e 5: aspettare dati veri di un altro strumento?** Consiglio: sì per validare la 5, che oggi si potrebbe provare solo su sintetici. La 4 viene dopo la 5.
11. **Dove si tengono i preset?** Consiglio: nel browser, come le palette dell'utente, con Export e Import in JSON. Il progetto tiene comunque il setup della sua card.

### Critical Files for Implementation

- /home/user/datatreat_beta/gc-integ-model.js
- /home/user/datatreat_beta/gc-model.js
- /home/user/datatreat_beta/gc-tcd.js
- /home/user/datatreat_beta/gc-integ.js
- /home/user/datatreat_beta/.claude/worktrees/agent-a6fc29c5c729e0a04/importopts-model.js
