import { scene } from './still.js';

const $ = id => document.getElementById(id), root = document.documentElement;

const theme = $('theme'), motion = $('motion');
const labels = () => { motion?.classList.toggle('paused', !scene.playing); document.querySelector('meta[name=theme-color]').content = getComputedStyle(root).getPropertyValue('--bg').trim(); };
theme.onclick = () => { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; try { localStorage.setItem('arabinda-theme', root.dataset.theme); } catch {} scene.theme(); labels(); };
if (motion && scene.moves) {
  scene.reduced.addEventListener('change', () => { scene.preference(); labels(); });
  motion.onclick = () => { scene.toggle(); labels(); };
  motion.disabled = false;
}
labels(); theme.disabled = false;
// Fetch the other theme's still once the page is done, so the model does not blink out on the first switch.
addEventListener('load', () => { const art = document.querySelector('.still').dataset.art; new Image().src = `/art/${art}-${root.dataset.theme === 'dark' ? 'day' : 'night'}.png`; });

// Photo fan: hover, tap or keyboard. Letters are decorative, the full name stays readable.
const who = $('who'), title = who.querySelector('.name'), fan = who.querySelector('.fan'), name = title.textContent;
title.innerHTML = `<span class="sr" style="transform:none">${name}</span>` + [...name].map((c, i) => c === ' ' ? ' ' : `<span aria-hidden="true" style="--x:${(i * 37 % 23) - 11}px;--ly:${(i * 53 % 41) - 20}px;--lr:${(i * 71 % 80) - 40}deg">${c}</span>`).join('');
const open = on => { who.classList.toggle('open', on); fan.setAttribute('aria-expanded', on); };
fan.addEventListener('pointerenter', e => e.pointerType === 'mouse' && open(true));
fan.addEventListener('pointerleave', e => e.pointerType === 'mouse' && open(false));
fan.addEventListener('click', e => e.pointerType !== 'mouse' && open(!who.classList.contains('open')));
fan.addEventListener('blur', () => open(false));

// Closing a row near the end makes the page shorter than where you have scrolled to, and the browser drags everything down under the finger.
// So keep the page as long as it needs to be while you are there, and give the spare length back as you scroll up.
const body = document.body, need = () => Math.ceil(scrollY + innerHeight); let kept = 0;
const keep = px => { kept = px; body.style.minHeight = px ? px + 'px' : ''; };
document.addEventListener('click', e => { if (e.target.closest('summary')) keep(need()); });
addEventListener('scroll', () => { if (kept > need()) keep(need() > innerHeight + 1 ? need() : 0); }, { passive: true });
let wide = innerWidth; addEventListener('resize', () => { if (innerWidth !== wide) { wide = innerWidth; keep(0); } }); // not when a phone's address bar slides away

// /work/#reflections opens that project. The others stay as they are, so nothing above it moves.
const reveal = () => { const d = location.hash && $(location.hash.slice(1)); if (d && d.tagName === 'DETAILS') { root.classList.add('jump'); d.open = true; d.scrollIntoView(); requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('jump'))); } };
reveal(); addEventListener('hashchange', reveal);
