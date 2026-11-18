// Event bus: when something happens in the game, shout it out here.
// Whoever wants to know listens on their own. The one who shouts doesn't need to know who's listening.

const listeners = new Map(); // event name -> the functions listening

// I want to hear about this event
export function on(name, callback) {
  if (!listeners.has(name)) listeners.set(name, []);
  listeners.get(name).push(callback);
}

// This just happened: call the functions on the list one by one, and hand them the data
export function emit(name, ...data) {
  for (const callback of listeners.get(name) ?? []) callback(...data);
}
