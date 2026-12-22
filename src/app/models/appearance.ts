export type Mode='light'|'dark';
export function initialMode(stored:string|null,darkOS:boolean):Mode {
  return stored==='dark'||stored==='light' ? stored : darkOS?'dark':'light';
}
export function nextMode(mode:Mode):Mode {return mode==='light'?'dark':'light';}

