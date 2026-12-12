// Entry point: renders, and reacts to sign-in state. Identity comes from the signed-in account.
import { parseHash, render } from "./app.js?v=202612121641";
import { auth, onAuthStateChanged } from "./firebase.js?v=202612121641";
import { state } from "./state.js?v=202612121641";
import "./events.js?v=202612121641";
import { loadMember, startListening, stopListening } from "./store.js?v=202612121641";

state.view = parseHash();
render();

onAuthStateChanged(auth, async (u) => {
  stopListening();
  state.user = u || null;
  state.me = null;
  state.role = null;
  state.loginErr = "";
  state.denied = false;
  render();
  if (!u) return;
  try {
    const m = await loadMember(u.uid);
    if (!auth.currentUser || auth.currentUser.uid !== u.uid) return; // signed out or switched while loading
    if (!m) { state.denied = true; render(); return; }
    state.me = m.name;
    state.role = m.role;
    state.view = parseHash();
    startListening();
    render();
  } catch (e) {
    state.denied = true;
    render();
  }
});
