/**
 * Runs in <head> before first paint (root layout). On the home page: if the intro already played in
 * this visit, mark <html> so hero.css shows the finished hero immediately; otherwise remember that
 * it is playing now. Kept in its own module so the root layout doesn't pull in the hero CSS.
 */
export const INTRO_ONCE_SCRIPT = `try{if(location.pathname==='/'){if(sessionStorage.getItem('pj_intro'))document.documentElement.classList.add('pjh-seen');else sessionStorage.setItem('pj_intro','1')}}catch(e){}`;
