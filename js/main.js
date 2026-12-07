// Entry point: restores the chosen person, renders, and reacts to sign-in state.
import { parseHash, render } from "./app.js?v=202612072044";
import { PEOPLE } from "./config.js?v=202612072044";
import { auth, onAuthStateChanged } from "./firebase.js?v=202612072044";
import { pickMe } from "./forms.js?v=202612072044";
import { lsGet } from "./helpers.js?v=202612072044";
import { state } from "./state.js?v=202612072044";
import "./events.js?v=202612072044";
import { seedOnce, startListening, stopListening } from "./store.js?v=202612072044";

state.me = PEOPLE.includes(lsGet("founders-me")) ? lsGet("founders-me") : null;
state.view = parseHash();
render();

onAuthStateChanged(auth, async (u) => {
  stopListening();
  state.user = u || null;
  state.loginErr = "";
  render();
  if (u) {
    startListening();
    seedOnce();
    if (!state.me) pickMe();
  }
});
