<%@ page contentType="application/json; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ page import="java.sql.*, java.io.*, java.nio.charset.StandardCharsets" %>
<%@ page import="javax.xml.bind.DatatypeConverter" %>
<%@ include file="db_config.jspf" %>
<%!
  /**
   * Lê o body da requisição POST como String.
   */
  private String readBodyImg(HttpServletRequest req) throws IOException {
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
   * Extrai valor string de um campo JSON simples.
   */
  private String jsonStr(String json, String key) {
    String pattern = "\"" + key + "\":\"";
    int idx = json.indexOf(pattern);
    if (idx < 0) return null;
    int start = idx + pattern.length();
    int end = json.indexOf("\"", start);
    if (end < 0) return null;
    return json.substring(start, end);
  }

  /**
   * Extrai valor string longo (base64_data) que pode conter caracteres especiais.
   */
  private String jsonStrLong(String json, String key) {
    String pattern = "\"" + key + "\":\"";
    int idx = json.indexOf(pattern);
    if (idx < 0) return null;
    int start = idx + pattern.length();
    // Procura o fechamento da string, ignorando escapes
    int end = start;
    while (end < json.length()) {
      if (json.charAt(end) == '"' && json.charAt(end - 1) != '\\') break;
      end++;
    }
    if (end >= json.length()) return null;
    return json.substring(start, end);
  }

  /**
   * Determina MIME type a partir da extensão do arquivo.
   */
  private String getMimeType(String filename) {
    String lower = filename.toLowerCase();
    if (lower.endsWith(".png")) return "image/png";
    if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
    if (lower.endsWith(".gif")) return "image/gif";
    if (lower.endsWith(".svg")) return "image/svg+xml";
    if (lower.endsWith(".webp")) return "image/webp";
    return "image/png";
  }

  /**
   * Gera label amigável a partir do filename.
   * Ex: "icon_medical.png" → "Icon medical"
   */
  private String labelFromFilename(String filename) {
    String name = filename;
    int dotIdx = name.lastIndexOf('.');
    if (dotIdx > 0) name = name.substring(0, dotIdx);
    name = name.replace('_', ' ').replace('-', ' ');
    if (name.length() > 0) {
      name = Character.toUpperCase(name.charAt(0)) + name.substring(1);
    }
    return name;
  }
%>
<%
  // ============================================================
  //  IMAGE API — Gerenciamento de imagens Base64
  //
  //  GET  ?action=list                  → Lista imagens (sem base64)
  //  GET  ?action=get&filename=icon.png → Retorna imagem com base64
  //  POST ?action=upload                → Upload de imagem
  //  POST ?action=seed                  → Popula BD com imagens do disco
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
  if (action == null) action = "list";

  Connection con = null;
  PreparedStatement ps = null;
  ResultSet rs = null;

  try {
    con = getSurgCCConnection();

    // ─────────────────────────────────────────
    //  LIST: Lista todas as imagens (sem base64)
    // ─────────────────────────────────────────
    if ("list".equals(action) && "GET".equalsIgnoreCase(request.getMethod())) {

      // Sincronização automática (auto-seed) de novas imagens da pasta física para o BD
      try {
        String imgPath = application.getRealPath("/img/");
        if (imgPath == null || !(new File(imgPath)).isDirectory()) {
          imgPath = application.getRealPath("/SurgCC/img/");
        }
        if (imgPath != null && (new File(imgPath)).isDirectory()) {
          File imgDir = new File(imgPath);
          File[] files = imgDir.listFiles();
          if (files != null) {
            // 1. Obter todos os filenames já salvos no BD com 1 única query
            java.util.Set<String> existingFiles = new java.util.HashSet<String>();
            PreparedStatement existPs = con.prepareStatement("SELECT filename FROM button_images");
            ResultSet existRs = existPs.executeQuery();
            while (existRs.next()) {
              existingFiles.add(existRs.getString("filename"));
            }
            existRs.close();
            existPs.close();

            // 2. Cadastrar as imagens novas no BD como Base64
            PreparedStatement insertPs = con.prepareStatement(
              "INSERT IGNORE INTO button_images (filename, label, mime_type, base64_data) VALUES (?, ?, ?, ?)"
            );
            for (File f : files) {
              if (!f.isFile()) continue;
              String name = f.getName().toLowerCase();
              if (!name.endsWith(".png") && !name.endsWith(".jpg") && !name.endsWith(".jpeg") 
                  && !name.endsWith(".gif") && !name.endsWith(".svg") && !name.endsWith(".webp")) {
                continue;
              }
              if (!existingFiles.contains(f.getName())) {
                FileInputStream fis = null;
                try {
                  fis = new FileInputStream(f);
                  byte[] bytes = new byte[(int) f.length()];
                  fis.read(bytes);

                  String base64 = DatatypeConverter.printBase64Binary(bytes);
                  String mimeType = getMimeType(f.getName());
                  String dataUri = "data:" + mimeType + ";base64," + base64;
                  String label = labelFromFilename(f.getName());

                  insertPs.setString(1, f.getName());
                  insertPs.setString(2, label);
                  insertPs.setString(3, mimeType);
                  insertPs.setString(4, dataUri);
                  insertPs.executeUpdate();
                } catch (Exception fe) {
                  // ignore
                } finally {
                  if (fis != null) try { fis.close(); } catch (Exception e_file) {}
                }
              }
            }
            insertPs.close();
          }
        }
      } catch (Exception e_sync) {
        // Ignora falhas no auto-seed para não travar a API de listagem
      }

      ps = con.prepareStatement(
        "SELECT id, filename, label, mime_type, created_at FROM button_images ORDER BY label"
      );
      rs = ps.executeQuery();

      StringBuilder sb = new StringBuilder();
      sb.append("{\"ok\":true, \"images\":[");
      boolean first = true;
      while (rs.next()) {
        if (!first) sb.append(",");
        first = false;
        sb.append("{");
        sb.append("\"id\":").append(rs.getInt("id")).append(",");
        sb.append("\"filename\":\"").append(rs.getString("filename")).append("\",");
        sb.append("\"label\":\"").append(rs.getString("label") != null ? rs.getString("label") : "").append("\",");
        sb.append("\"mime_type\":\"").append(rs.getString("mime_type") != null ? rs.getString("mime_type") : "").append("\"");
        sb.append("}");
      }
      sb.append("]}");
      out.print(sb.toString());

    // ─────────────────────────────────────────
    //  GET: Retorna uma imagem específica com base64
    // ─────────────────────────────────────────
    } else if ("get".equals(action) && "GET".equalsIgnoreCase(request.getMethod())) {

      String filename = request.getParameter("filename");
      if (filename == null || filename.isEmpty()) {
        response.setStatus(400);
        out.print("{\"ok\":false, \"error\":\"Parâmetro 'filename' obrigatório\"}");
        return;
      }

      ps = con.prepareStatement(
        "SELECT * FROM button_images WHERE filename = ?"
      );
      ps.setString(1, filename);
      rs = ps.executeQuery();

      if (rs.next()) {
        StringBuilder sb = new StringBuilder();
        sb.append("{\"ok\":true, \"image\":{");
        sb.append("\"id\":").append(rs.getInt("id")).append(",");
        sb.append("\"filename\":\"").append(rs.getString("filename")).append("\",");
        sb.append("\"label\":\"").append(rs.getString("label") != null ? rs.getString("label") : "").append("\",");
        sb.append("\"mime_type\":\"").append(rs.getString("mime_type") != null ? rs.getString("mime_type") : "").append("\",");
        sb.append("\"base64_data\":\"").append(rs.getString("base64_data")).append("\"");
        sb.append("}}");
        out.print(sb.toString());
      } else {
        out.print("{\"ok\":true, \"image\":null}");
      }

    // ─────────────────────────────────────────
    //  UPLOAD: Salva imagem no banco
    // ─────────────────────────────────────────
    } else if ("upload".equals(action) && "POST".equalsIgnoreCase(request.getMethod())) {

      String body = readBodyImg(request);
      if (body.isEmpty()) {
        response.setStatus(400);
        out.print("{\"ok\":false, \"error\":\"Body vazio\"}");
        return;
      }

      String filename = jsonStr(body, "filename");
      String label = jsonStr(body, "label");
      String mimeType = jsonStr(body, "mime_type");
      String base64 = jsonStrLong(body, "base64_data");

      if (filename == null || base64 == null) {
        response.setStatus(400);
        out.print("{\"ok\":false, \"error\":\"'filename' e 'base64_data' são obrigatórios\"}");
        return;
      }

      if (label == null) label = labelFromFilename(filename);
      if (mimeType == null) mimeType = getMimeType(filename);

      ps = con.prepareStatement(
        "INSERT INTO button_images (filename, label, mime_type, base64_data) " +
        "VALUES (?, ?, ?, ?) " +
        "ON DUPLICATE KEY UPDATE label = VALUES(label), mime_type = VALUES(mime_type), base64_data = VALUES(base64_data)"
      );
      ps.setString(1, filename);
      ps.setString(2, label);
      ps.setString(3, mimeType);
      ps.setString(4, base64);

      ps.executeUpdate();
      out.print("{\"ok\":true, \"msg\":\"Imagem salva\"}");

    // ─────────────────────────────────────────
    //  SEED: Converte imagens do disco para Base64 no BD
    // ─────────────────────────────────────────
    } else if ("seed".equals(action) && "POST".equalsIgnoreCase(request.getMethod())) {

      // Tenta múltiplos caminhos possíveis para a pasta img/
      String imgPath = application.getRealPath("/img/");
      if (imgPath == null || !(new File(imgPath)).isDirectory()) {
        imgPath = application.getRealPath("/SurgCC/img/");
      }

      if (imgPath == null || !(new File(imgPath)).isDirectory()) {
        out.print("{\"ok\":true, \"seeded\":0, \"skipped\":0, \"msg\":\"Pasta img/ não encontrada\"}");
        return;
      }

      File imgDir = new File(imgPath);
      File[] files = imgDir.listFiles();
      int seeded = 0;
      int skipped = 0;

      if (files != null) {
        ps = con.prepareStatement(
          "INSERT IGNORE INTO button_images (filename, label, mime_type, base64_data) VALUES (?, ?, ?, ?)"
        );

        for (File f : files) {
          if (!f.isFile()) continue;
          String name = f.getName().toLowerCase();
          if (!name.endsWith(".png") && !name.endsWith(".jpg") && !name.endsWith(".jpeg") 
              && !name.endsWith(".gif") && !name.endsWith(".svg") && !name.endsWith(".webp")) {
            continue;
          }

          // Verifica se já existe no BD
          PreparedStatement checkPs = con.prepareStatement("SELECT 1 FROM button_images WHERE filename = ?");
          checkPs.setString(1, f.getName());
          ResultSet checkRs = checkPs.executeQuery();
          boolean exists = checkRs.next();
          checkRs.close();
          checkPs.close();

          if (exists) {
            skipped++;
            continue;
          }

          // Lê arquivo e converte para Base64
          FileInputStream fis = null;
          try {
            fis = new FileInputStream(f);
            byte[] bytes = new byte[(int) f.length()];
            fis.read(bytes);

            String base64 = DatatypeConverter.printBase64Binary(bytes);
            String mimeType = getMimeType(f.getName());
            String dataUri = "data:" + mimeType + ";base64," + base64;
            String label = labelFromFilename(f.getName());

            ps.setString(1, f.getName());
            ps.setString(2, label);
            ps.setString(3, mimeType);
            ps.setString(4, dataUri);
            ps.executeUpdate();
            seeded++;
          } finally {
            if (fis != null) try { fis.close(); } catch (Exception e) { /* ignore */ }
          }
        }
      }

      out.print("{\"ok\":true, \"seeded\":" + seeded + ", \"skipped\":" + skipped + "}");

    // ─────────────────────────────────────────
    //  Ação desconhecida
    // ─────────────────────────────────────────
    } else {
      response.setStatus(400);
      out.print("{\"ok\":false, \"error\":\"Ação inválida: " + action + "\"}");
    }

  } catch (Exception e) {
    response.setStatus(500);
    String msg = e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName();
    out.print("{\"ok\":false, \"error\":\"" + msg.replace("\"", "'").replace("\n", " ") + "\"}");
  } finally {
    closeQuietly(con, ps, rs);
  }
%>
