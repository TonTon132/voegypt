// ── Airtable config ──────────────────────────────────────────
const AIRTABLE_TOKEN = 'pattIhwGdnePpWFTw.a2064d569e4a940132dfac3c2640a1998f9b5e13df3547a2f260a6447aa938f3';
const AIRTABLE_BASE  = 'appyFRKQ9V94S2Unj';
const AIRTABLE_TABLE = 'Stories';

// ── Page switcher ────────────────────────────────────────────
function showPage(id) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const target = document.getElementById(id);
  if (target) target.classList.add('active');
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (id === 'stories') loadStories();
}

// ── Filter bar ───────────────────────────────────────────────
function filterStories(type, btn) {
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  document.querySelectorAll('.story-card[data-airtable]').forEach(card => {
    if (type === 'all') { card.style.display = ''; return; }
    card.style.display = card.dataset.pog === type ? '' : 'none';
  });
}

function ytEmbed(url) {
  if (!url) return null;
  const m = url.match(/(?:v=|youtu\.be\/|shorts\/)([A-Za-z0-9_-]{11})/);
  return m ? `https://www.youtube.com/embed/${m[1]}?rel=0` : null;
}

function ytThumb(url) {
  if (!url) return null;
  const m = url.match(/(?:v=|youtu\.be\/|shorts\/)([A-Za-z0-9_-]{11})/);
  return m ? `https://img.youtube.com/vi/${m[1]}/hqdefault.jpg` : null;
}

// ── Build one story card ─────────────────────────────────────
function buildCard(record) {
  const f    = record.fields;
  const id   = record.id;
  const type = (f['Story Type'] || 'written').toLowerCase();

  let displayType = 'written';
  if (type.includes('video'))                               displayType = 'video';
  if (type.includes('portrait') || type.includes('photo')) displayType = 'portrait';

  const card = document.createElement('div');
  card.className          = `story-card ${displayType}`;
  card.dataset.type       = displayType;
  card.dataset.airtable   = 'true';
  card.style.cursor       = 'pointer';

  // Thumbnail
  let thumbHTML = '';
  if (displayType === 'video') {
    const thumb = ytThumb(f['Video URL']);
    if (thumb) {
      thumbHTML = `
        <div class="card-thumb" style="background-image:url('${thumb}');background-size:cover;background-position:center;position:relative;">
          <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.3);">
            <div style="width:52px;height:52px;background:rgba(220,50,50,.92);border-radius:50%;display:flex;align-items:center;justify-content:center;">
              <div style="width:0;height:0;border-top:10px solid transparent;border-bottom:10px solid transparent;border-left:18px solid white;margin-left:4px;"></div>
            </div>
          </div>
        </div>`;
    } else {
      thumbHTML = `<div class="card-thumb" style="background:linear-gradient(135deg,#1c1510,#3a2510);display:flex;align-items:center;justify-content:center;font-size:3rem;">🎬</div>`;
    }
  } else if (f['Cover Image'] && f['Cover Image'][0]) {
    thumbHTML = `<div class="card-thumb" style="background-image:url('${f['Cover Image'][0].url}');background-size:cover;background-position:center;"></div>`;
  } else {
    const emoji = displayType === 'portrait' ? '📷' : '📰';
    thumbHTML = `<div class="card-thumb" style="font-size:4rem;color:var(--paper);display:flex;align-items:center;justify-content:center;">${emoji}</div>`;
  }

  const POG_TRAITS = [
    'Thinking Critically & Solving Problems',
    'Acting with Integrity',
    'Taking Personal Accountability',
    'Engaging with the World Around Me',
    'Collaborating with Others',
    'Pursuing My Passions and Purpose'
  ];

  const POG_KEYWORDS = ['thinking','integrity','accountability','engaging','collaborating','passions'];

  const pogField = (f['PoG'] || '').toLowerCase();
  let traitIndex = POG_KEYWORDS.findIndex(k => pogField.includes(k));
  if (traitIndex < 0) {
    // fallback: cycle by record ID so each card gets a consistent trait
    traitIndex = Math.abs(id.split('').reduce((a,c) => a + c.charCodeAt(0), 0)) % POG_TRAITS.length;
  }
  const traitLabel = POG_TRAITS[traitIndex];
  card.dataset.pog = POG_KEYWORDS[traitIndex];

  const readLabel = displayType === 'video' ? 'شاهد ←' : 'اقرأ المزيد ←';

  const location    = f['Location']         || '';
  const personName  = f['Person Name']      || '';
  const interviewer = f['Interviewer Name'] || '';
  const rawText     = f['Story Text']       || '';
  const excerpt     = rawText.length > 130 ? rawText.substring(0, 130).trim() + '…' : rawText;
  const storyUrl    = `story.html?id=${id}`;

  card.style.cssText += ';display:flex;flex-direction:column;';

  card.innerHTML = `
    <div class="card-type">${traitLabel}</div>
    ${thumbHTML}
    <div class="card-body" style="flex:1;">
      ${location   ? `<div class="card-tag">${location}</div>` : ''}
      <h3>${f['Title'] || 'بدون عنوان'}</h3>
      ${personName ? `<div style="font-family:'Cairo',sans-serif;font-size:.8rem;color:var(--sepia);margin-bottom:.5rem">👤 ${personName}</div>` : ''}
      ${excerpt    ? `<p class="card-excerpt">${excerpt}</p>` : ''}
    </div>
    <div class="card-footer" style="margin-top:auto;">
      <span style="font-family:'Cairo',sans-serif;font-size:.75rem;color:var(--faded)">${interviewer ? 'بقلم: ' + interviewer : ''}</span>
      <a href="${storyUrl}" onclick="event.stopPropagation()">${readLabel}</a>
    </div>`;

  card.addEventListener('click', () => { window.location.href = storyUrl; });
  return card;
}

// ── Main loader ──────────────────────────────────────────────
let storiesLoaded = false;

async function loadStories() {
  if (storiesLoaded) return;

  const grid = document.getElementById('storiesGrid');
  if (!grid) return;

  grid.innerHTML = `
    <div style="grid-column:1/-1;text-align:center;padding:4rem 0;color:var(--faded)">
      <div style="font-family:'Cairo',sans-serif;font-size:1rem">جارٍ التحميل…</div>
      <div style="font-family:'Special Elite',serif;font-size:.7rem;letter-spacing:.15em;margin-top:.5rem">Loading stories</div>
    </div>`;

  try {
    const filter = encodeURIComponent(`{Published} = 1`);
    const url    = `https://api.airtable.com/v0/${AIRTABLE_BASE}/${encodeURIComponent(AIRTABLE_TABLE)}?filterByFormula=${filter}&sort[0][field]=Title&sort[0][direction]=asc`;
    const resp   = await fetch(url, { headers: { Authorization: `Bearer ${AIRTABLE_TOKEN}` } });

    if (!resp.ok) throw new Error(`Airtable ${resp.status}`);

    const data    = await resp.json();
    const records = data.records || [];

    grid.innerHTML = '';

    if (records.length === 0) {
      grid.innerHTML = `
        <div style="grid-column:1/-1;text-align:center;padding:4rem 0;color:var(--faded)">
          <div style="font-size:2rem;margin-bottom:.5rem">✦</div>
          <p style="font-family:'Cairo',sans-serif">لا توجد حكايات منشورة بعد</p>
          <p style="font-family:'Special Elite',serif;font-size:.7rem;letter-spacing:.1em;margin-top:.5rem">No published stories yet</p>
        </div>`;
      storiesLoaded = true;
      return;
    }

    records.forEach(record => grid.appendChild(buildCard(record)));

    // "More coming soon" card
    const more = document.createElement('div');
    more.className        = 'story-card';
    more.dataset.type     = 'all';
    more.dataset.airtable = 'true';
    more.style.cssText    = 'border:2px dashed var(--aged);background:transparent;display:flex;align-items:center;justify-content:center;min-height:320px;cursor:default;';
    more.innerHTML = `
      <div style="text-align:center;color:var(--faded)">
        <div style="font-size:2rem;margin-bottom:.5rem">+</div>
        <p style="font-family:'Cairo',sans-serif;font-size:.85rem;direction:rtl">حكايات أكثر قريباً</p>
        <p style="font-family:'Special Elite',serif;font-size:.6rem;letter-spacing:.1em;text-transform:uppercase;margin-top:.3rem;direction:ltr">More stories coming soon</p>
      </div>`;
    grid.appendChild(more);

    storiesLoaded = true;

  } catch (err) {
    console.error('Airtable error:', err);
    grid.innerHTML = `
      <div style="grid-column:1/-1;text-align:center;padding:4rem 0;color:var(--rust)">
        <p style="font-family:'Cairo',sans-serif">تعذّر تحميل الحكايات. تحقق من الاتصال بالإنترنت.</p>
        <p style="font-family:'Special Elite',serif;font-size:.7rem;margin-top:.5rem">${err.message}</p>
        <button onclick="storiesLoaded=false;loadStories()"
          style="margin-top:1rem;padding:.5rem 1.5rem;background:var(--rust);color:var(--cream);border:none;font-family:'Cairo',sans-serif;cursor:pointer;border-radius:3px">
          حاول مجدداً
        </button>
      </div>`;
  }
}

// ── On load: jump to correct tab if coming back from story page ──
document.addEventListener('DOMContentLoaded', () => {
  if (sessionStorage.getItem('goStories')) {
    sessionStorage.removeItem('goStories');
    showPage('stories');
  } else if (sessionStorage.getItem('goTeam')) {
    sessionStorage.removeItem('goTeam');
    showPage('team');
  }
});
