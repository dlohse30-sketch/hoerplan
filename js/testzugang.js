/* Hörplan – testzugang: Zugang für die automatischen Tests (tests/) und zur Fehlersuche in der Konsole.
   Die App selbst benutzt dieses Objekt nicht. */
window.hp={
  get S(){return S},get DRV(){return DRV},get LS(){return LS},get pending(){return pending},get tab(){return tab},
  showTab(t){tab=t;setTab();render()},
  change,mk,find,today,kOf,curK,render,undo,exportText,importText,logDelta,isOpen,
  closeSheet2,openSheet,openStand,openOnboard,openReset,buildImport,credPlan,audBuy,
  questEnsure,questEvents,qTasks,qEval,qPlanBooks,qSave,qKey,
  colKids,colTot,colPseudo,openSplit,demoStart,demoEnd,driveOn,driveOff,driveSync,
  parseBooksText,parseStandText,parseColText
};
