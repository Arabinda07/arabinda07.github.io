import { scene } from './still.js';

const $ = id => document.getElementById(id), root = document.documentElement;

const clock = () => { const d = new Date(); $('clock').dateTime = d.toISOString(); $('clock').textContent = d.toLocaleTimeString('en-US', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' }) + ' IST'; };
clock(); setInterval(clock, 10000);

const labels = () => { $('theme').textContent = root.dataset.theme === 'dark' ? 'Switch to day' : 'Switch to night'; $('motion').textContent = scene.playing ? 'Pause' : 'Play'; document.querySelector('meta[name=theme-color]').content = getComputedStyle(root).getPropertyValue('--bg').trim(); $('theme').hidden = false; $('motion').hidden = !scene.moves; };
$('theme').onclick = () => { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; try { localStorage.setItem('arabinda-theme', root.dataset.theme); } catch {} scene.theme(); labels(); };
$('motion').onclick = () => { scene.toggle(); labels(); };
labels();

// Photo fan: hover, tap or keyboard. Letters are decorative, the full name stays readable.
const who = $('who'), title = who.querySelector('.name'), fan = who.querySelector('.fan'), name = title.textContent;
title.innerHTML = `<span class="sr" style="transform:none">${name}</span>` + [...name].map((c, i) => c === ' ' ? ' ' : `<span aria-hidden="true" style="--x:${(i * 37 % 23) - 11}px;--ly:${(i * 53 % 41) - 20}px;--lr:${(i * 71 % 80) - 40}deg">${c}</span>`).join('');
const open = on => { who.classList.toggle('open', on); fan.setAttribute('aria-expanded', on); };
fan.addEventListener('pointerenter', e => e.pointerType === 'mouse' && open(true));
fan.addEventListener('pointerleave', e => e.pointerType === 'mouse' && open(false));
fan.addEventListener('click', e => e.pointerType !== 'mouse' && open(!who.classList.contains('open')));
fan.addEventListener('blur', () => open(false));

// /work/#reflections opens that project.
const reveal = () => { const d = location.hash && $(location.hash.slice(1)); if (d && d.tagName === 'DETAILS') { root.classList.add('jump'); document.querySelectorAll('.body').forEach(b => { b.parentElement.open = b.parentElement === d; }); d.scrollIntoView(); requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('jump'))); } };
reveal(); addEventListener('hashchange', reveal);
