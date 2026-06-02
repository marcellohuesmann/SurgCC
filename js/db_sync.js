/**
 * DBSync — Módulo de sincronização localStorage ↔ MySQL
 * 
 * Gerencia a persistência das configurações dos tablets no banco
 * de dados multitone_SurgCC, identificando cada dispositivo pelo IP.
 * 
 * Fluxo no boot:
 *   1. init() → chama db_init.jsp (cria BD/tabelas se necessário)
 *   2. Verifica se localStorage tem dados
 *      - SIM → sincroniza para o servidor (backup)
 *      - NÃO → busca dados do servidor pelo IP do tablet
 *   3. Seed de imagens no BD (INSERT IGNORE)
 * 
 * @module DBSync
 */
const DBSync = (function() {
  'use strict';

  /** @type {string|null} IP do cliente detectado pelo servidor */
  let _clientIP = null;

  /** @type {boolean} Flag de inicialização concluída */
  let _initialized = false;

  /** Base path das APIs — calcula a partir da URL da página */
  const API_BASE = (function() {
    const path = window.location.pathname;
    // Remove o filename (ex: /SurgCC/index.html → /SurgCC/)
    const base = path.substring(0, path.lastIndexOf('/') + 1);
    return base + 'api/';
  })();

  /**
   * Mapeamento localStorage key → campo do banco de dados.
   * Usado para converter automaticamente entre os dois formatos.
   */
  const KEY_MAP = {
    'id_Leito':            'bed_id',
    'nome_Leito':          'bed_name',
    'ip_Plataforma':       'platform_ip',
    'Senha_Master':        'master_password',
    'Kiosk_Demo_Mode':     'kiosk_mode',
    'Troubleshooting_Mode':'troubleshoot',
    'AppEventsConfig':     'events_config',
    'CategoriesConfig':    'categories_config',
    'CatKeyCounter':       'cat_key_counter'
  };

  /** Chaves que são booleanas (0/1 no MySQL, 'true'/'false' no localStorage) */
  const BOOLEAN_KEYS = ['Kiosk_Demo_Mode', 'Troubleshooting_Mode'];

  /** Chaves que contêm JSON (armazenadas como LONGTEXT no MySQL) */
  const JSON_KEYS = ['AppEventsConfig', 'CategoriesConfig'];

  // ─────────────────────────────────────────────
  //  INICIALIZAÇÃO
  // ─────────────────────────────────────────────

  /**
   * Inicializa o módulo DBSync.
   * - Cria banco/tabelas se necessário
   * - Detecta IP do cliente
   * - Sincroniza localStorage ↔ servidor
   * - Faz seed de imagens
   * 
   * @returns {Promise<boolean>} true se inicializado com sucesso
   */
  async function init() {
    try {
      // 1. Inicializa o banco (cria DB e tabelas se necessário)
      const initResp = await fetch(API_BASE + 'db_init.jsp');
      const initData = await initResp.json();

      if (!initData.ok) {
        console.error('[DBSync] Falha ao inicializar BD:', initData.error);
        return false;
      }

      _clientIP = initData.client_ip;
      console.log('[DBSync] BD inicializado. IP do cliente:', _clientIP);

      // 2. Seed de imagens (INSERT IGNORE — não sobrescreve existentes)
      try {
        await fetch(API_BASE + 'image_api.jsp?action=seed', { method: 'POST' });
      } catch (e) {
        console.warn('[DBSync] Seed de imagens falhou (não crítico):', e);
      }

      // 3. Verifica se localStorage está populado
      const hasLocalData = localStorage.getItem('id_Leito');

      if (!hasLocalData) {
        // localStorage vazio — tenta carregar do servidor
        console.log('[DBSync] localStorage vazio, buscando dados do servidor...');
        const loaded = await loadFromServer();
        if (loaded) {
          console.log('[DBSync] Dados carregados do servidor com sucesso');
        } else {
          console.log('[DBSync] Nenhum dado encontrado no servidor para este IP. Tablet novo.');
        }
      } else {
        // localStorage já tem dados — sincroniza para o servidor (backup)
        console.log('[DBSync] localStorage já populado, sincronizando ao servidor...');
        await saveToServer();
      }

      _initialized = true;
      return true;

    } catch (e) {
      console.error('[DBSync] Erro na inicialização (app continua em modo offline):', e);
      return false;
    }
  }

  // ─────────────────────────────────────────────
  //  LOAD — Servidor → localStorage
  // ─────────────────────────────────────────────

  /**
   * Carrega configurações do tablet do servidor para o localStorage.
   * Usa o IP detectado pelo servidor para identificar o tablet.
   * 
   * @returns {Promise<boolean>} true se dados foram encontrados e carregados
   */
  async function loadFromServer() {
    try {
      const resp = await fetch(API_BASE + 'tablet_api.jsp?action=load');
      const data = await resp.json();

      if (!data.ok || !data.tablet) return false;

      const tablet = data.tablet;

      // Popula localStorage com dados do servidor
      for (const [localKey, dbField] of Object.entries(KEY_MAP)) {
        let value = tablet[dbField];
        if (value === null || value === undefined || value === '') continue;

        if (BOOLEAN_KEYS.includes(localKey)) {
          // Converte 0/1 ou true/false do MySQL para 'true'/'false'
          localStorage.setItem(localKey, (value === 1 || value === true || value === '1') ? 'true' : 'false');
        } else if (JSON_KEYS.includes(localKey)) {
          // JSON: se veio como objeto, stringify; se veio como string, usa direto
          if (typeof value === 'object') {
            localStorage.setItem(localKey, JSON.stringify(value));
          } else if (typeof value === 'string' && value.trim()) {
            localStorage.setItem(localKey, value);
          }
        } else {
          localStorage.setItem(localKey, String(value));
        }
      }

      return true;
    } catch (e) {
      console.error('[DBSync] Erro ao carregar do servidor:', e);
      return false;
    }
  }

  // ─────────────────────────────────────────────
  //  SAVE — localStorage → Servidor
  // ─────────────────────────────────────────────

  /**
   * Salva configurações do localStorage para o servidor (MySQL).
   * Faz upsert (INSERT ... ON DUPLICATE KEY UPDATE) usando o IP como chave.
   * 
   * @returns {Promise<boolean>} true se salvo com sucesso
   */
  async function saveToServer() {
    if (!_clientIP) {
      console.warn('[DBSync] IP do cliente não disponível, salvamento adiado');
      return false;
    }

    try {
      const payload = { ip_address: _clientIP };

      for (const [localKey, dbField] of Object.entries(KEY_MAP)) {
        const value = localStorage.getItem(localKey);

        if (BOOLEAN_KEYS.includes(localKey)) {
          payload[dbField] = value === 'true' ? 1 : 0;
        } else if (localKey === 'CatKeyCounter') {
          payload[dbField] = parseInt(value || '0', 10);
        } else {
          payload[dbField] = value || '';
        }
      }

      const resp = await fetch(API_BASE + 'tablet_api.jsp?action=save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await resp.json();
      if (!data.ok) {
        console.error('[DBSync] Erro ao salvar no servidor:', data.error);
        return false;
      }

      return true;
    } catch (e) {
      console.error('[DBSync] Erro ao salvar no servidor:', e);
      return false;
    }
  }

  // ─────────────────────────────────────────────
  //  CONFIG COMPARTILHADA (substitui shared_config.json)
  // ─────────────────────────────────────────────

  /**
   * Salva a configuração compartilhada no banco de dados.
   * Substitui o mecanismo antigo de gravar shared_config.json no disco.
   * 
   * @param {Object} configObj - Objeto com events_config, categories_config, platform_ip
   * @returns {Promise<boolean>} true se salvo com sucesso
   */
  async function saveSharedConfig(configObj) {
    try {
      const resp = await fetch(API_BASE + 'tablet_api.jsp?action=save_shared', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(configObj)
      });
      const data = await resp.json();
      return data.ok === true;
    } catch (e) {
      console.error('[DBSync] Erro ao salvar config compartilhada:', e);
      return false;
    }
  }

  /**
   * Carrega a configuração compartilhada do banco de dados.
   * Substitui o mecanismo antigo de ler shared_config.json via GET.
   * 
   * @returns {Promise<Object|null>} Objeto de config ou null se não encontrado
   */
  async function loadSharedConfig() {
    try {
      const resp = await fetch(API_BASE + 'tablet_api.jsp?action=load_shared');
      const data = await resp.json();
      if (!data.ok || !data.config) return null;
      return data.config;
    } catch (e) {
      console.error('[DBSync] Erro ao carregar config compartilhada:', e);
      return null;
    }
  }

  // ─────────────────────────────────────────────
  //  DEBOUNCE — Evita múltiplos saves seguidos
  // ─────────────────────────────────────────────

  /** @type {number|null} Timer do debounce */
  let _saveTimeout = null;

  /**
   * Agenda um save ao servidor com debounce de 2 segundos.
   * Se chamado múltiplas vezes em sequência, apenas o último executa.
   * Ideal para usar em cada DB.set() sem sobrecarregar o servidor.
   */
  function debouncedSave() {
    if (!_initialized) return;
    if (_saveTimeout) clearTimeout(_saveTimeout);
    _saveTimeout = setTimeout(function() {
      saveToServer();
    }, 2000);
  }

  // ─────────────────────────────────────────────
  //  GETTERS
  // ─────────────────────────────────────────────

  /**
   * Retorna o IP do cliente detectado pelo servidor.
   * @returns {string|null}
   */
  function getClientIP() {
    return _clientIP;
  }

  /**
   * Retorna se o módulo foi inicializado com sucesso.
   * @returns {boolean}
   */
  function isInitialized() {
    return _initialized;
  }

  // ─────────────────────────────────────────────
  //  API PÚBLICA
  // ─────────────────────────────────────────────

  return {
    init:              init,
    loadFromServer:    loadFromServer,
    saveToServer:      saveToServer,
    saveSharedConfig:  saveSharedConfig,
    loadSharedConfig:  loadSharedConfig,
    debouncedSave:     debouncedSave,
    getClientIP:       getClientIP,
    isInitialized:     isInitialized
  };

})();
