/* Hörplan – main: lädt alle Teile und startet sie in fester Reihenfolge (init) */
import * as m_text from './text.js';
import * as m_ocr from './ocr.js';
import * as m_geraet from './geraet.js';
import * as m_grundlagen from './grundlagen.js';
import * as m_fenster from './fenster.js';
import * as m_speichern from './speichern.js';
import * as m_ansichten from './ansichten.js';
import * as m_bearbeiten from './bearbeiten.js';
import * as m_tempo from './tempo.js';
import * as m_import from './import.js';
import * as m_erfolge from './erfolge.js';
import * as m_auswertung from './auswertung.js';
import * as m_quellen from './quellen.js';
import * as m_hoerstand from './hoerstand.js';
import * as m_reihen from './reihen.js';
import * as m_spiel from './spiel.js';
import * as m_aufgaben from './aufgaben.js';
import * as m_anleitung from './anleitung.js';
import * as m_neues from './neues.js';
import * as m_drive from './drive.js';
import * as m_probe from './probe.js';
import * as m_einfach from './einfach.js';
import * as m_sammelband from './sammelband.js';
import * as m_merkliste from './merkliste.js';
import * as m_verlauf from './verlauf.js';
import * as m_wunsch from './wunsch.js';
import * as m_cover from './cover.js';
import * as m_testzugang from './testzugang.js';
import * as m_start from './start.js';
for (const m of [
  m_geraet,
  m_speichern,
  m_ansichten,
  m_bearbeiten,
  m_tempo,
  m_import,
  m_erfolge,
  m_auswertung,
  m_quellen,
  m_hoerstand,
  m_reihen,
  m_spiel,
  m_aufgaben,
  m_anleitung,
  m_neues,
  m_drive,
  m_probe,
  m_einfach,
  m_sammelband,
  m_merkliste,
  m_verlauf,
  m_wunsch,
  m_cover,
  m_testzugang,
  m_start
])
  m.init();
