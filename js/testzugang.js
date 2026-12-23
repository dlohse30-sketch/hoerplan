/* Hörplan – testzugang: Zugang für die automatischen Tests (tests/) und zur Fehlersuche in der Konsole.
   Die App selbst benutzt dieses Objekt nicht. */
import {NEWS, vKey, vName} from './neues.js';
import {giftOrdered} from './wunsch.js';
import {COV, covCut, covDetect, covFromFile, covOf, covSet} from './cover.js';
import {giftList, giftShare, giftText, giftedSheet, glDup, glLists, glNone, thankShare} from './wunsch.js';
import {computePlan} from './tempo.js';
import {fromWish, toWish} from './merkliste.js';
import {WK, isWish, spoNeed, wishList} from './grundlagen.js';
import {serSet, seriesList} from './reihen.js';
import {pauseText, qState, setPause} from './aufgaben.js';
import {importCsv, outCsv, outList} from './bearbeiten.js';
import {weekInfo} from './erfolge.js';
import {previewReplan} from './tempo.js';
import {V} from './zustand.js';
import {parseBooksText, parseColText, parseStandText} from './text.js';
import {LS, S, audBuy, curK, find, isOpen, kOf, mk, pending, today} from './grundlagen.js';
import {closeSheet2} from './fenster.js';
import {change, undo} from './speichern.js';
import {render} from './ansichten.js';
import {exportText, importText, openSheet, setTab} from './bearbeiten.js';
import {buildImport} from './import.js';
import {logDelta} from './erfolge.js';
import {credPlan} from './quellen.js';
import {firstSteps, openOnboard, serCount, setMode, uiRender} from './einfach.js';
import {openStand} from './hoerstand.js';
import {qEval, qKey, qPlanBooks, qSave, qTasks, questEnsure, questEvents} from './aufgaben.js';
import {DRV, driveOff, driveOn, driveSync} from './drive.js';
import {demoEnd, demoStart, openReset} from './probe.js';
import {colKids, colPseudo, colTot, openSplit} from './sammelband.js';

export function init() {
  window.hp = {
    get S() {
      return S;
    },
    get DRV() {
      return DRV;
    },
    get LS() {
      return LS;
    },
    get pending() {
      return pending;
    },
    get V() {
      return V;
    },
    get tab() {
      return V.tab;
    },
    showTab(t) {
      V.tab = t;
      setTab();
      render();
    },
    change,
    mk,
    find,
    today,
    kOf,
    curK,
    render,
    undo,
    exportText,
    importText,
    logDelta,
    isOpen,
    closeSheet2,
    openSheet,
    openStand,
    openOnboard,
    firstSteps,
    serCount,
    setMode,
    uiRender,
    openReset,
    buildImport,
    credPlan,
    audBuy,
    questEnsure,
    questEvents,
    qTasks,
    qEval,
    qPlanBooks,
    qSave,
    qKey,
    colKids,
    colTot,
    colPseudo,
    openSplit,
    demoStart,
    demoEnd,
    driveOn,
    driveOff,
    driveSync,
    parseBooksText,
    parseStandText,
    parseColText,
    outCsv,
    outList,
    setPause,
    pauseText,
    qState,
    importCsv,
    weekInfo,
    previewReplan,
    computePlan,
    toWish,
    fromWish,
    wishList,
    isWish,
    credPlan,
    spoNeed,
    seriesList,
    serSet,
    WK,
    giftList,
    giftedSheet,
    thankShare,
    giftOrdered,
    glDup,
    glLists,
    glNone,
    giftText,
    giftShare,
    vName,
    get NEWS_N() {
      return NEWS.filter(n => n.p.length && vKey(n.v) > vKey('2026-12-23-9')).length;
    },
    COV,
    covSet,
    covOf,
    covDetect,
    covFromFile,
    covCut,
    exportTextCov: () => exportText(true)
  };
}
