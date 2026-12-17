// Short English phrases and common transcriptions of isolated game commands.
const words = new Map();
for (const [action, variants] of Object.entries({
  left:'left lift lefft', right:'right write rite wright', center:'center centre middle',
  jump:'jump hop up jumb', duck:'duck dock down slide squat roll crouch dunk',
  pause:'pause', resume:'resume', start:'start begin',
  restart:'restart retry replay'
})) for (const word of variants.split(' ')) words.set(word, action);
export const hints = [...new Set(words.values())];
const filler = /^(please|go|move|run|turn|to|the|lane|now|and|then|again|game|ok|okay|hey|can|you|just|quick|quickly|a|little|bit|my|player|step|switch|over|it|under|uh|um)$/;
function parse(text) {
  const tokens = text.toLowerCase().replace(/play again|try again|start over|re start/g,'restart')
    .replace(/go on|carry on/g,'resume').match(/[a-z]+/g) || [];
  const actions = [];
  if (tokens.some(t => /^(no|not|don|dont|never|cannot|avoid)$/.test(t))) return actions;
  for (const token of tokens) {
    const action = words.get(token);
    if (!action) {
      if (!filler.test(token)) break;
      continue;
    }
    if (actions.at(-1) === action && (token === 'up' || token === 'down')) continue;
    actions.push(action);
  }
  return actions;
}

// Each result can be revised many times, or split into several interim results.
// Remember the moves already fired across the entire unfinished phrase.
export function commandStream(dispatch, feedback) {
  let first = 0, fired = [];
  return event => {
    if (event.results.length < first) { first = 0; fired = []; }
    let committed = 0;
    const sequence = [], heard = [];
    for (let i=first; i<event.results.length; i++) {
      const result = event.results[i];
      heard.push(result[0].transcript.trim());
      let actions = parse(result[0].transcript);
      for (let j=1; !actions.length && j<result.length; j++) {
        if (result[0].confidence > .8 && result[j].confidence < .2) continue;
        actions = parse(result[j].transcript);
      }
      // Only an explicit, finalized top transcript can interrupt play.
      // Movement still uses immediate partial results and alternatives.
      const control = result[0].transcript.trim().toLowerCase()
        .match(/^(?:please\s+)?(pause|resume)(?:\s+(?:the\s+)?game)?[.!?]*$/);
      if (control && result.isFinal) sequence.push(control[1]);
      else sequence.push(...actions.filter(a => a !== 'pause' && a !== 'resume'));
      if (result.isFinal) { first = i+1; committed = sequence.length; }
    }
    for (let i=0; i<sequence.length; i++) {
      // Ignore filler edits and repetitions of a partial result. A corrected
      // direction is applied as a replacement for the earlier lane request.
      if (fired[i] === sequence[i]) continue;
      dispatch(sequence[i], fired[i]);
      fired[i] = sequence[i];
    }
    if (committed) fired.splice(0, committed);
    if (first === event.results.length) fired = [];
    feedback(heard.join(' ').slice(-40), sequence.at(-1));
  };
}
