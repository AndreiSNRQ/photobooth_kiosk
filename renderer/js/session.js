/**
 * session.js — In-renderer session state manager.
 */
const Session = (() => {
  let state = {
    sessionId:    null,
    template:     'classic-4',
    totalShots:   4,
    retakeLimit:  8,
    retakesUsed:  0,
    capturedBlobs: [],   // Blob[] — one per shot
    collageBlob:  null,
    paymentMethod:'cash',
    paymentType:  'pay_now',
    galleryUrl:   null,
    qrCodeUrl:    null,
  };

  function reset() {
    state = {
      sessionId:    null,
      template:     'classic-4',
      totalShots:   4,
      retakeLimit:  8,
      retakesUsed:  0,
      capturedBlobs: [],
      collageBlob:  null,
      paymentMethod:'cash',
      paymentType:  'pay_now',
      galleryUrl:   null,
      qrCodeUrl:    null,
    };
  }

  function get()          { return state; }
  function set(updates)   { Object.assign(state, updates); }

  function addShot(blob) {
    state.capturedBlobs.push(blob);
  }

  function replaceShot(index, blob) {
    state.capturedBlobs[index] = blob;
    state.retakesUsed++;
  }

  function retakesLeft() {
    return Math.max(0, state.retakeLimit - state.retakesUsed);
  }

  function isComplete() {
    return state.capturedBlobs.length >= state.totalShots;
  }

  return { reset, get, set, addShot, replaceShot, retakesLeft, isComplete };
})();
