const $ = selector => document.querySelector(selector);
const all = selector => Array.from(document.querySelectorAll(selector));
const header = $('header'), menu = $('#hamburger');
const narrow = matchMedia('(max-width:900px)');
const adapt = () => { toggle(false); };
function toggle(open) {
  header.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
}
adapt();
narrow.addEventListener('change', adapt);
menu.onclick = () => toggle(!header.classList.contains('open'));
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) toggle(false);
});
const sections = all('#menu a');
function mark(links, fallback) {
  const pos = header.offsetHeight + 75;
  let active = links.findLast(link => $(link.hash).getBoundingClientRect().top <= pos) || fallback;
  if (links === sections && scrollY + innerHeight >= document.body.scrollHeight - 3) active = links.at(-1);
  links.forEach(link => {
    if (link === active) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  });
}
function onScroll(){
  header.classList.toggle('scrolled', scrollY > 24);
  mark(sections, sections[0]);
  const article = $('article').getBoundingClientRect();
  const fraction = Math.max(0, Math.min(1, (header.offsetHeight + 30 - article.top) / article.height));
  $('#progress').style.transform = 'scaleX(' + fraction + ')';
}
addEventListener('scroll', onScroll, {passive:true});
addEventListener('resize', onScroll);
addEventListener('load', onScroll);
onScroll();

const viewer = $('#viewer'), cover = $('.hero'), sharing = $('#sharing');
const images = all('.photos img').sort((a, b) =>
  a.src.localeCompare(b.src, undefined, { numeric: true })
);
let current = 0;
function show(index) {
  current = (index + images.length) % images.length;
  const image = images[current];
  for (const container of [cover, viewer]){
    const target = container.querySelector('img');
    target.src = image.src;
    target.alt = image.alt;
    container.querySelector('.count b').textContent = current + 1;
  }
}
function enlarge(index) {
  show(index);
  viewer.showModal();
}
all('.prev').forEach(button => button.onclick = () => show(current - 1));
all('.next').forEach(button => button.onclick = () => show(current + 1));
all('.photos a').forEach((a,i) => a.onclick = event => {
  if(event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  enlarge(images.indexOf(a.querySelector('img')));
});
$('#expand').onclick = () => enlarge(current);
all('.close').forEach(button => button.onclick = () => button.closest('dialog').close());
viewer.onclick = event => { if(event.target === viewer) viewer.close(); };
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') toggle(false);
  if (!viewer.open && !event.target.closest('.hero .controls')) return;
  if (event.key === 'ArrowLeft') show(current-1);
  if (event.key === 'ArrowRight') show(current+1);
});
for (const el of [viewer, cover]){
  let origin;
  el.addEventListener('touchstart', event => { origin = event.touches[0]; }, {passive:true});
  el.addEventListener('touchend', event => {
    if (!origin || event.touches.length) return;
    const dx = event.changedTouches[0].clientX - origin.clientX;
    const dy = event.changedTouches[0].clientY - origin.clientY;
    if (Math.abs(dx) > Math.max(55,Math.abs(dy)*1.5)) show(current-Math.sign(dx));
    origin = null;
  }, {passive:true});
}
const field = $('#sharing input'), statusLine = $('#sharing p');
const local = location.protocol === 'file:';
$('#share').onclick = () => {
  statusLine.textContent = local ? 'Чтобы поделиться локальной версией, отправьте архив сайта вместе с аудиозаписью.' : '';
  field.value = local ? document.title : location.href;
  field.hidden = $('.copy').hidden = local;
  sharing.showModal();
  if (!local) field.select();
};
sharing.onclick = event => { if (event.target === sharing) {
  const box = sharing.getBoundingClientRect();
  if(event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) sharing.close();
}};
$('.copy').onclick = async () => {
  field.select();
  try { await navigator.clipboard.writeText(field.value); statusLine.textContent = 'Ссылка скопирована'; }
  catch { statusLine.textContent = 'Скопируйте выделенную ссылку вручную.'; }
};

const audio = $('#podcast'), player = $('#player'), seek = $('#seek');
const listen = $('#listen'), play = $('#play'), speed = $('#speed');
function timestamp(seconds) {
  return Math.floor(seconds/60) + ':' + String(Math.floor(seconds%60)).padStart(2,'0');
}
function playbackState() {
  const running = !audio.paused && !audio.ended;
  for (const button of [listen,play]) button.classList.toggle('playing',running);
  play.setAttribute('aria-label',running ? 'Пауза' : 'Воспроизвести');
  $('#listen span').textContent = running ? 'Пауза' : audio.currentTime && !audio.ended ? 'Продолжить' : 'Слушать подкаст';
}
function updateTime() {
  if (Number.isFinite(audio.duration)) {
    seek.max = Math.floor(audio.duration);
    $('#total').textContent = $('#listen small').textContent = timestamp(audio.duration);
  }
  seek.value = Math.floor(audio.currentTime);
  $('#elapsed').textContent = timestamp(audio.currentTime);
  seek.setAttribute('aria-valuetext',timestamp(audio.currentTime)+' из '+$('#total').textContent);
}
async function togglePlayback(){
  player.hidden = false;
  if (!audio.paused && !audio.ended) {
    audio.pause();
    return;
  }
  $('#audio-error').hidden = true;
  try {
    if(audio.error) audio.load();
    await audio.play();
  } catch (error) {
    if (error.name !== 'AbortError') $('#audio-error').hidden = false;
  }
}
play.onclick = listen.onclick = togglePlayback;
audio.onplay = audio.onpause = audio.onended = playbackState;
audio.onloadedmetadata = audio.ontimeupdate = updateTime;
audio.onerror = () => { $('#audio-error').hidden = false; };
seek.oninput = () => {
  if (!Number.isFinite(audio.duration)) return;
  audio.currentTime = Number(seek.value);
  updateTime();
};
const rates = [1,1.25,1.5,1.75,2,0.75];
speed.onclick = () => {
  audio.playbackRate = rates[(rates.indexOf(audio.playbackRate)+1)%rates.length];
  speed.textContent = String(audio.playbackRate).replace('.',',')+'×';
  speed.setAttribute('aria-label','Скорость воспроизведения '+speed.textContent);
};
$('#dismiss').onclick = () => {
  audio.pause();
  player.hidden = true;
  listen.focus({preventScroll:true});
};
updateTime();
