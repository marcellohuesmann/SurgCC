/* ============================================================
   GANTT MODULE — POCICESP Centro Cirúrgico
   Renderização de Mapa Cirúrgico com Timeline
   Dados: API Multitone /multitone/api?action=STATUS
   ============================================================ */

const GanttModule = (function () {
  'use strict';

  // ======================== CONFIG ========================
  const CONFIG = {
    pollIntervalMs: 15000,     // Polling a cada 15s
    timelineStartHour: 5,      // 05:00
    timelineEndHour: 22,       // 22:00
    animationDuration: 500,
  };

  // Mapeamento de eventId → fase cirúrgica
  const PHASE_MAP = {
    204: 'preparo',     // Sala Pronta
    192: 'preparo',     // Equipe em sala
    193: 'anestesia',   // Entrada Anestesista
    194: 'anestesia',   // Início Anestesia
    203: 'preparo',     // Liber.Posic.
    197: 'cirurgia',    // Início Cirurgia
    199: 'cirurgia',    // Entrada Assist.
    195: 'cirurgia',    // Saída Assist.
    198: 'finalizacao', // Fim Cirurgia
    196: 'finalizacao', // Fim Anestesia
    202: 'finalizacao', // Saída de Sala
    205: 'limpeza',     // Início Enf Limpeza
    206: 'limpeza',     // Fim Enf Limpeza
    207: 'limpeza',     // Início Limpeza ONET
    208: 'limpeza',     // Fim Limpeza ONET
    209: 'montagem',    // Início Montagem
    210: 'montagem',    // Pronta Livre
    211: 'montagem',    // Limpar Salas
  };

  const PHASE_LABELS = {
    preparo: 'Preparo',
    anestesia: 'Anestesia',
    cirurgia: 'Cirurgia',
    finalizacao: 'Finalização',
    limpeza: 'Limpeza',
    montagem: 'Montagem',
  };

  const PHASE_COLORS = {
    preparo: '#3b82f6',
    anestesia: '#7c3aed',
    cirurgia: '#ef4444',
    finalizacao: '#10b981',
    limpeza: '#f59e0b',
    montagem: '#06b6d4',
  };

  // ======================== STATE ========================
  let _pollTimer = null;
  let _container = null;
  let _isStandalone = false;
  let _roomsData = [];
  let _tooltip = null;
  let _currentStartHour = CONFIG.timelineStartHour;
  let _currentEndHour = CONFIG.timelineEndHour;

  // ======================== MOCK DATA ========================
  // Usado quando a API Multitone não está disponível
  function generateMockData() {
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    const rooms = [];

    const roomDefs = [
      { id: '1', name: 'Sala 01' },
      { id: '2', name: 'Sala 02' },
      { id: '3', name: 'Sala 03' },
      { id: '4', name: 'Sala 04' },
      { id: '5', name: 'Sala 05' },
      { id: '6', name: 'Sala 06' },
      { id: '7', name: 'Sala 07' },
      { id: '8', name: 'Sala 08' },
      { id: '9', name: 'Sala 09' },
      { id: '10', name: 'Sala 10' },
    ];

    const scenarios = [
      // Sala em cirurgia ativa
      (base) => [
        { eventId: 204, label: 'Sala Pronta', start: base, end: base + 15 },
        { eventId: 192, label: 'Equipe em sala', start: base + 15, end: base + 25 },
        { eventId: 194, label: 'Início Anestesia', start: base + 25, end: base + 55 },
        { eventId: 197, label: 'Início Cirurgia', start: base + 55, end: null, active: true },
      ],
      // Sala finalizada + limpeza
      (base) => [
        { eventId: 204, label: 'Sala Pronta', start: base, end: base + 10 },
        { eventId: 194, label: 'Início Anestesia', start: base + 10, end: base + 40 },
        { eventId: 197, label: 'Início Cirurgia', start: base + 40, end: base + 160 },
        { eventId: 198, label: 'Fim Cirurgia', start: base + 160, end: base + 175 },
        { eventId: 207, label: 'Limpeza ONET', start: base + 175, end: base + 210 },
      ],
      // Sala em anestesia
      (base) => [
        { eventId: 204, label: 'Sala Pronta', start: base, end: base + 20 },
        { eventId: 193, label: 'Entrada Anestesista', start: base + 20, end: base + 30 },
        { eventId: 194, label: 'Início Anestesia', start: base + 30, end: null, active: true },
      ],
      // Sala com montagem
      (base) => [
        { eventId: 209, label: 'Início Montagem', start: base, end: base + 45 },
        { eventId: 210, label: 'Pronta Livre', start: base + 45, end: base + 50 },
      ],
      // Sala vazia
      () => [],
      // Sala em preparo
      (base) => [
        { eventId: 204, label: 'Sala Pronta', start: base, end: null, active: true },
      ],
      // Cirurgia completa
      (base) => [
        { eventId: 204, label: 'Sala Pronta', start: base, end: base + 10 },
        { eventId: 192, label: 'Equipe em sala', start: base + 10, end: base + 20 },
        { eventId: 194, label: 'Anestesia', start: base + 20, end: base + 50 },
        { eventId: 197, label: 'Cirurgia', start: base + 50, end: base + 200 },
        { eventId: 198, label: 'Fim Cirurgia', start: base + 200, end: base + 210 },
        { eventId: 202, label: 'Saída de Sala', start: base + 210, end: base + 220 },
        { eventId: 207, label: 'Limpeza', start: base + 220, end: base + 260 },
        { eventId: 209, label: 'Montagem', start: base + 260, end: base + 290 },
        { eventId: 210, label: 'Pronta', start: base + 290, end: base + 295 },
      ],
      // Sala com atraso (delayed)
      (base) => [
        { eventId: 204, label: 'Sala Pronta', start: base, end: base + 10 },
        { eventId: 194, label: 'Anestesia', start: base + 10, end: base + 50 },
        { eventId: 197, label: 'Cirurgia', start: base + 50, end: null, active: true, delayed: true },
      ],
    ];

    roomDefs.forEach((def, i) => {
      const scenarioIdx = i % scenarios.length;
      const baseMin = (CONFIG.timelineStartHour * 60) + (i * 30) + Math.floor(Math.random() * 30);

      const eventGen = scenarios[scenarioIdx];
      const rawEvents = eventGen(baseMin);

      const events = rawEvents.map(ev => {
        const startDate = new Date(today + 'T00:00:00');
        startDate.setMinutes(ev.start);
        const result = {
          eventId: ev.eventId,
          label: ev.label,
          startTime: startDate.toISOString(),
          active: !!ev.active,
          delayed: !!ev.delayed,
        };
        if (ev.end !== null && ev.end !== undefined) {
          const endDate = new Date(today + 'T00:00:00');
          endDate.setMinutes(ev.end);
          result.endTime = endDate.toISOString();
        }
        return result;
      });

      rooms.push({
        id: def.id,
        name: def.name,
        events: events,
      });
    });

    return { rooms };
  }

  // ======================== API ========================
  async function fetchRoomData(ip) {
    try {
      const url = `http://${ip}/multitone/api?src=CC&action=STATUS`;
      const response = await fetch(url, { method: 'GET', mode: 'cors' });
      if (response.ok) {
        const data = await response.json();
        return { rooms: data.rooms, isMock: false };
      }
    } catch (err) {
      console.warn('[Gantt] API indisponível, usando dados mock:', err.message);
    }
    // Fallback to mock
    const mockData = generateMockData();
    return { rooms: mockData.rooms, isMock: true };
  }

  // ======================== RENDERING ========================
  function updateTimelineLimits(rooms) {
    let minHour = CONFIG.timelineStartHour;
    let maxHour = CONFIG.timelineEndHour;

    rooms.forEach(room => {
      if (room.events) {
        room.events.forEach(ev => {
          if (ev.startTime) {
            const d = new Date(ev.startTime);
            const h = d.getHours();
            if (h < minHour) minHour = h;
          }
          if (ev.endTime) {
            const d = new Date(ev.endTime);
            const h = d.getHours() + 1; // margem
            if (h > maxHour) maxHour = h;
          }
        });
      }
    });

    _currentStartHour = Math.max(0, Math.min(23, minHour));
    _currentEndHour = Math.max(_currentStartHour + 1, Math.min(24, maxHour));
  }

  function getTimeSlots() {
    const slots = [];
    for (let h = _currentStartHour; h <= _currentEndHour; h++) {
      slots.push(String(h).padStart(2, '0') + ':00');
    }
    return slots;
  }

  function timeToPercent(isoString) {
    const d = new Date(isoString);
    const totalMin = d.getHours() * 60 + d.getMinutes();
    const startMin = _currentStartHour * 60;
    const endMin = _currentEndHour * 60;
    const range = endMin - startMin;
    return Math.max(0, Math.min(100, ((totalMin - startMin) / range) * 100));
  }

  function nowPercent() {
    const n = new Date();
    const totalMin = n.getHours() * 60 + n.getMinutes();
    const startMin = _currentStartHour * 60;
    const endMin = _currentEndHour * 60;
    return Math.max(0, Math.min(100, ((totalMin - startMin) / (endMin - startMin)) * 100));
  }

  function formatTime(isoString) {
    const d = new Date(isoString);
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function getCurrentPhase(room) {
    if (!room.events || room.events.length === 0) return null;
    const active = room.events.find(e => e.active);
    if (active) {
      const phaseKey = PHASE_MAP[active.eventId] || 'preparo';
      return { phase: phaseKey, label: PHASE_LABELS[phaseKey], color: PHASE_COLORS[phaseKey] };
    }
    // Última fase
    const last = room.events[room.events.length - 1];
    const phaseKey = PHASE_MAP[last.eventId] || 'finalizacao';
    return { phase: phaseKey, label: PHASE_LABELS[phaseKey], color: PHASE_COLORS[phaseKey] };
  }

  function computeKPIs(rooms) {
    let totalRooms = rooms.length;
    let emCirurgia = 0;
    let emPreparo = 0;
    let emLimpeza = 0;
    let finalizadas = 0;
    let emAtraso = 0;
    let livres = 0;

    rooms.forEach(r => {
      const phase = getCurrentPhase(r);
      if (!phase) { livres++; return; }
      switch (phase.phase) {
        case 'cirurgia': emCirurgia++; break;
        case 'preparo':
        case 'anestesia': emPreparo++; break;
        case 'limpeza':
        case 'montagem': emLimpeza++; break;
        case 'finalizacao': finalizadas++; break;
        default: livres++;
      }
      if (r.events.some(e => e.delayed)) emAtraso++;
    });

    return { totalRooms, emCirurgia, emPreparo, emLimpeza, finalizadas, emAtraso, livres };
  }

  function renderKPIBar(kpis) {
    return `
      <div class="gantt-kpi-bar">
        <div class="gantt-kpi">
          <div class="gantt-kpi-dot pulse" style="background:${PHASE_COLORS.cirurgia}"></div>
          <span class="gantt-kpi-value">${kpis.emCirurgia}</span>
          <span class="gantt-kpi-label">Em Cirurgia</span>
        </div>
        <div class="gantt-kpi">
          <div class="gantt-kpi-dot" style="background:${PHASE_COLORS.preparo}"></div>
          <span class="gantt-kpi-value">${kpis.emPreparo}</span>
          <span class="gantt-kpi-label">Preparo</span>
        </div>
        <div class="gantt-kpi">
          <div class="gantt-kpi-dot" style="background:${PHASE_COLORS.limpeza}"></div>
          <span class="gantt-kpi-value">${kpis.emLimpeza}</span>
          <span class="gantt-kpi-label">Limpeza</span>
        </div>
        <div class="gantt-kpi">
          <div class="gantt-kpi-dot" style="background:${PHASE_COLORS.finalizacao}"></div>
          <span class="gantt-kpi-value">${kpis.finalizadas}</span>
          <span class="gantt-kpi-label">Finalizadas</span>
        </div>
        <div class="gantt-kpi">
          <div class="gantt-kpi-dot" style="background:#94a3b8"></div>
          <span class="gantt-kpi-value">${kpis.livres}</span>
          <span class="gantt-kpi-label">Livres</span>
        </div>
        ${kpis.emAtraso > 0 ? `
        <div class="gantt-kpi" style="border-color:rgba(251,191,36,0.3);">
          <div class="gantt-kpi-dot pulse" style="background:#fbbf24"></div>
          <span class="gantt-kpi-value" style="color:#fbbf24">${kpis.emAtraso}</span>
          <span class="gantt-kpi-label" style="color:#fbbf24">Atraso</span>
        </div>` : ''}
      </div>
    `;
  }

  function renderRoomsSidebar(rooms) {
    let html = '<div class="gantt-rooms-header">Salas</div>';
    html += '<div class="gantt-rooms-list">';
    rooms.forEach(room => {
      const phase = getCurrentPhase(room);
      const color = phase ? phase.color : '#334155';
      const statusLabel = phase ? phase.label : 'Livre';
      const statusColor = phase ? phase.color : '#64748b';
      html += `
        <div class="gantt-room-row" data-room-id="${room.id}">
          <div class="gantt-room-indicator" style="background:${color}"></div>
          <span class="gantt-room-name">${room.name}</span>
          <span class="gantt-room-status" style="color:${statusColor}">${statusLabel}</span>
        </div>
      `;
    });
    html += '</div>';
    return html;
  }

  function renderTimeline(rooms) {
    const slots = getTimeSlots();
    const np = nowPercent();
    const currentHour = new Date().getHours();

    let html = '<div class="gantt-time-header">';
    slots.forEach(slot => {
      const h = parseInt(slot);
      const isCurrent = h === currentHour;
      html += `<div class="gantt-time-slot ${isCurrent ? 'current' : ''}">${slot}</div>`;
    });
    html += '</div>';

    html += '<div class="gantt-tracks">';
    rooms.forEach(room => {
      html += `<div class="gantt-track" data-room-id="${room.id}">`;
      // Grid lines
      html += '<div class="gantt-track-grid">';
      slots.forEach(() => { html += '<div class="gantt-track-gridline"></div>'; });
      html += '</div>';

      // Event bars
      if (room.events) {
        room.events.forEach(ev => {
          const phase = PHASE_MAP[ev.eventId] || 'preparo';
          const left = timeToPercent(ev.startTime);
          let width;
          if (ev.endTime) {
            width = timeToPercent(ev.endTime) - left;
          } else {
            // Evento ativo sem fim → até agora
            width = np - left;
          }
          width = Math.max(width, 1);
          const classes = ['gantt-bar', 'phase-' + phase];
          if (ev.active) classes.push('active');
          if (ev.delayed) classes.push('delayed');

          html += `
            <div class="${classes.join(' ')}"
                 style="left:${left}%; width:${width}%;"
                 data-label="${ev.label}"
                 data-start="${formatTime(ev.startTime)}"
                 data-end="${ev.endTime ? formatTime(ev.endTime) : 'Em andamento'}"
                 data-phase="${PHASE_LABELS[phase]}"
                 data-room="${room.name}">
              <span class="gantt-bar-label">${ev.label}</span>
              <span class="gantt-bar-time">${formatTime(ev.startTime)}</span>
            </div>
          `;
        });
      }

      html += '</div>';
    });

    // Now line
    if (np > 0 && np < 100) {
      html += `<div class="gantt-now-line" style="left:${np}%"></div>`;
    }

    html += '</div>';
    return html;
  }

  function renderLegend() {
    let html = '<div class="gantt-legend">';
    Object.keys(PHASE_LABELS).forEach(key => {
      html += `
        <div class="gantt-legend-item">
          <div class="gantt-legend-color" style="background:${PHASE_COLORS[key]}"></div>
          <span class="gantt-legend-text">${PHASE_LABELS[key]}</span>
        </div>
      `;
    });
    html += '</div>';
    return html;
  }

  function renderClock() {
    const now = new Date();
    return String(now.getHours()).padStart(2, '0') + ':' +
           String(now.getMinutes()).padStart(2, '0') + ':' +
           String(now.getSeconds()).padStart(2, '0');
  }

  function render(rooms, isMock = false) {
    if (!_container) return;
    _roomsData = rooms;
    const kpis = computeKPIs(rooms);

    const navBackHtml = _isStandalone
      ? ''
      : '<button class="gantt-btn-back" onclick="navigateTo(\'menu\')">← Menu</button>';

    const badgeStyle = isMock ? 'background: #f59e0b; color: #fff;' : '';

    _container.innerHTML = `
      <div class="gantt-wrapper">
        <div class="gantt-header">
          <div class="gantt-header-left">
            <span class="gantt-header-title">🏥 Mapa Cirúrgico</span>
            <span class="gantt-header-badge" style="${badgeStyle}">${isMock ? '● SIMULAÇÃO (OFFLINE)' : '● AO VIVO'}</span>
          </div>
          <div class="gantt-header-right">
            <div class="connection-status online">
              <span class="dot"></span>
              <span>Conectado</span>
            </div>
            <span class="gantt-header-clock" id="gantt-clock">${renderClock()}</span>
            ${navBackHtml}
          </div>
        </div>
        ${renderKPIBar(kpis)}
        <div class="gantt-body">
          <div class="gantt-rooms">
            ${renderRoomsSidebar(rooms)}
          </div>
          <div class="gantt-timeline">
            ${renderTimeline(rooms)}
          </div>
        </div>
        ${renderLegend()}
      </div>
    `;

    // Attach tooltip events
    setupTooltips();
    // Start clock
    startClock();
  }

  // ======================== TOOLTIP ========================
  function setupTooltips() {
    if (!_tooltip) {
      _tooltip = document.createElement('div');
      _tooltip.className = 'gantt-tooltip';
      _tooltip.innerHTML = '<div class="gantt-tooltip-title"></div><div class="gantt-tooltip-detail"></div>';
      document.body.appendChild(_tooltip);
    }

    const bars = _container.querySelectorAll('.gantt-bar');
    bars.forEach(bar => {
      bar.addEventListener('mouseenter', (e) => {
        const title = _tooltip.querySelector('.gantt-tooltip-title');
        const detail = _tooltip.querySelector('.gantt-tooltip-detail');
        title.textContent = bar.dataset.room + ' — ' + bar.dataset.label;
        detail.innerHTML = `
          <strong>Fase:</strong> ${bar.dataset.phase}<br>
          <strong>Início:</strong> ${bar.dataset.start}<br>
          <strong>Fim:</strong> ${bar.dataset.end}
        `;
        _tooltip.classList.add('visible');
      });
      bar.addEventListener('mousemove', (e) => {
        _tooltip.style.left = (e.clientX + 12) + 'px';
        _tooltip.style.top = (e.clientY - 10) + 'px';
      });
      bar.addEventListener('mouseleave', () => {
        _tooltip.classList.remove('visible');
      });
    });
  }

  // ======================== CLOCK ========================
  let _clockInterval = null;
  function startClock() {
    if (_clockInterval) clearInterval(_clockInterval);
    _clockInterval = setInterval(() => {
      const el = document.getElementById('gantt-clock');
      if (el) el.textContent = renderClock();
    }, 1000);
  }

  // ======================== PUBLIC API ========================
  function init(containerEl, options = {}) {
    _container = containerEl;
    _isStandalone = options.standalone || false;
    const ip = options.ip || (typeof DB !== 'undefined' ? DB.get('ip_Plataforma') : '');

    // Initial render with empty/loading state
    _container.innerHTML = `
      <div class="gantt-wrapper">
        <div class="gantt-empty">
          <div class="gantt-empty-icon">⏳</div>
          <div class="gantt-empty-text">Carregando Mapa Cirúrgico...</div>
          <div class="gantt-empty-sub">Conectando à Plataforma Multitone</div>
        </div>
      </div>
    `;

    // First fetch
    fetchAndRender(ip);

    // Start polling
    if (_pollTimer) clearInterval(_pollTimer);
    _pollTimer = setInterval(() => fetchAndRender(ip), CONFIG.pollIntervalMs);
  }

  async function fetchAndRender(ip) {
    const data = await fetchRoomData(ip);
    if (data && data.rooms) {
      // Ajusta dinamicamente os horários limites da timeline do Gantt
      updateTimelineLimits(data.rooms);
      render(data.rooms, data.isMock);
    }
  }

  function destroy() {
    if (_pollTimer) { clearInterval(_pollTimer); _pollTimer = null; }
    if (_clockInterval) { clearInterval(_clockInterval); _clockInterval = null; }
    if (_tooltip) { _tooltip.remove(); _tooltip = null; }
    _container = null;
    _roomsData = [];
  }

  // Exposed for the POCICESP screen navigation
  return { init, destroy, fetchAndRender, CONFIG };

})();
