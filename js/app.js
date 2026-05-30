const APP_VERSION = '1.1.0';

// --- CONFIGURAÇÕES GLOBAIS (Equivalente ao TinyDB) ---
const DB = {
  get: (key, def = "") => localStorage.getItem(key) || def,
  set: (key, val) => localStorage.setItem(key, val),
  getBoolean: (key, def = true) => {
    const val = localStorage.getItem(key);
    if (val === null) return def;
    return val === "true";
  },
  setBoolean: (key, val) => localStorage.setItem(key, val ? "true" : "false")
};

// --- ESTRUTURA DE BOTÕES MESTRE (O "Banco de Dados" do Editor) ---
const defaultEventsConf = {
  cirurgia: [
    { label: "Paciente", id: 0, cmd: "ENABLE", color: "btn-cirurgia", freeOrder: true },
    { label: "Anestesista", id: 0, cmd: "ENABLE", color: "btn-cirurgia", freeOrder: true },
    { label: "Início Anestesia", id: 0, cmd: "ENABLE", color: "btn-montagem" },
    { label: "Liber.Posic.", id: 0, cmd: "ENABLE", color: "btn-cirurgia", freeOrder: true },
    { label: "Início Cirurgia", id: 0, cmd: "ENABLE", color: "btn-emergencia" },
    { label: "Entrada Assist.", id: 0, cmd: "ENABLE", color: "btn-emergencia", freeOrder: true },
    { label: "Saída Assist.", id: 0, cmd: "DISABLE", color: "btn-emergencia", freeOrder: true },
    { label: "Fim Cirurgia", id: 0, cmd: "ENABLE", color: "btn-montagem" },
    { label: "Fim Anestesia", id: 0, cmd: "ENABLE", color: "btn-limpeza" },
    { label: "Saída de Sala", id: 0, cmd: "ENABLE", color: "btn-limpeza" }
  ],
  montagem: [
    { label: "Início Montagem", id: 0, cmd: "ENABLE", color: "btn-limpeza", extraStyle: "grid-column: span 2;" },
    { label: "Pronta Livre", id: 0, cmd: "ENABLE", color: "btn-emergencia" },
    { label: "Limpar Salas", id: 0, cmd: "ENABLE", color: "btn-areas" }
  ],
  limpeza: [
    { label: "Início Limpeza ONET", id: 0, cmd: "ENABLE", color: "btn-limpeza" },
    { label: "Fim Limpeza ONET", id: 0, cmd: "ENABLE", color: "btn-limpeza" },
    { label: "Início Téc Giro", id: 0, cmd: "ENABLE", color: "btn-montagem" },
    { label: "Fim Téc Giro", id: 0, cmd: "ENABLE", color: "btn-montagem" }
  ],
  emergencia: [
    { label: "Código", id: 0, cmd: "ENABLE", color: "btn-emergencia" },
    { label: "Intercorrência", id: 0, cmd: "ENABLE", color: "btn-montagem" }
  ],
  areas: [
    { label: "Eng Clín.", id: 0, cmd: "ENABLE", color: "btn-areas" },
    { label: "Eng Hosp.", id: 0, cmd: "ENABLE", color: "btn-areas" },
    { label: "Intensificador", id: 0, cmd: "ENABLE", color: "btn-areas" },
    { label: "OPME", id: 0, cmd: "ENABLE", color: "btn-areas" },
    { label: "Patologista", id: 0, cmd: "ENABLE", color: "btn-areas" },
    { label: "Radiologista", id: 0, cmd: "ENABLE", color: "btn-areas" },
    { label: "TI", id: 0, cmd: "ENABLE", color: "btn-areas" },
    { label: "Vídeo", id: 0, cmd: "ENABLE", color: "btn-areas" }
  ],
  call: [
    { label: "Call CE", id: 0, cmd: "ENABLE", color: "btn-call" },
    { label: "Call Posto", id: 0, cmd: "ENABLE", color: "btn-call" }
  ]
};

function getEventsConfig() {
  try {
    const saved = DB.get('AppEventsConfig');
    if (saved) return JSON.parse(saved);
  } catch (err) {
    console.error('[App] Erro ao parsear AppEventsConfig do localStorage:', err);
  }
  return defaultEventsConf;
}

function saveEventsConfig(configObj) {
  DB.set('AppEventsConfig', JSON.stringify(configObj));
}

// --- SISTEMA DE CATEGORIAS DINÂMICAS ---
const defaultCategoriesConf = [
  { key: 'cirurgia', name: 'Cirurgia', icon: '🏥', color: 'btn-cirurgia', extraStyle: '', visible: true, gridLayout: 'grid-sub-action' },
  { key: 'limpeza', name: 'Limpeza', icon: '🧹', color: 'btn-limpeza', extraStyle: '', visible: true, gridLayout: 'grid-2col' },
  { key: 'emergencia', name: 'Emergência', icon: '🚨', color: 'btn-emergencia', extraStyle: '', visible: true, gridLayout: 'grid-2col' },
  { key: 'areas', name: 'Áreas', icon: '📋', color: 'btn-areas', extraStyle: '', visible: true, gridLayout: 'grid-sub-action' },
  { key: 'montagem', name: 'Montagem', icon: '🔧', color: 'btn-montagem', extraStyle: '', visible: true, gridLayout: 'grid-2col' },
  { key: 'call', name: 'Call', icon: '📞', color: 'btn-call', extraStyle: '', visible: true, gridLayout: 'grid-2col' }
];

let catKeyCounter = parseInt(DB.get('CatKeyCounter', '0'), 10);

function getCategoriesConfig() {
  try {
    const saved = DB.get('CategoriesConfig');
    if (saved) return JSON.parse(saved);
  } catch (err) {
    console.error('[App] Erro ao parsear CategoriesConfig do localStorage:', err);
  }
  return JSON.parse(JSON.stringify(defaultCategoriesConf));
}

function saveCategoriesConfig(config) {
  DB.set('CategoriesConfig', JSON.stringify(config));
}

function getCatByKey(key) {
  return getCategoriesConfig().find(c => c.key === key);
}

function generateCatKey() {
  catKeyCounter++;
  DB.set('CatKeyCounter', String(catKeyCounter));
  return 'cat_' + catKeyCounter;
}

// Limpa TODOS os estados de botão (BtnState_*) e timestamps (Timeline_*) do localStorage
function clearAllButtonStates() {
  const keysToRemove = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && (key.startsWith('BtnState_') || key.startsWith('Timeline_'))) {
      keysToRemove.push(key);
    }
  }
  keysToRemove.forEach(k => localStorage.removeItem(k));
}

// ============================================================
// MÓDULO SURGERY TIMELINE — Layout Split (Botões + Timeline)
// ============================================================
const SurgeryTimeline = (function() {
  let _chronoInterval = null;
  let _scheduleInterval = null;
  let _demoSchedule = null;
  let _container = null;

  // Ícones SVG inline para os botões de cirurgia
  const STEP_ICONS = {
    // Cirurgia
    'Sala Pronta':           { icon: '🏥', bg: '#EFF6FF', border: '#93C5FD' },
    'Equipe em sala':        { icon: '👥', bg: '#F0FDF4', border: '#86EFAC' },
    'Entrada Anestesista':   { icon: '💉', bg: '#FAF5FF', border: '#C4B5FD' },
    'Início Anestesia':      { icon: '😴', bg: '#FAF5FF', border: '#C4B5FD' },
    'Liber.Posic.':          { icon: '✋', bg: '#F1F5F9', border: '#CBD5E1' },
    'Início Cirurgia':       { icon: '🔪', bg: '#FEF2F2', border: '#FCA5A5' },
    'Entrada Assist.':       { icon: '🩺', bg: '#FFF7ED', border: '#FDBA74' },
    'Saída Assist.':         { icon: '🚪', bg: '#FFF7ED', border: '#FDBA74' },
    'Fim Cirurgia':          { icon: '✅', bg: '#F0FDF4', border: '#86EFAC' },
    'Fim Anestesia':         { icon: '⏹️', bg: '#FAF5FF', border: '#C4B5FD' },
    'Saída de Sala':         { icon: '🚶', bg: '#F0FDF4', border: '#86EFAC' },
    // Montagem
    'Início Montagem':       { icon: '🔧', bg: '#EFF6FF', border: '#93C5FD' },
    'Pronta Livre':          { icon: '✅', bg: '#F0FDF4', border: '#86EFAC' },
    'Limpar Salas':          { icon: '🧹', bg: '#FFFBEB', border: '#FCD34D' },
    // Limpeza
    'Início Enf Limpeza':    { icon: '🧤', bg: '#ECFEFF', border: '#67E8F9' },
    'Fim Enf Limpeza':       { icon: '✔️', bg: '#F0FDF4', border: '#86EFAC' },
    'Início de Limpeza ONET': { icon: '🧹', bg: '#FFFBEB', border: '#FCD34D' },
    'Início Limpeza ONET':   { icon: '🧹', bg: '#FFFBEB', border: '#FCD34D' },
    'Fim Limpeza Onet':      { icon: '✅', bg: '#F0FDF4', border: '#86EFAC' },
    'Fim Limpeza ONET':      { icon: '✅', bg: '#F0FDF4', border: '#86EFAC' },
    // Emergência
    'Código':               { icon: '🚨', bg: '#FEF2F2', border: '#FCA5A5' },
    'Intercorrência':       { icon: '⚠️', bg: '#FFFBEB', border: '#FCD34D' },
    // Áreas
    'Eng Clín.':            { icon: '🔧', bg: '#EFF6FF', border: '#93C5FD' },
    'Eng Hosp.':             { icon: '🏗️', bg: '#FFF7ED', border: '#FDBA74' },
    'Intensificador':        { icon: '📡', bg: '#FAF5FF', border: '#C4B5FD' },
    'OPME':                  { icon: '📦', bg: '#F1F5F9', border: '#CBD5E1' },
    'Patologista':           { icon: '🔬', bg: '#FAF5FF', border: '#C4B5FD' },
    'Radiologista':          { icon: '☢️', bg: '#FFFBEB', border: '#FCD34D' },
    'TI':                    { icon: '💻', bg: '#EFF6FF', border: '#93C5FD' },
    'Vídeo':                 { icon: '📹', bg: '#FEF2F2', border: '#FCA5A5' },
    // Call
    'Call CE':               { icon: '📞', bg: '#F0FDF4', border: '#86EFAC' },
    'Call Posto':            { icon: '📱', bg: '#EFF6FF', border: '#93C5FD' },
  };

  // Default icon for unknown buttons
  const DEFAULT_ICON = { icon: '📋', bg: '#F8FAFC', border: '#E2E8F0' };

  function getStepIcon(label) {
    return STEP_ICONS[label] || DEFAULT_ICON;
  }

  // Timeline timestamp storage
  function getTimelineKey(eventId) {
    const bedId = DB.get('id_Leito', '0');
    return `Timeline_${bedId}_${eventId}`;
  }

  function getStepTimestamp(eventId) {
    const val = DB.get(getTimelineKey(eventId));
    return val ? parseInt(val, 10) : null;
  }

  function setStepTimestamp(eventId) {
    DB.set(getTimelineKey(eventId), String(Date.now()));
  }

  function clearStepTimestamp(eventId) {
    localStorage.removeItem(getTimelineKey(eventId));
  }

  function clearAllTimestamps(buttons) {
    const bedId = DB.get('id_Leito', '0');
    buttons.forEach(btn => {
      localStorage.removeItem(`Timeline_${bedId}_${btn.id}`);
    });
  }

  // Chronometer
  function getFirstTimestamp(buttons) {
    let earliest = Infinity;
    buttons.forEach(btn => {
      const ts = getStepTimestamp(btn.id);
      if (ts && ts < earliest) earliest = ts;
    });
    return earliest === Infinity ? null : earliest;
  }

  function formatDuration(ms) {
    const totalSec = Math.floor(ms / 1000);
    const h = String(Math.floor(totalSec / 3600)).padStart(2, '0');
    const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
    const s = String(totalSec % 60).padStart(2, '0');
    return `${h}:${m}:${s}`;
  }

  function formatTime(timestamp) {
    const d = new Date(timestamp);
    return String(d.getHours()).padStart(2, '0') + ':' + 
           String(d.getMinutes()).padStart(2, '0') + ':' + 
           String(d.getSeconds()).padStart(2, '0');
  }

  function startChrono(buttons) {
    stopChrono();
    
    function updateChrono() {
      const el = document.getElementById('surgery-chrono-display');
      if (!el) return false;
      
      const first = getFirstTimestamp(buttons);
      if (first) {
        // Verifica se o último botão da cirurgia tem timestamp
        const lastBtn = buttons[buttons.length - 1];
        const lastBtnTs = lastBtn ? getStepTimestamp(lastBtn.id) : null;
        
        if (lastBtnTs) {
          // Se o último evento ("Saída de Sala") foi ativado, congela o cronômetro
          el.textContent = formatDuration(lastBtnTs - first);
          return false; // para a execução do intervalo
        } else {
          el.textContent = formatDuration(Date.now() - first);
          return true; // continua atualizando
        }
      } else {
        el.textContent = '00:00:00';
        return true; // continua aguardando início
      }
    }

    // Atualiza imediatamente e avalia se precisa do setInterval
    if (updateChrono()) {
      _chronoInterval = setInterval(() => {
        if (!updateChrono()) {
          stopChrono(); // Para o setInterval quando a lógica congelar
        }
      }, 1000);
    }
  }

  function stopChrono() {
    if (_chronoInterval) { clearInterval(_chronoInterval); _chronoInterval = null; }
  }

  // Find the last completed step index
  function getLastCompletedIndex(buttons) {
    let lastIdx = -1;
    buttons.forEach((btn, i) => {
      if (getStepTimestamp(btn.id)) lastIdx = i;
    });
    return lastIdx;
  }

  // Render timeline steps
  function renderTimelineSteps(buttons) {
    const stepsContainer = document.getElementById('surgery-timeline-list');
    if (!stepsContainer) return;

    const lastCompleted = getLastCompletedIndex(buttons);

    stepsContainer.innerHTML = '';
    buttons.forEach((btn, index) => {
      const ts = getStepTimestamp(btn.id);
      const isCompleted = !!ts;
      const isCurrent = (index === lastCompleted + 1) && !isCompleted;

      const stepClass = isCompleted ? 'completed' : (isCurrent ? 'current' : '');

      const stepEl = document.createElement('div');
      stepEl.className = `timeline-step ${stepClass}`;
      stepEl.innerHTML = `
        <span class="timeline-step-time">${isCompleted ? formatTime(ts) : ''}</span>
        <span class="timeline-step-number">${index + 1}</span>
        <span class="timeline-step-label">${btn.label}</span>
      `;
      stepsContainer.appendChild(stepEl);
    });
  }

  // ---- SEQUÊNCIA: verifica se botão sequencial pode ser acionado ----
  function isButtonLocked(btn, index, buttons) {
    // Botões de ordem livre nunca são bloqueados
    if (btn.freeOrder) return false;
    // Botões clearAll nunca são bloqueados
    if (btn.clearAll) return false;

    // Verifica se todos os freeOrder já foram acionados
    const allFreeOrderDone = buttons.filter(b => b.freeOrder).every(b => DB.getBoolean('BtnState_' + b.id, false));
    if (!allFreeOrderDone) return true;

    // Encontra os botões sequenciais (não freeOrder, não clearAll)
    const sequentialButtons = buttons.filter(b => !b.freeOrder && !b.clearAll);
    const mySeqIndex = sequentialButtons.indexOf(btn);
    if (mySeqIndex <= 0) return false; // Primeiro sequencial está sempre liberado

    // Verifica se o anterior sequencial está feito
    const prevSeqBtn = sequentialButtons[mySeqIndex - 1];
    return !DB.getBoolean('BtnState_' + prevSeqBtn.id, false);
  }

  // ---- CASCATA: encontra botões sequenciais posteriores ativos ----
  function getCascadeButtons(btn, buttons) {
    const sequentialButtons = buttons.filter(b => !b.freeOrder && !b.clearAll);
    const mySeqIndex = sequentialButtons.indexOf(btn);
    if (mySeqIndex < 0) return [];

    // Retorna apenas os posteriores que estão ativados
    return sequentialButtons.slice(mySeqIndex + 1).filter(b => DB.getBoolean('BtnState_' + b.id, false));
  }

  // Handle button press
  async function handleStepPress(btn, btnEl, buttons, catKey) {
    const isPressed = DB.getBoolean('BtnState_' + btn.id, false);
    const newState = !isPressed;

    // Se está desativando um botão, verifica cascata
    if (isPressed && !btn.clearAll) {
      let cascadeBtns;
      if (btn.freeOrder) {
        // Desativar freeOrder quebra o pré-requisito: TODOS os sequenciais ativos devem ser desativados
        cascadeBtns = buttons.filter(b => !b.freeOrder && !b.clearAll && DB.getBoolean('BtnState_' + b.id, false));
      } else {
        // Desativar sequencial: cascata dos posteriores
        cascadeBtns = getCascadeButtons(btn, buttons);
      }
      if (cascadeBtns.length > 0) {
        const confirmed = await showCascadeUndoModal(btn, cascadeBtns);
        if (!confirmed) return;

        // Desativa cascata (API + estado)
        for (const cb of cascadeBtns) {
          const offPayload = cb.apiOff || { primaryCmd: 'DISABLE', extraApis: [] };
          if (offPayload.primaryCmd && offPayload.primaryCmd !== 'NONE') {
            await fireAPI(offPayload.primaryCmd, cb.id);
          }
          DB.setBoolean('BtnState_' + cb.id, false);
          clearStepTimestamp(cb.id);
        }
      }
    }

    const actionOn = btn.apiOn || { primaryCmd: btn.primaryCmd || 'ENABLE', extraApis: btn.extraApis || [] };
    const actionOff = btn.apiOff || { primaryCmd: 'DISABLE', extraApis: [] };
    const payload = newState ? actionOn : actionOff;

    btnEl.disabled = true;

    let success = true;
    if (payload.primaryCmd && payload.primaryCmd !== 'NONE') {
      success = await fireAPI(payload.primaryCmd, btn.id);
      if (success && payload.extraApis && payload.extraApis.length > 0) {
        for (const extra of payload.extraApis) {
          await fireAPI(extra.cmd, extra.eventId);
        }
      }
    }

    btnEl.disabled = false;

    if (success) {
      // PERSISTÊNCIA MODO DEMO: Ao clicar em qualquer botão operacional, persiste o startTime
      // para que ao sair e retornar à página o cronômetro continue rodando.
      // Se nenhum botão foi clicado, o schedule NÃO é persistido (resetará ao sair).
      if (newState && DB.getBoolean('Kiosk_Demo_Mode', false) && !btn.clearAll) {
        const bedId = DB.get('id_Leito', '0');
        const key = 'DemoScheduleStartTime_' + bedId;
        if (!DB.get(key) && _demoSchedule && _demoSchedule.length > 0) {
          const startT = Math.min(..._demoSchedule.map(s => s.scheduledTime));
          DB.set(key, startT.toString());
        }
      }

      DB.setBoolean('BtnState_' + btn.id, newState);
      if (newState) {
        setStepTimestamp(btn.id);
      } else {
        clearStepTimestamp(btn.id);
      }

      // Re-render completo para atualizar estados de bloqueio
      render(_container, catKey);
      updateGlobalStatusBadge();
    }
  }

  // Main render
  function render(container, catKey) {
    _container = container;
    const conf = getEventsConfig();
    const buttons = conf[catKey] || [];
    const roomName = DB.get('nome_Leito', 'Sala 1414');
    const lastIdx = getLastCompletedIndex(buttons);
    const isActive = lastIdx >= 0;

    container.innerHTML = `
      <div class="surgery-screen">
        <div class="surgery-header">
          <div class="surgery-header-left">
            <span class="surgery-room-name">${roomName}</span>
            <span id="surgery-status-badge" class="surgery-status-badge ${isActive ? 'active' : 'idle'}">
              ${isActive ? 'Em andamento' : 'Aguardando'}
            </span>
          </div>
          <div class="surgery-header-right">
            <button class="surgery-help-toggle" id="surgery-help-toggle" style="display:none;" onclick="document.getElementById('surgery-help-panel').classList.toggle('visible'); this.classList.toggle('active');">
              🚨 Ajuda
            </button>
            <button class="surgery-header-back" onclick="SurgeryTimeline.destroy(); navigateTo('menu');">← Menu</button>
          </div>
        </div>

        <div class="surgery-body">
          <!-- LEFT: Schedule Bar + Buttons -->
          <div class="surgery-buttons">
            <div class="schedule-bar" id="schedule-bar"></div>
            <div class="surgery-btn-grid" id="surgery-btn-container"></div>
          </div>

          <!-- CENTER: Ajuda (Códigos) -->
          <div class="surgery-help-panel" id="surgery-help-panel" style="display:none;">
            <div style="font-size: 11px; font-weight:800; text-transform: uppercase; letter-spacing: 0.5px; color: var(--text-muted); margin-bottom: 12px; margin-top:4px;">Ajuda</div>
            <div class="surgery-help-grid" id="surgery-help-container" style="display: flex; flex-direction: column; gap: 8px;"></div>
          </div>

          <!-- RIGHT: Timeline -->
          <div class="surgery-timeline-panel">
            <div class="surgery-chrono">
              <div class="surgery-chrono-time" id="surgery-chrono-display">00:00:00</div>
              <div class="surgery-chrono-label">Tempo decorrido</div>
            </div>
            <div class="surgery-timeline-steps" id="surgery-timeline-list"></div>
          </div>
        </div>

        <!-- BOTTOM: Help Tracker -->
        <div class="help-tracker-bar" id="help-tracker-bar" style="display:none;"></div>
      </div>
    `;

    // Render buttons
    const btnContainer = document.getElementById('surgery-btn-container');
    buttons.forEach((btn, index) => {
      // Usa ícone salvo explicitamente, ou faz fallback pelo label
      const iconData = getStepIcon(btn.label);
      const resolvedIcon = btn.icon || iconData.icon;
      const isDone = DB.getBoolean('BtnState_' + btn.id, false);
      const locked = isButtonLocked(btn, index, buttons);

      const btnEl = document.createElement('button');
      btnEl.className = 'surgery-btn' + (isDone ? ' step-done' : '') + (locked ? ' step-locked' : '');

      // Indicador visual de ordem livre
      const freeOrderBadge = btn.freeOrder ? '<span style="position:absolute;top:4px;left:4px;font-size:9px;opacity:0.5;">🔓</span>' : '';

      btnEl.innerHTML = `
        ${freeOrderBadge}
        <div class="surgery-btn-icon" style="background:${iconData.bg}; border:2px solid ${iconData.border};">
          ${resolvedIcon}
        </div>
        <span class="surgery-btn-label">${btn.label}</span>
      `;
      btnEl.style.position = 'relative';

      // clearAll button handling
      if (btn.clearAll) {
        btnEl.onclick = async function() {
          this.disabled = true;
          const success = await fireAPI('ENABLE', btn.id);
          this.disabled = false;
          if (success) {
            clearAllButtonStates();
            clearAllTimestamps(buttons);
            
            // Apaga persistência do Kiosk Demo
            const bedId = DB.get('id_Leito', '0');
            localStorage.removeItem('DemoScheduleStartTime_' + bedId);
            _demoSchedule = null;

            // Re-render
            render(container, catKey);
            updateGlobalStatusBadge();
          }
        };
      } else if (!locked) {
        btnEl.onclick = function() {
          handleStepPress(btn, this, buttons, catKey);
        };
      }

      btnContainer.appendChild(btnEl);
    });

    // Render timeline
    renderTimelineSteps(buttons);

    // Start chronometer
    startChrono(buttons);

    // ---- BARRA DE AGENDAMENTO CIRÚRGICO ----
    function generateDemoSchedule(btns) {
      // Retorna schedule existente para não resetar a barra ao re-render
      if (_demoSchedule) return _demoSchedule;

      const isKioskMode = DB.getBoolean('Kiosk_Demo_Mode', false);

      if (!isKioskMode) {
        // Modo real: sem agendamento demo, esconde a barra
        const bar = document.getElementById('schedule-bar');
        if (bar) bar.style.display = 'none';
        return [];
      }

      const bedId = DB.get('id_Leito', '0');
      const savedStart = DB.get('DemoScheduleStartTime_' + bedId);
      
      const DEMO_STEP_DURATION = 60 * 1000; // 1 minuto por estágio (demo)
      const DEMO_DELAY = 60 * 1000;         // Agendamento começou 60s atrás
      let startTime;
      
      if (savedStart) {
        // Existe persistência → algum botão já foi clicado anteriormente
        startTime = parseInt(savedStart, 10);
        // Se a cirurgia NÃO iniciou (nenhum botão clicado), expira a simulação após 15 min 
        // de ociosidade, para não iniciar com falha geral.
        // Se a cirurgia já iniciou, o tempo é mantido indefinidamente.
        if (!isSurgeryActive() && (Date.now() - startTime > 15 * 60 * 1000)) {
           startTime = Date.now() - DEMO_DELAY;
           DB.set('DemoScheduleStartTime_' + bedId, startTime.toString());
        }
      } else {
        // Nenhum botão foi clicado ainda: gera em memória para exibição,
        // mas NÃO persiste no localStorage. Ao sair da página (destroy),
        // o schedule será limpo e reinicializado ao retornar.
        startTime = Date.now() - DEMO_DELAY;
        // NÃO faz DB.set aqui — será persistido somente ao clicar em um botão
      }

      // Filtra apenas botões que não são clearAll (botões operacionais)
      const opBtns = btns.filter(b => !b.clearAll);
      _demoSchedule = opBtns.map((btn, i) => ({
        id: btn.id,
        label: btn.label,
        scheduledTime: startTime + (i * DEMO_STEP_DURATION),
        freeOrder: !!btn.freeOrder
      }));
      return _demoSchedule;
    }

    function fmtTime(ts) {
      const d = new Date(ts);
      return String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0');
    }
    function fmtTimeFull(ts) {
      const d = new Date(ts);
      return String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0') + ':' + String(d.getSeconds()).padStart(2,'0');
    }

    function renderScheduleBar(schedule) {
      const bar = document.getElementById('schedule-bar');
      if (!bar || schedule.length === 0) return;

      const startTs = schedule[0].scheduledTime;
      const endTs = schedule[schedule.length - 1].scheduledTime;
      const totalSpan = endTs - startTs;
      // Adiciona 20% de margem visual à direita para visualizar atrasos
      const displaySpan = totalSpan * 1.3;

      bar.innerHTML = `
        <div class="schedule-bar-header">
          <span class="schedule-bar-title">📅 Agendamento — ${fmtTimeFull(startTs)} a ${fmtTimeFull(endTs)}</span>
          <span class="schedule-bar-delay" id="schedule-delay-badge"></span>
        </div>
        <div class="schedule-track" id="schedule-track">
          <div class="schedule-fill" id="schedule-fill"></div>
          <div class="schedule-now-indicator" id="schedule-now"></div>
        </div>
        <div class="schedule-labels" id="schedule-labels"></div>
      `;

      const track = document.getElementById('schedule-track');
      const labelsContainer = document.getElementById('schedule-labels');

      // Marcadores + labels para cada estágio
      schedule.forEach((step, i) => {
        const pct = ((step.scheduledTime - startTs) / displaySpan) * 100;

        // Marcador na barra
        const marker = document.createElement('div');
        marker.className = 'schedule-marker';
        marker.style.left = pct + '%';
        marker.innerHTML = '<div class="schedule-marker-dot" data-step-id="' + step.id + '"></div>';
        track.appendChild(marker);

        // Label abaixo
        const label = document.createElement('div');
        label.className = 'schedule-label';
        label.style.left = pct + '%';
        label.innerHTML = `
          <span class="schedule-label-time" data-step-time-id="${step.id}">${fmtTime(step.scheduledTime)}</span>
          <span class="schedule-label-name" title="${step.label}">${step.label}</span>
        `;
        labelsContainer.appendChild(label);
      });

      updateScheduleBar(schedule);
    }

    function updateScheduleBar(schedule) {
      const now = Date.now();
      const startTs = schedule[0].scheduledTime;
      const endTs = schedule[schedule.length - 1].scheduledTime;
      const totalSpan = endTs - startTs;
      const displaySpan = totalSpan * 1.3;

      // Progresso da barra (tempo atual)
      const elapsed = now - startTs;
      const pctNow = Math.min(Math.max((elapsed / displaySpan) * 100, 0), 100);

      // Calcular atraso: qual deveria ser o último step completado vs qual é
      let expectedCompleted = 0;
      schedule.forEach(s => { if (now >= s.scheduledTime) expectedCompleted++; });
      let actualCompleted = 0;
      schedule.forEach(s => { if (DB.getBoolean('BtnState_' + s.id, false)) actualCompleted++; });

      const delay = expectedCompleted - actualCompleted;
      let delayClass = 'on-time';
      let delayText = '✅ No prazo';
      if (delay > 0 && delay <= 2) {
        delayClass = 'delayed';
        delayText = '⚠️ Atraso leve (' + delay + ' etapa' + (delay > 1 ? 's' : '') + ')';
      } else if (delay > 2) {
        delayClass = 'critical';
        delayText = '🚨 Atraso crítico (' + delay + ' etapas)';
      }

      // Atualizar fill
      const fill = document.getElementById('schedule-fill');
      if (fill) {
        fill.style.width = pctNow + '%';
        fill.className = 'schedule-fill ' + delayClass;
      }

      // Indicador "agora"
      const nowEl = document.getElementById('schedule-now');
      if (nowEl) {
        nowEl.style.left = 'calc(' + pctNow + '% - 1px)';
      }

      // Badge de atraso
      const badge = document.getElementById('schedule-delay-badge');
      if (badge) {
        badge.className = 'schedule-bar-delay ' + delayClass;
        badge.textContent = delayText;
      }

      // Atualizar marcadores
      schedule.forEach(step => {
        const isDone = DB.getBoolean('BtnState_' + step.id, false);
        const isOverdue = now >= step.scheduledTime && !isDone;

        const dot = document.querySelector('.schedule-marker-dot[data-step-id="' + step.id + '"]');
        if (dot) {
          dot.className = 'schedule-marker-dot' + (isDone ? ' completed' : (isOverdue ? ' overdue' : ''));
        }

        const timeLabel = document.querySelector('[data-step-time-id="' + step.id + '"]');
        if (timeLabel) {
          timeLabel.className = 'schedule-label-time' + (isDone ? ' completed' : (isOverdue ? ' overdue' : ''));
        }
      });
    }

    // Gera agendamento demo e inicia timer
    const demoSchedule = generateDemoSchedule(buttons);
    if (demoSchedule.length > 0) {
      renderScheduleBar(demoSchedule);

      // Atualiza a barra a cada segundo
      if (_scheduleInterval) clearInterval(_scheduleInterval);
      _scheduleInterval = setInterval(() => {
        if (!document.getElementById('schedule-bar')) {
          clearInterval(_scheduleInterval);
          return;
        }
        updateScheduleBar(demoSchedule);
      }, 1000);
    }

    // Render Help Buttons (sistema de 4 estágios: ENABLE → ACCEPT → START → DISABLE)
    const HELP_STAGES = ['ENABLE', 'ACCEPT', 'START', 'DISABLE'];
    const HELP_STAGE_LABELS = ['Solicitado', 'Aceito', 'Iniciado', 'Concluído'];

    function getHelpStageKey(eventId) {
      const bedId = DB.get('id_Leito', '0');
      return `HelpStage_${bedId}_${eventId}`;
    }
    function getHelpTsKey(eventId, stageIdx) {
      const bedId = DB.get('id_Leito', '0');
      return `HelpTs_${bedId}_${eventId}_${stageIdx}`;
    }
    function getHelpStage(eventId) {
      return parseInt(DB.get(getHelpStageKey(eventId), '0'), 10);
    }
    function setHelpStage(eventId, stage) {
      DB.set(getHelpStageKey(eventId), String(stage));
    }
    function setHelpTimestamp(eventId, stageIdx) {
      DB.set(getHelpTsKey(eventId, stageIdx), String(Date.now()));
    }
    function getHelpTimestamp(eventId, stageIdx) {
      const val = DB.get(getHelpTsKey(eventId, stageIdx));
      return val ? parseInt(val, 10) : null;
    }
    function clearHelpData(eventId) {
      const bedId = DB.get('id_Leito', '0');
      localStorage.removeItem(`HelpStage_${bedId}_${eventId}`);
      for (let i = 0; i < 4; i++) {
        localStorage.removeItem(`HelpTs_${bedId}_${eventId}_${i}`);
      }
    }

    function renderHelpTracker(ajudaBtns) {
      const trackerBar = document.getElementById('help-tracker-bar');
      if (!trackerBar) return;
      trackerBar.innerHTML = '';

      let hasActiveTracker = false;

      ajudaBtns.forEach(btn => {
        const stage = getHelpStage(btn.id);
        if (stage === 0) return; // Não ativo
        hasActiveTracker = true;

        const row = document.createElement('div');
        row.className = 'help-tracker-row';

        const label = document.createElement('div');
        label.className = 'help-tracker-label';
        label.innerHTML = `${btn.icon || '🚨'} ${btn.label}`;

        const stages = document.createElement('div');
        stages.className = 'help-tracker-stages';

        HELP_STAGE_LABELS.forEach((sLabel, i) => {
          const stageEl = document.createElement('div');
          stageEl.className = 'help-tracker-stage';

          const isCompleted = (i + 1) <= stage;

          // Linha conectora
          const line = document.createElement('div');
          line.className = 'help-tracker-line' + (isCompleted && i < 3 ? ' active' : '');
          stageEl.appendChild(line);

          // Bolinha
          const dot = document.createElement('div');
          dot.className = 'help-tracker-dot' + (isCompleted ? ' active' : '');
          stageEl.appendChild(dot);

          // Label do estágio
          const stageLbl = document.createElement('div');
          stageLbl.className = 'help-tracker-stage-label' + (isCompleted ? ' active' : '');
          stageLbl.textContent = sLabel;
          stageEl.appendChild(stageLbl);

          // Timestamp
          const timeEl = document.createElement('div');
          timeEl.className = 'help-tracker-time';
          const ts = getHelpTimestamp(btn.id, i);
          if (ts) {
            const d = new Date(ts);
            timeEl.textContent = String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0') + ':' + String(d.getSeconds()).padStart(2,'0');
          }
          stageEl.appendChild(timeEl);

          stages.appendChild(stageEl);
        });

        row.appendChild(label);
        row.appendChild(stages);
        trackerBar.appendChild(row);
      });

      trackerBar.style.display = hasActiveTracker ? 'flex' : 'none';
    }

    const ajudaBtns = conf['cirurgia_ajuda'] || [];
    if (ajudaBtns.length > 0) {
      // Mostra o toggle no header
      const helpToggle = document.getElementById('surgery-help-toggle');
      if (helpToggle) helpToggle.style.display = '';

      const helpPanel = document.getElementById('surgery-help-panel');
      helpPanel.style.display = 'block';
      const helpContainer = document.getElementById('surgery-help-container');
      
      ajudaBtns.forEach(btn => {
        const currentStage = getHelpStage(btn.id);
        const isActive = currentStage > 0 && currentStage < 4;
        const resolvedIcon = btn.icon || '🚨';
        
        const btnEl = document.createElement('button');
        btnEl.className = 'surgery-btn' + (isActive ? ' step-done' : '');
        btnEl.style.minHeight = '75px';
        btnEl.style.padding = '8px';
        btnEl.style.position = 'relative';
        
        // Badge com estágio atual
        const stageBadge = isActive ? `<span style="position:absolute;top:3px;right:3px;font-size:8px;background:var(--accent);color:white;padding:1px 5px;border-radius:6px;font-weight:700;">${currentStage}/4</span>` : '';

        btnEl.innerHTML = `
          ${stageBadge}
          <div class="surgery-btn-icon" style="background:#FFF; border:2px solid var(--border-color); width:36px; height:36px; font-size:20px; border-radius:10px;">
            ${resolvedIcon}
          </div>
          <span class="surgery-btn-label" style="font-size:12px;">${btn.label}</span>
        `;

        if (btn.color) btnEl.classList.add(btn.color);

        btnEl.onclick = async function() {
          let stage = getHelpStage(btn.id);
          const nextStage = stage + 1;
          const apiCmd = HELP_STAGES[stage]; // 0=ENABLE, 1=ACCEPT, 2=START, 3=DISABLE

          this.disabled = true;
          const success = await fireAPI(apiCmd, btn.id);
          this.disabled = false;

          if (success) {
            if (nextStage >= 4) {
              // DISABLE: limpa tudo e remove do tracker
              setHelpTimestamp(btn.id, 3);
              clearHelpData(btn.id);
              showToast(`${btn.label}: Concluído ✅`);
            } else {
              // Avança estágio
              setHelpStage(btn.id, nextStage);
              setHelpTimestamp(btn.id, stage);
            }
            // Re-render help buttons e tracker
            render(_container, catKey);
          }
        };
        
        helpContainer.appendChild(btnEl);
      });

      // Render tracker bar
      renderHelpTracker(ajudaBtns);

      // Inicia polling para detectar ações do DECT (aceite/start/finish)
      startHelpPolling(ajudaBtns, catKey);
    }
  }

  // === POLLING: Sincroniza estado dos botões de ajuda com o servidor ===
  let _helpPollInterval = null;

  function startHelpPolling(ajudaBtns, catKey) {
    if (_helpPollInterval) clearInterval(_helpPollInterval);

    // Só faz polling se há botões de ajuda em estágio ativo (1, 2 ou 3)
    const hasActive = ajudaBtns.some(btn => {
      const stage = getHelpStage(btn.id);
      return stage > 0 && stage < 4;
    });
    if (!hasActive) return;

    _helpPollInterval = setInterval(async () => {
      // Verifica se ainda estamos na tela de cirurgia
      if (!_container || !document.getElementById('surgery-help-container')) {
        clearInterval(_helpPollInterval);
        _helpPollInterval = null;
        return;
      }

      try {
        const ip = DB.get('ip_Plataforma');
        const bedId = DB.get('id_Leito');
        if (!ip || !bedId) return;

        // Smart host (mesmo do fireAPI)
        const pageHost = window.location.hostname;
        const host = (pageHost && pageHost !== ip && (pageHost === 'localhost' || pageHost === '127.0.0.1')) ? pageHost : ip;

        const url = `http://${host}/POCICESP/status.jsp?bedId=${bedId}`;
        const resp = await fetch(url, { method: 'GET' });
        if (!resp.ok) return;

        const data = await resp.json();
        if (data.error || !data.events) return;

        let changed = false;

        ajudaBtns.forEach(btn => {
          const localStage = getHelpStage(btn.id);
          if (localStage === 0 || localStage >= 4) return; // Nada ativo

          // Procura este evento no servidor
          const serverEvt = data.events.find(e => e.eventId === parseInt(btn.id));

          if (!serverEvt) {
            // Evento não está mais ativo no servidor → foi finalizado pelo DECT
            if (localStage > 0 && localStage < 4) {
              console.log(`[HelpPoll] ${btn.label}: Finalizado pelo DECT`);
              setHelpTimestamp(btn.id, 3);
              clearHelpData(btn.id);
              changed = true;
            }
            return;
          }

          // Evento existe — verificar T1, T2
          if (localStage === 1 && serverEvt.t1 !== null) {
            // DECT aceitou → avançar para estágio 2
            console.log(`[HelpPoll] ${btn.label}: Aceito pelo DECT`);
            setHelpStage(btn.id, 2);
            setHelpTimestamp(btn.id, 1);
            changed = true;
          }
          if (localStage <= 2 && serverEvt.t2 !== null && localStage < 3) {
            // DECT iniciou → avançar para estágio 3
            console.log(`[HelpPoll] ${btn.label}: Iniciado pelo DECT`);
            setHelpStage(btn.id, 3);
            setHelpTimestamp(btn.id, 2);
            changed = true;
          }
        });

        // Se houve mudança, re-renderiza
        if (changed && _container) {
          showToast('📡 Atualização recebida do DECT', 2000);
          render(_container, catKey);
        }
      } catch (err) {
        // Silenciosamente ignora erros de polling
        console.debug('[HelpPoll] Erro:', err.message);
      }
    }, 5000); // Polling a cada 5 segundos
  }

  function destroy() {
    stopChrono();
    if (_scheduleInterval) { clearInterval(_scheduleInterval); _scheduleInterval = null; }
    if (_helpPollInterval) { clearInterval(_helpPollInterval); _helpPollInterval = null; }

    // Se a cirurgia NÃO está ativa (nenhum botão operacional clicado),
    // limpa a persistência do schedule para que a barra reinicialize ao retornar.
    const conf = getEventsConfig();
    const surgBtns = conf['cirurgia'] || [];
    const anyActive = surgBtns.some(b => !b.clearAll && DB.getBoolean('BtnState_' + b.id, false));
    if (!anyActive) {
      const bedId = DB.get('id_Leito', '0');
      localStorage.removeItem('DemoScheduleStartTime_' + bedId);
    }

    _demoSchedule = null;
    _container = null;
  }

  return { render, destroy, getStepIcon, isButtonLocked, getCascadeButtons };
})();

// ============================================================
// RENDER CATEGORY SCREEN — Layout HOOBOX (sem Timeline)
// Para todas as categorias exceto cirurgia
// ============================================================
function renderCategoryScreen(container, catKey, catName) {
  const conf = getEventsConfig();
  const buttons = conf[catKey] || [];
  const roomName = DB.get('nome_Leito', 'Sala 1414');

  container.innerHTML = `
    <div class="surgery-screen">
      <div class="surgery-header">
        <div class="surgery-header-left">
          <span class="surgery-room-name">${roomName}</span>
          <span class="surgery-status-badge idle" style="background:#F1F5F9; color:#475569; border:1px solid #E2E8F0;">${catName}</span>
        </div>
        <button class="surgery-header-back" onclick="navigateTo('menu')">← Menu</button>
      </div>
      <div class="surgery-buttons" style="flex:1; overflow-y:auto;">
        <div class="surgery-btn-grid" id="cat-btn-container"></div>
      </div>
    </div>
  `;

  const btnContainer = document.getElementById('cat-btn-container');

  // Lógica de sequência (mesma do SurgeryTimeline)
  function isCatButtonLocked(btn) {
    if (btn.freeOrder || btn.clearAll) return false;
    const allFreeOrderDone = buttons.filter(b => b.freeOrder).every(b => DB.getBoolean('BtnState_' + b.id, false));
    if (!allFreeOrderDone) return true;
    const seqBtns = buttons.filter(b => !b.freeOrder && !b.clearAll);
    const myIdx = seqBtns.indexOf(btn);
    if (myIdx <= 0) return false;
    return !DB.getBoolean('BtnState_' + seqBtns[myIdx - 1].id, false);
  }

  function getCatCascadeButtons(btn) {
    const seqBtns = buttons.filter(b => !b.freeOrder && !b.clearAll);
    const myIdx = seqBtns.indexOf(btn);
    if (myIdx < 0) return [];
    return seqBtns.slice(myIdx + 1).filter(b => DB.getBoolean('BtnState_' + b.id, false));
  }

  buttons.forEach(btn => {
    const iconData = SurgeryTimeline.getStepIcon(btn.label);
    const resolvedIcon = btn.icon || iconData.icon;
    const isDone = DB.getBoolean('BtnState_' + btn.id, false);
    const locked = isCatButtonLocked(btn);

    const btnEl = document.createElement('button');
    btnEl.className = 'surgery-btn' + (isDone && !btn.clearAll ? ' step-done' : '') + (locked ? ' step-locked' : '');

    const freeOrderBadge = btn.freeOrder ? '<span style="position:absolute;top:4px;left:4px;font-size:9px;opacity:0.5;">🔓</span>' : '';

    btnEl.innerHTML = `
      ${freeOrderBadge}
      <div class="surgery-btn-icon" style="background:${iconData.bg}; border:2px solid ${iconData.border};">
        ${resolvedIcon}
      </div>
      <span class="surgery-btn-label">${btn.label}</span>
    `;
    btnEl.style.position = 'relative';

    if (btn.clearAll) {
      btnEl.onclick = async function() {
        this.disabled = true;
        const success = await fireAPI('ENABLE', btn.id);
        this.disabled = false;
        if (success) {
          clearAllButtonStates();
          showToast('Todos os estados foram limpos!');
          renderCategoryScreen(container, catKey, catName);
        }
      };
    } else if (!locked) {
      btnEl.onclick = async function() {
        const currentlyPressed = DB.getBoolean('BtnState_' + btn.id, false);
        const newState = !currentlyPressed;

        // Cascata ao desativar (freeOrder ou sequencial)
        if (currentlyPressed && !btn.clearAll) {
          let cascadeBtns;
          if (btn.freeOrder) {
            // Desativar freeOrder quebra pré-requisito: todos sequenciais ativos devem cair
            cascadeBtns = buttons.filter(b => !b.freeOrder && !b.clearAll && DB.getBoolean('BtnState_' + b.id, false));
          } else {
            cascadeBtns = getCatCascadeButtons(btn);
          }
          if (cascadeBtns.length > 0) {
            const confirmed = await showCascadeUndoModal(btn, cascadeBtns);
            if (!confirmed) return;
            for (const cb of cascadeBtns) {
              const offPayload = cb.apiOff || { primaryCmd: 'DISABLE', extraApis: [] };
              if (offPayload.primaryCmd && offPayload.primaryCmd !== 'NONE') {
                await fireAPI(offPayload.primaryCmd, cb.id);
              }
              DB.setBoolean('BtnState_' + cb.id, false);
            }
          }
        }

        const actionOn = btn.apiOn || { primaryCmd: btn.primaryCmd || 'ENABLE', extraApis: btn.extraApis || [] };
        const actionOff = btn.apiOff || { primaryCmd: 'DISABLE', extraApis: [] };
        const payload = newState ? actionOn : actionOff;

        this.disabled = true;
        let success = true;
        if (payload.primaryCmd && payload.primaryCmd !== 'NONE') {
          success = await fireAPI(payload.primaryCmd, btn.id);
          if (success && payload.extraApis && payload.extraApis.length > 0) {
            for (const extra of payload.extraApis) {
              await fireAPI(extra.cmd, extra.eventId);
            }
          }
        }
        this.disabled = false;

        if (success) {
          DB.setBoolean('BtnState_' + btn.id, newState);
          // Re-render para atualizar bloqueios
          renderCategoryScreen(container, catKey, catName);
        }
      };
    }

    btnContainer.appendChild(btnEl);
  });
}

// Renderiza a Tela Dinamicamente com Lógica de Botão Alternado (Toggle)
function renderScreenButtons(screenKey, containerOverride) {
  const container = containerOverride || document.getElementById('grid-content-' + screenKey);
  if (!container) return;

  const conf = getEventsConfig();
  const buttons = conf[screenKey] || [];

  container.innerHTML = '';
  buttons.forEach(btn => {
    const b = document.createElement('button');
    b.className = 'btn ' + btn.color;
    b.dataset.eventid = btn.id;

    if (btn.extraStyle) b.style.cssText = btn.extraStyle;

    b.textContent = btn.label;

    // Botões clearAll NÃO recuperam estado persistido (resetam ao revisitar a página)
    if (!btn.clearAll) {
      const isPressed = DB.getBoolean('BtnState_' + btn.id, false);
      if (isPressed) {
        b.classList.add('btn-pressed');
      }
    }

    // === Botão com clearAll: comportamento especial ===
    if (btn.clearAll) {
      b.onclick = async function () {
        this.disabled = true;
        const success = await fireAPI('ENABLE', btn.id);
        this.disabled = false;
        if (success) {
          this.classList.add('btn-pressed');
          clearAllButtonStates();
        }
      };
    } else {
      b.onclick = async function () {
        const currentlyPressed = DB.getBoolean('BtnState_' + btn.id, false);
        const newState = !currentlyPressed;

        // Migração de estado do legado para os novos objetos apiOn e apiOff
        const actionOn = btn.apiOn || { primaryCmd: btn.primaryCmd || 'ENABLE', extraApis: btn.extraApis || [] };
        const actionOff = btn.apiOff || { primaryCmd: 'DISABLE', extraApis: [] };

        const payload = newState ? actionOn : actionOff;

        // Desabilita botão durante a requisição
        this.disabled = true;

        let success = true;
        if (payload.primaryCmd && payload.primaryCmd !== 'NONE') {
          success = await fireAPI(payload.primaryCmd, btn.id);
          if (success && payload.extraApis && payload.extraApis.length > 0) {
            for (const extra of payload.extraApis) {
              await fireAPI(extra.cmd, extra.eventId);
            }
          }
        }

        this.disabled = false;

        // Se a API confirmou sucesso ou se era NONE, mudamos o estado local
        if (success) {
          DB.setBoolean('BtnState_' + btn.id, newState);
          if (newState) {
            this.classList.add('btn-pressed');
          } else {
            this.classList.remove('btn-pressed');
          }
        }
      };
    }

    container.appendChild(b);
  });

  // Sincronização com servidor desabilitada até API STATUS estar disponível
  // syncBedStatus(container, buttons);
}

// --- VERIFICAÇÃO DE ESTADO REAL NO SERVIDOR ---
async function syncBedStatus(container, buttons) {
  const ip = DB.get('ip_Plataforma');
  const bedId = DB.get('id_Leito');

  if (!ip || !bedId) return;

  // Lógica de Sincronização Server-Side:
  try {
    // PROMPT USUÁRIO: A URL abaixo é o padrão action=STATUS.
    // Modifique aqui se a plataforma Multitone consumir outro schema de consulta de botões ativos!
    const url = `http://${ip}/multitone/api?src=CC&action=STATUS&bedId=${bedId}`;
    const response = await fetch(url, { method: 'GET' });

    // Se a plataforma responder um JSON: 
    // Ex: { "activeEvents": ["P1_Paciente", "C1_Codigo"] } ou apenas um Array direto ["P1_Paciente"]
    let data = await response.json();
    let activeEventsFromServer = Array.isArray(data) ? data : (data.activeEvents || []);

    // Atualiza os botões instantaneamente caso algo esteja diferente do tablet atual
    buttons.forEach(btn => {
      const DOMbtn = container.querySelector(`[data-eventid="${btn.id}"]`);
      if (!DOMbtn) return;

      const isServerActive = activeEventsFromServer.includes(btn.id);

      // Somente atua se houver divergência (ex: outro tablet ligou a emergência)
      if (DB.getBoolean('BtnState_' + btn.id, false) !== isServerActive) {
        DB.setBoolean('BtnState_' + btn.id, isServerActive);
        if (isServerActive) {
          DOMbtn.classList.add('btn-pressed');
        } else {
          DOMbtn.classList.remove('btn-pressed');
        }
      }
    });
  } catch (error) {
    console.log("Não foi possível sincronizar o estado em tempo real da API Multitone (Modo Offline/no-cors).", error);
  }
}

// --- NAVEGAÇÃO DE TELAS ---
let currentCatKey = null;

function navigateTo(screenId) {
  document.querySelectorAll('.screen').forEach(scr => scr.classList.remove('active'));

  // Cleanup Gantt when leaving its screen
  if (screenId !== 'gantt' && typeof GanttModule !== 'undefined') {
    GanttModule.destroy();
  }

  // Handle Gantt screen
  if (screenId === 'gantt') {
    const target = document.getElementById('screen-gantt');
    if (target) {
      target.classList.add('active');
      const container = document.getElementById('gantt-container');
      if (container && typeof GanttModule !== 'undefined') {
        GanttModule.init(container, { standalone: false, ip: DB.get('ip_Plataforma') });
      }
    }
    return;
  }

  // Verifica se é uma categoria dinâmica
  const cat = getCatByKey(screenId);
  if (cat) {
    currentCatKey = cat.key;

    // Cleanup previous surgery timeline
    SurgeryTimeline.destroy();

    // Categoria CIRURGIA usa layout especial com timeline
    if (cat.key === 'cirurgia') {
      const target = document.getElementById('screen-dynamic-cat');
      if (target) {
        target.classList.add('active');
        SurgeryTimeline.render(target, cat.key);
      }
      return;
    }

    // Categorias normais: usa layout card-style HOOBOX (sem timeline)
    const target = document.getElementById('screen-dynamic-cat');
    if (target) {
      target.classList.add('active');
      renderCategoryScreen(target, cat.key, cat.name);
    }
    return;
  }

  const target = document.getElementById('screen-' + screenId);
  if (target) {
    target.classList.add('active');
    onScreenLoaded(screenId);
  }
}

function renderMenuButtons() {
  const container = document.getElementById('menu-grid');
  const cats = getCategoriesConfig();
  container.innerHTML = '';

  // Força o container a usar o grid de 3 colunas (mesmo do surgery screen) e alinhamento no topo
  container.className = 'surgery-btn-grid';
  container.style.alignContent = 'start';
  container.style.padding = '0 10px';

  cats.filter(c => c.visible !== false).forEach(cat => {
    const btn = document.createElement('button');
    btn.className = 'surgery-btn ' + cat.color;
    btn.style.boxShadow = '0 2px 10px rgba(0,0,0,0.04)';
    btn.onclick = () => navigateTo(cat.key);
    
    if (cat.extraStyle) btn.style.cssText += ';' + cat.extraStyle;

    const catIcon = cat.icon || '📁';

    btn.innerHTML = `
      <div class="surgery-btn-icon" style="font-size:28px; width:56px; height:56px; border-radius:14px; background:#F8FAFC; border: 2px solid #E2E8F0;">
        ${catIcon}
      </div>
      <span class="surgery-btn-label" style="font-size:14px; font-weight:800; color:var(--text-primary); margin-top:4px;">${cat.name}</span>
    `;

    container.appendChild(btn);
  });
}

// Verifica se cirurgia está ativa
function isSurgeryActive() {
  const conf = getEventsConfig();
  const surgeryBtns = conf['cirurgia'] || [];
  return surgeryBtns.some(btn => !btn.clearAll && DB.getBoolean('BtnState_' + btn.id, false));
}

// Atualiza global badges de sala (Menu e todas as telas)
function updateGlobalStatusBadge() {
  const isActive = isSurgeryActive();
  const badgeHTML = `<span class="surgery-status-badge ${isActive ? 'active' : 'idle'}" style="margin-left: 12px; font-size: 11px; padding: 4px 8px; vertical-align: middle;">${isActive ? 'Em andamento' : 'Aguardando'}</span>`;
  const leitoName = DB.get('nome_Leito', 'Sala 1414');

  const lblLeito = document.getElementById('header-leito-name');
  if (lblLeito) {
    lblLeito.innerHTML = `${leitoName} ${badgeHTML}`;
  }

  document.querySelectorAll('.header-leito').forEach(span => {
    span.innerHTML = `${leitoName} ${badgeHTML}`;
  });

  const surgBadge = document.getElementById('surgery-status-badge');
  if (surgBadge) {
     surgBadge.className = 'surgery-status-badge ' + (isActive ? 'active' : 'idle');
     surgBadge.textContent = isActive ? 'Em andamento' : 'Aguardando';
  }
}

function onScreenLoaded(screenId) {
  if (screenId !== 'login') {
    updateGlobalStatusBadge();
  }

  if (screenId === 'login') {
    const versionLabel = document.getElementById('login-version-label');
    if (versionLabel) versionLabel.textContent = 'POCICESP v' + APP_VERSION;
  }

  if (screenId === 'menu') {
    renderMenuButtons();
  }

  if (screenId === 'parametros') {
    document.getElementById('input-leito-id').value = DB.get('id_Leito');
    document.getElementById('input-leito-nome').value = DB.get('nome_Leito', 'Sala 1414');
    document.getElementById('input-ip').value = DB.get('ip_Plataforma');
    const tsCheck = document.getElementById('chk-troubleshoot');
    if (tsCheck) tsCheck.checked = DB.getBoolean('Troubleshooting_Mode', false);
    const kioskCheck = document.getElementById('chk-kiosk-mode');
    if (kioskCheck) kioskCheck.checked = DB.getBoolean('Kiosk_Demo_Mode', false);
  }

  if (screenId === 'config-menus') {
    loadCategoriesEditor();
  }

  if (screenId === 'editor-botoes') {
    const sel = document.getElementById('editor-screen-select');
    const prevVal = sel.value;
    const cats = getCategoriesConfig();
    sel.innerHTML = cats.map(cat => `<option value="${cat.key}">${cat.name}</option>`).join('');
    if (prevVal) sel.value = prevVal;
    loadEditorConfig();
  }
}

// --- LOGICA DA TELA DE EDIÇÃO ADM (NOVIDADE: DRAG & DROP E LAYOUT REAL) ---
let currentEditorScreen = 'cirurgia';
let draggedItem = null;

function handleDragStart(e) {
  draggedItem = this;
  e.dataTransfer.effectAllowed = 'move';
  setTimeout(() => this.style.opacity = '0.4', 0);
}
function handleDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  return false;
}
function handleDrop(e) {
  e.stopPropagation();
  if (draggedItem !== this) {
    const allItems = [...this.parentNode.children];
    const draggedIndex = allItems.indexOf(draggedItem);
    const dropIndex = allItems.indexOf(this);
    if (draggedIndex < dropIndex) {
      this.parentNode.insertBefore(draggedItem, this.nextSibling);
    } else {
      this.parentNode.insertBefore(draggedItem, this);
    }
  }
  return false;
}
function handleDragEnd(e) {
  this.style.opacity = '1';
  draggedItem = null;
}



function moveCard(card, direction) {
  const container = card.parentNode;
  if (!container) return;
  if (direction === 'up' && card.previousElementSibling) {
    container.insertBefore(card, card.previousElementSibling);
  } else if (direction === 'down' && card.nextElementSibling) {
    container.insertBefore(card.nextElementSibling, card);
  }
  card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function createEditorCardContent(btn) {
  const card = document.createElement('div');
  card.className = 'editor-card ' + btn.color;
  card.draggable = true;
  if (btn.extraStyle) card.style.cssText = btn.extraStyle;

  card.addEventListener('dragstart', handleDragStart);
  card.addEventListener('dragover', handleDragOver);
  card.addEventListener('drop', handleDrop);
  card.addEventListener('dragend', handleDragEnd);

  // Barra de controle: Mover ▲▼ + Remover X
  const controlBar = document.createElement('div');
  controlBar.className = 'editor-control-bar';

  const btnUp = document.createElement('button');
  btnUp.className = 'move-btn';
  btnUp.innerHTML = '▲';
  btnUp.title = 'Mover para cima';
  btnUp.onclick = function (e) { e.stopPropagation(); moveCard(card, 'up'); };

  const btnDown = document.createElement('button');
  btnDown.className = 'move-btn';
  btnDown.innerHTML = '▼';
  btnDown.title = 'Mover para baixo';
  btnDown.onclick = function (e) { e.stopPropagation(); moveCard(card, 'down'); };

  const removeBtn = document.createElement('button');
  removeBtn.className = 'remove-btn-inline';
  removeBtn.innerHTML = '✕';
  removeBtn.title = 'Remover botão';
  removeBtn.onclick = function (e) { e.stopPropagation(); card.remove(); };

  controlBar.appendChild(btnUp);
  controlBar.appendChild(btnDown);
  controlBar.appendChild(removeBtn);

  const inpLabel = document.createElement('input');
  inpLabel.type = 'text'; inpLabel.className = 'input-box edit-label';
  inpLabel.value = btn.label; inpLabel.placeholder = "Nome Painel";

  const inpId = document.createElement('input');
  inpId.type = 'number'; inpId.className = 'input-box edit-id';
  inpId.value = btn.id; inpId.placeholder = "ID Multitone";
  inpId.inputMode = 'numeric'; inpId.min = '0'; inpId.step = '1';

  const selColor = document.createElement('select');
  selColor.className = 'input-box edit-color';
  selColor.style.display = 'none'; // Mantém hidden para retrocompatibilidade
  selColor.innerHTML = '<option value="btn-white" selected>btn-white</option>';

  // === ICON PICKER ===
  const ICON_PALETTE = [
    { cat: 'Médico', icons: ['🏥','💉','🩺','😴','🔬','☢️','🧬','💊','🫀','🧠','🦷','👁️','🩻','🩸'] },
    { cat: 'Ação', icons: ['✅','✔️','⏹️','▶️','⏯️','🔄','🚨','⚠️','🔔','📢','🛑','⭐'] },
    { cat: 'Pessoas', icons: ['👥','🚶','🧑‍⚕️','🧑‍🔧','👤','🙋','🤝','🏃'] },
    { cat: 'Ferramentas', icons: ['🔧','🧹','🧤','🪣','🔪','✋','🪛','⚙️','🛠️'] },
    { cat: 'Comunicação', icons: ['📞','📱','📟','📩','💬','📋','📝'] },
    { cat: 'Local', icons: ['🚪','🛗','🏗️','📡','📦','💻','📹','🔑','🛏️','🪑'] },
  ];

  const iconPickerWrap = document.createElement('div');
  iconPickerWrap.className = 'icon-picker-wrap';

  const currentIcon = btn.icon || SurgeryTimeline.getStepIcon(btn.label).icon;

  const iconPreview = document.createElement('button');
  iconPreview.type = 'button';
  iconPreview.className = 'icon-picker-preview';
  iconPreview.innerHTML = `<span class="icon-picker-emoji">${currentIcon}</span> <span class="icon-picker-label">Alterar Ícone</span>`;
  iconPreview.dataset.icon = currentIcon;

  const iconDropdown = document.createElement('div');
  iconDropdown.className = 'icon-picker-dropdown';
  iconDropdown.style.display = 'none';

  ICON_PALETTE.forEach(group => {
    const groupLabel = document.createElement('div');
    groupLabel.className = 'icon-picker-group-label';
    groupLabel.textContent = group.cat;
    iconDropdown.appendChild(groupLabel);

    const groupGrid = document.createElement('div');
    groupGrid.className = 'icon-picker-grid';
    group.icons.forEach(emoji => {
      const emojiBtn = document.createElement('button');
      emojiBtn.type = 'button';
      emojiBtn.className = 'icon-picker-item' + (emoji === currentIcon ? ' selected' : '');
      emojiBtn.textContent = emoji;
      emojiBtn.onclick = function(e) {
        e.stopPropagation();
        iconPreview.dataset.icon = emoji;
        iconPreview.querySelector('.icon-picker-emoji').textContent = emoji;
        iconDropdown.querySelectorAll('.icon-picker-item').forEach(b => b.classList.remove('selected'));
        this.classList.add('selected');
        iconDropdown.style.display = 'none';
      };
      groupGrid.appendChild(emojiBtn);
    });
    iconDropdown.appendChild(groupGrid);
  });

  iconPreview.onclick = function(e) {
    e.stopPropagation();
    const isOpen = iconDropdown.style.display !== 'none';
    iconDropdown.style.display = isOpen ? 'none' : 'block';
  };

  iconPickerWrap.appendChild(iconPreview);
  iconPickerWrap.appendChild(iconDropdown);

  // Fechar dropdown se clicar fora
  document.addEventListener('click', function handler(e) {
    if (!iconPickerWrap.contains(e.target)) {
      iconDropdown.style.display = 'none';
    }
  });

  const selSize = document.createElement('select');
  selSize.className = 'input-box edit-size';
  selSize.innerHTML = `
      <option value="" ${!btn.extraStyle || btn.extraStyle === '' ? 'selected' : ''}>1 Bloco (Normal)</option>
      <option value="grid-column: span 2;" ${btn.extraStyle === 'grid-column: span 2;' ? 'selected' : ''}>2 Blocos (Largo)</option>
      <option value="grid-column: 1 / -1;" ${btn.extraStyle === 'grid-column: 1 / -1;' ? 'selected' : ''}>Linha Inteira</option>
      <option value="grid-row: span 2;" ${btn.extraStyle === 'grid-row: span 2;' ? 'selected' : ''}>2 Linhas (Alto)</option>
      <option value="grid-column: span 2; grid-row: span 2;" ${btn.extraStyle === 'grid-column: span 2; grid-row: span 2;' ? 'selected' : ''}>Gigante (2x2)</option>
    `;
  selSize.onchange = function () {
    card.style.cssText = this.value;
  };

  card.dataset.extrastyle = btn.extraStyle || "";

  // Toggle "Ordem Livre" — visível em todas as categorias
  const freeOrderToggle = document.createElement('label');
  freeOrderToggle.className = 'editor-freeorder-toggle';
  const chkFreeOrder = document.createElement('input');
  chkFreeOrder.type = 'checkbox';
  chkFreeOrder.className = 'edit-freeorder';
  chkFreeOrder.checked = !!btn.freeOrder;
  const freeOrderLabel = document.createElement('span');
  freeOrderLabel.textContent = '🔓 Ordem Livre (pode ser acionado a qualquer momento)';
  freeOrderToggle.appendChild(chkFreeOrder);
  freeOrderToggle.appendChild(freeOrderLabel);

  // Toggle "Limpar Todos" — só aparece na tela Montagem
  const clearAllToggle = document.createElement('label');
  clearAllToggle.className = 'editor-clearall-toggle';
  clearAllToggle.style.display = (currentEditorScreen === 'montagem') ? 'flex' : 'none';
  const chkClearAll = document.createElement('input');
  chkClearAll.type = 'checkbox';
  chkClearAll.className = 'edit-clearall';
  chkClearAll.checked = !!btn.clearAll;
  const clearAllLabel = document.createElement('span');
  clearAllLabel.textContent = '🧹 Limpar Todos ao Acionar';
  clearAllToggle.appendChild(chkClearAll);
  clearAllToggle.appendChild(clearAllLabel);

  // Botão de API (Sempre visível)
  const btnConfigApi = document.createElement('button');
  btnConfigApi.className = 'btn btn-emergencia btn-small';
  btnConfigApi.style.marginTop = '10px';
  btnConfigApi.style.padding = '8px';
  btnConfigApi.style.width = '100%';
  btnConfigApi.style.display = 'block';
  btnConfigApi.innerHTML = '⚙️ Configurar Ações (API)';
  // attach data to card
  card.dataset.apiOn = JSON.stringify(btn.apiOn || { primaryCmd: btn.primaryCmd || 'ENABLE', extraApis: btn.extraApis || [] });
  card.dataset.apiOff = JSON.stringify(btn.apiOff || { primaryCmd: 'DISABLE', extraApis: [] });

  btnConfigApi.onclick = function (e) {
    e.stopPropagation();
    openApiConfigModal(card);
  };

  card.appendChild(controlBar);
  card.appendChild(inpLabel);
  card.appendChild(inpId);
  card.appendChild(selColor);
  card.appendChild(iconPickerWrap);
  card.appendChild(selSize);
  card.appendChild(freeOrderToggle);
  card.appendChild(clearAllToggle);
  card.appendChild(btnConfigApi);
  return card;
}

function loadEditorConfig() {
  currentEditorScreen = document.getElementById('editor-screen-select').value;
  const conf = getEventsConfig();
  const buttons = conf[currentEditorScreen] || [];
  const container = document.getElementById('editor-container');
  const ajudaWrap = document.getElementById('editor-ajuda-wrap');
  const titleMain = document.getElementById('editor-title-main');

  container.innerHTML = '';
  const cat = getCatByKey(currentEditorScreen);
  container.className = (cat && cat.gridLayout) || 'grid-2col';
  container.style.display = 'grid';

  buttons.forEach((btn, index) => {
    container.appendChild(createEditorCardContent(btn));
  });

  // Load ajuda (apenas p/ cirurgia)
  if (currentEditorScreen === 'cirurgia') {
    titleMain.style.display = 'block';
    ajudaWrap.style.display = 'flex';
    const containerAjuda = document.getElementById('editor-container-ajuda');
    containerAjuda.innerHTML = '';
    containerAjuda.className = 'grid-2col';
    containerAjuda.style.display = 'grid';
    const ajudaBtns = conf['cirurgia_ajuda'] || [];
    ajudaBtns.forEach(btn => containerAjuda.appendChild(createEditorCardContent(btn)));
  } else {
    titleMain.style.display = 'none';
    ajudaWrap.style.display = 'none';
  }
}

function addEditorButton(section = 'main') {
  const containerId = (section === 'ajuda') ? 'editor-container-ajuda' : 'editor-container';
  const container = document.getElementById(containerId);
  const color = (section === 'ajuda') ? "btn-laranja" : "btn-call";
  const newBtnData = { label: "Novo Botão", id: 0, cmd: "ENABLE", color: color, icon: '📋', extraStyle: "" };
  container.appendChild(createEditorCardContent(newBtnData));
  const scrollTarget = document.getElementById('editor-container-main-wrap') || container.parentElement;
  scrollTarget.scrollTop = scrollTarget.scrollHeight;
}

function saveEditorConfig() {
  const conf = getEventsConfig();
  
  // Função helper para extrair botões de um container
  const extractButtons = (containerId) => {
    const container = document.getElementById(containerId);
    if (!container) return [];
    const cards = container.querySelectorAll('.editor-card');
    const newButtons = [];
    cards.forEach(card => {
      const btnData = {
        label: card.querySelector('.edit-label').value,
        id: parseInt(card.querySelector('.edit-id').value, 10) || 0,
        color: card.querySelector('.edit-color').value,
        icon: card.querySelector('.icon-picker-preview') ? card.querySelector('.icon-picker-preview').dataset.icon : '',
        extraStyle: card.querySelector('.edit-size').value,
        apiOn: JSON.parse(card.dataset.apiOn || 'null'),
        apiOff: JSON.parse(card.dataset.apiOff || 'null')
      };
      const chkFreeOrd = card.querySelector('.edit-freeorder');
      if (chkFreeOrd && chkFreeOrd.checked) btnData.freeOrder = true;
      const chkClear = card.querySelector('.edit-clearall');
      if (chkClear && chkClear.checked) btnData.clearAll = true;
      newButtons.push(btnData);
    });
    return newButtons;
  };

  conf[currentEditorScreen] = extractButtons('editor-container');
  
  if (currentEditorScreen === 'cirurgia') {
    conf['cirurgia_ajuda'] = extractButtons('editor-container-ajuda');
  }

  saveEventsConfig(conf);
  const catInfo = getCatByKey(currentEditorScreen);
  const catName = catInfo ? catInfo.name : currentEditorScreen;
  showToast('Layout da tela "' + catName + '" salvo com sucesso!');
}

function resetConfigToDefault() {
  DB.set('AppEventsConfig', '');
  loadEditorConfig();
  showToast('Reset de Fábrica feito com Sucesso!');
}

// --- EDITOR DE CATEGORIAS ---
const colorOptions = [
  { value: 'btn-cirurgia', label: '🟡 Amarelo' },
  { value: 'btn-limpeza', label: '🟢 Verde' },
  { value: 'btn-emergencia', label: '🔴 Vermelho' },
  { value: 'btn-areas', label: '🟡 Amarelo Claro' },
  { value: 'btn-montagem', label: '🔵 Azul' },
  { value: 'btn-call', label: '⚪ Cinza' },
  { value: 'btn-roxo', label: '🟣 Roxo' },
  { value: 'btn-laranja', label: '🟠 Laranja' },
  { value: 'btn-rosa', label: '🩷 Rosa' },
  { value: 'btn-ciano', label: '🩵 Ciano' },
  { value: 'btn-marrom', label: '🟤 Marrom' },
  { value: 'btn-verde-escuro', label: '💚 Verde Escuro' },
  { value: 'btn-magenta', label: '🩷 Magenta' },
  { value: 'btn-turquesa', label: '💎 Turquesa' },
  { value: 'btn-white', label: '⬜ Branco' }
];

function loadCategoriesEditor() {
  const cats = getCategoriesConfig();
  const container = document.getElementById('categories-editor-container');
  container.innerHTML = '';
  cats.forEach(cat => {
    container.appendChild(createCategoryCard(cat));
  });
}

function createCategoryCard(cat) {
  const card = document.createElement('div');
  card.className = 'editor-card ' + cat.color;
  card.draggable = true;
  card.dataset.catkey = cat.key;

  card.addEventListener('dragstart', handleDragStart);
  card.addEventListener('dragover', handleDragOver);
  card.addEventListener('drop', handleDrop);
  card.addEventListener('dragend', handleDragEnd);

  // Barra de controle
  const controlBar = document.createElement('div');
  controlBar.className = 'editor-control-bar';

  const btnUp = document.createElement('button');
  btnUp.className = 'move-btn'; btnUp.innerHTML = '▲'; btnUp.title = 'Mover para cima';
  btnUp.onclick = (e) => { e.stopPropagation(); moveCard(card, 'up'); };

  const btnDown = document.createElement('button');
  btnDown.className = 'move-btn'; btnDown.innerHTML = '▼'; btnDown.title = 'Mover para baixo';
  btnDown.onclick = (e) => { e.stopPropagation(); moveCard(card, 'down'); };

  const removeBtn = document.createElement('button');
  removeBtn.className = 'remove-btn-inline'; removeBtn.innerHTML = '✕'; removeBtn.title = 'Remover categoria';
  removeBtn.onclick = (e) => { e.stopPropagation(); card.remove(); };

  controlBar.appendChild(btnUp);
  controlBar.appendChild(btnDown);
  controlBar.appendChild(removeBtn);

  // Nome
  const inpName = document.createElement('input');
  inpName.type = 'text'; inpName.className = 'input-box edit-cat-name';
  inpName.value = cat.name; inpName.placeholder = 'Nome da Categoria';

  // === ICON PICKER PARA CATEGORIAS ===
  const CAT_ICON_PALETTE = [
    { cat: 'Hospital', icons: ['🏥','💉','🩺','😴','🔬','☢️','🧬','💊','🫀','🧠','🦷','👁️','🩻','🩸','❤️‍🩹'] },
    { cat: 'Ação', icons: ['✅','⏹️','▶️','🔄','🚨','⚠️','🔔','📢','🛑','⭐','🆘','🚑'] },
    { cat: 'Pessoas', icons: ['👥','🚶','🧑‍⚕️','🧑‍🔧','👤','🙋','🤝','🏃'] },
    { cat: 'Ferramentas', icons: ['🔧','🧹','🧤','🪣','🔪','✋','🪛','⚙️','🛠️','🔩'] },
    { cat: 'Comunicação', icons: ['📞','📱','📟','📩','💬','📋','📝','🗂️'] },
    { cat: 'Local', icons: ['🚪','🛗','🏗️','📡','📦','💻','📹','🔑','🛏️','🪑','🏢'] },
  ];

  const currentCatIcon = cat.icon || '📁';

  const catIconPickerWrap = document.createElement('div');
  catIconPickerWrap.className = 'icon-picker-wrap';

  const catIconPreview = document.createElement('button');
  catIconPreview.type = 'button';
  catIconPreview.className = 'icon-picker-preview';
  catIconPreview.innerHTML = `<span class="icon-picker-emoji">${currentCatIcon}</span> <span class="icon-picker-label">Ícone do Menu</span>`;
  catIconPreview.dataset.icon = currentCatIcon;

  const catIconDropdown = document.createElement('div');
  catIconDropdown.className = 'icon-picker-dropdown';
  catIconDropdown.style.display = 'none';

  CAT_ICON_PALETTE.forEach(group => {
    const groupLabel = document.createElement('div');
    groupLabel.className = 'icon-picker-group-label';
    groupLabel.textContent = group.cat;
    catIconDropdown.appendChild(groupLabel);

    const groupGrid = document.createElement('div');
    groupGrid.className = 'icon-picker-grid';
    group.icons.forEach(emoji => {
      const emojiBtn = document.createElement('button');
      emojiBtn.type = 'button';
      emojiBtn.className = 'icon-picker-item' + (emoji === currentCatIcon ? ' selected' : '');
      emojiBtn.textContent = emoji;
      emojiBtn.onclick = function(e) {
        e.stopPropagation();
        catIconPreview.dataset.icon = emoji;
        catIconPreview.querySelector('.icon-picker-emoji').textContent = emoji;
        catIconDropdown.querySelectorAll('.icon-picker-item').forEach(b => b.classList.remove('selected'));
        this.classList.add('selected');
        catIconDropdown.style.display = 'none';
      };
      groupGrid.appendChild(emojiBtn);
    });
    catIconDropdown.appendChild(groupGrid);
  });

  catIconPreview.onclick = function(e) {
    e.stopPropagation();
    const isOpen = catIconDropdown.style.display !== 'none';
    catIconDropdown.style.display = isOpen ? 'none' : 'block';
  };

  catIconPickerWrap.appendChild(catIconPreview);
  catIconPickerWrap.appendChild(catIconDropdown);

  // Fechar dropdown ao clicar fora
  document.addEventListener('click', function handler(e) {
    if (!catIconPickerWrap.contains(e.target)) {
      catIconDropdown.style.display = 'none';
    }
  });

  // Cor
  const selColor = document.createElement('select');
  selColor.className = 'input-box edit-cat-color';
  selColor.innerHTML = colorOptions.map(c =>
    `<option value="${c.value}" ${cat.color === c.value ? 'selected' : ''}>${c.label}</option>`
  ).join('');
  selColor.onchange = function () { card.className = 'editor-card ' + this.value; };

  // Tamanho no menu
  const selSize = document.createElement('select');
  selSize.className = 'input-box edit-cat-size';
  selSize.innerHTML = `
    <option value="" ${!cat.extraStyle || cat.extraStyle === '' ? 'selected' : ''}>1 Bloco (Normal)</option>
    <option value="grid-column: span 2;" ${cat.extraStyle === 'grid-column: span 2;' ? 'selected' : ''}>2 Blocos (Largo)</option>
    <option value="grid-column: 1 / -1;" ${cat.extraStyle === 'grid-column: 1 / -1;' ? 'selected' : ''}>Linha Inteira</option>
    <option value="grid-row: span 2;" ${cat.extraStyle === 'grid-row: span 2;' ? 'selected' : ''}>2 Linhas (Alto)</option>
    <option value="grid-column: span 2; grid-row: span 2;" ${cat.extraStyle === 'grid-column: span 2; grid-row: span 2;' ? 'selected' : ''}>Gigante (2x2)</option>
  `;
  selSize.onchange = function () { card.style.cssText = this.value; };

  // Layout da página de botões
  const selGrid = document.createElement('select');
  selGrid.className = 'input-box edit-cat-grid';
  selGrid.innerHTML = `
    <option value="grid-2col" ${(cat.gridLayout || 'grid-2col') === 'grid-2col' ? 'selected' : ''}>2 Colunas</option>
    <option value="grid-sub-action" ${cat.gridLayout === 'grid-sub-action' ? 'selected' : ''}>3 Colunas</option>
  `;

  // Visibilidade
  const visToggle = document.createElement('label');
  visToggle.className = 'editor-clearall-toggle';
  const chkVis = document.createElement('input');
  chkVis.type = 'checkbox'; chkVis.className = 'edit-cat-visible';
  chkVis.checked = cat.visible !== false;
  const visLabel = document.createElement('span');
  visLabel.textContent = '👁️ Visível no Menu';
  visToggle.appendChild(chkVis);
  visToggle.appendChild(visLabel);

  card.appendChild(controlBar);
  card.appendChild(inpName);
  card.appendChild(catIconPickerWrap);
  card.appendChild(selColor);
  card.appendChild(selSize);
  card.appendChild(selGrid);
  card.appendChild(visToggle);
  return card;
}

function addCategory() {
  const container = document.getElementById('categories-editor-container');
  const newCat = { key: generateCatKey(), name: 'Nova Categoria', color: 'btn-call', icon: '📁', extraStyle: '', visible: true, gridLayout: 'grid-2col' };
  container.appendChild(createCategoryCard(newCat));
  container.scrollTop = container.scrollHeight;
}

function saveCategoriesEditor() {
  const container = document.getElementById('categories-editor-container');
  const cards = container.querySelectorAll('.editor-card');
  const newConfig = [];

  cards.forEach(card => {
    const iconPreviewEl = card.querySelector('.icon-picker-preview');
    newConfig.push({
      key: card.dataset.catkey,
      name: card.querySelector('.edit-cat-name').value || 'Sem Nome',
      icon: iconPreviewEl ? iconPreviewEl.dataset.icon : '📁',
      color: card.querySelector('.edit-cat-color').value,
      extraStyle: card.querySelector('.edit-cat-size').value,
      gridLayout: card.querySelector('.edit-cat-grid').value,
      visible: card.querySelector('.edit-cat-visible').checked
    });
  });

  saveCategoriesConfig(newConfig);
  showToast('Categorias salvas com sucesso!');
}

function resetCategoriesToDefault() {
  DB.set('CategoriesConfig', '');
  loadCategoriesEditor();
  showToast('Categorias restauradas ao padrão!');
}

// --- MODAL DE CONFIRMAÇÃO CASCATA (Desfazer Sequência) ---
let _cascadeResolve = null;

function showCascadeUndoModal(triggerBtn, cascadeBtns) {
  return new Promise((resolve) => {
    _cascadeResolve = resolve;
    const listEl = document.getElementById('cascade-undo-list');
    listEl.innerHTML = '';
    
    // Mostra o botão sendo desativado
    const triggerItem = document.createElement('div');
    triggerItem.style.cssText = 'padding:6px 10px; font-size:13px; color:#991B1B; font-weight:700; border-bottom:1px solid #FCA5A5; margin-bottom:6px;';
    triggerItem.textContent = '✕ ' + triggerBtn.label + ' (este botão)';
    listEl.appendChild(triggerItem);

    // Lista os botões que serão desativados em cascata
    cascadeBtns.forEach(cb => {
      const item = document.createElement('div');
      item.style.cssText = 'padding:4px 10px; font-size:13px; color:#DC2626; display:flex; align-items:center; gap:6px;';
      item.innerHTML = '<span style="opacity:0.5;">↳</span> ' + cb.label;
      listEl.appendChild(item);
    });

    document.getElementById('modal-cascade-undo').style.display = 'flex';
  });
}

function resolveCascadeUndo(confirmed) {
  document.getElementById('modal-cascade-undo').style.display = 'none';
  if (_cascadeResolve) {
    _cascadeResolve(confirmed);
    _cascadeResolve = null;
  }
}

// --- MODO TROUBLESHOOTING ---
function confirmTroubleshoot(url) {
  return new Promise((resolve) => {
    const modal = document.getElementById('modal-troubleshoot');
    if (!modal) return resolve(true);

    document.getElementById('troubleshoot-url').textContent = url;
    modal.style.display = 'flex';

    // A função closeTroubleshoot() será chamada pelos botões dentro do Modal
    window.closeTroubleshoot = function (proceed) {
      modal.style.display = 'none';
      resolve(proceed);
    };
  });
}

// --- LOGICA MODAL CONFIGURACAO DA API (ON / OFF) ---
let currentApiConfigCard = null;
let currentApiOn = null;
let currentApiOff = null;

function openApiConfigModal(card) {
  currentApiConfigCard = card;
  currentApiOn = JSON.parse(card.dataset.apiOn);
  currentApiOff = JSON.parse(card.dataset.apiOff);

  document.getElementById('api-config-on-cmd').value = currentApiOn.primaryCmd || 'ENABLE';
  document.getElementById('api-config-off-cmd').value = currentApiOff.primaryCmd || 'NONE';

  renderExtraApisList('on');
  renderExtraApisList('off');

  document.getElementById('modal-config-api').style.display = 'flex';
}

function renderExtraApisList(type) {
  const container = document.getElementById(`api-config-${type}-extras`);
  container.innerHTML = '';

  const currentExtraApis = type === 'on' ? currentApiOn.extraApis : currentApiOff.extraApis;

  if (currentExtraApis.length === 0) {
    container.innerHTML = '<span style="color:#94a3b8; font-size: 13px; font-style:italic;">Nenhuma ação extra em sequência configurada.</span>';
    return;
  }

  currentExtraApis.forEach((api, index) => {
    const row = document.createElement('div');
    row.style.cssText = 'display:flex; justify-content:space-between; align-items:center; background:#F8FAFC; padding:8px 12px; border-radius:8px; border:1px solid #E2E8F0;';

    const info = document.createElement('div');
    info.style.cssText = 'font-size: 13px; color:#475569; flex:1;';
    info.innerHTML = `Disparar <b style="color:#1E40AF;">${api.cmd}</b> p/ ID: <b>${api.eventId}</b>`;

    const delBtn = document.createElement('button');
    delBtn.className = 'btn btn-emergencia btn-small';
    delBtn.style.padding = '4px 8px';
    delBtn.style.margin = '0';
    delBtn.innerHTML = '✕';
    delBtn.onclick = () => {
      currentExtraApis.splice(index, 1);
      renderExtraApisList(type);
    };

    row.appendChild(info);
    row.appendChild(delBtn);
    container.appendChild(row);
  });
}

function addExtraApi(type) {
  const evtIdInput = document.getElementById(`api-config-${type}-new-id`);
  const cmdInput = document.getElementById(`api-config-${type}-new-cmd`);

  const evId = parseInt(evtIdInput.value, 10);
  const cmd = cmdInput.value;

  if (!evtIdInput.value || isNaN(evId)) {
    showToast('Informe um ID de evento válido!', 2000);
    return;
  }

  const targetArray = type === 'on' ? currentApiOn.extraApis : currentApiOff.extraApis;
  targetArray.push({ cmd: cmd, eventId: evId });
  renderExtraApisList(type);

  evtIdInput.value = '';
}

function closeApiConfig(save) {
  if (save && currentApiConfigCard) {
    currentApiOn.primaryCmd = document.getElementById('api-config-on-cmd').value;
    currentApiOff.primaryCmd = document.getElementById('api-config-off-cmd').value;

    currentApiConfigCard.dataset.apiOn = JSON.stringify(currentApiOn);
    currentApiConfigCard.dataset.apiOff = JSON.stringify(currentApiOff);
    showToast('Ações do botão salvas na tela!');
  }
  document.getElementById('modal-config-api').style.display = 'none';
  currentApiConfigCard = null;
}

// --- COMUNICAÇÃO COM O SERVIDOR (com validação de resposta) ---
async function fireAPI(command, eventId) {
  let ip = DB.get('ip_Plataforma');
  const bedId = DB.get('id_Leito');

  if (!ip || !bedId) {
    showToast("Erro: IP ou Leito não configurados!");
    return false;
  }

  // Smart host: se o app está rodando no mesmo servidor da plataforma,
  // usa o hostname da página (localhost) para evitar bloqueios de firewall/GPO
  // quando o loopback via IP físico é barrado.
  const pageHost = window.location.hostname;
  if (pageHost && pageHost !== ip && (pageHost === 'localhost' || pageHost === '127.0.0.1')) {
    // App acessado via localhost mas IP configurado é outro — testa se é a própria máquina
    // Nesse caso, usa localhost para evitar bloqueio
    ip = pageHost;
  }

  const url = `http://${ip}/multitone/api?src=CC&action=EXECUTE&command=${command}&eventId=${eventId}&bedId=${bedId}`;

  // Se troubleshooting, chama o fluxo com modal
  if (DB.getBoolean('Troubleshooting_Mode', false)) {
    const proceed = await confirmTroubleshoot(url);
    if (!proceed) {
      showToast('Envio abortado (Debug).', 2000);
      return false;
    }
  }

  try {
    // Efetuamos a requisição sem 'no-cors' para permitir a validação real de sucesso do status HTTP
    const response = await fetch(url, { method: 'GET' });

    if (response.ok) {
      showToast(`${command} enviado com sucesso!`, 1500);
      return true;
    } else {
      showToast(`❌ Erro na API: status ${response.status}`, 3000);
      return false;
    }
  } catch (error) {
    console.error('Erro ao chamar API Multitone:', error);
    showToast('❌ Falha de comunicação ou bloqueio de rede!', 3000);
    return false;
  }
}

// --- LIMPEZA FORÇADA DE CACHE ---
async function forceCleanCache() {
  if (!confirm('Isso vai limpar todo o cache do app e recarregar. Continuar?')) return;

  try {
    // 1. Remove todos os Service Workers
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      for (const reg of registrations) {
        await reg.unregister();
      }
    }

    // 2. Limpa todos os caches
    if ('caches' in window) {
      const cacheNames = await caches.keys();
      for (const name of cacheNames) {
        await caches.delete(name);
      }
    }

    alert('Cache limpo com sucesso! A página vai recarregar agora.');

    // 3. Recarrega sem cache
    window.location.reload(true);

  } catch (err) {
    alert('Erro ao limpar cache: ' + err.message);
  }
}

// --- UTILIDADES GERAIS ---
function showToast(msg, duration = 3000) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), duration);
}

function togglePasswordVisibility(inputId, toggleEl) {
  const input = document.getElementById(inputId);
  if (input.type === 'password') {
    input.type = 'text';
    toggleEl.textContent = '🙈';
  } else {
    input.type = 'password';
    toggleEl.textContent = '👁️';
  }
}

function tryLogin() {
  const input = document.getElementById('input-login-senha').value;
  const master = DB.get('Senha_Master');
  const SENHA_FIXA = '1@Multitone';

  if (input === SENHA_FIXA || input === master || (!master && input === "")) {
    document.getElementById('input-login-senha').value = '';
    navigateTo('parametros');
  } else {
    showToast("Senha Incorreta!");
  }
}

function saveParametros() {
  DB.set('id_Leito', document.getElementById('input-leito-id').value);
  DB.set('nome_Leito', document.getElementById('input-leito-nome').value);
  DB.set('ip_Plataforma', document.getElementById('input-ip').value);
  showToast("Parâmetros do Sistema Salvos!");

  updateGlobalStatusBadge();
}

function updatePassword() {
  const p1 = document.getElementById('input-pwd-new').value;
  const p2 = document.getElementById('input-pwd-confirm').value;
  if (p1 === p2 && p1 !== "") {
    DB.set('Senha_Master', p1);
    showToast("Senha cadastrada com sucesso!");
    document.getElementById('input-pwd-new').value = '';
    document.getElementById('input-pwd-confirm').value = '';
  } else {
    showToast("As senhas não estam iguais ou vazias!");
  }
}

document.addEventListener('change', (e) => {
  if (e.target.classList.contains('setup-check')) {
    DB.setBoolean(e.target.dataset.key, e.target.checked);
    showToast('Visibilidade Atualizada!');
  }
});

// --- SINCRONIZAÇÃO DE CONFIGURAÇÃO COM O SERVIDOR ---
// Monta o objeto com APENAS dados compartilhados (não inclui dados exclusivos do dispositivo)
function buildSharedConfig() {
  return {
    _version: new Date().toISOString(),
    AppEventsConfig: getEventsConfig(),
    CategoriesConfig: getCategoriesConfig(),
    ip_Plataforma: DB.get('ip_Plataforma', '')
  };
}

// Aplica a config carregada do servidor no localStorage local
function applySharedConfig(config) {
  if (config.AppEventsConfig) {
    saveEventsConfig(config.AppEventsConfig);
  }
  if (config.CategoriesConfig) {
    saveCategoriesConfig(config.CategoriesConfig);
  }
  if (config.ip_Plataforma) {
    DB.set('ip_Plataforma', config.ip_Plataforma);
  }
}

async function saveConfigToServer() {
  if (window.location.protocol === 'file:') {
    showToast('❌ Erro: Você abriu o arquivo localmente (file://). Acesse pelo Tomcat (http://) para salvar.', 5000);
    return;
  }

  if (!confirm('Deseja sobrescrever a configuração atual do servidor com as configurações deste dispositivo?')) return;

  const config = buildSharedConfig();

  try {
    showToast('Salvando configuração no servidor...', 2000);

    // Descobre a base URL do servidor (mesma origem onde o PWA está hospedado)
    const baseUrl = window.location.origin + window.location.pathname.replace(/\/[^/]*$/, '');
    const url = baseUrl + '/save_config.jsp';

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config, null, 2)
    });

    let result;
    try {
      result = await response.json();
    } catch (err) {
      throw new Error("Erro do servidor (Resposta não é JSON): HTTP " + response.status);
    }

    if (result.ok) {
      showToast('✅ Configuração salva no servidor com sucesso!', 4000);
    } else {
      showToast('❌ Erro ao salvar: ' + (result.error || 'Desconhecido'), 5000);
    }
  } catch (error) {
    console.error('Erro ao salvar config no servidor:', error);
    showToast('❌ Falha de comunicação com o servidor!', 5000);
  }
}

async function loadConfigFromServer() {
  if (window.location.protocol === 'file:') {
    showToast('❌ Erro: Você abriu o arquivo localmente (file://). Acesse pelo Tomcat (http://) para carregar.', 5000);
    return;
  }

  if (!confirm('Deseja substituir as configurações deste dispositivo pelo que está salvo no servidor?')) return;

  try {
    showToast('Carregando configuração do servidor...', 2000);

    const baseUrl = window.location.origin + window.location.pathname.replace(/\/[^/]*$/, '');
    const url = baseUrl + '/shared_config.json?t=' + Date.now();

    const response = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache, no-store', 'Pragma': 'no-cache' }
    });

    if (!response.ok) {
      if (response.status === 404) {
        showToast('⚠️ Nenhuma configuração encontrada no servidor. Salve primeiro!', 5000);
      } else {
        showToast('❌ Erro HTTP ' + response.status, 5000);
      }
      return;
    }

    const config = await response.json();
    applySharedConfig(config);

    const dataHora = config._version ? new Date(config._version).toLocaleString('pt-BR') : 'desconhecida';
    alert('✅ Configuração carregada com sucesso!\nVersão: ' + dataHora + '\n\nA página vai recarregar para aplicar.');

    // Recarrega para garantir que toda a UI reflita as novas configurações
    window.location.reload();

  } catch (error) {
    console.error('Erro ao carregar config do servidor:', error);
    alert('❌ Falha ao ler configuração do servidor!\n\nErro: ' + error.message);
  }
}

// --- INSTALAÇÃO PWA ---
let deferredInstallPrompt = null;
const isStandalone = window.matchMedia('(display-mode: standalone)').matches
  || window.matchMedia('(display-mode: fullscreen)').matches
  || window.navigator.standalone === true;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  showInstallBanner('native');
});

// Se não houver prompt nativo (HTTP) e não está em standalone, mostra instrução manual
if (!isStandalone) {
  setTimeout(() => {
    if (!deferredInstallPrompt && !sessionStorage.getItem('install_banner_dismissed')) {
      showInstallBanner('manual');
    }
  }, 2000);
}

function showInstallBanner(mode) {
  if (isStandalone || sessionStorage.getItem('install_banner_dismissed')) return;
  const banner = document.getElementById('install-banner');
  const msg = document.getElementById('install-msg');
  const btnInstall = document.getElementById('btn-install');
  if (!banner) return;

  if (mode === 'native') {
    msg.textContent = '📲 Instale o app para acesso em tela cheia';
    btnInstall.textContent = 'Instalar';
    btnInstall.onclick = installPWA;
  } else {
    msg.innerHTML = '📲 Para instalar: toque em <b>⋮ Menu</b> → <b>Adicionar à tela inicial</b>';
    btnInstall.style.display = 'none';
  }
  banner.style.display = 'flex';
}

function installPWA() {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  deferredInstallPrompt.userChoice.then(choice => {
    if (choice.outcome === 'accepted') {
      showToast('✅ App instalado com sucesso!', 4000);
    }
    deferredInstallPrompt = null;
    const banner = document.getElementById('install-banner');
    if (banner) banner.style.display = 'none';
  });
}

function dismissInstallBanner() {
  const banner = document.getElementById('install-banner');
  if (banner) banner.style.display = 'none';
  sessionStorage.setItem('install_banner_dismissed', 'true');
}

window.addEventListener('appinstalled', () => {
  const banner = document.getElementById('install-banner');
  if (banner) banner.style.display = 'none';
  deferredInstallPrompt = null;
});

// --- TELA CHEIA no primeiro toque (exigido pela Fullscreen API) ---
document.addEventListener('click', () => {
  const el = document.documentElement;
  if (!document.fullscreenElement && el.requestFullscreen) {
    el.requestFullscreen().catch(() => { });
  } else if (!document.fullscreenElement && el.webkitRequestFullscreen) {
    el.webkitRequestFullscreen(); // Safari/iOS
  }
}, { once: true });

// --- INICIALIZAÇÃO ---
document.addEventListener('DOMContentLoaded', () => {
  if (localStorage.getItem('Senha_Master') === null) {
    DB.set('Senha_Master', '');
  }
  navigateTo('menu');
});

if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js')
    .then(() => console.log('Service Worker Registrado'))
    .catch((err) => console.error('Erro no SW', err));
}
