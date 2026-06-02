<%@ page contentType="application/json; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ page import="java.sql.*, java.io.*" %>
<%@ page import="javax.script.ScriptEngine, javax.script.ScriptEngineManager" %>
<%@ include file="db_config.jspf" %>
<%!
  /**
   * Lê o body da requisição POST como String.
   */
  private String readBody(HttpServletRequest req) throws IOException {
    req.setCharacterEncoding("UTF-8");
    StringBuilder sb = new StringBuilder();
    BufferedReader reader = req.getReader();
    String line;
    while ((line = reader.readLine()) != null) {
      if (sb.length() > 0) sb.append("\n");
      sb.append(line);
    }
    return sb.toString().trim();
  }

  /**
   * Escapa string para uso seguro em JSON response.
   */
  private String jsonEscape(String s) {
    if (s == null) return "";
    return s.replace("\\", "\\\\").replace("\"", "'").replace("\n", " ").replace("\r", "").replace("\t", " ");
  }
%>
<%
  // ============================================================
  //  TABLET API — CRUD de configurações por tablet (IP)
  //
  //  GET  ?action=load        → Carrega config do tablet pelo IP
  //  POST ?action=save        → Salva config do tablet
  //  GET  ?action=load_shared → Carrega config compartilhada
  //  POST ?action=save_shared → Salva config compartilhada
  // ============================================================

  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type");
  response.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");

  if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
    response.setStatus(200);
    return;
  }

  String action = request.getParameter("action");
  if (action == null || action.isEmpty()) {
    action = "GET".equalsIgnoreCase(request.getMethod()) ? "load" : "save";
  }

  Connection con = null;
  PreparedStatement ps = null;
  ResultSet rs = null;

  try {
    con = getSurgCCConnection();

    // ─────────────────────────────────────────
    //  GET: Carregar config do tablet pelo IP
    // ─────────────────────────────────────────
    if ("load".equals(action) && "GET".equalsIgnoreCase(request.getMethod())) {

      String ip = request.getParameter("ip");
      if (ip == null || ip.isEmpty()) {
        ip = getClientIP(request);
      }

      ps = con.prepareStatement("SELECT * FROM tablets WHERE ip_address = ?");
      ps.setString(1, ip);
      rs = ps.executeQuery();

      if (rs.next()) {
        StringBuilder sb = new StringBuilder();
        sb.append("{\"ok\":true, \"tablet\":{");
        sb.append("\"ip_address\":\"").append(rs.getString("ip_address")).append("\",");
        sb.append("\"bed_id\":\"").append(rs.getString("bed_id") != null ? rs.getString("bed_id") : "").append("\",");
        sb.append("\"bed_name\":\"").append(rs.getString("bed_name") != null ? rs.getString("bed_name") : "").append("\",");
        sb.append("\"platform_ip\":\"").append(rs.getString("platform_ip") != null ? rs.getString("platform_ip") : "").append("\",");
        sb.append("\"master_password\":\"").append(rs.getString("master_password") != null ? rs.getString("master_password") : "").append("\",");
        sb.append("\"kiosk_mode\":").append(rs.getInt("kiosk_mode")).append(",");
        sb.append("\"troubleshoot\":").append(rs.getInt("troubleshoot")).append(",");

        String evConf = rs.getString("events_config");
        sb.append("\"events_config\":").append(evConf != null && !evConf.isEmpty() ? evConf : "null").append(",");

        String catConf = rs.getString("categories_config");
        sb.append("\"categories_config\":").append(catConf != null && !catConf.isEmpty() ? catConf : "null").append(",");

        sb.append("\"cat_key_counter\":").append(rs.getInt("cat_key_counter"));
        sb.append("}}");

        out.print(sb.toString());
      } else {
        out.print("{\"ok\":true, \"tablet\":null}");
      }

    // ─────────────────────────────────────────
    //  POST: Salvar config do tablet
    // ─────────────────────────────────────────
    } else if ("save".equals(action) && "POST".equalsIgnoreCase(request.getMethod())) {

      String body = readBody(request);
      if (body.isEmpty()) {
        response.setStatus(400);
        out.print("{\"ok\":false, \"error\":\"Body vazio\"}");
        return;
      }

      // Usa ScriptEngine (Nashorn/Rhino) para parsear JSON corretamente
      ScriptEngine engine = new ScriptEngineManager().getEngineByName("JavaScript");
      engine.eval("var _d = " + body);

      String ip = (String) engine.eval("_d.ip_address || ''");
      if (ip == null || ip.isEmpty()) {
        ip = getClientIP(request);
      }

      String bedId = (String) engine.eval("String(_d.bed_id || '')");
      String bedName = (String) engine.eval("String(_d.bed_name || '')");
      String platformIp = (String) engine.eval("String(_d.platform_ip || '')");
      String masterPwd = (String) engine.eval("String(_d.master_password || '')");

      Object kioskObj = engine.eval("_d.kiosk_mode");
      int kiosk = 0;
      if (kioskObj instanceof Number) kiosk = ((Number) kioskObj).intValue();
      else if ("true".equals(String.valueOf(kioskObj)) || "1".equals(String.valueOf(kioskObj))) kiosk = 1;

      Object troubleObj = engine.eval("_d.troubleshoot");
      int trouble = 0;
      if (troubleObj instanceof Number) trouble = ((Number) troubleObj).intValue();
      else if ("true".equals(String.valueOf(troubleObj)) || "1".equals(String.valueOf(troubleObj))) trouble = 1;

      // events_config e categories_config: extrair como string JSON
      String eventsConf = (String) engine.eval(
        "typeof _d.events_config === 'object' ? JSON.stringify(_d.events_config) : String(_d.events_config || '')"
      );
      String catConf = (String) engine.eval(
        "typeof _d.categories_config === 'object' ? JSON.stringify(_d.categories_config) : String(_d.categories_config || '')"
      );

      Object counterObj = engine.eval("_d.cat_key_counter");
      int counter = 0;
      if (counterObj instanceof Number) counter = ((Number) counterObj).intValue();

      ps = con.prepareStatement(
        "INSERT INTO tablets (ip_address, bed_id, bed_name, platform_ip, master_password, " +
        "  kiosk_mode, troubleshoot, events_config, categories_config, cat_key_counter) " +
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) " +
        "ON DUPLICATE KEY UPDATE " +
        "  bed_id = VALUES(bed_id), bed_name = VALUES(bed_name), " +
        "  platform_ip = VALUES(platform_ip), master_password = VALUES(master_password), " +
        "  kiosk_mode = VALUES(kiosk_mode), troubleshoot = VALUES(troubleshoot), " +
        "  events_config = VALUES(events_config), categories_config = VALUES(categories_config), " +
        "  cat_key_counter = VALUES(cat_key_counter)"
      );
      ps.setString(1, ip);
      ps.setString(2, bedId);
      ps.setString(3, bedName);
      ps.setString(4, platformIp);
      ps.setString(5, masterPwd);
      ps.setInt(6, kiosk);
      ps.setInt(7, trouble);
      ps.setString(8, eventsConf);
      ps.setString(9, catConf);
      ps.setInt(10, counter);

      ps.executeUpdate();
      out.print("{\"ok\":true, \"msg\":\"Configuracao salva\"}");

    // ─────────────────────────────────────────
    //  GET: Carregar config compartilhada
    // ─────────────────────────────────────────
    } else if ("load_shared".equals(action) && "GET".equalsIgnoreCase(request.getMethod())) {

      ps = con.prepareStatement(
        "SELECT events_config, categories_config, platform_ip FROM tablet_config WHERE config_key = 'shared_default'"
      );
      rs = ps.executeQuery();

      if (rs.next()) {
        StringBuilder sb = new StringBuilder();
        sb.append("{\"ok\":true, \"config\":{");

        String ev = rs.getString("events_config");
        sb.append("\"AppEventsConfig\":").append(ev != null && !ev.isEmpty() ? ev : "null").append(",");

        String cat = rs.getString("categories_config");
        sb.append("\"CategoriesConfig\":").append(cat != null && !cat.isEmpty() ? cat : "null").append(",");

        String pip = rs.getString("platform_ip");
        sb.append("\"ip_Plataforma\":\"").append(pip != null ? pip : "").append("\"");

        sb.append("}}");
        out.print(sb.toString());
      } else {
        out.print("{\"ok\":true, \"config\":null}");
      }

    // ─────────────────────────────────────────
    //  POST: Salvar config compartilhada
    // ─────────────────────────────────────────
    } else if ("save_shared".equals(action) && "POST".equalsIgnoreCase(request.getMethod())) {

      String body = readBody(request);
      if (body.isEmpty()) {
        response.setStatus(400);
        out.print("{\"ok\":false, \"error\":\"Body vazio\"}");
        return;
      }

      ScriptEngine engine = new ScriptEngineManager().getEngineByName("JavaScript");
      engine.eval("var _d = " + body);

      String eventsConf = (String) engine.eval(
        "typeof _d.AppEventsConfig === 'object' ? JSON.stringify(_d.AppEventsConfig) : String(_d.AppEventsConfig || '')"
      );
      String catConf = (String) engine.eval(
        "typeof _d.CategoriesConfig === 'object' ? JSON.stringify(_d.CategoriesConfig) : String(_d.CategoriesConfig || '')"
      );
      String platformIp = (String) engine.eval("String(_d.ip_Plataforma || '')");
      String version = (String) engine.eval("String(_d._version || '')");

      ps = con.prepareStatement(
        "INSERT INTO tablet_config (config_key, events_config, categories_config, platform_ip, version_label) " +
        "VALUES ('shared_default', ?, ?, ?, ?) " +
        "ON DUPLICATE KEY UPDATE " +
        "  events_config = VALUES(events_config), categories_config = VALUES(categories_config), " +
        "  platform_ip = VALUES(platform_ip), version_label = VALUES(version_label)"
      );
      ps.setString(1, eventsConf);
      ps.setString(2, catConf);
      ps.setString(3, platformIp);
      ps.setString(4, version);

      ps.executeUpdate();
      out.print("{\"ok\":true, \"msg\":\"Config compartilhada salva\"}");

    // ─────────────────────────────────────────
    //  Ação desconhecida
    // ─────────────────────────────────────────
    } else {
      response.setStatus(400);
      out.print("{\"ok\":false, \"error\":\"Acao invalida: " + action + "\"}");
    }

  } catch (Exception e) {
    response.setStatus(500);
    String msg = e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName();
    out.print("{\"ok\":false, \"error\":\"" + jsonEscape(msg) + "\"}");
  } finally {
    closeQuietly(con, ps, rs);
  }
%>
