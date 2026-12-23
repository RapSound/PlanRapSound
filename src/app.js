import { loadAll, supabase } from './store.js';
import { MODULES } from './schema.js';
import * as views from './views.js';
import { say } from './ui.js';
import { board } from './board.js';
import { applyMenu } from './menu.js';
const $ = s => document.querySelector(s);
function draw() {
  const [page = '', id] = location.hash.slice(1).split('/');
  const pages = { calendar: views.calendar, search: views.search, trash: views.trash, settings: views.settings };
  const view = page === 'events' && !id ? views.calendar(draw)
    : id === 'board' && (page === 'tasks' || page === 'projects') ? board(page, draw)
    : MODULES[page] ? views.module(page, id === 'new' ? 'new' : id && decodeURIComponent(id), draw)
    : pages[page] ? pages[page](draw) : views.dashboard();
  $('#view').replaceChildren(...view);
}
async function start() {
  say('Chargement…');
  try { await loadAll(); } catch (e) { return say('Connexion impossible : ' + e.message); }
  $('#login').hidden = true; $('nav').hidden = false; applyMenu(); say(''); addEventListener('hashchange', draw); draw();
}
$('#login').onsubmit = async e => {
  e.preventDefault();
  const credentials = { email: $('#email').value, password: $('#pass').value };
  const create = e.submitter?.id === 'signup';
  const { data, error } = await (create ? supabase.auth.signUp(credentials) : supabase.auth.signInWithPassword(credentials));
  if (error) return say(error.message);
  if (!data.session) return say('Compte créé : confirme ton adresse par e-mail, puis ouvre.');
  start();
};
supabase.auth.getSession().then(({ data }) => data.session && start());
