// =========================================================
// DeepPitch Pro - Modals, Stats, Lineups & Sandbox Engine
// =========================================================

var currentModalFixture = null;
window.activeMatchModalData = null;
window.activeMatchStatsData = null;
window.currentMatchEventsCache = [];

window._matchModalToken = 0;
window._matchModalToken = 0;
window._activeMatchTab = 'stats';
window._activeEventsFilter = 'all';
window._activeLineupMode = null;
window._liveModalSyncTimer = null;
window._liveModalSyncBusy = false;

function escHtml(str) {
  return String(str !== undefined && str !== null ? str : '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

var ESPN_LEAGUE_MAP = {
  'PL': 'eng.1', 'PD': 'esp.1', 'BL1': 'ger.1', 'SA': 'ita.1',
  'FL1': 'fra.1', 'DED': 'ned.1', 'PPL': 'por.1', 'TSL': 'tur.1',
  'UCL': 'uefa.champions', 'ACL': 'afc.champions', 'CAF': 'caf.champions', 'UNL': 'uefa.nations'
};

function safeText(id, val) {
  var el = document.getElementById(id);
  if (el) el.innerText = (val !== undefined && val !== null) ? val : '';
}

function safeHtml(id, html) {
  var el = document.getElementById(id);
  if (el) el.innerHTML = html || '';
}

function safeSrc(id, src) {
  var el = document.getElementById(id);
  if (el && src) el.src = src;
}

function safeWidth(id, pct) {
  var el = document.getElementById(id);
  if (el) el.style.width = Math.min(100, Math.max(0, pct || 0)) + '%';
}

window.closeModal = function(modalId) {
  if (modalId === 'today-match-modal' && typeof stopMatchModalLiveSync === 'function') {
    stopMatchModalLiveSync();
  }
  var modal = document.getElementById(modalId);
  if (modal) modal.style.display = 'none';
  document.body.style.overflow = '';
  document.documentElement.style.overflow = '';
};

// =========================================================
// 1. نظام التبديل الموحد بين تبويبات المباراة الأربعة
// =========================================================
// =========================================================
// 1. نظام التبديل الموحد بين تبويبات المباراة الخمسة (بإحياء الزخم والتسديدات)
// =========================================================
window.switchMatchTab = function(tab) {
  window._activeMatchTab = tab;

  var statsWrapper = document.getElementById('tm-stats-wrapper') || document.getElementById('tm-stats-card');
  var waveTab = document.getElementById('tm-wave-tab');
  var momentumTab = document.getElementById('tm-momentum-tab');
  var eventsTab = document.getElementById('tm-events-tab');
  var lineupTab = document.getElementById('tm-lineup-tab');

  var btnStats = document.getElementById('btn-tab-stats');
  var btnWave = document.getElementById('btn-tab-wave');
  var btnMomentum = document.getElementById('btn-tab-momentum');
  var btnEvents = document.getElementById('btn-tab-events');
  var btnLineup = document.getElementById('btn-tab-lineup');

  if (statsWrapper) statsWrapper.style.display = (tab === 'stats') ? 'block' : 'none';
  if (waveTab) waveTab.style.display = (tab === 'wave') ? 'block' : 'none';
  if (momentumTab) momentumTab.style.display = (tab === 'momentum') ? 'block' : 'none';
  if (eventsTab) eventsTab.style.display = (tab === 'events') ? 'block' : 'none';
  if (lineupTab) lineupTab.style.display = (tab === 'lineup') ? 'block' : 'none';

  if (btnStats) btnStats.classList.toggle('active', tab === 'stats');
  if (btnWave) btnWave.classList.toggle('active', tab === 'wave');
  if (btnMomentum) btnMomentum.classList.toggle('active', tab === 'momentum');
  if (btnEvents) btnEvents.classList.toggle('active', tab === 'events');
  if (btnLineup) btnLineup.classList.toggle('active', tab === 'lineup');

  var scrollBody = document.getElementById('tm-modal-scroll-body');
  if (scrollBody) scrollBody.scrollTop = 0;

  if (tab === 'wave') {
    loadMatchMomentumWave(false);
  } else if (tab === 'momentum') {
    loadAiPunditStudio();
  } else if (tab === 'events') {
    loadMatchEvents(false);
  } else if (tab === 'lineup') {
    loadMatchLineup(false);
  }
};

async function loadMatchMomentumWave(silent) {
  var container = document.getElementById('tm-wave-content');
  var m = window.activeMatchModalData;
  if (!container || !m) return;
  var reqToken = window._matchModalToken;

  var scrollBody = document.getElementById('tm-modal-scroll-body');
  var prevScroll = scrollBody ? scrollBody.scrollTop : 0;
  var shotPaneBefore = document.getElementById('tm-live-mom-shot-pane');
  var wasShotActive = Boolean(silent && shotPaneBefore && shotPaneBefore.style.display !== 'none');

  if (!silent) {
    container.innerHTML = '<div class="loading-state" style="padding:28px 0;">جاري رسم منحنى الزخم الهجومي وخريطة التسديدات...</div>';
  }

  try {
    var res = await fetch('/api/match_momentum/' + encodeURIComponent(m.league_code || 'PL') + '/' + encodeURIComponent(m.id));
    var json = await res.json();
    if (reqToken !== window._matchModalToken) return;
    var payload = json && json.data ? json.data : null;

    if (!payload || !payload.has_momentum) {
      if (!silent) {
        container.innerHTML =
          '<div class="dp-empty-state" style="padding:28px 16px;">' +
            '<div style="color:var(--accent-gold-bright); font-weight:800;">' + escHtml((payload && payload.message) || 'سيتوفر منحنى الزخم وخريطة التسديدات فور انطلاق المباراة.') + '</div>' +
          '</div>';
      }
      return;
    }

    if (typeof renderMomentumWidgetHtml === 'function') {
      container.innerHTML = renderMomentumWidgetHtml('tm-live-mom', payload);
      if (wasShotActive && typeof switchMomentumSubTab === 'function') {
        switchMomentumSubTab('tm-live-mom', 'shot');
      }
      if (silent && scrollBody) scrollBody.scrollTop = prevScroll;
    }
  } catch (e) {
    if (!silent) {
      container.innerHTML = '<div class="loading-state" style="color:var(--accent-red);">تعذر تحميل منحنى الزخم حالياً.</div>';
    }
  }
}

// إغلاق النوافذ المنبثقة بزر Escape مع إيقاف التزامن الحي بأمان
document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal-overlay').forEach(function(el) {
      if (el.style.display === 'flex') {
        if (el.id) window.closeModal(el.id);
        else {
          el.style.display = 'none';
          document.body.style.overflow = '';
        }
      }
    });
  }
});

// =========================================================
// 2. محرك غرفة المحللين الأذكياء (AI Pundit Studio - Pre / Live / Post-Match)
// =========================================================
window.currentStudioPhase = 'auto';

window.switchStudioPhase = function(phaseKey) {
  window.currentStudioPhase = phaseKey;
  loadAiPunditStudio(phaseKey);
};

async function loadAiPunditStudio(requestedPhase) {
  var container = document.getElementById('tm-momentum-content');
  var m = window.activeMatchModalData;
  if (!container || !m) return;
  var reqToken = window._matchModalToken;

  var phaseToLoad = requestedPhase || 'auto';

  container.innerHTML =
    '<div class="loading-state" style="padding:28px 12px;">' +
      '<div style="color:var(--accent-green); font-weight:800; font-size:0.92rem;">جاري تجهيز استوديو المحللين...</div>' +
      '<div style="color:var(--muted); font-size:0.78rem; margin-top:4px;">سحب أرقام المباراة الحقيقية وقراءة المحللين الأربعة</div>' +
    '</div>';

  try {
    var leagueCode = m.league_code || 'PL';
    var res = await fetch('/api/ai_studio/' + encodeURIComponent(leagueCode) + '/' + encodeURIComponent(m.id) + '?phase=' + encodeURIComponent(phaseToLoad));
    var resJson = await res.json();
    if (reqToken !== window._matchModalToken) return;
    var studio = (resJson && resJson.data) ? resJson.data : null;

    if (!studio) throw new Error('No studio data');

    var actualState = studio.actual_state || m.state || 'pre';
    var activePhase = studio.phase || (actualState === 'post' ? 'post' : (actualState === 'in' ? 'in' : 'pre'));
    var canViewIn = (actualState === 'in' || actualState === 'post');
    var canViewPost = (actualState === 'post');

    var phaseTabsHtml =
      '<div class="dp-studio-phases">' +
        '<button type="button" class="dp-studio-phase-btn ' + (activePhase === 'pre' ? 'active' : '') + '" onclick="switchStudioPhase(\'pre\')">قبل المباراة</button>' +
        (canViewIn
          ? '<button type="button" class="dp-studio-phase-btn ' + (activePhase === 'in' ? 'active-gold' : '') + '" onclick="switchStudioPhase(\'in\')">بين الشوطين / مباشر</button>'
          : '<button type="button" class="dp-studio-phase-btn" disabled title="يتفعل بعد انطلاق المباراة">🔒 بين الشوطين</button>') +
        (canViewPost
          ? '<button type="button" class="dp-studio-phase-btn ' + (activePhase === 'post' ? 'active-cyan' : '') + '" onclick="switchStudioPhase(\'post\')">بعد النهاية</button>'
          : '<button type="button" class="dp-studio-phase-btn" disabled title="يتفعل بعد صافرة النهاية">🔒 بعد النهاية</button>') +
      '</div>';

    if (!studio.has_studio) {
      container.innerHTML =
        phaseTabsHtml +
        '<div class="dp-empty-state" style="padding:26px 16px;">' +
          '<div style="color:var(--accent-gold-bright); font-weight:800;">' + escHtml(studio.message || 'هذه المرحلة ستتوفر فور انطلاق المباراة.') + '</div>' +
          '<button type="button" class="ai-btn" onclick="switchStudioPhase(\'pre\')">العودة لاستوديو ما قبل المباراة</button>' +
        '</div>';
      return;
    }

    var badgesHtml = '';
    if (Array.isArray(studio.summary_badges) && studio.summary_badges.length > 0) {
      badgesHtml =
        '<div class="dp-studio-kpis">' +
          studio.summary_badges.map(function(b) {
            return '<div class="dp-studio-kpi">' +
              '<div class="dp-studio-kpi-lbl">' + escHtml(b.pundit) + '</div>' +
              '<div class="dp-studio-kpi-val">' + escHtml(b.score) + '</div>' +
            '</div>';
          }).join('') +
        '</div>';
    }

    var punditsHtml = (studio.pundits || []).map(function(p) {
      var borderCol = p.color || 'var(--accent-cyan)';
      return '<div class="dp-pundit-card" style="border-right-color:' + borderCol + ';">' +
        '<div class="dp-pundit-hdr">' +
          '<div class="dp-pundit-id">' +
            '<span class="dp-pundit-avatar">' + escHtml(p.avatar) + '</span>' +
            '<div>' +
              '<div class="dp-pundit-name">' + escHtml(p.name) + '</div>' +
              '<div class="dp-pundit-role">' + escHtml(p.role) + '</div>' +
            '</div>' +
          '</div>' +
          '<span class="hub-badge">بيانات موثقة</span>' +
        '</div>' +
        '<div class="dp-pundit-body">' +
          escHtml(p.analysis || '').replace(/\*\*(.*?)\*\*/g, '<strong style="color:var(--text);">$1</strong>') +
        '</div>' +
      '</div>';
    }).join('');

    var debateHtml = '';
    if (studio.debate && studio.debate.topic) {
      debateHtml =
        '<div class="dp-studio-debate">' +
          '<div style="font-size:0.84rem; font-weight:800; color:var(--accent-gold-bright); margin-bottom:5px;">طاولة النقاش: ' + escHtml(studio.debate.topic) + '</div>' +
          '<div style="font-size:0.8rem; line-height:1.65; color:var(--text-secondary);">' + escHtml(studio.debate.summary) + '</div>' +
        '</div>';
    }

   var askStudioHtml =
      '<div class="dp-studio-ask">' +
        '<div style="font-size:0.82rem; font-weight:800; color:var(--text);">وجّه سؤالاً لأحد محللي الاستوديو:</div>' +
        '<form class="dp-studio-ask-row" onsubmit="event.preventDefault(); submitStudioPunditQuestion();">' +
          '<select id="studio-ask-pundit-sel" class="dp-studio-select">' +
            '<option value="tactician">د. طارق التكتيكي</option>' +
            '<option value="data_analyst">م. سامر الرقمي (xG)</option>' +
            '<option value="momentum_star">كابتن رياض الحسم</option>' +
            '<option value="moderator_ref">المستشار جمال التحكيمي</option>' +
          '</select>' +
          '<input type="text" id="studio-ask-input" class="dp-studio-input" placeholder="اكتب سؤالك عن اللقاء..." autocomplete="off">' +
          '<button type="submit" id="studio-ask-btn" class="ai-btn">إرسال</button>' +
        '</form>' +
        '<div id="studio-ask-reply-box" class="dp-studio-reply"></div>' +
      '</div>';

    container.innerHTML =
      phaseTabsHtml +
      '<div class="dp-studio-banner">' +
        '<div class="dp-studio-headline">' + escHtml(studio.headline) + '</div>' +
        '<div class="dp-studio-battle">' + escHtml(studio.key_battle) + '</div>' +
      '</div>' +
      badgesHtml +
      punditsHtml +
      debateHtml +
      askStudioHtml;

  } catch (err) {
    container.innerHTML = '<div class="loading-state" style="color:var(--accent-red);">تعذر الاتصال بغرفة المحللين حالياً.</div>';
  }
}

window.submitStudioPunditQuestion = async function() {
  var m = window.activeMatchModalData;
  var sel = document.getElementById('studio-ask-pundit-sel');
  var inp = document.getElementById('studio-ask-input');
  var btn = document.getElementById('studio-ask-btn');
  var replyBox = document.getElementById('studio-ask-reply-box');
  if (!m || !sel || !inp || !btn || !replyBox) return;

  var qText = (inp.value || '').trim();
  if (!qText) {
    inp.focus();
    return;
  }

  btn.disabled = true;
  btn.innerText = 'جاري الرد... ⏳';
  replyBox.style.display = 'block';
  replyBox.innerHTML = '<span style="color:var(--muted);">🎙️ يقوم المحلل بقراءة أرقام المباراة وصياغة الرد...</span>';

  try {
    var res = await fetch('/api/ai_studio_ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        league_code: m.league_code || 'PL',
        match_id: String(m.id),
        pundit_id: sel.value,
        question: qText
      })
    });
    var json = await res.json().catch(function() { return {}; });
    if (res.status === 429) {
      replyBox.innerHTML = '<span style="color:var(--accent-gold-bright);">⏳ ' + escHtml(json.detail || 'تجاوزت الحد المسموح مؤقتاً، يرجى الانتظار دقيقة.') + '</span>';
      return;
    }
    if (json && json.status === 'success' && json.data) {
      replyBox.innerHTML =
        '<div style="font-weight:900; color:var(--accent-green); margin-bottom:4px;">🎙️ ' + escHtml(json.data.pundit_name) + ' (' + escHtml(json.data.pundit_role) + '):</div>' +
        '<div>' + escHtml(json.data.reply || '').replace(/\*\*(.*?)\*\*/g, '<strong style="color:var(--text);">$1</strong>') + '</div>';
      inp.value = '';
    } else {
      throw new Error('Fallback');
    }
  } catch (e) {
    replyBox.innerHTML = '<span style="color:var(--accent-red);">تعذر الحصول على رد المحلل في هذه اللحظة.</span>';
  } finally {
    btn.disabled = false;
    btn.innerText = 'إرسال 🎙️';
  }
};
// =========================================================
// 3. محرك التشكيلات الرسمية وتقييمات الأداء الحقيقية
// =========================================================


  
async function loadMatchLineup(silent) {
  var container = document.getElementById('tm-lineup-content');
  var m = window.activeMatchModalData;
  if (!container || !m) return;
  var reqToken = window._matchModalToken;

  var scrollBody = document.getElementById('tm-modal-scroll-body');
  var prevScroll = scrollBody ? scrollBody.scrollTop : 0;

  if (!silent) {
    container.innerHTML = '<div class="loading-state" style="padding:28px 0;">جاري جلب التشكيلة وأرقام اللاعبين...</div>';
  }

  var data = null;
  if (window.activeMatchStatsData && window.activeMatchStatsData.lineups && window.activeMatchStatsData.lineups.has_lineups) {
    data = window.activeMatchStatsData.lineups;
  }

  if (!data || !data.has_lineups) {
    try {
      var res = await fetch('/api/match_lineups/' + (m.league_code || 'PL') + '/' + m.id);
      if (res.ok) {
        var srvData = await res.json();
        if (srvData && srvData.has_lineups) data = srvData;
      }
    } catch (e) {}
  }

  

  if (reqToken !== window._matchModalToken) return;
  if (!data || !data.has_lineups) {
    container.innerHTML = '<div class="dp-empty-state" style="padding:26px 16px;">لم تُعلن التشكيلة الرسمية للمباراة من المصدر حتى هذه اللحظة.</div>';
    return;
  }

  var showRatings = Boolean(data.show_ratings);
  var isOfficial = data.is_official !== false;

  var splitPlayersByFormation = function(starters, formationStr) {
    var list = (starters || []).slice(0, 11);
    if (list.length === 0) return [];

    var gk = [], outfield = [];
    list.forEach(function(p) {
      var pos = String(p.pos || '').toUpperCase();
      if ((pos.indexOf('G') === 0 || p.formation_place === 1) && gk.length === 0) gk.push(p);
      else outfield.push(p);
    });
    if (gk.length === 0 && outfield.length > 0) gk.push(outfield.shift());

    var roleWeight = function(p) {
      var pos = String(p.pos || '').toUpperCase();
      if (pos.indexOf('D') === 0 || ['CB', 'CD', 'LB', 'RB', 'LWB', 'RWB', 'CD-L', 'CD-R'].indexOf(pos) !== -1) return 1;
      if (['DM', 'CDM', 'LDM', 'RDM'].indexOf(pos) !== -1) return 2;
      if (pos.indexOf('M') === 0 || ['CM', 'CM-L', 'CM-R'].indexOf(pos) !== -1) return 3;
      if (['AM', 'CAM', 'LM', 'RM', 'LAM', 'RAM'].indexOf(pos) !== -1) return 4;
      if (['LW', 'RW', 'LF', 'RF'].indexOf(pos) !== -1) return 5;
      if (pos.indexOf('F') === 0 || ['ST', 'CF'].indexOf(pos) !== -1) return 6;
      return 3;
    };

    outfield.sort(function(a, b) {
      var wDiff = roleWeight(a) - roleWeight(b);
      return wDiff !== 0 ? wDiff : ((a.formation_place || 99) - (b.formation_place || 99));
    });

    var formParts = String(formationStr || '4-3-3').split('-').map(function(n) { return parseInt(n, 10); }).filter(function(n) { return !isNaN(n) && n > 0; });
    var sumParts = formParts.reduce(function(a, b) { return a + b; }, 0);
    if (sumParts !== outfield.length) formParts = [4, 3, 3];

    var rows = [gk];
    var cursor = 0;
    formParts.forEach(function(count) {
      var slice = outfield.slice(cursor, cursor + count);
      if (slice.length > 0) rows.push(slice);
      cursor += count;
    });
    if (cursor < outfield.length) rows.push(outfield.slice(cursor));
    return rows;
  };

  var renderTeamPitch = function(teamObj, isHome) {
    var starters = teamObj.starters || [];
    var subs = teamObj.subs || [];
    var rows = splitPlayersByFormation(starters, teamObj.formation);

    var renderRow = function(playersRow) {
      if (!playersRow || playersRow.length === 0) return '';
      return '<div class="dp-pitch-row">' +
        playersRow.map(function(p) {
          var ratingHtml = '';
          if (showRatings && p.rating !== null && p.rating !== undefined) {
            var rNum = parseFloat(p.rating);
            var rBg = rNum >= 7.3 ? 'var(--accent-green)' : (rNum >= 6.4 ? 'var(--accent-gold)' : 'var(--accent-red)');
            var rTxtCol = rNum < 6.4 ? '#fff' : '#04130c';
            ratingHtml = '<div class="dp-pitch-rating" style="background:' + rBg + '; color:' + rTxtCol + ';">' + rNum.toFixed(1) + '</div>';
          }
          var goalBadge = p.has_goal ? '<span style="position:absolute; top:-5px; right:-6px; font-size:0.7rem;">⚽</span>' : '';

          return '<div class="dp-pitch-node">' +
            ratingHtml +
            '<div class="dp-pitch-circle ' + (isHome ? '' : 'is-away') + '">' + escHtml(p.number) + goalBadge + '</div>' +
            '<div dir="ltr" class="dp-pitch-name">' + escHtml(p.name) + '</div>' +
          '</div>';
        }).join('') +
      '</div>';
    };

    var html = '<div class="dp-pitch-board">';
    html += '<div class="dp-pitch-hdr">' +
              '<span style="font-weight:800; font-size:0.9rem; color:var(--text);">' + escHtml(teamObj.team_name) + '</span>' +
              '<span class="hub-badge">الخطة: <b dir="ltr" style="display:inline-block;">' + escHtml(teamObj.formation || '4-3-3') + '</b></span>' +
            '</div>';

    html += '<div class="dp-pitch-grass">';
    rows.forEach(function(r) { html += renderRow(r); });
    html += '</div>';

    if (subs.length > 0) {
      html += '<div class="dp-pitch-bench">' +
                '<div class="dp-bench-title">دكة البدلاء وتقييم المشاركين</div>' +
                '<div class="dp-bench-grid">' +
                subs.map(function(s) {
                  var rBadge = '';
                  if (showRatings && s.rating !== null && s.rating !== undefined) {
                    var sr = parseFloat(s.rating);
                    var sBg = sr >= 7.3 ? 'var(--accent-green)' : (sr >= 6.4 ? 'var(--accent-gold)' : 'var(--accent-red)');
                    var sCol = sr < 6.4 ? '#fff' : '#04130c';
                    rBadge = '<span class="dp-bench-rating" style="background:' + sBg + '; color:' + sCol + ';">' + sr.toFixed(1) + '</span>';
                  }
                  return '<span class="dp-bench-chip"><strong style="color:var(--accent-gold-bright);">#' + escHtml(s.number) + '</strong> ' + escHtml(s.name) + ' ' + rBadge + '</span>';
                }).join('') +
                '</div></div>';
    }
    html += '</div>';
    return html;
  };

var headerBanner = showRatings
    ? '<div class="dp-pitch-notice">التشكيلة الرسمية وتقييمات الأداء المحسوبة من إحصائيات اللقاء</div>'
    : (isOfficial
      ? '<div class="dp-pitch-notice">التشكيلة الرسمية المعتمدة للمباراة</div>'
      : '<div class="dp-pitch-notice is-expected">التشكيلة المتوقعة (بناءً على آخر مباراة رسمية للفريقين)</div>');

  var defaultMode = window._activeLineupMode || ((window.innerWidth <= 768) ? 'home' : 'both');
  var switchBar =
    '<div class="dp-subtabs dp-lineup-switch">' +
      '<button type="button" class="dp-subtab-btn ' + (defaultMode === 'home' ? 'active' : '') + '" data-lmode="home" onclick="switchLineupTeamView(\'home\')">' + escHtml(data.home.team_name) + '</button>' +
      '<button type="button" class="dp-subtab-btn ' + (defaultMode === 'away' ? 'active' : '') + '" data-lmode="away" onclick="switchLineupTeamView(\'away\')">' + escHtml(data.away.team_name) + '</button>' +
      '<button type="button" class="dp-subtab-btn ' + (defaultMode === 'both' ? 'active' : '') + '" data-lmode="both" onclick="switchLineupTeamView(\'both\')">كلا الفريقين</button>' +
    '</div>';

  container.innerHTML =
    headerBanner +
    switchBar +
    '<div id="dp-lineup-home-wrap" style="' + (defaultMode === 'away' ? 'display:none;' : '') + '">' + renderTeamPitch(data.home, true) + '</div>' +
    '<div id="dp-lineup-away-wrap" style="' + (defaultMode === 'home' ? 'display:none;' : '') + '">' + renderTeamPitch(data.away, false) + '</div>';
var absWrap = document.createElement('div');
  absWrap.id = 'tm-lineup-absences-box';
  absWrap.style.marginTop = '12px';
  container.appendChild(absWrap);
  loadTodayMatchAbsencesBox(m, absWrap, reqToken);
  if (silent && scrollBody) scrollBody.scrollTop = prevScroll;
}

function renderAbsencesListHtml(items, emptyText) {
  if (!Array.isArray(items) || items.length === 0) {
    return '<div style="font-size:0.76rem; color:var(--accent-green); font-weight:700;">✅ ' + escHtml(emptyText || 'لا توجد غيابات مؤثرة مسجلة') + '</div>';
  }
  return items.map(function(p) {
    var stCol = p.status === 'doubtful' ? 'var(--accent-gold-bright)' : 'var(--accent-red)';
    return '<div class="dp-abs-item">' +
      '<div style="min-width:0;">' +
        '<div style="font-weight:800; font-size:0.79rem; color:var(--text);">' + escHtml(p.name) + '</div>' +
        '<div style="font-size:0.7rem; color:var(--muted);">' + escHtml(p.reason) + (p.position ? ' • ' + escHtml(p.position) : '') + '</div>' +
      '</div>' +
      '<span class="dp-abs-pill" style="color:' + stCol + '; border-color:' + stCol + ';">' + escHtml(p.status_label) + '</span>' +
    '</div>';
  }).join('');
}

async function loadTodayMatchAbsencesBox(m, targetEl, reqToken) {
  if (!m || !targetEl) return;
  try {
    var url = '/api/match_absences/' + encodeURIComponent(m.league_code || 'PL') + '/' + encodeURIComponent(m.id) +
      '?home_id=' + encodeURIComponent(m.home_id || '') +
      '&away_id=' + encodeURIComponent(m.away_id || '') +
      '&home_name=' + encodeURIComponent(m.home_team || '') +
      '&away_name=' + encodeURIComponent(m.away_team || '');
    var res = await fetch(url);
    if (!res.ok || reqToken !== window._matchModalToken) return;
    var json = await res.json();
    if (reqToken !== window._matchModalToken) return;
    var d = json && json.data;
    if (!d) return;

    targetEl.innerHTML =
      '<div class="dp-modal-panel">' +
        '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; gap:8px; flex-wrap:wrap;">' +
          '<strong style="font-size:0.86rem; color:var(--text);">🏥 الإصابات والغيابات الرسمية للقاء</strong>' +
          '<span class="hub-badge">' + escHtml((d.home_count || 0) + (d.away_count || 0)) + ' حالة مسجلة</span>' +
        '</div>' +
        '<div class="dp-absences-grid">' +
          '<div class="dp-abs-col">' +
            '<div class="dp-abs-col-hdr" style="color:var(--accent-green);">' + escHtml(m.home_team) + ' (' + escHtml(d.home_count || 0) + ')</div>' +
            renderAbsencesListHtml(d.home_absences) +
          '</div>' +
          '<div class="dp-abs-col">' +
            '<div class="dp-abs-col-hdr" style="color:var(--accent-cyan);">' + escHtml(m.away_team) + ' (' + escHtml(d.away_count || 0) + ')</div>' +
            renderAbsencesListHtml(d.away_absences) +
          '</div>' +
        '</div>' +
      '</div>';
  } catch (e) {}
}

window.switchLineupTeamView = function(mode) {
  window._activeLineupMode = mode;
  var hWrap = document.getElementById('dp-lineup-home-wrap');
  var aWrap = document.getElementById('dp-lineup-away-wrap');
  if (hWrap) hWrap.style.display = (mode === 'away') ? 'none' : 'block';
  if (aWrap) aWrap.style.display = (mode === 'home') ? 'none' : 'block';
  document.querySelectorAll('.dp-lineup-switch .dp-subtab-btn').forEach(function(btn) {
    btn.classList.toggle('active', btn.getAttribute('data-lmode') === mode);
  });
};
// =========================================================
// 4. إحصائيات مباراة اليوم والنافذة المنبثقة
// =========================================================
function buildFallbackStatsFromMatch(m) {
  return {
    has_stats: false,
    state: m ? (m.state || 'pre') : 'pre',
    home: { possession: 0, pass_accuracy: 0, shots: 0, shots_on_target: 0, corners: 0, offsides: 0, fouls: 0, yellow_cards: 0, red_cards: 0 },
    away: { possession: 0, pass_accuracy: 0, shots: 0, shots_on_target: 0, corners: 0, offsides: 0, fouls: 0, yellow_cards: 0, red_cards: 0 },
    home_goals: [],
    away_goals: []
  };
}

function togglePreMatchStatsNotice(isPreMatch, kickoffTime) {
  var statsCard = document.getElementById('tm-stats-card');
  var goalsBox = document.getElementById('tm-goals-box');
  var statsWrapper = document.getElementById('tm-stats-wrapper');
  if (!statsWrapper) return;

  var preBox = document.getElementById('tm-prematch-stats-notice');
  if (!preBox) {
    preBox = document.createElement('div');
    preBox.id = 'tm-prematch-stats-notice';
    statsWrapper.insertBefore(preBox, statsWrapper.firstChild);
  }

  if (isPreMatch) {
    if (statsCard) statsCard.style.display = 'none';
    if (goalsBox) goalsBox.style.display = 'none';
    preBox.style.display = 'block';
    preBox.innerHTML =
      '<div class="dp-empty-state" style="padding:28px 18px; margin-bottom:8px;">' +
        '<div style="color:var(--accent-gold-bright); font-weight:800; font-size:0.95rem;">لم تنطلق المباراة بعد</div>' +
        '<div style="color:var(--muted); font-size:0.82rem; line-height:1.7; max-width:420px;">' +
          'موعد الانطلاق الساعة <strong style="color:var(--text);">' + escHtml(kickoffTime || '--:--') + '</strong>. ستظهر الإحصائيات الحية تلقائياً فور صافرة البداية.' +
        '</div>' +
        '<div style="display:flex; gap:8px; flex-wrap:wrap; justify-content:center; margin-top:4px;">' +
          '<button type="button" class="ai-btn" onclick="switchMatchTab(\'momentum\')">استوديو ما قبل المباراة</button>' +
          '<button type="button" class="retry-btn" onclick="switchMatchTab(\'lineup\')">التشكيلة المتوقعة</button>' +
        '</div>' +
      '</div>';
  } else {
    preBox.style.display = 'none';
    if (statsCard) statsCard.style.display = 'block';
  }
}

function renderStatsIntoModal(statsObj, fallbackObj) {
  var rawH = (statsObj && statsObj.home) ? statsObj.home : {};
  var rawA = (statsObj && statsObj.away) ? statsObj.away : {};
  var fbH = (fallbackObj && fallbackObj.home) ? fallbackObj.home : {};
  var fbA = (fallbackObj && fallbackObj.away) ? fallbackObj.away : {};

  var hasData = Boolean(
    (statsObj && statsObj.has_stats) ||
    Number(rawH.shots) > 0 || Number(rawA.shots) > 0 ||
    Number(rawH.corners) > 0 || Number(rawA.corners) > 0 ||
    Number(rawH.possession) > 0 || Number(rawA.possession) > 0 ||
    Number(rawH.fouls) > 0 || Number(rawA.fouls) > 0
  );

  var h = hasData ? rawH : fbH;
  var a = hasData ? rawA : fbA;

  var goalsBox = document.getElementById('tm-goals-box');
  var hGoals = (statsObj && Array.isArray(statsObj.home_goals)) ? statsObj.home_goals : (fallbackObj.home_goals || []);
  var aGoals = (statsObj && Array.isArray(statsObj.away_goals)) ? statsObj.away_goals : (fallbackObj.away_goals || []);

  if (goalsBox) {
    goalsBox.style.display = 'block';
  if (hGoals.length > 0 || aGoals.length > 0) {
      safeHtml('tm-home-goals', hGoals.length > 0 ? hGoals.map(function(g) { return '<div style="margin-bottom:3px; font-weight:700;">⚽ ' + escHtml(g) + '</div>'; }).join('') : '<span style="color:var(--muted);">-</span>');
      safeHtml('tm-away-goals', aGoals.length > 0 ? aGoals.map(function(g) { return '<div style="margin-bottom:3px; font-weight:700;">' + escHtml(g) + ' ⚽</div>'; }).join('') : '<span style="color:var(--muted);">-</span>');
    } else {
      safeHtml('tm-home-goals', '<span style="color:var(--muted); font-size:0.78rem;">بدون أهداف</span>');
      safeHtml('tm-away-goals', '<span style="color:var(--muted); font-size:0.78rem;">بدون أهداف</span>');
    }
  }

  var calcBar = function(v1, v2) {
    var s = (Number(v1) || 0) + (Number(v2) || 0);
    if (s <= 0) return [0, 0];
    var p1 = Math.round((Number(v1) / s) * 100);
    return [p1, 100 - p1];
  };

  var posH = (h.possession !== undefined && h.possession !== null && Number(h.possession) > 0) ? Number(h.possession) : 50;
  var posA = (a.possession !== undefined && a.possession !== null && Number(a.possession) > 0) ? Number(a.possession) : (100 - posH);

  safeText('tm-stat-pos-h', posH + '%');
  safeText('tm-stat-pos-a', posA + '%');
  safeWidth('tm-bar-pos-h', posH);
  safeWidth('tm-bar-pos-a', posA);

  var passH = Number(h.pass_accuracy) || 0;
  var passA = Number(a.pass_accuracy) || 0;
  safeText('tm-stat-pass-h', passH > 0 ? (passH + '%') : '—');
  safeText('tm-stat-pass-a', passA > 0 ? (passA + '%') : '—');
  var pBars = calcBar(passH, passA);
  safeWidth('tm-bar-pass-h', pBars[0]);
  safeWidth('tm-bar-pass-a', pBars[1]);

  safeText('tm-stat-shots-h', h.shots || 0);
  safeText('tm-stat-shots-a', a.shots || 0);
  var sBars = calcBar(h.shots, a.shots);
  safeWidth('tm-bar-shots-h', sBars[0]);
  safeWidth('tm-bar-shots-a', sBars[1]);

  safeText('tm-stat-sot-h', h.shots_on_target || 0);
  safeText('tm-stat-sot-a', a.shots_on_target || 0);
  var sotBars = calcBar(h.shots_on_target, a.shots_on_target);
  safeWidth('tm-bar-sot-h', sotBars[0]);
  safeWidth('tm-bar-sot-a', sotBars[1]);

  safeText('tm-stat-corn-h', h.corners || 0);
  safeText('tm-stat-corn-a', a.corners || 0);
  var cBars = calcBar(h.corners, a.corners);
  safeWidth('tm-bar-corn-h', cBars[0]);
  safeWidth('tm-bar-corn-a', cBars[1]);

  safeText('tm-stat-off-h', h.offsides || 0);
  safeText('tm-stat-off-a', a.offsides || 0);
  var oBars = calcBar(h.offsides, a.offsides);
  safeWidth('tm-bar-off-h', oBars[0]);
  safeWidth('tm-bar-off-a', oBars[1]);

  safeText('tm-stat-fouls-h', h.fouls || 0);
  safeText('tm-stat-fouls-a', a.fouls || 0);
  var fBars = calcBar(h.fouls, a.fouls);
  safeWidth('tm-bar-fouls-h', fBars[0]);
  safeWidth('tm-bar-fouls-a', fBars[1]);

  safeText('tm-stat-yc-h', (h.yellow_cards || 0) + ' 🟨');
  safeText('tm-stat-rc-h', (h.red_cards || 0) + ' 🟥');
  safeText('tm-stat-yc-a', '🟨 ' + (a.yellow_cards || 0));
  safeText('tm-stat-rc-a', '🟥 ' + (a.red_cards || 0));
  var cardBars = calcBar((h.yellow_cards || 0) + (h.red_cards || 0) * 2, (a.yellow_cards || 0) + (a.red_cards || 0) * 2);
  safeWidth('tm-bar-cards-h', cardBars[0]);
  safeWidth('tm-bar-cards-a', cardBars[1]);
}

function stopMatchModalLiveSync() {
  if (window._liveModalSyncTimer) {
    clearInterval(window._liveModalSyncTimer);
    window._liveModalSyncTimer = null;
  }
  window._liveModalSyncBusy = false;
  var pill = document.getElementById('tm-live-sync-pill');
  if (pill) pill.remove();
}

function shouldAutoSyncMatch(m) {
  if (!m) return false;
  if (m.state === 'in' || m.is_live) return true;
  if (m.state === 'pre' && m.kickoff_iso) {
    var kickMs = new Date(m.kickoff_iso).getTime();
    if (!isNaN(kickMs)) {
      var diffMin = (kickMs - Date.now()) / 60000;
      // إذا تبقى أقل من 15 دقيقة على الانطلاق أو مرت دقائق قليلة، نراقب صافرة البداية تلقائياً
      if (diffMin <= 15 && diffMin >= -130) return true;
    }
  }
  return false;
}

function setLiveSyncPillVisible(isVisible) {
  var infoWrap = document.querySelector('.dp-mc-modal-league-info');
  if (!infoWrap) return;
  var pill = document.getElementById('tm-live-sync-pill');
  if (isVisible) {
    if (!pill) {
      pill = document.createElement('span');
      pill.id = 'tm-live-sync-pill';
      pill.className = 'dp-live-sync-pill';
      pill.innerHTML = '<span class="live-dot-pulse"></span><span>تزامن حي</span>';
      infoWrap.appendChild(pill);
    }
  } else if (pill) {
    pill.remove();
  }
}

function syncBackgroundMatchRow(m) {
  if (!m || !m.id) return;
  var rows = document.querySelectorAll('.dp-match-row[data-match-id]');
  rows.forEach(function(row) {
    if (row.getAttribute('data-match-id') !== String(m.id)) return;
    var scorePill = row.querySelector('.dp-row-score-pill');
    var statusEl = row.querySelector('.dp-row-status');
    row.classList.toggle('is-live', Boolean(m.is_live));
    if (scorePill && m.state !== 'pre') {
      scorePill.textContent = m.home_score + ' - ' + m.away_score;
      scorePill.classList.toggle('is-live', Boolean(m.is_live));
      scorePill.classList.remove('is-pre');
    }
    if (statusEl && m.status_text) {
      statusEl.textContent = m.status_text;
      statusEl.classList.toggle('is-live', Boolean(m.is_live));
    }
  });
}

function triggerModalGoalFlash(hTeam, aTeam, newH, newA) {
  var scoreEl = document.getElementById('tm-score');
  if (scoreEl) {
    scoreEl.classList.remove('dp-score-goal-flash');
    void scoreEl.offsetWidth;
    scoreEl.classList.add('dp-score-goal-flash');
  }

  var scoreboard = document.querySelector('.dp-mc-scoreboard');
  if (!scoreboard) return;
  var oldAlert = document.getElementById('tm-goal-flash-banner');
  if (oldAlert) oldAlert.remove();

  var banner = document.createElement('div');
  banner.id = 'tm-goal-flash-banner';
  banner.className = 'dp-goal-alert-bar';
  banner.textContent = '⚽ هدف جديد الآن! ' + hTeam + ' (' + newH + ' - ' + newA + ') ' + aTeam;
  scoreboard.parentElement.insertBefore(banner, scoreboard);

  setTimeout(function() {
    if (banner && banner.parentNode) banner.remove();
  }, 6000);
}

async function silentSyncOpenMatchModal(modalToken) {
  if (window._liveModalSyncBusy) return;
  if (document.hidden) return;
  var modal = document.getElementById('today-match-modal');
  var m = window.activeMatchModalData;
  if (!modal || modal.style.display !== 'flex' || !m || modalToken !== window._matchModalToken) {
    stopMatchModalLiveSync();
    return;
  }

  window._liveModalSyncBusy = true;
  try {
    var res = await fetch('/api/match_stats/' + encodeURIComponent(m.league_code || 'PL') + '/' + encodeURIComponent(m.id) + '?_t=' + Date.now());
    if (!res.ok || modalToken !== window._matchModalToken) return;
    var json = await res.json();
    if (modalToken !== window._matchModalToken) return;

    var payload = (json && json.data) ? json.data : json;
    if (!payload) return;

    var prevState = m.state;
    var prevScoreStr = (m.state === 'pre') ? '' : (String(m.home_score) + '-' + String(m.away_score));

    // تحديث القناة والمعلق إذا تم التحقق منهما
    if (payload.broadcast) {
      var bc = payload.broadcast;
      if (bc.channel) {
        m.channel = bc.channel;
        m.channel_verified = Boolean(bc.channel_verified);
        safeText('tm-info-channel', bc.channel);
      }
      if (bc.commentator) {
        m.commentator = bc.commentator;
        m.commentator_verified = Boolean(bc.commentator_verified);
        safeText('tm-info-comm', bc.commentator + (bc.commentator_verified ? ' ✓' : ''));
      }
    }

    var newState = payload.state || m.state;
    var localKickoff = (typeof formatLocalKickoff === 'function')
      ? formatLocalKickoff(m.kickoff_iso, m.kickoff_time, true)
      : (m.kickoff_time || '--:--');

    if (newState === 'in' || newState === 'post') {
      var newH = (payload.home_score !== undefined && payload.home_score !== '-') ? String(payload.home_score) : String(m.home_score);
      var newA = (payload.away_score !== undefined && payload.away_score !== '-') ? String(payload.away_score) : String(m.away_score);
      var newStatusTxt = payload.status_text || (newState === 'post' ? 'انتهت' : m.status_text);

      m.state = newState;
      m.is_live = (newState === 'in');
      m.home_score = newH;
      m.away_score = newA;
      m.status_text = newStatusTxt;

      safeText('tm-score', newH + ' - ' + newA);
      safeText('tm-status-text', newStatusTxt + ' • 🕒 ' + localKickoff);
      syncBackgroundMatchRow(m);

      // إذا انطلقت المباراة الآن من حالة pre -> in نفعّل الإحصائيات فوراً
      if (prevState === 'pre') {
        togglePreMatchStatsNotice(false, localKickoff);
      }

      // وميض لحظي عند تسجيل هدف جديد أثناء فتح النافذة
      var newScoreStr = newH + '-' + newA;
      if (prevScoreStr && prevScoreStr !== newScoreStr && prevScoreStr !== '---') {
        triggerModalGoalFlash(m.home_team, m.away_team, newH, newA);
      }

      if (payload.has_stats || payload.home) {
        window.activeMatchStatsData = payload;
        renderStatsIntoModal(payload, buildFallbackStatsFromMatch(m));
      }

      // تحديث صامت للتبويب المفتوح حالياً فقط بدون إزعاج أو فقدان التمرير
      if (window._activeMatchTab === 'events') {
        loadMatchEvents(true);
      } else if (window._activeMatchTab === 'wave') {
        loadMatchMomentumWave(true);
      } else if (window._activeMatchTab === 'lineup' && payload.lineups && payload.lineups.has_lineups) {
        loadMatchLineup(true);
      }

      // إيقاف التزامن تلقائياً فور انتهاء المباراة
      if (newState === 'post') {
        stopMatchModalLiveSync();
      }
    }
  } catch (e) {
  } finally {
    window._liveModalSyncBusy = false;
  }
}

function startMatchModalLiveSyncIfNeeded(m, modalToken) {
  stopMatchModalLiveSync();
  if (!shouldAutoSyncMatch(m)) return;

  setLiveSyncPillVisible(true);
  window._liveModalSyncTimer = setInterval(function() {
    silentSyncOpenMatchModal(modalToken);
  }, 25000);
}

// تحديث فوري عند عودة المستخدم لتبويب المتصفح أثناء فتح مباراة مباشرة
document.addEventListener('visibilitychange', function() {
  if (!document.hidden && window._liveModalSyncTimer && window.activeMatchModalData) {
    silentSyncOpenMatchModal(window._matchModalToken);
  }
});

window.openTodayMatchModal = async function(idx) {
  try {
    var matches = window.currentTodayMatches || [];
    var m = matches[idx];
    if (!m) return;

    stopMatchModalLiveSync();
    var oldAlert = document.getElementById('tm-goal-flash-banner');
    if (oldAlert) oldAlert.remove();

    var modalToken = ++window._matchModalToken;
    window.activeMatchModalData = m;
    window.activeMatchStatsData = null;
    window._activeEventsFilter = 'all';
    window._activeLineupMode = null;
    window.switchMatchTab('stats');

    var modal = document.getElementById('today-match-modal');
    if (!modal) return;

    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';

    var localKickoff = (typeof formatLocalKickoff === 'function')
      ? formatLocalKickoff(m.kickoff_iso, m.kickoff_time, true)
      : (m.kickoff_time || '--:--');

    safeHtml(
      'tm-league-badge',
      (typeof renderLeagueLogoHtml === 'function'
        ? renderLeagueLogoHtml(m.league_code, m.league_flag || '⚽', 'size-xs', m.league_logo)
        : escHtml(m.league_flag || '⚽')) +
      '<span>' + escHtml(m.league_name) + '</span>'
    );
    safeText('tm-status-text', m.status_text + ' • 🕒 ' + localKickoff);
    safeSrc('tm-home-crest', m.home_crest);
    safeText('tm-home-name', m.home_team);
    safeSrc('tm-away-crest', m.away_crest);
    safeText('tm-away-name', m.away_team);
    safeText('tm-score', m.state === 'pre' ? 'VS' : (m.home_score + ' - ' + m.away_score));
    safeText('tm-venue', '🏟️ ' + m.venue);
    safeText('tm-info-channel', m.channel);
    safeText('tm-info-comm', m.commentator);

    var fallbackStats = buildFallbackStatsFromMatch(m);
    var isPreMatch = (m.state === 'pre' && !m.is_live);
    togglePreMatchStatsNotice(isPreMatch, localKickoff);
    if (!isPreMatch) {
      renderStatsIntoModal(m.stats || fallbackStats, fallbackStats);
    }

    startMatchModalLiveSyncIfNeeded(m, modalToken);

    var res = await fetch('/api/match_stats/' + (m.league_code || 'PL') + '/' + m.id);
    if (modalToken !== window._matchModalToken) return;
    if (res.ok) {
      var json = await res.json();
      if (modalToken !== window._matchModalToken) return;
      var statsPayload = (json && json.data) ? json.data : json;

      if (statsPayload && statsPayload.broadcast) {
        var bc = statsPayload.broadcast;
        if (bc.channel) {
          m.channel = bc.channel;
          m.channel_verified = Boolean(bc.channel_verified);
          safeText('tm-info-channel', bc.channel);
        }
        if (bc.commentator) {
          m.commentator = bc.commentator;
          m.commentator_verified = Boolean(bc.commentator_verified);
          safeText('tm-info-comm', bc.commentator + (bc.commentator_verified ? ' ✓' : ''));
        }
      }

      if (statsPayload && (statsPayload.state === 'in' || statsPayload.state === 'post')) {
        if (statsPayload.home_score !== undefined && statsPayload.home_score !== '-') {
          m.home_score = String(statsPayload.home_score);
          m.away_score = String(statsPayload.away_score);
          safeText('tm-score', m.home_score + ' - ' + m.away_score);
        }
        if (statsPayload.status_text) {
          m.status_text = statsPayload.status_text;
          safeText('tm-status-text', m.status_text + ' • 🕒 ' + localKickoff);
        }
        m.state = statsPayload.state;
        m.is_live = (statsPayload.state === 'in');
        syncBackgroundMatchRow(m);
        if (m.state === 'post') stopMatchModalLiveSync();
      }

      if (isPreMatch && (!statsPayload || statsPayload.state === 'pre')) {
        togglePreMatchStatsNotice(true, localKickoff);
        return;
      }
      if (statsPayload && (statsPayload.has_stats || statsPayload.home)) {
        togglePreMatchStatsNotice(false, localKickoff);
        window.activeMatchStatsData = statsPayload;
        renderStatsIntoModal(statsPayload, fallbackStats);
      }
    }
  } catch (err) {
    console.warn("تم الاعتماد على الإحصائيات المدمجة:", err);
  }
};

// =========================================================
// 5. كارت الرادار ومختبر السيناريوهات التكتيكي (Dixon-Coles Sandbox)
// =========================================================
window.openModal = function(idx) {
  try {
    var fixtures = window.currentFixtures || [];
    var f = fixtures[idx];
    if (!f) return;

    currentModalFixture = f;
    var modal = document.getElementById('tactical-modal');
    if (!modal) return;

  var localFixtureTime = (typeof formatLocalKickoff === 'function')
      ? formatLocalKickoff(f.kickoff_iso, f.kickoff_time, false)
      : (f.kickoff_time || '');
    safeText('m-title', (f.home.name || f.home.short) + ' VS ' + (f.away.name || f.away.short));
    safeText('m-time', 'الجولة ' + f.gameweek + ' • 🕒 ' + localFixtureTime);

    var rBadge = document.getElementById('m-radar-badge');
    if (rBadge) {
      rBadge.innerText = f.edge.label || 'تحليل المباراة';
      rBadge.style.color = f.edge.color || 'var(--accent-green)';
    }
    safeText('m-radar-text', f.edge.reason || 'تحليل تكتيكي معتمد على تقييمات إيلو ونموذج ديكسون-كولز.');

    var h2h = f.h2h || {};
    safeText('h2h-lbl-h', 'فوز ' + f.home.short + ': ' + (h2h.home_wins || 0));
    safeText('h2h-lbl-d', 'تعادل: ' + (h2h.draws || 0));
    safeText('h2h-lbl-a', 'فوز ' + f.away.short + ': ' + (h2h.away_wins || 0));

    var totalH2h = (h2h.home_wins || 0) + (h2h.draws || 0) + (h2h.away_wins || 0);
    if (totalH2h > 0) {
      safeWidth('h2h-bar-h', Math.round(((h2h.home_wins || 0) / totalH2h) * 100));
      safeWidth('h2h-bar-d', Math.round(((h2h.draws || 0) / totalH2h) * 100));
      safeWidth('h2h-bar-a', Math.round(((h2h.away_wins || 0) / totalH2h) * 100));
    }

    // توافق تام مع مفاتيح السيرفر (streak_text أو streak)
    safeText('h2h-streak-txt', h2h.streak_text || h2h.streak || 'المواجهات المباشرة الأخيرة بين الفريقين');
    safeText('h2h-avg-goals', h2h.avg_goals ? ('معدل الأهداف: ' + h2h.avg_goals) : '');

    var chipsList = document.getElementById('h2h-chips-list');
    if (chipsList) {
      var recMatches = h2h.recent_matches || [];
      chipsList.innerHTML = recMatches.map(function(item) {
        var rCode = String(item.res || item.winner || 'D').toUpperCase();
        var cls = (rCode === 'H' || rCode === 'W') ? 'w' : (rCode === 'A' || rCode === 'L') ? 'l' : 'd';
        var yr = item.date || item.season || '';
       return '<span class="h2h-chip chip-' + cls + '" style="background:var(--surface-inset); border:1px solid var(--card-border); padding:3px 8px; border-radius:6px; font-size:0.74rem; margin:2px; display:inline-block;">' + escHtml(item.score) + ' (' + escHtml(yr) + ')</span>';
      }).join('');
    }

    safeText('m-h-name', f.home.short);
    safeText('m-a-name', f.away.short);
    safeText('m-h-att', f.home.attack);
    safeText('m-a-def', f.away.defense);
    safeText('m-a-name2', f.away.short);
    safeText('m-h-name2', f.home.short);
    safeText('m-a-att', f.away.attack);
    safeText('m-h-def', f.home.defense);
    safeText('sb-h-name', f.home.short);
    safeText('sb-a-name', f.away.short);
    safeText('sb-inj-h-name', f.home.short);
    safeText('sb-inj-a-name', f.away.short);
    safeText('sb-inj-h-badge', '(-12%)');
    safeText('sb-inj-a-badge', '(-12%)');
    window._sandboxAbsenceImpact = { home: 0.12, away: 0.12, homeReal: 0, awayReal: 0 };
    var injH = document.getElementById('sb-inj-home');
    var injA = document.getElementById('sb-inj-away');
    if (injH) injH.checked = false;
    if (injA) injA.checked = false;
    safeText('m-absences-summary', 'جاري سحب قائمة الغيابات...');
    safeHtml('m-absences-body', '<div style="grid-column:1/-1; text-align:center; color:var(--muted); font-size:0.78rem; padding:10px;">جاري فحص الإصابات الرسمية...</div>');

    if (f.fixture_id) {
      var lgAbs = (typeof activeLeague !== 'undefined' && activeLeague) ? activeLeague : 'PL';
      var fidAbs = String(f.fixture_id);
      fetch(
        '/api/match_absences/' + encodeURIComponent(lgAbs) + '/' + encodeURIComponent(fidAbs) +
        '?home_id=' + encodeURIComponent(f.home.id || '') +
        '&away_id=' + encodeURIComponent(f.away.id || '') +
        '&home_name=' + encodeURIComponent(f.home.short || '') +
        '&away_name=' + encodeURIComponent(f.away.short || '')
      )
        .then(function(r) { return r.ok ? r.json() : null; })
        .then(function(json) {
          if (!currentModalFixture || String(currentModalFixture.fixture_id) !== fidAbs) return;
          var d = json && json.data;
          if (!d) return;
          var hImp = Number(d.home_impact) || 0;
          var aImp = Number(d.away_impact) || 0;
          window._sandboxAbsenceImpact = {
            home: hImp > 0 ? hImp : 0.12,
            away: aImp > 0 ? aImp : 0.12,
            homeReal: hImp,
            awayReal: aImp
          };
          safeText('sb-inj-h-badge', hImp > 0 ? ('(' + d.home_count + ' غيابات • -' + Math.round(hImp * 100) + '%)') : '(افتراضي -12%)');
          safeText('sb-inj-a-badge', aImp > 0 ? ('(' + d.away_count + ' غيابات • -' + Math.round(aImp * 100) + '%)') : '(افتراضي -12%)');
          safeText('m-absences-summary', ((d.home_count || 0) + (d.away_count || 0)) + ' غياب مسجل • قابل للمحاكاة في المختبر');
          safeHtml(
            'm-absences-body',
            '<div class="dp-abs-col">' +
              '<div class="dp-abs-col-hdr" style="color:var(--accent-green);">' + escHtml(f.home.short) + ' (' + escHtml(d.home_count || 0) + ')</div>' +
              renderAbsencesListHtml(d.home_absences) +
            '</div>' +
            '<div class="dp-abs-col">' +
              '<div class="dp-abs-col-hdr" style="color:var(--accent-cyan);">' + escHtml(f.away.short) + ' (' + escHtml(d.away_count || 0) + ')</div>' +
              renderAbsencesListHtml(d.away_absences) +
            '</div>'
          );
          // تفعيل محاكاة الغيابات تلقائياً إذا كانت هناك غيابات رسمية مسجلة
          var ih = document.getElementById('sb-inj-home');
          var ia = document.getElementById('sb-inj-away');
          if (ih) ih.checked = hImp > 0;
          if (ia) ia.checked = aImp > 0;
          if (hImp > 0 || aImp > 0) window.recalculateSandbox();
        })
        .catch(function() {
          safeText('m-absences-summary', 'غير متوفر حالياً');
          safeHtml('m-absences-body', '<div style="grid-column:1/-1; text-align:center; color:var(--muted); font-size:0.78rem;">تعذر جلب قائمة الغيابات، يمكنك اختبار تأثير غياب النجوم يدوياً في المختبر.</div>');
        });
    }

    // تحديث أشرطة مقارنة الهجوم والدفاع بصرياً
    var sum1 = (Number(f.home.attack) || 1) + (Number(f.away.defense) || 1);
    safeWidth('m-bar-h-att', Math.round(((Number(f.home.attack) || 1) / sum1) * 100));
    safeWidth('m-bar-a-def', Math.round(((Number(f.away.defense) || 1) / sum1) * 100));

    var sum2 = (Number(f.away.attack) || 1) + (Number(f.home.defense) || 1);
    safeWidth('m-bar-a-att', Math.round(((Number(f.away.attack) || 1) / sum2) * 100));
    safeWidth('m-bar-h-def', Math.round(((Number(f.home.defense) || 1) / sum2) * 100));

    var redH = document.getElementById('sb-red-home');
    var redA = document.getElementById('sb-red-away');
    var boost = document.getElementById('sb-home-boost');
    if (redH) redH.checked = false;
    if (redA) redA.checked = false;
    if (boost) boost.value = 1.20;

    var aiResp = document.getElementById('ai-response-box');
    if (aiResp) {
      aiResp.style.display = 'none';
      aiResp.innerHTML = '';
    }

   window.recalculateSandbox();
    window.switchTacticalTab('analysis');
    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';

    // سحب سجل المواجهات المباشرة الرسمي الحقيقي من السيرفر وتحديث البطاقة فور وصوله
    if (f.fixture_id) {
      var lgCodeH2h = (typeof activeLeague !== 'undefined' && activeLeague) ? activeLeague : 'PL';
      var fidSnapshot = String(f.fixture_id);
      fetch(
        '/api/fixture_h2h/' + encodeURIComponent(lgCodeH2h) + '/' + encodeURIComponent(fidSnapshot) +
        '?home_id=' + encodeURIComponent(f.home.id || '') +
        '&home_short=' + encodeURIComponent(f.home.short || '') +
        '&away_short=' + encodeURIComponent(f.away.short || '')
      )
        .then(function(r) { return r.ok ? r.json() : null; })
        .then(function(json) {
          if (!currentModalFixture || String(currentModalFixture.fixture_id) !== fidSnapshot) return;
          var rh = json && json.h2h;
          if (!rh || !rh.is_real) return;

          safeText('h2h-lbl-h', 'فوز ' + f.home.short + ': ' + (rh.home_wins || 0));
          safeText('h2h-lbl-d', 'تعادل: ' + (rh.draws || 0));
          safeText('h2h-lbl-a', 'فوز ' + f.away.short + ': ' + (rh.away_wins || 0));
          var totR = (rh.home_wins || 0) + (rh.draws || 0) + (rh.away_wins || 0);
          if (totR > 0) {
            safeWidth('h2h-bar-h', Math.round((rh.home_wins / totR) * 100));
            safeWidth('h2h-bar-d', Math.round((rh.draws / totR) * 100));
            safeWidth('h2h-bar-a', Math.round((rh.away_wins / totR) * 100));
          }
          safeText('h2h-streak-txt', rh.streak_text || '');
          safeText('h2h-avg-goals', rh.avg_goals ? ('معدل الأهداف الحقيقي: ' + rh.avg_goals) : '');

          var hdrSpan = document.querySelector('#tactical-modal .h2h-header span:first-child');
          if (hdrSpan) hdrSpan.innerText = 'السجل الرسمي لآخر المواجهات المباشرة (H2H)';

          var chipsBox = document.getElementById('h2h-chips-list');
          if (chipsBox && Array.isArray(rh.recent_matches)) {
            chipsBox.innerHTML = rh.recent_matches.map(function(item) {
              var rc = String(item.res || 'D').toUpperCase();
              var cls = rc === 'W' ? 'w' : (rc === 'L' ? 'l' : 'd');
              return '<span class="h2h-chip chip-' + cls + '" style="background:var(--surface-inset); border:1px solid var(--card-border); padding:3px 8px; border-radius:6px; font-size:0.74rem; margin:2px; display:inline-block;">' +
                escHtml(item.score) + ' (' + escHtml(item.date || '') + ')</span>';
            }).join('');
          }
        })
        .catch(function() {});
    }
  } catch (err) {
    console.error("خطأ في فتح نافذة الرادار:", err);
  }
};

window.switchTacticalTab = function(tab) {
  var tAnalysis = document.getElementById('tactical-tab-analysis');
  var tSandbox = document.getElementById('tactical-tab-sandbox');
  var bAnalysis = document.getElementById('btn-tac-analysis');
  var bSandbox = document.getElementById('btn-tac-sandbox');

  if (tAnalysis) tAnalysis.style.display = (tab === 'analysis') ? 'block' : 'none';
  if (tSandbox) tSandbox.style.display = (tab === 'sandbox') ? 'block' : 'none';
  if (bAnalysis) bAnalysis.classList.toggle('active', tab === 'analysis');
  if (bSandbox) bSandbox.classList.toggle('active', tab === 'sandbox');
};

function factorial(n) { return n <= 1 ? 1 : n * factorial(n - 1); }

function dixonColesTauJS(h, a, lam, mu, rho) {
  if (h === 0 && a === 0) return Math.max(0.2, 1.0 - (lam * mu * rho));
  if (h === 0 && a === 1) return Math.max(0.2, 1.0 + (lam * rho));
  if (h === 1 && a === 0) return Math.max(0.2, 1.0 + (mu * rho));
  if (h === 1 && a === 1) return Math.max(0.2, 1.0 - rho);
  return 1.0;
}

window.recalculateSandbox = function() {
  if (!currentModalFixture) return;
  var f = currentModalFixture;
  var redH = document.getElementById('sb-red-home') ? document.getElementById('sb-red-home').checked : false;
  var redA = document.getElementById('sb-red-away') ? document.getElementById('sb-red-away').checked : false;
  var boost = document.getElementById('sb-home-boost') ? parseFloat(document.getElementById('sb-home-boost').value) : 1.20;

  safeText('sb-boost-val', boost.toFixed(2) + 'x');
  var homeXg = (f.home.xg || 1.5) * (boost / 1.20);
  var awayXg = (f.away.xg || 1.1);

  if (redH) { homeXg *= 0.62; awayXg *= 1.18; }
  
  
  var injHChecked = document.getElementById('sb-inj-home') ? document.getElementById('sb-inj-home').checked : false;
  var injAChecked = document.getElementById('sb-inj-away') ? document.getElementById('sb-inj-away').checked : false;
  var impObj = window._sandboxAbsenceImpact || { home: 0.12, away: 0.12 };
  if (injHChecked) {
    var pHInj = Math.min(0.28, Math.max(0.05, Number(impObj.home) || 0.12));
    homeXg *= (1.0 - pHInj);
    awayXg *= (1.0 + pHInj * 0.35);
  }
  if (injAChecked) {
    var pAInj = Math.min(0.28, Math.max(0.05, Number(impObj.away) || 0.12));
    awayXg *= (1.0 - pAInj);
    homeXg *= (1.0 + pAInj * 0.35);
  }

  homeXg = Math.max(0.25, Math.min(4.2, homeXg));
  awayXg = Math.max(0.25, Math.min(3.8, awayXg));

  // بناء مصفوفة بواسون المعدلة بديكسون-كولز (0..5 أهداف) بنفس معاملات السيرفر
  var maxG = 5;
  var mat = [];
  var sumMat = 0;
  for (var h = 0; h <= maxG; h++) {
    mat[h] = [];
    for (var a = 0; a <= maxG; a++) {
      var pPoi = (Math.exp(-homeXg) * Math.pow(homeXg, h) / factorial(h)) *
                 (Math.exp(-awayXg) * Math.pow(awayXg, a) / factorial(a));
      var tau = dixonColesTauJS(h, a, homeXg, awayXg, -0.11);
      mat[h][a] = pPoi * tau;
      sumMat += mat[h][a];
    }
  }

  var pHomeRaw = 0, pDrawRaw = 0, pAwayRaw = 0, pBttsRaw = 0, pOverRaw = 0;
  for (var h2 = 0; h2 <= maxG; h2++) {
    for (var a2 = 0; a2 <= maxG; a2++) {
      mat[h2][a2] /= (sumMat || 1);
      var cellP = mat[h2][a2];
      if (h2 > a2) pHomeRaw += cellP;
      else if (h2 === a2) pDrawRaw += cellP;
      else pAwayRaw += cellP;

      if (h2 >= 1 && a2 >= 1) pBttsRaw += cellP;
      if ((h2 + a2) > 2.5) pOverRaw += cellP;
    }
  }

 var pH = Math.round(pHomeRaw * 100);
  var pD = Math.round(pDrawRaw * 100);
  if (pH + pD > 100) pD = 100 - pH;
  var pA = Math.max(0, 100 - (pH + pD));

  // استخراج النتيجة الأكثر اتساقاً مع الكفة الراجحة
  var bestH = 1, bestA = 1, maxCell = -1;
  for (var bh = 0; bh <= 3; bh++) {
    for (var ba = 0; ba <= 3; ba++) {
      var validSide = (pH >= pD && pH >= pA && bh > ba) ||
                      (pA > pH && pA >= pD && ba > bh) ||
                      (pD > pH && pD > pA && bh === ba);
      if (validSide && mat[bh][ba] > maxCell) {
        maxCell = mat[bh][ba];
        bestH = bh;
        bestA = ba;
      }
    }
  }

  safeText('sb-score', bestH + ' - ' + bestA);
  safeText('sb-xg-text', 'xG: ' + homeXg.toFixed(2) + ' - ' + awayXg.toFixed(2));

  safeWidth('sb-bar-h', pH);
  safeWidth('sb-bar-d', pD);
  safeWidth('sb-bar-a', pA);
  safeText('sb-lbl-h', pH + '%');
  safeText('sb-lbl-d', pD + '%');
  safeText('sb-lbl-a', pA + '%');

  safeText('sb-btts', Math.round(pBttsRaw * 100) + '%');
  safeText('sb-over', Math.round(pOverRaw * 100) + '%');

  var grid = document.getElementById('sb-heatmap-grid');
  if (grid) {
    var html = '<tr><th style="padding:6px; border:1px solid var(--card-border);">المضيف \\ الضيف</th><th>0</th><th>1</th><th>2</th><th>3</th></tr>';
    for (var rh = 0; rh <= 3; rh++) {
      html += '<tr><th style="padding:6px; border:1px solid var(--card-border);">' + rh + '</th>';
      for (var ra = 0; ra <= 3; ra++) {
        var prob = Math.round(mat[rh][ra] * 1000) / 10;
        var bg = prob >= 13 ? 'rgba(0, 230, 118, 0.35)' : prob >= 7.5 ? 'rgba(255, 214, 0, 0.25)' : 'rgba(255, 255, 255, 0.04)';
        html += '<td style="background:' + bg + '; font-weight:800; padding:6px; text-align:center; border:1px solid var(--card-border);">' + prob + '%</td>';
      }
      html += '</tr>';
    }
    grid.innerHTML = html;
  }
};

window.resetSandbox = function() {
  var redH = document.getElementById('sb-red-home');
  var redA = document.getElementById('sb-red-away');
  var injH = document.getElementById('sb-inj-home');
  var injA = document.getElementById('sb-inj-away');
  var boost = document.getElementById('sb-home-boost');
  if (redH) redH.checked = false;
  if (redA) redA.checked = false;
  if (injH) injH.checked = false;
  if (injA) injA.checked = false;
  if (boost) boost.value = 1.20;
  window.recalculateSandbox();
};

// =========================================================
// 6. المحلل الذكي، صحيفة الجولة، وتذكرة الحسم
// =========================================================
window.askAiPundit = async function() {
  if (!currentModalFixture) return;
  var f = currentModalFixture;
  var btn = document.getElementById('ai-ask-btn');
  var box = document.getElementById('ai-response-box');
  if (!btn || !box) return;

  btn.disabled = true;
  btn.innerText = 'جاري التحليل... ⏳';
  box.style.display = 'block';
  box.innerText = 'يقوم المحلل التكتيكي بدراسة بيانات الفريقين...';

  try {
    var payload = {
      home_team: f.home.short || f.home.name,
      away_team: f.away.short || f.away.name,
      home_prob: Number(f.home.prob) || 40,
      draw_prob: Number(f.draw_prob) || 28,
      away_prob: Number(f.away.prob) || 32,
      home_xg: Number(f.home.xg) || 1.4,
      away_xg: Number(f.away.xg) || 1.1,
      home_elo: Number(f.home.elo) || 1550,
      away_elo: Number(f.away.elo) || 1520,
      edge_label: (f.edge && f.edge.label) || '',
      edge_reason: (f.edge && f.edge.reason) || '',
      streak_text: (f.h2h && (f.h2h.streak_text || f.h2h.streak)) || ''
    };

    var res = await fetch('/api/ai_analysis', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (res.status === 429) {
      var limData = await res.json().catch(function() { return {}; });
      box.innerText = '⏳ ' + (limData.detail || 'تجاوزت الحد المسموح مؤقتاً، يرجى المحاولة بعد دقيقة.');
      return;
    }
    if (res.ok) {
      var data = await res.json();
      var txt = escHtml(data.analysis || 'تشير مؤشرات الأداء إلى تكافؤ نسبي مع أفضلية طفيفة للمضيف.');
      box.innerHTML = txt.replace(/\*\*(.*?)\*\*/g, '<strong style="color:var(--text);">$1</strong>');
    } else {
      throw new Error('Fallback');
    }
  } catch (e) {
    var favTeam = escHtml(f.home.prob >= f.away.prob ? f.home.short : f.away.short);
    box.innerHTML = 'تشير النمذجة التكتيكية إلى أفضلية نسبية لـ <strong>' +
      favTeam +
      '</strong> بناءً على فارق الأهداف المتوقعة (' + escHtml(f.home.xg) + ' مقابل ' + escHtml(f.away.xg) + ').';
  }finally {
    btn.disabled = false;
    btn.innerText = '✨ استشر المحلل الآن';
  }
};

window.openNewspaperModal = async function() {
  var modal = document.getElementById('newspaper-modal');
  var body = document.getElementById('gazette-body');
  if (!modal) return;
  modal.style.display = 'flex';
  document.body.style.overflow = 'hidden';

  if (body) {
    body.innerHTML = '<div class="loading-state">جاري صياغة تقرير الجولة من غرفة التحرير...</div>';
    try {
      var league = (typeof activeLeague !== 'undefined' && activeLeague) ? activeLeague : 'PL';
      var res = await fetch('/api/ai_newspaper/' + league);
      var data = await res.json().catch(function() { return {}; });
      if (res.status === 429) {
        body.innerHTML = '<div style="color:var(--accent-gold-bright); text-align:center; padding:18px; font-weight:700;">⏳ ' + escHtml(data.detail || 'تجاوزت الحد المسموح مؤقتاً، يرجى الانتظار دقيقة.') + '</div>';
        return;
      }

      var rawContent = escHtml(data.content || '');
      var formattedContent = rawContent
        .replace(/\*\*(.*?)\*\*/g, '<strong style="color:var(--accent-gold);">$1</strong>')
        .replace(/\n/g, '<br>');

      body.innerHTML =
        (data.headline ? '<h3 style="color:var(--accent-gold); font-size:1.15rem; margin-bottom:12px; border-bottom:1px solid var(--card-border); padding-bottom:8px;">' + escHtml(data.headline) + '</h3>' : '') +
        '<div style="line-height:1.8; font-size:0.9rem; color:var(--text-secondary);">' + formattedContent + '</div>';
    } catch (e) {
      body.innerHTML = '<div style="color:var(--accent-red); text-align:center;">تعذر جلب الصحيفة حالياً.</div>';
    }
  }
};

window.openAccaModal = async function() {
  var modal = document.getElementById('acca-modal');
  var listEl = document.getElementById('acca-picks-list');
  var probEl = document.getElementById('acca-joint-prob');
  if (!modal) return;

  modal.style.display = 'flex';
  document.body.style.overflow = 'hidden';

  if (listEl) listEl.innerHTML = '<div class="loading-state" style="padding:20px 0;">جاري استخراج أعلى 3 مباريات موثوقية...</div>';
  if (probEl) probEl.innerText = '...';

  try {
    var league = (typeof activeLeague !== 'undefined' && activeLeague) ? activeLeague : 'PL';
    var res = await fetch('/api/safe_accumulator/' + league);
    var data = await res.json();
    var picks = data.picks || [];

    if (picks.length === 0) {
      if (listEl) listEl.innerHTML = '<div style="text-align:center; color:var(--muted); padding:16px;">لا توجد مباريات كافية في هذه الجولة لبناء التذكرة.</div>';
      if (probEl) probEl.innerText = '0%';
      return;
    }

   if (listEl) {
      listEl.innerHTML = picks.map(function(p, i) {
        return '<div style="background:var(--surface-inset); border:1px solid var(--card-border); border-right:4px solid var(--accent-green); border-radius:12px; padding:12px; margin-bottom:10px; display:flex; justify-content:space-between; align-items:center;">' +
          '<div>' +
            '<div style="font-size:0.78rem; color:var(--muted);">المواجهة #' + (i + 1) + ': ' + escHtml(p.match) + '</div>' +
            '<div style="font-weight:900; font-size:0.95rem; color:var(--text); margin-top:2px;">✅ ' + escHtml(p.bet) + '</div>' +
          '</div>' +
          '<span style="background:var(--accent-green-soft); color:var(--accent-green); border:1px solid rgba(16,185,129,0.35); padding:4px 10px; border-radius:12px; font-weight:900; font-size:0.85rem;">' + escHtml(p.confidence) + '%</span>' +
        '</div>';
      }).join('');
    }
    if (probEl) probEl.innerText = (data.joint_probability || 0) + '%';
  } catch (e) {
    if (listEl) listEl.innerHTML = '<div style="color:var(--accent-red); text-align:center;">تعذر حساب التذكرة حالياً.</div>';
  }
};

// =========================================================
// 7. محرك مجريات وأحداث المباراة الحية بالدقيقة (ESPN Live Timeline)
// =========================================================


window.filterMatchTimeline = function(filterType, btnEl) {
  window._activeEventsFilter = filterType || 'all';
  document.querySelectorAll('.dp-ev-filter-pill').forEach(function(b) {
    b.classList.remove('active');
  });
  if (btnEl) btnEl.classList.add('active');

  var list = window.currentMatchEventsCache || [];
  var filtered = list;
  if (filterType === 'goals') {
    filtered = list.filter(function(e) { return e.type === 'goal' || e.type === 'disallowed_goal'; });
  } else if (filterType === 'chances') {
    filtered = list.filter(function(e) { return e.type === 'woodwork' || e.type === 'missed_penalty' || e.type === 'big_chance'; });
  } else if (filterType === 'subs') {
    filtered = list.filter(function(e) { return e.type === 'sub'; });
  } else if (filterType === 'cards') {
    filtered = list.filter(function(e) { return e.type === 'yellow_card' || e.type === 'red_card'; });
  }
  renderMatchEventsItems(filtered);
};

function renderMatchEventsItems(events) {
  var listBox = document.getElementById('tm-events-timeline-list');
  if (!listBox) return;

  if (!events || events.length === 0) {
    listBox.innerHTML = '<div class="dp-empty-state" style="padding:22px;">لا توجد أحداث مسجلة ضمن هذا التصنيف حتى الآن.</div>';
    return;
  }

  var iconMap = {
    'goal': '⚽', 'disallowed_goal': '🚫', 'missed_penalty': '❌',
    'woodwork': '🥅', 'big_chance': '🔥', 'sub': '🔄',
    'yellow_card': '🟨', 'red_card': '🟥'
  };

  listBox.innerHTML = events.map(function(ev) {
    var ico = iconMap[ev.type] || '•';
    var bodyContent = '';
    if (ev.type === 'sub') {
      bodyContent =
        '<div style="display:flex; flex-wrap:wrap; gap:10px; font-size:0.78rem; margin-top:4px;">' +
          '<span style="color:var(--accent-green); font-weight:700;">دخول: ' + escHtml(ev.player || '-') + '</span>' +
          (ev.secondary_player ? '<span style="color:var(--accent-red); font-weight:700;">خروج: ' + escHtml(ev.secondary_player) + '</span>' : '') +
        '</div>';
    } else {
      bodyContent = '<div style="font-size:0.78rem; color:var(--muted); margin-top:3px; line-height:1.5;">' + escHtml(ev.detail || '') + '</div>';
    }

    return '<div class="dp-ev-card ev-' + escHtml(ev.type) + '">' +
      '<div class="dp-ev-clock">' + escHtml(ev.clock) + '</div>' +
      '<div style="font-size:1.05rem; line-height:1.3;">' + ico + '</div>' +
      '<div style="flex:1; min-width:0;">' +
        '<div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">' +
          '<strong style="font-size:0.84rem; color:var(--text);">' + escHtml(ev.title) + '</strong>' +
          '<span class="dp-ev-team-pill ' + (ev.side === 'home' ? 'is-home' : 'is-away') + '">' + escHtml(ev.team_name) + '</span>' +
        '</div>' +
        bodyContent +
      '</div>' +
    '</div>';
  }).join('');
}

async function loadMatchEvents(silent) {
  var container = document.getElementById('tm-events-content');
  var m = window.activeMatchModalData;
  if (!container || !m) return;
  var reqToken = window._matchModalToken;

  if (m.state === 'pre') {
    container.innerHTML = '<div class="dp-empty-state" style="padding:26px 16px;">لم تنطلق صافرة البداية بعد؛ ستظهر مجريات اللقاء فور بدء المباراة.</div>';
    return;
  }

  var scrollBody = document.getElementById('tm-modal-scroll-body');
  var prevScroll = scrollBody ? scrollBody.scrollTop : 0;

  if (!silent) {
    container.innerHTML = '<div class="loading-state" style="padding:28px 0;">جاري جلب مجريات وأحداث اللقاء...</div>';
  }

  var events = [];
  try {
    var res = await fetch('/api/match_events/' + (m.league_code || 'PL') + '/' + m.id);
    if (res.ok) {
      var srv = await res.json();
      if (srv && Array.isArray(srv.events) && srv.events.length > 0) events = srv.events;
    }
  } catch (e) {}

  

  if (reqToken !== window._matchModalToken) return;
  window.currentMatchEventsCache = events;

  var activeF = window._activeEventsFilter || 'all';
  container.innerHTML =
    '<div class="dp-ev-filters">' +
      '<button type="button" class="dp-ev-filter-pill ' + (activeF === 'all' ? 'active' : '') + '" onclick="filterMatchTimeline(\'all\', this)">الكل (' + events.length + ')</button>' +
      '<button type="button" class="dp-ev-filter-pill ' + (activeF === 'goals' ? 'active' : '') + '" onclick="filterMatchTimeline(\'goals\', this)">الأهداف و VAR</button>' +
      '<button type="button" class="dp-ev-filter-pill ' + (activeF === 'chances' ? 'active' : '') + '" onclick="filterMatchTimeline(\'chances\', this)">القوائم والفرص</button>' +
      '<button type="button" class="dp-ev-filter-pill ' + (activeF === 'subs' ? 'active' : '') + '" onclick="filterMatchTimeline(\'subs\', this)">التبديلات</button>' +
      '<button type="button" class="dp-ev-filter-pill ' + (activeF === 'cards' ? 'active' : '') + '" onclick="filterMatchTimeline(\'cards\', this)">البطاقات</button>' +
    '</div>' +
    '<div id="tm-events-timeline-list" class="dp-ev-list"></div>';

  var activeBtn = container.querySelector('.dp-ev-filter-pill.active');
  window.filterMatchTimeline(activeF, activeBtn);
  if (silent && scrollBody) scrollBody.scrollTop = prevScroll;
}

// =========================================================
// 8. المشاركة السريعة للمباريات والتوقعات (Web Share API + Clipboard)
// =========================================================
async function shareFormattedText(title, text) {
  var shareUrl = window.location.href;
  if (navigator.share) {
    try {
      await navigator.share({ title: title, text: text, url: shareUrl });
      return;
    } catch (e) {}
  }
  try {
    await navigator.clipboard.writeText(text + '\n' + shareUrl);
    if (typeof window.showAppToast === 'function') {
      window.showAppToast('تم نسخ الملخص بنجاح — يمكنك مشاركته الآن');
    }
  } catch (e) {
    if (typeof window.showAppToast === 'function') {
      window.showAppToast('تعذر النسخ التلقائي على هذا المتصفح');
    }
  }
}

window.shareCurrentTodayMatch = function() {
  var m = window.activeMatchModalData;
  if (!m) return;
  var localTime = (typeof formatLocalKickoff === 'function')
    ? formatLocalKickoff(m.kickoff_iso, m.kickoff_time, true)
    : (m.kickoff_time || '');
  var scoreLine = m.state === 'pre'
    ? ('موعد الانطلاق: ' + localTime)
    : ('النتيجة: ' + m.home_score + ' - ' + m.away_score + ' (' + m.status_text + ')');
  var summary =
    '⚽ ' + m.home_team + ' ضد ' + m.away_team + '\n' +
    '🏆 ' + m.league_name + '\n' +
    '📊 ' + scoreLine + '\n' +
    '📺 القناة: ' + (m.channel || '-') +
    (m.commentator_verified ? (' | 🎙️ المعلق: ' + m.commentator) : '') + '\n' +
    'عبر DeepPitch Analytics Pro';
  shareFormattedText(m.home_team + ' vs ' + m.away_team, summary);
};

window.shareCurrentTacticalMatch = function() {
  var f = currentModalFixture;
  if (!f) return;
  var summary =
    '🧠 توقع DeepPitch Pro (نموذج Dixon-Coles):\n' +
    '⚽ ' + f.home.short + ' ضد ' + f.away.short + '\n' +
    '🎯 النتيجة المتوقعة: ' + f.predicted_score + ' (ثقة ' + f.score_confidence + '%)\n' +
    '📈 احتمالات الفوز: ' + f.home.short + ' ' + f.home.prob + '% | تعادل ' + f.draw_prob + '% | ' + f.away.short + ' ' + f.away.prob + '%\n' +
    '⚡ xG: ' + f.home.xg + ' - ' + f.away.xg;
  shareFormattedText('توقع ' + f.home.short + ' ضد ' + f.away.short, summary);
};