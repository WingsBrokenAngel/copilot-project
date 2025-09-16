// util.js - misc helpers (currently minimal, placeholder for future)
export function debounce(fn, ms=150){
  let t; return (...args)=>{ clearTimeout(t); t=setTimeout(()=>fn(...args), ms); };
}
